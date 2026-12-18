package com.voicebridge.dto;

import java.time.Instant;

/**
 * Health check response returned by GET /api/health.
 */
public record HealthResponse(
        String status,
        String service,
        String version,
        String provider,
        String endpoint,
        Instant timestamp) {
}
