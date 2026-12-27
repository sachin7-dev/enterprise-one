package com.enterpriseone.erp.auth.dto;

public record UpdateUserStatusRequest(
        boolean enabled,
        boolean accountLocked
) {
}
