package com.enterpriseone.erp.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/**
 * Emits high-visibility security warnings when running under the {@code prod} profile
 * with default placeholder credentials or signing keys.
 */
@Component
public class ProdConfigGuardrail implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ProdConfigGuardrail.class);

    private static final String DEFAULT_DEV_JWT_SECRET = "EnterpriseOneDevJwtSecretKey256BitMinimumLength2026!";
    private static final String DEFAULT_DOCKER_JWT_SECRET = "EnterpriseOneDockerProductionJwtSecretKeyOver256Bits2026!";

    private final Environment environment;
    private final AppProperties appProperties;

    public ProdConfigGuardrail(Environment environment, AppProperties appProperties) {
        this.environment = environment;
        this.appProperties = appProperties;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!environment.acceptsProfiles(Profiles.of("prod"))) {
            return;
        }
        String jwtSecret = appProperties.jwt() != null ? appProperties.jwt().secret() : null;
        if (DEFAULT_DEV_JWT_SECRET.equals(jwtSecret) || DEFAULT_DOCKER_JWT_SECRET.equals(jwtSecret)) {
            log.warn("SECURITY WARNING: Default placeholder JWT_SECRET is active in 'prod' profile. Override JWT_SECRET before exposing publicly.");
        }
        if (appProperties.security() != null
                && appProperties.security().bootstrapAdmin() != null
                && appProperties.security().bootstrapAdmin().enabled()
                && "Admin@12345".equals(appProperties.security().bootstrapAdmin().password())) {
            log.warn("SECURITY WARNING: Default BOOTSTRAP_ADMIN_PASSWORD is active in 'prod' profile. Change or disable bootstrap-admin after initial setup.");
        }
    }
}
