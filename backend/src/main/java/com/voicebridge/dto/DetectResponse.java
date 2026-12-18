package com.voicebridge.dto;

import java.util.List;

/**
 * Response payload for POST /api/detect.
 */
public record DetectResponse(
        String language,
        double score,
        boolean translationSupported,
        boolean transliterationSupported,
        List<DetectAlternativeDto> alternatives,
        long processingTimeMs) {
}
