package com.enterpriseone.erp.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Strongly-typed application configuration bound from {@code app.*} properties.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String name,
        String version,
        Cors cors,
        Jwt jwt,
        Security security,
        Mail mail
) {
    public record Cors(List<String> allowedOrigins) {
        public Cors {
            allowedOrigins = allowedOrigins == null ? List.of("http://localhost:5173") : List.copyOf(allowedOrigins);
        }
    }

    public record Jwt(
            String secret,
            long accessExpirationMs,
            long refreshExpirationMs,
            String issuer
    ) {
    }

    public record Security(
            int maxFailedLoginAttempts,
            long resetTokenExpirationMinutes,
            BootstrapAdmin bootstrapAdmin
    ) {
    }

    public record BootstrapAdmin(
            boolean enabled,
            String username,
            String email,
            String password
    ) {
    }

    public record Mail(
            boolean enabled,
            String from
    ) {
    }
}
