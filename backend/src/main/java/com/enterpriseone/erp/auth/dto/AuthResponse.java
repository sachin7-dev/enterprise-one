package com.enterpriseone.erp.auth.dto;

public record AuthResponse(
        String tokenType,
        String accessToken,
        String refreshToken,
        long expiresInSeconds,
        UserSummaryResponse user
) {
}
