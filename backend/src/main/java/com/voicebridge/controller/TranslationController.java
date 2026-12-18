package com.voicebridge.controller;

import com.voicebridge.dto.DetectRequest;
import com.voicebridge.dto.DetectResponse;
import com.voicebridge.dto.TranslateRequest;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.service.TranslationService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for single/multi-target text translation and automatic language detection.
 */
@RestController
@RequestMapping("/api")
public class TranslationController {

    private final TranslationService translationService;

    public TranslationController(TranslationService translationService) {
        this.translationService = translationService;
    }

    @PostMapping("/translate")
    public TranslateResponse translate(@Valid @RequestBody TranslateRequest request) {
        return translationService.translate(request);
    }

    @PostMapping("/detect")
    public DetectResponse detect(@Valid @RequestBody DetectRequest request) {
        return translationService.detectLanguage(request);
    }
}
