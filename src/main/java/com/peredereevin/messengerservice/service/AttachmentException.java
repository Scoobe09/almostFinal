package com.peredereevin.messengerservice.service;

import org.springframework.http.HttpStatus;

public class AttachmentException extends RuntimeException {
    private final HttpStatus status;

    public AttachmentException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public AttachmentException(HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
