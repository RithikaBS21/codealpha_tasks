package com.voicebridge.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.DetectResponse;
import com.voicebridge.dto.DetectedLanguageDto;
import com.voicebridge.dto.LanguageDto;
import com.voicebridge.dto.LanguagesResponse;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.dto.TranslationItemDto;
import com.voicebridge.exception.InvalidLanguageException;
import com.voicebridge.exception.TranslationServiceException;
import com.voicebridge.service.LanguageCatalogService;
import com.voicebridge.service.TranslationService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {HealthController.class, LanguageController.class, TranslationController.class})
class ApiControllersIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TranslationService translationService;

    @MockitoBean
    private LanguageCatalogService languageCatalogService;

    @MockitoBean
    private MyMemoryProperties properties;

    @Test
    void healthEndpointReturnsMyMemoryStatus() throws Exception {
        when(properties.getEndpoint()).thenReturn("https://api.mymemory.translated.net");

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.provider").value("MyMemory"))
                .andExpect(jsonPath("$.endpoint").value("https://api.mymemory.translated.net"));
    }

    @Test
    void languagesEndpointReturnsSupportedLanguages() throws Exception {
        when(languageCatalogService.getSupportedLanguages()).thenReturn(new LanguagesResponse(
                List.of(
                        new LanguageDto("en", "English", "English", "ltr"),
                        new LanguageDto("ta", "Tamil", "தமிழ்", "ltr"),
                        new LanguageDto("hi", "Hindi", "हिन्दी", "ltr")),
                "mymemory",
                3));

        mockMvc.perform(get("/api/languages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("mymemory"))
                .andExpect(jsonPath("$.count").value(3))
                .andExpect(jsonPath("$.languages[1].code").value("ta"));
    }

    @Test
    void translateEndpointSupportsMultiTargetAndAutoDetect() throws Exception {
        when(translationService.translate(any())).thenReturn(new TranslateResponse(
                "Good morning",
                new DetectedLanguageDto("en", 0.85),
                "en",
                List.of(
                        new TranslationItemDto("ta", "காலை வணக்கம்"),
                        new TranslationItemDto("hi", "सुप्रभात")),
                115L));

        mockMvc.perform(post("/api/translate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "text": "Good morning",
                                  "sourceLanguage": "auto",
                                  "targetLanguages": ["ta", "hi"]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.detectedSourceLanguage.language").value("en"))
                .andExpect(jsonPath("$.translations[0].targetLanguage").value("ta"))
                .andExpect(jsonPath("$.translations[0].translatedText").value("காலை வணக்கம்"))
                .andExpect(jsonPath("$.translations[1].targetLanguage").value("hi"))
                .andExpect(jsonPath("$.processingTimeMs").value(115));
    }

    @Test
    void translateEndpointRejectsBlankInputWith400() throws Exception {
        mockMvc.perform(post("/api/translate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "text": "",
                                  "sourceLanguage": "en",
                                  "targetLanguages": ["ta"]
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void translateEndpointReturns400OnInvalidLanguage() throws Exception {
        when(translationService.translate(any()))
                .thenThrow(new InvalidLanguageException("INVALID_TARGET_LANGUAGE", "Unsupported target language code: 'zz'."));

        mockMvc.perform(post("/api/translate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "text": "Hello",
                                  "sourceLanguage": "en",
                                  "targetLanguages": ["zz"]
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_TARGET_LANGUAGE"));
    }

    @Test
    void translateEndpointReturns429WhenQuotaExceeded() throws Exception {
        when(translationService.translate(any())).thenThrow(
                new TranslationServiceException(HttpStatus.TOO_MANY_REQUESTS, "MYMEMORY_QUOTA_EXCEEDED",
                        "Daily free translation limit reached on MyMemory."));

        mockMvc.perform(post("/api/translate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "text": "Hello",
                                  "sourceLanguage": "en",
                                  "targetLanguages": ["ta"]
                                }
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("MYMEMORY_QUOTA_EXCEEDED"));
    }

    @Test
    void detectEndpointReturnsDetectedLanguage() throws Exception {
        when(translationService.detectLanguage(any())).thenReturn(new DetectResponse(
                "ta", 0.85, true, false, List.of(), 74L));

        mockMvc.perform(post("/api/detect")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "text": "வணக்கம் நண்பரே" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.language").value("ta"))
                .andExpect(jsonPath("$.score").value(0.85));
    }
}
