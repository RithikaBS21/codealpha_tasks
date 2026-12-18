package com.voicebridge.dto;

import java.util.List;

/**
 * Response payload for POST /api/translate.
 */
public record TranslateResponse(
        String originalText,
        DetectedLanguageDto detectedSourceLanguage,
        String sourceLanguage,
        List<TranslationItemDto> translations,
        long processingTimeMs) {
}
