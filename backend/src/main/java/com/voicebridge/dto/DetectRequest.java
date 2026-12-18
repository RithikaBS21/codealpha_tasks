package com.voicebridge.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload for POST /api/detect.
 */
public record DetectRequest(
        @NotBlank(message = "Text for language detection must not be empty.")
        @Size(max = 500, message = "Text must not exceed 500 characters per request.")
        String text) {
}
