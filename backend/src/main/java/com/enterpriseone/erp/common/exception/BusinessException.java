package com.enterpriseone.erp.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Domain exception representing a violated business rule or workflow state.
 */
public class BusinessException extends RuntimeException {

    private final HttpStatus status;

    public BusinessException(String message) {
        this(message, HttpStatus.BAD_REQUEST);
    }

    public BusinessException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
