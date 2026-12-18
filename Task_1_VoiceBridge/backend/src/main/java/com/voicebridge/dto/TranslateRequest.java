package com.voicebridge.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request body for POST /api/translate supporting both single and multi-target translation.
 */
public record TranslateRequest(
        @NotBlank(message = "Text to translate must not be empty.")
        @Size(max = 500, message = "Text must not exceed 500 characters per MyMemory request.")
        String text,

        String sourceLanguage,

        @NotEmpty(message = "At least one target language must be selected.")
        @Size(max = 10, message = "You can translate into at most 10 target languages at once.")
        List<@NotBlank(message = "Target language code must not be blank.") String> targetLanguages) {
}
