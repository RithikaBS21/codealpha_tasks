package com.voicebridge.dto;

/**
 * Single target language translation item inside TranslateResponse.
 */
public record TranslationItemDto(
        String targetLanguage,
        String translatedText) {
}
