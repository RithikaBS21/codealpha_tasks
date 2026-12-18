package com.voicebridge.client;

import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.DetectResponse;
import com.voicebridge.dto.DetectedLanguageDto;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.dto.TranslationItemDto;
import com.voicebridge.exception.InvalidLanguageException;
import com.voicebridge.exception.TranslationServiceException;
import java.net.URI;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * HTTP client encapsulating calls to the MyMemory Translation REST API (/get).
 * Supports key-less translation, UTF-8 regional scripts, auto-detection, and quota/error handling.
 */
@Component
public class MyMemoryClient {

    private static final Logger log = LoggerFactory.getLogger(MyMemoryClient.class);
    private static final String MYMEMORY_AUTODETECT = "Autodetect";

    private final RestClient restClient;
    private final MyMemoryProperties properties;
    private final ObjectMapper objectMapper;

    public MyMemoryClient(
            RestClient translationRestClient,
            MyMemoryProperties properties,
            ObjectMapper objectMapper) {
        this.restClient = translationRestClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    /**
     * Translates input text into one or more target languages using MyMemory.
     */
    public TranslateResponse translate(String text, String sourceLanguage, List<String> targetLanguages) {
        long startNanos = System.nanoTime();
        String traceId = UUID.randomUUID().toString();
        boolean isAutoDetect = sourceLanguage == null || sourceLanguage.isBlank();
        String effectiveSourceParam = isAutoDetect ? MYMEMORY_AUTODETECT : sourceLanguage;

        DetectedLanguageDto detectedLanguage = null;
        List<TranslationItemDto> translations = new ArrayList<>(targetLanguages.size());

        for (String target : targetLanguages) {
            String sourceForQuery = (detectedLanguage != null && isAutoDetect)
                    ? detectedLanguage.language()
                    : effectiveSourceParam;

            // If auto-detected language already matches this target, preserve original text
            if (detectedLanguage != null && detectedLanguage.language().equalsIgnoreCase(target)) {
                translations.add(new TranslationItemDto(target, text));
                continue;
            }

            SingleTranslationResult result = executeSingleTranslation(text, sourceForQuery, target, isAutoDetect);
            if (detectedLanguage == null && result.detectedLanguage() != null) {
                detectedLanguage = result.detectedLanguage();
            }
            translations.add(new TranslationItemDto(target, result.translatedText()));
        }

        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000L;
        String resolvedSource = !isAutoDetect
                ? sourceLanguage
                : (detectedLanguage != null ? detectedLanguage.language() : "auto");

        log.info("MyMemory translate completed traceId={} targets={} durationMs={}",
                traceId, targetLanguages.size(), elapsedMs);

        return new TranslateResponse(text, detectedLanguage, resolvedSource, translations, elapsedMs);
    }

    /**
     * Detects the source language of the input text via MyMemory Autodetect.
     */
    public DetectResponse detect(String text) {
        long startNanos = System.nanoTime();
        String traceId = UUID.randomUUID().toString();

        SingleTranslationResult result = executeSingleTranslation(text, MYMEMORY_AUTODETECT, "en", true);
        long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000L;

        DetectedLanguageDto detected = result.detectedLanguage();
        if (detected == null || detected.language() == null || detected.language().isBlank()) {
            throw new TranslationServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "MYMEMORY_DETECTION_UNAVAILABLE",
                    "Could not automatically detect the source language. Please select the source language manually.");
        }

        log.info("MyMemory detect completed traceId={} detected={} durationMs={}",
                traceId, detected.language(), elapsedMs);

        return new DetectResponse(
                detected.language(),
                detected.score(),
                true,
                false,
                List.of(),
                elapsedMs);
    }

