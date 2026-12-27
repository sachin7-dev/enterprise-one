package com.enterpriseone.erp.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.config.AppProperties;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private AppProperties createProps(long expirationMs, String secret) {
        return new AppProperties(
                "EnterpriseOne",
                "0.1.0",
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt(secret, expirationMs, 604800000L, "enterpriseone-erp"),
                new AppProperties.Security(5, 15, new AppProperties.BootstrapAdmin(false, "admin", "a@b.c", "pw")),
                new AppProperties.Mail(false, "noreply@enterpriseone.local")
        );
    }

    private CustomUserDetails sampleUser() {
        Role role = new Role();
        role.setName(RoleName.ROLE_FINANCE);
        User user = new User();
        user.setId(42L);
        user.setUsername("finance.lead");
        user.setEmail("finance.lead@enterpriseone.local");
        user.setPasswordHash("hashed");
        user.setRoles(Set.of(role));
        return new CustomUserDetails(user);
    }

    @Test
    void generatesAndValidatesJwtClaims() {
        JwtService jwtService = new JwtService(
                createProps(900_000L, "TestJwtSecretKeyWithMinimum256BitLength2026ForSigning!"));

        String token = jwtService.generateAccessToken(sampleUser());
        Optional<JwtService.JwtPayload> payload = jwtService.parseAndValidate(token);

        assertThat(payload).isPresent();
        assertThat(payload.get().userId()).isEqualTo(42L);
        assertThat(payload.get().username()).isEqualTo("finance.lead");
        assertThat(payload.get().roles()).containsExactly("ROLE_FINANCE");
    }

    @Test
    void rejectsTamperedOrExpiredTokens() {
        JwtService signingService = new JwtService(
                createProps(900_000L, "TestJwtSecretKeyWithMinimum256BitLength2026ForSigning!"));
        JwtService otherKeyService = new JwtService(
                createProps(900_000L, "DifferentSecretKeyWithMinimum256BitLength2026ForTesting!"));

        String token = signingService.generateAccessToken(sampleUser());
        assertThat(otherKeyService.parseAndValidate(token)).isEmpty();

        JwtService expiredService = new JwtService(
                createProps(-10_000L, "TestJwtSecretKeyWithMinimum256BitLength2026ForSigning!"));
        String expiredToken = expiredService.generateAccessToken(sampleUser());
        assertThat(expiredService.parseAndValidate(expiredToken)).isEmpty();
    }

    @Test
    void tokenHashProducesDeterministicSha256Hex() {
        String raw = TokenHashUtils.generateOpaqueToken();
        assertThat(raw).hasSizeGreaterThanOrEqualTo(40);
        String hash1 = TokenHashUtils.sha256Hex(raw);
        String hash2 = TokenHashUtils.sha256Hex(raw);
        assertThat(hash1).hasSize(64).isEqualTo(hash2);
    }
}
