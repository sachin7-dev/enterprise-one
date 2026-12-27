package com.enterpriseone.erp.auth.controller;

import com.enterpriseone.erp.auth.dto.AuthResponse;
import com.enterpriseone.erp.auth.dto.ChangePasswordRequest;
import com.enterpriseone.erp.auth.dto.ForgotPasswordRequest;
import com.enterpriseone.erp.auth.dto.LoginRequest;
import com.enterpriseone.erp.auth.dto.LogoutRequest;
import com.enterpriseone.erp.auth.dto.RefreshTokenRequest;
import com.enterpriseone.erp.auth.dto.RegisterRequest;
import com.enterpriseone.erp.auth.dto.ResetPasswordRequest;
import com.enterpriseone.erp.auth.dto.SessionResponse;
import com.enterpriseone.erp.auth.dto.UserSummaryResponse;
import com.enterpriseone.erp.auth.service.AuthService;
import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.security.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for authentication, JWT issuance, session revocation, and password reset.
 */
@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Registration, JWT login, refresh, password reset, and session controls")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a new user account")
    public ApiResponse<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.register(request, extractDeviceInfo(httpRequest), extractClientIp(httpRequest));
        return ApiResponse.ok("Account registered successfully", response);
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with username/email and password")
    public ApiResponse<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.login(request, extractDeviceInfo(httpRequest), extractClientIp(httpRequest));
        return ApiResponse.ok("Login successful", response);
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue new JWT access token")
    public ApiResponse<AuthResponse> refresh(
            @Valid @RequestBody RefreshTokenRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.refresh(request, extractDeviceInfo(httpRequest), extractClientIp(httpRequest));
        return ApiResponse.ok("Token refreshed", response);
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke current refresh token or all active sessions")
    public ApiResponse<Void> logout(
            @RequestBody(required = false) LogoutRequest request,
            HttpServletRequest httpRequest
    ) {
        authService.logout(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                request,
                extractClientIp(httpRequest)
        );
        return ApiResponse.ok("Logged out successfully", null);
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public ApiResponse<UserSummaryResponse> me() {
        return ApiResponse.ok(authService.getCurrentUser(SecurityUtils.getCurrentUserId()));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change password for the currently signed-in user")
    public ApiResponse<Void> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        authService.changePassword(SecurityUtils.getCurrentUserId(), request, extractClientIp(httpRequest));
        return ApiResponse.ok("Password updated successfully", null);
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a password reset token")
    public ApiResponse<Void> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        authService.forgotPassword(request, extractClientIp(httpRequest));
        return ApiResponse.ok("If an account with that email exists, password reset instructions have been issued", null);
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password using a valid single-use reset token")
    public ApiResponse<Void> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        authService.resetPassword(request, extractClientIp(httpRequest));
        return ApiResponse.ok("Password has been reset successfully", null);
    }

    @GetMapping("/sessions")
    @Operation(summary = "List active refresh sessions for the current user")
    public ApiResponse<List<SessionResponse>> sessions() {
        return ApiResponse.ok(authService.listActiveSessions(SecurityUtils.getCurrentUserId()));
    }

    @DeleteMapping("/sessions/{sessionId}")
    @Operation(summary = "Revoke a specific active session")
    public ApiResponse<Void> revokeSession(
            @PathVariable Long sessionId,
            HttpServletRequest httpRequest
    ) {
        authService.revokeSession(
                SecurityUtils.getCurrentUserId(),
                sessionId,
                SecurityUtils.getCurrentUsername(),
                extractClientIp(httpRequest)
        );
        return ApiResponse.ok("Session revoked", null);
    }

    private String extractDeviceInfo(HttpServletRequest request) {
        String userAgent = request.getHeader(HttpHeaders.USER_AGENT);
        return (userAgent == null || userAgent.isBlank()) ? "Unknown Client" : userAgent;
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
