package com.enterpriseone.erp.auth.dto;

import java.time.Instant;

public record SessionResponse(
        Long id,
        String deviceInfo,
        String ipAddress,
        Instant createdAt,
        Instant expiresAt
) {
}
