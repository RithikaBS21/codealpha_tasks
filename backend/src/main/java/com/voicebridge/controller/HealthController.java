package com.voicebridge.controller;

import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.HealthResponse;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes application health and active translation provider metadata.
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final MyMemoryProperties properties;
    private final String applicationName;

    public HealthController(
            MyMemoryProperties properties,
            @Value("${spring.application.name:voicebridge-backend}") String applicationName) {
        this.properties = properties;
        this.applicationName = applicationName;
    }

    @GetMapping
    public HealthResponse getHealth() {
        return new HealthResponse(
                "UP",
                applicationName,
                "1.0.0",
                "MyMemory",
                properties.getEndpoint(),
                Instant.now());
    }
}
