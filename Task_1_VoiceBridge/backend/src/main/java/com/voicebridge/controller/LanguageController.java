package com.voicebridge.controller;

import com.voicebridge.dto.LanguagesResponse;
import com.voicebridge.service.LanguageCatalogService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes supported translation languages from the VoiceBridge language catalog.
 */
@RestController
@RequestMapping("/api/languages")
public class LanguageController {

    private final LanguageCatalogService languageCatalogService;

    public LanguageController(LanguageCatalogService languageCatalogService) {
        this.languageCatalogService = languageCatalogService;
    }

    @GetMapping
    public LanguagesResponse getLanguages() {
        return languageCatalogService.getSupportedLanguages();
    }
}
