package com.voicebridge.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.voicebridge.config.MyMemoryProperties;
import com.voicebridge.dto.DetectResponse;
import com.voicebridge.dto.TranslateResponse;
import com.voicebridge.exception.InvalidLanguageException;
import com.voicebridge.exception.TranslationServiceException;
import java.net.ConnectException;
import java.net.http.HttpTimeoutException;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

class MyMemoryClientTest {

    private MockRestServiceServer mockServer;
    private MyMemoryProperties properties;
    private MyMemoryClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        properties = new MyMemoryProperties();
        properties.setEndpoint("https://api.mymemory.translated.net");

        ObjectMapper objectMapper = JsonMapper.builder().build();
        client = new MyMemoryClient(builder.build(), properties, objectMapper);
    }

    @Test
    void translatesEnglishToTamilWithoutApiKey() {
        mockServer.expect(requestTo(containsString("langpair=en%7Cta")))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("""
                        {
                          "responseData": {
                            "translatedText": "காலை வணக்கம்",
                            "match": 1
                          },
                          "quotaFinished": false,
                          "responseDetails": "",
                          "responseStatus": 200
                        }
                        """, MediaType.APPLICATION_JSON));

        TranslateResponse response = client.translate("Good morning", "en", List.of("ta"));

        assertThat(response.originalText()).isEqualTo("Good morning");
        assertThat(response.sourceLanguage()).isEqualTo("en");
        assertThat(response.translations()).hasSize(1);
        assertThat(response.translations().getFirst().translatedText()).isEqualTo("காலை வணக்கம்");
        mockServer.verify();
    }

    @Test
    void fallsBackToMatchesWhenPrimaryTranslatedTextIsBlank() {
        mockServer.expect(requestTo(containsString("langpair=ta%7Cen")))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("""
                        {
                          "responseData": { "translatedText": "", "match": 1 },
                          "quotaFinished": false,
                          "responseDetails": "",
                          "responseStatus": 200,
                          "matches": [
                            { "translation": "" },
                            { "translation": "Good morning" }
                          ]
                        }
                        """, MediaType.APPLICATION_JSON));

        TranslateResponse response = client.translate("காலை வணக்கம்", "ta", List.of("en"));

        assertThat(response.translations().getFirst().translatedText()).isEqualTo("Good morning");
        mockServer.verify();
    }

    @Test
    void supportsAutodetectAndMultiTargetTranslation() {
        mockServer.expect(requestTo(containsString("langpair=Autodetect%7Cta")))
                .andRespond(withSuccess("""
                        {
                          "responseData": {
                            "translatedText": "வணக்கம்",
                            "match": 0.85,
                            "detectedLanguage": "en"
                          },
                          "quotaFinished": false,
                          "responseStatus": 200
                        }
                        """, MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(containsString("langpair=en%7Chi")))
                .andRespond(withSuccess("""
                        {
                          "responseData": {
                            "translatedText": "नमस्ते",
                            "match": 1.0
                          },
                          "quotaFinished": false,
                          "responseStatus": 200
                        }
                        """, MediaType.APPLICATION_JSON));

        TranslateResponse response = client.translate("Hello", null, List.of("ta", "hi"));

        assertThat(response.detectedSourceLanguage()).isNotNull();
        assertThat(response.detectedSourceLanguage().language()).isEqualTo("en");
        assertThat(response.translations()).hasSize(2);
        assertThat(response.translations().get(0).translatedText()).isEqualTo("வணக்கம்");
        assertThat(response.translations().get(1).translatedText()).isEqualTo("नमस्ते");
        mockServer.verify();
    }

    @Test
    void detectHandlesEnglishTextWhenMyMemoryReturnsDistinctLanguageNotice() {
        mockServer.expect(requestTo(containsString("langpair=Autodetect%7Cen")))
                .andRespond(withSuccess("""
                        {
                          "responseData": { "translatedText": "PLEASE SELECT TWO DISTINCT LANGUAGES" },
                          "responseDetails": "PLEASE SELECT TWO DISTINCT LANGUAGES",
                          "responseStatus": "403",
                          "matches": ""
                        }
                        """, MediaType.APPLICATION_JSON));

        DetectResponse response = client.detect("Hello world");

        assertThat(response.language()).isEqualTo("en");
        assertThat(response.score()).isEqualTo(1.0);
        mockServer.verify();
    }

    @Test
    void mapsDailyQuotaLimitTo429() {
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(withSuccess("""
                        {
                          "responseData": { "translatedText": "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY." },
                          "quotaFinished": true,
                          "responseDetails": "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY.",
                          "responseStatus": 429
                        }
                        """, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.translate("Hello", "en", List.of("ta")))
                .isInstanceOf(TranslationServiceException.class)
                .satisfies(ex -> {
                    TranslationServiceException tEx = (TranslationServiceException) ex;
                    assertThat(tEx.getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                    assertThat(tEx.getCode()).isEqualTo("MYMEMORY_QUOTA_EXCEEDED");
                });
    }

    @Test
    void mapsQueryLengthExceededTo400() {
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(withSuccess("""
                        {
                          "responseData": { "translatedText": "QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS" },
                          "responseDetails": "QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS",
                          "responseStatus": "403",
                          "matches": ""
                        }
                        """, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.translate("Hello", "en", List.of("ta")))
                .isInstanceOf(TranslationServiceException.class)
                .satisfies(ex -> {
                    TranslationServiceException tEx = (TranslationServiceException) ex;
                    assertThat(tEx.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(tEx.getCode()).isEqualTo("TEXT_TOO_LONG");
                });
    }

    @Test
    void mapsInvalidLanguageErrorToInvalidLanguageException() {
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(withSuccess("""
                        {
                          "responseData": { "translatedText": "'XX' IS AN INVALID SOURCE LANGUAGE" },
                          "responseDetails": "'XX' IS AN INVALID SOURCE LANGUAGE",
                          "responseStatus": "403",
                          "matches": ""
                        }
                        """, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.translate("Hello", "xx", List.of("ta")))
                .isInstanceOf(InvalidLanguageException.class)
                .satisfies(ex -> assertThat(((InvalidLanguageException) ex).getCode()).isEqualTo("UNSUPPORTED_LANGUAGE"));
    }

    @Test
    void mapsTimeoutAndNetworkErrorsGracefully() {
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(request -> {
                    throw new ResourceAccessException("timeout", new HttpTimeoutException("timed out"));
                });

        assertThatThrownBy(() -> client.translate("Hello", "en", List.of("ta")))
                .isInstanceOf(TranslationServiceException.class)
                .satisfies(ex -> assertThat(((TranslationServiceException) ex).getCode()).isEqualTo("MYMEMORY_TIMEOUT"));

        mockServer.reset();
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(request -> {
                    throw new ResourceAccessException("connect error", new ConnectException("Connection refused"));
                });

        assertThatThrownBy(() -> client.translate("Hello", "en", List.of("ta")))
                .isInstanceOf(TranslationServiceException.class)
                .satisfies(ex -> assertThat(((TranslationServiceException) ex).getCode()).isEqualTo("MYMEMORY_NETWORK_ERROR"));

        mockServer.reset();
        mockServer.expect(requestTo(containsString("/get")))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> client.translate("Hello", "en", List.of("ta")))
                .isInstanceOf(TranslationServiceException.class)
                .satisfies(ex -> assertThat(((TranslationServiceException) ex).getCode()).isEqualTo("MYMEMORY_QUOTA_EXCEEDED"));
    }
}
