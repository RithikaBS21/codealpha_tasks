package com.voicebridge.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when outbound calls to the external translation API fail or hit usage limits.
 */
public class TranslationServiceException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public TranslationServiceException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public TranslationServiceException(HttpStatus status, String code, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }
}
