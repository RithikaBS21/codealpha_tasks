package com.voicebridge.dto;

import java.util.List;

/**
 * Response payload for GET /api/languages.
 */
public record LanguagesResponse(
        List<LanguageDto> languages,
        String source,
        int count) {
}
