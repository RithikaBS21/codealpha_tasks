package com.voicebridge.dto;

/**
 * Alternative language candidate returned by the language detection API.
 */
public record DetectAlternativeDto(
        String language,
        double score,
        boolean translationSupported,
        boolean transliterationSupported) {
}
