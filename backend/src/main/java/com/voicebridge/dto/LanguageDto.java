package com.voicebridge.dto;

/**
 * Represents a supported translation language.
 */
public record LanguageDto(
        String code,
        String name,
        String nativeName,
        String dir) {
}
