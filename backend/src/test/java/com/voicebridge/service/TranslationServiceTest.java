package com.voicebridge.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.voicebridge.client.MyMemoryClient;
import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.DetectedLanguageDto;
import com.voicebridge.dto.TranslateRequest;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.dto.TranslationItemDto;
import com.voicebridge.exception.InvalidLanguageException;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TranslationServiceTest {

    @Mock
    private MyMemoryClient myMemoryClient;

    private LanguageCatalogService languageCatalogService;
    private TranslationService translationService;

    @BeforeEach
    void setUp() {
        languageCatalogService = new LanguageCatalogService();
        MyMemoryProperties properties = new MyMemoryProperties();
        translationService = new TranslationService(myMemoryClient, languageCatalogService, properties);
    }

    @Test
    void translatesEnglishToTamilAndDeduplicatesTargets() {
        TranslateResponse expected = new TranslateResponse(
                "Hello", null, "en", List.of(new TranslationItemDto("ta", "வணக்கம்")), 42L);
        when(myMemoryClient.translate("Hello", "en", List.of("ta"))).thenReturn(expected);

        TranslateResponse actual = translationService.translate(
                new TranslateRequest("  Hello  ", "en", List.of("ta", "ta")));

        assertThat(actual.translations()).hasSize(1);
        assertThat(actual.translations().getFirst().translatedText()).isEqualTo("வணக்கம்");
        verify(myMemoryClient).translate("Hello", "en", List.of("ta"));
    }

    @Test
    void translatesAutoDetectToMultipleTargets() {
        TranslateResponse expected = new TranslateResponse(
                "வணக்கம்",
                new DetectedLanguageDto("ta", 0.85),
                "ta",
                List.of(
                        new TranslationItemDto("en", "Hello"),
                        new TranslationItemDto("hi", "नमस्ते")),
                55L);
        when(myMemoryClient.translate(eq("வணக்கம்"), isNull(), anyList())).thenReturn(expected);

        TranslateResponse actual = translationService.translate(
                new TranslateRequest("வணக்கம்", "auto", List.of("en", "hi")));

        assertThat(actual.detectedSourceLanguage().language()).isEqualTo("ta");
        assertThat(actual.translations()).hasSize(2);
    }

    @Test
    void normalizesChineseAliasesAndRejectsInvalidCodes() {
        TranslateResponse expected = new TranslateResponse(
                "Hello", null, "en", List.of(new TranslationItemDto("zh-CN", "你好")), 30L);
        when(myMemoryClient.translate("Hello", "en", List.of("zh-CN"))).thenReturn(expected);

        TranslateResponse actual = translationService.translate(
                new TranslateRequest("Hello", "en", List.of("zh-Hans")));
        assertThat(actual.translations().getFirst().targetLanguage()).isEqualTo("zh-CN");

        assertThatThrownBy(() -> translationService.translate(
                new TranslateRequest("Hello", "en", List.of("xx-invalid"))))
                .isInstanceOf(InvalidLanguageException.class)
                .hasMessageContaining("Unsupported target language code");
    }

    @Test
    void rejectsIdenticalSourceAndSingleTargetLanguage() {
        assertThatThrownBy(() -> translationService.translate(
                new TranslateRequest("Hello", "en", List.of("en"))))
                .isInstanceOf(InvalidLanguageException.class)
                .hasMessageContaining("cannot be the same");
    }

    @Test
    void rejectsEmptyAndOverLimitInputs() {
        assertThatThrownBy(() -> translationService.translate(
                new TranslateRequest("   ", "en", List.of("ta"))))
                .isInstanceOf(InvalidLanguageException.class)
                .hasMessageContaining("Please enter text");

        String overLimit = "a".repeat(501);
        assertThatThrownBy(() -> translationService.translate(
                new TranslateRequest(overLimit, "en", List.of("ta"))))
                .isInstanceOf(InvalidLanguageException.class)
                .hasMessageContaining("500 characters");
    }
}