    private SingleTranslationResult executeSingleTranslation(
            String text,
            String sourceParam,
            String targetLang,
            boolean isAutoDetect) {

        String langPair = sourceParam + "|" + targetLang;
        UriComponentsBuilder uriBuilder = UriComponentsBuilder.fromUriString(properties.getEndpoint())
                .path("/get")
                .queryParam("q", text)
                .queryParam("langpair", langPair);

        if (!properties.getContactEmail().isBlank()) {
            uriBuilder.queryParam("de", properties.getContactEmail());
        }

        URI uri = uriBuilder.encode(StandardCharsets.UTF_8).build().toUri();

        try {
            String rawJson = restClient.get()
                    .uri(uri)
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .header(HttpHeaders.ACCEPT_CHARSET, StandardCharsets.UTF_8.name())
                    .retrieve()
                    .body(String.class);

            if (rawJson == null || rawJson.isBlank()) {
                throw new TranslationServiceException(
                        HttpStatus.BAD_GATEWAY,
                        "MYMEMORY_EMPTY_RESPONSE",
                        "MyMemory returned an empty response.");
            }

            JsonNode root = objectMapper.readTree(rawJson);
            return parseMyMemoryResponse(root, text, targetLang, isAutoDetect);
        } catch (RestClientResponseException ex) {
            throw mapHttpError(ex);
        } catch (ResourceAccessException ex) {
            throw mapNetworkError(ex);
        } catch (InvalidLanguageException | TranslationServiceException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new TranslationServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "MYMEMORY_PARSE_ERROR",
                    "Failed to process response from MyMemory Translation API.",
                    ex);
        }
    }

    private SingleTranslationResult parseMyMemoryResponse(
            JsonNode root,
            String originalText,
            String targetLang,
            boolean isAutoDetect) {

        boolean quotaFinished = root.path("quotaFinished").asBoolean(false);
        int responseStatus = parseResponseStatus(root.path("responseStatus"));
        String responseDetails = root.path("responseDetails").asString("");

        JsonNode responseData = root.path("responseData");
        String primaryText = responseData.path("translatedText").asString("");
        double matchScore = responseData.path("match").asDouble(0.85);

        String combinedDiagnostic = (responseDetails + " " + primaryText).toUpperCase();

        if (quotaFinished
                || responseStatus == 429
                || combinedDiagnostic.contains("YOU USED ALL AVAILABLE FREE TRANSLATIONS")
                || combinedDiagnostic.contains("MYMEMORY WARNING")) {
            throw new TranslationServiceException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "MYMEMORY_QUOTA_EXCEEDED",
                    "Daily free translation limit reached on MyMemory. Please try again later.");
        }

        if (combinedDiagnostic.contains("QUERY LENGTH LIMIT EXCEEDED")) {
            throw new TranslationServiceException(
                    HttpStatus.BAD_REQUEST,
                    "TEXT_TOO_LONG",
                    "Text exceeds MyMemory's 500-character query limit. Please shorten your input.");
        }

        if (combinedDiagnostic.contains("PLEASE SELECT TWO DISTINCT LANGUAGES")) {
            if (isAutoDetect) {
                return new SingleTranslationResult(
                        originalText,
                        new DetectedLanguageDto(targetLang, 1.0));
            }
            throw new InvalidLanguageException(
                    "SAME_SOURCE_AND_TARGET",
                    "Source and target languages cannot be the same.");
        }

        if (combinedDiagnostic.contains("INVALID SOURCE LANGUAGE")
                || combinedDiagnostic.contains("INVALID TARGET LANGUAGE")
                || combinedDiagnostic.contains("IS AN INVALID")) {
            throw new InvalidLanguageException(
                    "UNSUPPORTED_LANGUAGE",
                    responseDetails.isBlank()
                            ? "One of the selected language codes is not supported by MyMemory."
                            : responseDetails);
        }

        if (responseStatus >= 400) {
            String message = responseDetails.isBlank()
                    ? "MyMemory Translation API returned status " + responseStatus + "."
                    : responseDetails;
            throw new TranslationServiceException(HttpStatus.BAD_GATEWAY, "MYMEMORY_API_ERROR", message);
        }

        String translatedText = resolveBestTranslation(primaryText, root.path("matches"));
        if (translatedText.isBlank()) {
            throw new TranslationServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "MYMEMORY_EMPTY_TRANSLATION",
                    "MyMemory could not produce a translation for the provided text and language pair.");
        }

        DetectedLanguageDto detected = null;
        String detectedCode = responseData.path("detectedLanguage").asString("");
        if (isAutoDetect && !detectedCode.isBlank()) {
            detected = new DetectedLanguageDto(detectedCode, clampScore(matchScore));
        }

        return new SingleTranslationResult(unescapeHtmlEntities(translatedText), detected);
    }

    private String resolveBestTranslation(String primaryText, JsonNode matchesNode) {
        if (primaryText != null && !primaryText.isBlank()) {
            return primaryText.trim();
        }
        if (matchesNode != null && matchesNode.isArray()) {
            for (JsonNode match : matchesNode) {
                String candidate = match.path("translation").asString("");
                if (!candidate.isBlank()) {
                    return candidate.trim();
                }
            }
        }
        return "";
    }

    private int parseResponseStatus(JsonNode statusNode) {
        if (statusNode == null || statusNode.isMissingNode() || statusNode.isNull()) {
            return 200;
        }
        if (statusNode.isInt() || statusNode.isLong()) {
            return statusNode.asInt();
        }
        String text = statusNode.asString("").trim();
        if (text.isEmpty()) {
            return 200;
        }
        try {
            return Integer.parseInt(text);
        } catch (NumberFormatException ex) {
            return 502;
        }
    }

    private double clampScore(double score) {
        if (Double.isNaN(score) || score <= 0.0) {
            return 0.85;
        }
        return Math.min(1.0, score);
    }

    private String unescapeHtmlEntities(String input) {
        return input
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&apos;", "'")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">");
    }

    private TranslationServiceException mapHttpError(RestClientResponseException ex) {
        int rawStatus = ex.getStatusCode().value();
        if (rawStatus == 429) {
            return new TranslationServiceException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "MYMEMORY_QUOTA_EXCEEDED",
                    "Daily free translation limit reached on MyMemory. Please try again later.",
                    ex);
        }
        if (rawStatus == 400 || rawStatus == 403) {
            return new TranslationServiceException(
                    HttpStatus.BAD_REQUEST,
                    "MYMEMORY_BAD_REQUEST",
                    "MyMemory rejected the translation request parameters (HTTP " + rawStatus + ").",
                    ex);
        }
        if (rawStatus >= 500) {
            return new TranslationServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "MYMEMORY_UNAVAILABLE",
                    "MyMemory Translation API is temporarily unavailable (" + rawStatus + ").",
                    ex);
        }
        return new TranslationServiceException(
                HttpStatus.BAD_GATEWAY,
                "MYMEMORY_HTTP_ERROR",
                "Failed to translate via MyMemory (HTTP " + rawStatus + ").",
                ex);
    }

    private TranslationServiceException mapNetworkError(ResourceAccessException ex) {
        Throwable root = ex.getCause();
        if (root instanceof HttpTimeoutException
                || (ex.getMessage() != null && ex.getMessage().toLowerCase().contains("timed out"))) {
            return new TranslationServiceException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "MYMEMORY_TIMEOUT",
                    "Request to MyMemory Translation API timed out. Please try again.",
                    ex);
        }
        return new TranslationServiceException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "MYMEMORY_NETWORK_ERROR",
                "Unable to reach MyMemory Translation API. Check network connectivity.",
                ex);
    }

    private record SingleTranslationResult(String translatedText, DetectedLanguageDto detectedLanguage) {
    }
}
