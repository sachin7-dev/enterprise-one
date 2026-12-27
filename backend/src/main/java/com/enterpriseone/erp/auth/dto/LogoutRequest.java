package com.enterpriseone.erp.auth.dto;

public record LogoutRequest(
        String refreshToken,
        boolean logoutAll
) {
}
