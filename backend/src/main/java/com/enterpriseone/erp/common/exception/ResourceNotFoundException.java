package com.enterpriseone.erp.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when a requested entity or resource does not exist.
 */
public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String resourceName, Object identifier) {
        super(String.format("%s not found with identifier: %s", resourceName, identifier), HttpStatus.NOT_FOUND);
    }
}
