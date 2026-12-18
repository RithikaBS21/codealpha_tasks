package com.voicebridge.service;

import com.voicebridge.dto.LanguageDto;
import com.voicebridge.dto.LanguagesResponse;
import com.voicebridge.exception.InvalidLanguageException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Provides the catalog of supported languages compatible with MyMemory Translation API
 * (ISO 639-1 and RFC 3066 codes such as zh-CN and zh-TW).
 */
@Service
public class LanguageCatalogService {

    private static final List<LanguageDto> SUPPORTED_LANGUAGES = List.of(
            new LanguageDto("ar", "Arabic", "العربية", "rtl"),
            new LanguageDto("bn", "Bengali", "বাংলা", "ltr"),
            new LanguageDto("zh-CN", "Chinese (Simplified)", "中文 (简体)", "ltr"),
            new LanguageDto("zh-TW", "Chinese (Traditional)", "繁體中文", "ltr"),
            new LanguageDto("nl", "Dutch", "Nederlands", "ltr"),
            new LanguageDto("en", "English", "English", "ltr"),
            new LanguageDto("fi", "Finnish", "Suomi", "ltr"),
            new LanguageDto("fr", "French", "Français", "ltr"),
            new LanguageDto("de", "German", "Deutsch", "ltr"),
            new LanguageDto("el", "Greek", "Ελληνικά", "ltr"),
            new LanguageDto("gu", "Gujarati", "ગુજરાતી", "ltr"),
            new LanguageDto("he", "Hebrew", "עברית", "rtl"),
            new LanguageDto("hi", "Hindi", "हिन्दी", "ltr"),
            new LanguageDto("id", "Indonesian", "Bahasa Indonesia", "ltr"),
            new LanguageDto("it", "Italian", "Italiano", "ltr"),
            new LanguageDto("ja", "Japanese", "日本語", "ltr"),
            new LanguageDto("kn", "Kannada", "ಕನ್ನಡ", "ltr"),
            new LanguageDto("ko", "Korean", "한국어", "ltr"),
            new LanguageDto("ms", "Malay", "Bahasa Melayu", "ltr"),
            new LanguageDto("ml", "Malayalam", "മലയാളം", "ltr"),
            new LanguageDto("mr", "Marathi", "मराठी", "ltr"),
            new LanguageDto("no", "Norwegian", "Norsk", "ltr"),
            new LanguageDto("pl", "Polish", "Polski", "ltr"),
            new LanguageDto("pt", "Portuguese", "Português", "ltr"),
            new LanguageDto("pa", "Punjabi", "ਪੰਜਾਬੀ", "ltr"),
            new LanguageDto("ru", "Russian", "Русский", "ltr"),
            new LanguageDto("es", "Spanish", "Español", "ltr"),
            new LanguageDto("sv", "Swedish", "Svenska", "ltr"),
            new LanguageDto("ta", "Tamil", "தமிழ்", "ltr"),
            new LanguageDto("te", "Telugu", "తెలుగు", "ltr"),
            new LanguageDto("th", "Thai", "ไทย", "ltr"),
            new LanguageDto("tr", "Turkish", "Türkçe", "ltr"),
            new LanguageDto("uk", "Ukrainian", "Українська", "ltr"),
            new LanguageDto("ur", "Urdu", "اردو", "rtl"),
            new LanguageDto("vi", "Vietnamese", "Tiếng Việt", "ltr"));

    private final Map<String, LanguageDto> languageMap = SUPPORTED_LANGUAGES.stream()
            .collect(Collectors.toMap(
                    lang -> lang.code().toLowerCase(),
                    Function.identity(),
                    (first, second) -> first));

    public LanguagesResponse getSupportedLanguages() {
        return new LanguagesResponse(SUPPORTED_LANGUAGES, "mymemory", SUPPORTED_LANGUAGES.size());
    }

    /**
     * Normalizes source language ("auto" or blank becomes null for MyMemory Autodetect)
     * and validates it against supported languages.
     */
    public String normalizeAndValidateSourceLanguage(String sourceLanguage) {
        if (sourceLanguage == null || sourceLanguage.isBlank() || "auto".equalsIgnoreCase(sourceLanguage.trim())) {
            return null;
        }
        String normalizedAlias = normalizeAlias(sourceLanguage.trim());
        LanguageDto match = languageMap.get(normalizedAlias.toLowerCase());
        if (match == null) {
            throw new InvalidLanguageException("INVALID_SOURCE_LANGUAGE",
                    "Unsupported source language code: '" + sourceLanguage.trim() + "'.");
        }
        return match.code();
    }

    /**
     * Validates and deduplicates target language codes while preserving caller order.
     */
    public List<String> normalizeAndValidateTargetLanguages(List<String> targetLanguages, String normalizedSource) {
        if (targetLanguages == null || targetLanguages.isEmpty()) {
            throw new InvalidLanguageException("MISSING_TARGET_LANGUAGE",
                    "At least one target language must be selected.");
        }

        Set<String> deduplicated = new LinkedHashSet<>();

        for (String raw : targetLanguages) {
            if (raw == null || raw.isBlank()) {
                throw new InvalidLanguageException("INVALID_TARGET_LANGUAGE",
                        "Target language code must not be blank.");
            }
            String trimmed = raw.trim();
            if ("auto".equalsIgnoreCase(trimmed) || "autodetect".equalsIgnoreCase(trimmed)) {
                throw new InvalidLanguageException("INVALID_TARGET_LANGUAGE",
                        "Automatic detection cannot be used as a target language.");
            }
            String normalizedAlias = normalizeAlias(trimmed);
            LanguageDto match = languageMap.get(normalizedAlias.toLowerCase());
            if (match == null) {
                throw new InvalidLanguageException("INVALID_TARGET_LANGUAGE",
                        "Unsupported target language code: '" + trimmed + "'.");
            }
            deduplicated.add(match.code());
        }

        if (normalizedSource != null && deduplicated.size() == 1 && deduplicated.contains(normalizedSource)) {
            throw new InvalidLanguageException("SAME_SOURCE_AND_TARGET",
                    "Source and target languages cannot be the same.");
        }

        return new ArrayList<>(deduplicated);
    }

    private String normalizeAlias(String code) {
        if ("zh-hans".equalsIgnoreCase(code) || "zh".equalsIgnoreCase(code)) {
            return "zh-CN";
        }
        if ("zh-hant".equalsIgnoreCase(code)) {
            return "zh-TW";
        }
        return code;
    }
}
