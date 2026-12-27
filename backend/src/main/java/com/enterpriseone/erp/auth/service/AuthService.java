package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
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
import com.enterpriseone.erp.auth.entity.PasswordResetToken;
import com.enterpriseone.erp.auth.entity.RefreshToken;
import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.PasswordResetTokenRepository;
import com.enterpriseone.erp.auth.repository.RefreshTokenRepository;
import com.enterpriseone.erp.auth.repository.RoleRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.AppProperties;
import com.enterpriseone.erp.security.CustomUserDetails;
import com.enterpriseone.erp.security.JwtService;
import com.enterpriseone.erp.security.TokenHashUtils;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles user registration, JWT login, refresh token rotation, password resets,
 * account lockouts, and active session governance.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties appProperties;
    private final PasswordResetNotifier passwordResetNotifier;
    private final UserMapper userMapper;
    private final ApplicationEventPublisher eventPublisher;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AppProperties appProperties,
            PasswordResetNotifier passwordResetNotifier,
            UserMapper userMapper,
            ApplicationEventPublisher eventPublisher
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.appProperties = appProperties;
        this.passwordResetNotifier = passwordResetNotifier;
        this.userMapper = userMapper;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String deviceInfo, String ipAddress) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();

        if (userRepository.existsByUsername(username)) {
            throw new BusinessException("Username is already registered", HttpStatus.CONFLICT);
        }
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException("Email address is already registered", HttpStatus.CONFLICT);
        }

        Role employeeRole = roleRepository.findByName(RoleName.ROLE_EMPLOYEE)
                .orElseThrow(() -> new IllegalStateException("System role ROLE_EMPLOYEE is missing"));

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.getRoles().add(employeeRole);
        user.setEnabled(true);
        user.setAccountLocked(false);
        user.setLastLoginAt(Instant.now());

        User saved = userRepository.save(user);
        publishAudit(saved.getId(), saved.getUsername(), "AUTH_REGISTER", String.valueOf(saved.getId()),
                "Self-registered employee account", ipAddress);

        return issueTokenPair(saved, deviceInfo, ipAddress);
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse login(LoginRequest request, String deviceInfo, String ipAddress) {
        String identifier = request.usernameOrEmail().trim();
        User user = userRepository.findByUsernameOrEmail(identifier, identifier.toLowerCase())
                .orElseThrow(() -> {
                    publishAudit(null, identifier, "AUTH_LOGIN_FAILED", null,
                            "Login attempt for unknown account", ipAddress);
                    return new BusinessException("Invalid username/email or password", HttpStatus.UNAUTHORIZED);
                });

        if (!user.isEnabled()) {
            publishAudit(user.getId(), user.getUsername(), "AUTH_LOGIN_BLOCKED", String.valueOf(user.getId()),
                    "Attempted login to disabled account", ipAddress);
            throw new BusinessException("User account is disabled", HttpStatus.FORBIDDEN);
        }

        if (user.isAccountLocked()) {
            publishAudit(user.getId(), user.getUsername(), "AUTH_LOGIN_LOCKED", String.valueOf(user.getId()),
                    "Attempted login to locked account", ipAddress);
            throw new BusinessException("Account is locked due to multiple failed login attempts", HttpStatus.LOCKED);
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            int maxAttempts = appProperties.security().maxFailedLoginAttempts();
            if (attempts >= maxAttempts) {
                user.setAccountLocked(true);
                userRepository.save(user);
                publishAudit(user.getId(), user.getUsername(), "AUTH_ACCOUNT_LOCKED", String.valueOf(user.getId()),
                        "Account locked after " + attempts + " failed login attempts", ipAddress);
                throw new BusinessException(
                        "Account is locked after too many failed login attempts",
                        HttpStatus.LOCKED
                );
            }
            userRepository.save(user);
            publishAudit(user.getId(), user.getUsername(), "AUTH_LOGIN_FAILED", String.valueOf(user.getId()),
                    "Invalid password attempt (" + attempts + "/" + maxAttempts + ")", ipAddress);
            throw new BusinessException("Invalid username/email or password", HttpStatus.UNAUTHORIZED);
        }

        user.setFailedLoginAttempts(0);
        user.setLastLoginAt(Instant.now());
        User saved = userRepository.save(user);
        publishAudit(saved.getId(), saved.getUsername(), "AUTH_LOGIN_SUCCESS", String.valueOf(saved.getId()),
                "User authenticated via password", ipAddress);

        return issueTokenPair(saved, deviceInfo, ipAddress);
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse refresh(RefreshTokenRequest request, String deviceInfo, String ipAddress) {
        String tokenHash = TokenHashUtils.sha256Hex(request.refreshToken().trim());
        RefreshToken existing = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BusinessException("Invalid refresh token", HttpStatus.UNAUTHORIZED));

        User user = existing.getUser();
        if (existing.isRevoked()) {
            revokeAllActiveSessions(user.getId());
            publishAudit(user.getId(), user.getUsername(), "AUTH_REFRESH_REUSE_DETECTED",
                    String.valueOf(user.getId()), "Revoked all active sessions after token reuse", ipAddress);
            throw new BusinessException("Refresh token has been revoked", HttpStatus.UNAUTHORIZED);
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw new BusinessException("Refresh token has expired", HttpStatus.UNAUTHORIZED);
        }

        if (!user.isEnabled() || user.isAccountLocked()) {
            throw new BusinessException("User account is inactive or locked", HttpStatus.FORBIDDEN);
        }

        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        publishAudit(user.getId(), user.getUsername(), "AUTH_TOKEN_REFRESH",
                String.valueOf(user.getId()), "Rotated refresh token session", ipAddress);

        return issueTokenPair(user, deviceInfo, ipAddress);
    }

    @Transactional
    public void logout(Long userId, String username, LogoutRequest request, String ipAddress) {
        if (request != null && request.logoutAll()) {
            revokeAllActiveSessions(userId);
            publishAudit(userId, username, "AUTH_LOGOUT_ALL", String.valueOf(userId),
                    "Revoked all active sessions", ipAddress);
            return;
        }

        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            String tokenHash = TokenHashUtils.sha256Hex(request.refreshToken().trim());
            refreshTokenRepository.findByTokenHashAndRevokedFalse(tokenHash).ifPresent(token -> {
                if (token.getUser().getId().equals(userId)) {
                    token.setRevoked(true);
                    refreshTokenRepository.save(token);
                }
            });
        }
        publishAudit(userId, username, "AUTH_LOGOUT", String.valueOf(userId), "User logged out", ipAddress);
    }

    @Transactional(readOnly = true)
    public UserSummaryResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));
        return userMapper.toSummary(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request, String ipAddress) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException("Current password is incorrect", HttpStatus.BAD_REQUEST);
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        revokeAllActiveSessions(userId);

        publishAudit(userId, user.getUsername(), "AUTH_PASSWORD_CHANGED", String.valueOf(userId),
                "Password changed and active sessions revoked", ipAddress);
    }

    @Transactional
    public void forgotPassword(ForgotPasswordRequest request, String ipAddress) {
        String email = request.email().trim().toLowerCase();
        userRepository.findByEmail(email).ifPresent(user -> {
            if (!user.isEnabled()) {
                return;
            }
            String rawToken = TokenHashUtils.generateOpaqueToken();
            Instant expiresAt = Instant.now()
                    .plus(appProperties.security().resetTokenExpirationMinutes(), ChronoUnit.MINUTES);

            PasswordResetToken resetToken = new PasswordResetToken();
            resetToken.setUser(user);
            resetToken.setTokenHash(TokenHashUtils.sha256Hex(rawToken));
            resetToken.setExpiresAt(expiresAt);
            resetToken.setUsed(false);
            passwordResetTokenRepository.save(resetToken);

            passwordResetNotifier.notifyResetToken(user, rawToken, expiresAt);
            publishAudit(user.getId(), user.getUsername(), "AUTH_FORGOT_PASSWORD",
                    String.valueOf(user.getId()), "Generated password reset token", ipAddress);
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request, String ipAddress) {
        String tokenHash = TokenHashUtils.sha256Hex(request.token().trim());
        PasswordResetToken resetToken = passwordResetTokenRepository.findByTokenHashAndUsedFalse(tokenHash)
                .orElseThrow(() -> new BusinessException("Invalid or already used reset token", HttpStatus.BAD_REQUEST));

        if (resetToken.getExpiresAt().isBefore(Instant.now())) {
            throw new BusinessException("Password reset token has expired", HttpStatus.BAD_REQUEST);
        }

        User user = resetToken.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setAccountLocked(false);
        user.setFailedLoginAttempts(0);
        userRepository.save(user);

        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);
        revokeAllActiveSessions(user.getId());

        publishAudit(user.getId(), user.getUsername(), "AUTH_PASSWORD_RESET", String.valueOf(user.getId()),
                "Password reset completed and sessions revoked", ipAddress);
    }

    @Transactional(readOnly = true)
    public List<SessionResponse> listActiveSessions(Long userId) {
        Instant now = Instant.now();
        return refreshTokenRepository.findAllByUserIdAndRevokedFalse(userId).stream()
                .filter(token -> token.getExpiresAt().isAfter(now))
                .map(token -> new SessionResponse(
                        token.getId(),
                        token.getDeviceInfo(),
                        token.getIpAddress(),
                        token.getCreatedAt(),
                        token.getExpiresAt()
                ))
                .toList();
    }

    @Transactional
    public void revokeSession(Long userId, Long sessionId, String username, String ipAddress) {
        RefreshToken token = refreshTokenRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session", sessionId));
        if (!token.getUser().getId().equals(userId)) {
            throw new BusinessException("Cannot revoke another user's session", HttpStatus.FORBIDDEN);
        }
        token.setRevoked(true);
        refreshTokenRepository.save(token);
        publishAudit(userId, username, "AUTH_SESSION_REVOKED", String.valueOf(sessionId),
                "Revoked refresh session", ipAddress);
    }

    private AuthResponse issueTokenPair(User user, String deviceInfo, String ipAddress) {
        CustomUserDetails principal = new CustomUserDetails(user);
        String accessToken = jwtService.generateAccessToken(principal);
        String rawRefreshToken = TokenHashUtils.generateOpaqueToken();

        RefreshToken refreshEntity = new RefreshToken();
        refreshEntity.setUser(user);
        refreshEntity.setTokenHash(TokenHashUtils.sha256Hex(rawRefreshToken));
        refreshEntity.setDeviceInfo(truncate(deviceInfo, 255));
        refreshEntity.setIpAddress(truncate(ipAddress, 45));
        refreshEntity.setExpiresAt(Instant.now().plusMillis(appProperties.jwt().refreshExpirationMs()));
        refreshEntity.setRevoked(false);
        refreshTokenRepository.save(refreshEntity);

        return new AuthResponse(
                "Bearer",
                accessToken,
                rawRefreshToken,
                jwtService.getAccessExpirationSeconds(),
                userMapper.toSummary(user)
        );
    }

    private void revokeAllActiveSessions(Long userId) {
        List<RefreshToken> active = refreshTokenRepository.findAllByUserIdAndRevokedFalse(userId);
        active.forEach(token -> token.setRevoked(true));
        refreshTokenRepository.saveAll(active);
    }

    private void publishAudit(
            Long actorUserId,
            String actorUsername,
            String action,
            String entityId,
            String details,
            String ipAddress
    ) {
        eventPublisher.publishEvent(new AuditEvent(
                actorUserId,
                actorUsername,
                action,
                "AUTH",
                entityId,
                details,
                truncate(ipAddress, 45)
        ));
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) {
            return null;
        }
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}
