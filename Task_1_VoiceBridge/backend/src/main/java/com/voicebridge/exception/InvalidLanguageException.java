package com.voicebridge.exception;

/**
 * Exception thrown when provided source or target language codes are invalid or unsupported.
 */
public class InvalidLanguageException extends RuntimeException {

    private final String code;

    public InvalidLanguageException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String getCode() {
        return code;
    }
}
