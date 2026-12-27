package com.enterpriseone.erp.auth.dto;

import java.time.Instant;
import java.util.List;

public record UserSummaryResponse(
        Long id,
        String username,
        String email,
        boolean enabled,
        boolean accountLocked,
        List<String> roles,
        Long employeeId,
        Instant lastLoginAt,
        Instant createdAt
) {
}
