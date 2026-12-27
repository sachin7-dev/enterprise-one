package com.enterpriseone.erp.auth.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Login request accepting either username or email alongside password.
 */
public record LoginRequest(
        @NotBlank(message = "Username or email is required")
        String usernameOrEmail,

        @NotBlank(message = "Password is required")
        String password
) {
}
