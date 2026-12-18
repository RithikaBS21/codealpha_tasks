package com.voicebridge.service;

import com.voicebridge.client.MyMemoryClient;
import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.DetectRequest;
import com.voicebridge.dto.DetectResponse;
import com.voicebridge.dto.TranslateRequest;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.exception.InvalidLanguageException;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Core application service orchestrating input validation and translation requests via MyMemory.
 */
@Service
public class TranslationService {

    private final MyMemoryClient myMemoryClient;
    private final LanguageCatalogService languageCatalogService;
    private final MyMemoryProperties properties;

    public TranslationService(
            MyMemoryClient myMemoryClient,
            LanguageCatalogService languageCatalogService,
            MyMemoryProperties properties) {
        this.myMemoryClient = myMemoryClient;
        this.languageCatalogService = languageCatalogService;
        this.properties = properties;
    }

    /**
     * Validates text length and language parameters, then delegates translation to MyMemory.
     */
    public TranslateResponse translate(TranslateRequest request) {
        String text = request.text() == null ? "" : request.text().trim();
        if (text.isEmpty()) {
            throw new InvalidLanguageException("EMPTY_INPUT", "Please enter text to translate.");
        }
        if (text.length() > properties.getMaxTextLength()) {
            throw new InvalidLanguageException("TEXT_TOO_LONG",
                    "Input text exceeds the maximum limit of " + properties.getMaxTextLength() + " characters.");
        }

        String normalizedSource = languageCatalogService.normalizeAndValidateSourceLanguage(request.sourceLanguage());
        List<String> normalizedTargets = languageCatalogService.normalizeAndValidateTargetLanguages(
                request.targetLanguages(), normalizedSource);

        return myMemoryClient.translate(text, normalizedSource, normalizedTargets);
    }

    /**
     * Validates text length and delegates language detection to MyMemory.
     */
    public DetectResponse detectLanguage(DetectRequest request) {
        String text = request.text() == null ? "" : request.text().trim();
        if (text.isEmpty()) {
            throw new InvalidLanguageException("EMPTY_INPUT", "Please enter text to detect its language.");
        }
        if (text.length() > properties.getMaxTextLength()) {
            throw new InvalidLanguageException("TEXT_TOO_LONG",
                    "Input text exceeds the maximum limit of " + properties.getMaxTextLength() + " characters.");
        }

        return myMemoryClient.detect(text);
    }
}
