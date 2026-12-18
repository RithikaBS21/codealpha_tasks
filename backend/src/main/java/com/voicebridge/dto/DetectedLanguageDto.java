package com.voicebridge.dto;

/**
 * Detected source language metadata returned when sourceLanguage is omitted or auto.
 */
public record DetectedLanguageDto(
        String language,
        double score) {
}
