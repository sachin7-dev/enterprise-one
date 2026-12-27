package com.enterpriseone.erp.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.auth.dto.AuthResponse;
import com.enterpriseone.erp.auth.dto.LoginRequest;
import com.enterpriseone.erp.auth.dto.RefreshTokenRequest;
import com.enterpriseone.erp.auth.dto.RegisterRequest;
import com.enterpriseone.erp.auth.dto.ResetPasswordRequest;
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
import com.enterpriseone.erp.auth.service.AuthService;
import com.enterpriseone.erp.auth.service.PasswordResetNotifier;
import com.enterpriseone.erp.auth.service.UserMapper;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.config.AppProperties;
import com.enterpriseone.erp.security.JwtService;
import com.enterpriseone.erp.security.TokenHashUtils;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private PasswordResetTokenRepository passwordResetTokenRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;
    @Mock private PasswordResetNotifier passwordResetNotifier;
    @Mock private UserMapper userMapper;
    @Mock private ApplicationEventPublisher eventPublisher;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                "EnterpriseOne",
                "0.1.0",
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("SecretKeyForUnitTestOver32BytesLong!", 900_000L, 604_800_000L, "enterpriseone-erp"),
                new AppProperties.Security(3, 15, new AppProperties.BootstrapAdmin(false, "admin", "a@b.c", "pw")),
                new AppProperties.Mail(false, "noreply@enterpriseone.local")
        );
        authService = new AuthService(
                userRepository,
                roleRepository,
                refreshTokenRepository,
                passwordResetTokenRepository,
                passwordEncoder,
                jwtService,
                props,
                passwordResetNotifier,
                userMapper,
                eventPublisher
        );
    }

    private User activeEmployeeUser(Long id, String username) {
        Role role = new Role();
        role.setName(RoleName.ROLE_EMPLOYEE);
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setEmail(username + "@enterpriseone.local");
        u.setPasswordHash("encoded");
        u.setEnabled(true);
        u.setAccountLocked(false);
        u.setRoles(Set.of(role));
        return u;
    }

    @Test
    void rejectsDuplicateUsernameOrEmailOnRegistration() {
        when(userRepository.existsByUsername("alex")).thenReturn(true);
        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("alex", "alex@enterpriseone.local", "Pass1234!"), "Chrome", "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void locksUserAtMaxFailedLoginAttempts() {
        User u = activeEmployeeUser(1L, "lockme");
        u.setFailedLoginAttempts(2);

        when(userRepository.findByUsernameOrEmail("lockme", "lockme")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Wrong!", "encoded")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("lockme", "Wrong!"), "CLI", "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.LOCKED));

        assertThat(u.isAccountLocked()).isTrue();
        assertThat(u.getFailedLoginAttempts()).isEqualTo(3);
    }

    @Test
    void refreshRevokesAllSessionsOnReuseAndRejectsExpiredToken() {
        User u = activeEmployeeUser(5L, "reuser");
        RefreshToken activeSession = new RefreshToken();
        activeSession.setUser(u);
        activeSession.setRevoked(false);

        RefreshToken reused = new RefreshToken();
        reused.setUser(u);
        reused.setRevoked(true);
        reused.setExpiresAt(Instant.now().plus(1, ChronoUnit.HOURS));

        String raw = "opaque-refresh-token";
        when(refreshTokenRepository.findByTokenHash(TokenHashUtils.sha256Hex(raw)))
                .thenReturn(Optional.of(reused));
        when(refreshTokenRepository.findAllByUserIdAndRevokedFalse(5L))
                .thenReturn(List.of(activeSession));

        assertThatThrownBy(() -> authService.refresh(new RefreshTokenRequest(raw), "Browser", "10.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        assertThat(activeSession.isRevoked()).isTrue();
        verify(refreshTokenRepository).saveAll(List.of(activeSession));
    }

    @Test
    void rejectsExpiredPasswordResetTokenAndSucceedsOnValidLogin() {
        PasswordResetToken expired = new PasswordResetToken();
        expired.setExpiresAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        String resetRaw = "expired-reset";

        when(passwordResetTokenRepository.findByTokenHashAndUsedFalse(TokenHashUtils.sha256Hex(resetRaw)))
                .thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.resetPassword(new ResetPasswordRequest(resetRaw, "NewPass!99"), "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("expired");

        User u = activeEmployeeUser(2L, "jane");
        when(userRepository.findByUsernameOrEmail("jane", "jane")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Correct!99", "encoded")).thenReturn(true);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateAccessToken(any())).thenReturn("jwt-token");
        when(jwtService.getAccessExpirationSeconds()).thenReturn(900L);
        when(userMapper.toSummary(u)).thenReturn(new UserSummaryResponse(
                2L, "jane", "jane@enterpriseone.local", true, false, List.of("ROLE_EMPLOYEE"), null, Instant.now(), Instant.now()));

        AuthResponse res = authService.login(new LoginRequest("jane", "Correct!99"), "Chrome", "127.0.0.1");
        assertThat(res.accessToken()).isEqualTo("jwt-token");
        assertThat(res.user().username()).isEqualTo("jane");
    }
}
