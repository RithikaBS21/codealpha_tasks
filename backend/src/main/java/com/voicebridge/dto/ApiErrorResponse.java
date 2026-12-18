package com.voicebridge.dto;

import java.time.Instant;
import java.util.List;

/**
 * Standardized error payload returned by GlobalExceptionHandler.
 */
public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        List<String> details) {
}
