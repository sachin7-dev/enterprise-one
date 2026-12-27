package com.enterpriseone.erp.security;

import com.enterpriseone.erp.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;

/**
 * Issues and verifies HMAC-SHA256 JWT access tokens.
 */
@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long accessExpirationMs;
    private final String issuer;

    public JwtService(AppProperties appProperties) {
        AppProperties.Jwt jwtProps = appProperties.jwt();
        if (jwtProps == null || jwtProps.secret() == null || jwtProps.secret().isBlank()) {
            throw new IllegalStateException("app.jwt.secret must be configured");
        }
        this.signingKey = resolveSigningKey(jwtProps.secret());
        this.accessExpirationMs = jwtProps.accessExpirationMs();
        this.issuer = jwtProps.issuer() != null ? jwtProps.issuer() : "enterpriseone-erp";
    }

    public String generateAccessToken(CustomUserDetails user) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(accessExpirationMs);
        List<String> roles = user.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        return Jwts.builder()
                .subject(user.getUsername())
                .issuer(issuer)
                .claim("uid", user.getId())
                .claim("roles", roles)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public Optional<JwtPayload> parseAndValidate(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .requireIssuer(issuer)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            String username = claims.getSubject();
            Number uidClaim = claims.get("uid", Number.class);
            if (username == null || uidClaim == null) {
                return Optional.empty();
            }
            @SuppressWarnings("unchecked")
            List<String> roles = claims.get("roles", List.class);
            return Optional.of(new JwtPayload(
                    uidClaim.longValue(),
                    username,
                    roles == null ? List.of() : List.copyOf(roles),
                    claims.getExpiration().toInstant()
            ));
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    public long getAccessExpirationSeconds() {
        return accessExpirationMs / 1000L;
    }

    private SecretKey resolveSigningKey(String configuredSecret) {
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(configuredSecret);
        } catch (IllegalArgumentException ex) {
            keyBytes = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }
        if (keyBytes.length < 32) {
            keyBytes = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }
        if (keyBytes.length < 32) {
            throw new IllegalStateException("app.jwt.secret must be at least 256 bits (32 bytes)");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public record JwtPayload(
            Long userId,
            String username,
            List<String> roles,
            Instant expiresAt
    ) {
    }
}
