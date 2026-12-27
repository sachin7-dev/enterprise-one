package com.enterpriseone.erp.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.env.MockEnvironment;

@ExtendWith(OutputCaptureExtension.class)
class ProdConfigGuardrailTest {

    @Test
    void logsSecurityWarningsWhenProdUsesPlaceholderDefaults(CapturedOutput output) {
        MockEnvironment env = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        env.setActiveProfiles("prod");
        AppProperties props = new AppProperties(
                "EnterpriseOne ERP",
                "0.1.0",
                new AppProperties.Cors(List.of("http://localhost")),
                new AppProperties.Jwt("EnterpriseOneDevJwtSecretKey256BitMinimumLength2026!", 900000, 604800000, "enterpriseone-erp"),
                new AppProperties.Security(5, 15, new AppProperties.BootstrapAdmin(true, "admin", "admin@enterpriseone.local", "Admin@12345")),
                new AppProperties.Mail(false, "noreply@enterpriseone.local")
        );

        new ProdConfigGuardrail(env, props).run(new DefaultApplicationArguments());

        assertThat(output.getOut())
                .contains("Default placeholder JWT_SECRET is active in 'prod' profile")
                .contains("Default BOOTSTRAP_ADMIN_PASSWORD is active in 'prod' profile");
    }

    @Test
    void staysSilentInNonProdOrWhenCustomSecretsConfigured(CapturedOutput output) {
        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("dev");
        AppProperties defaultProps = new AppProperties(
                "EnterpriseOne ERP",
                "0.1.0",
                new AppProperties.Cors(List.of("http://localhost")),
                new AppProperties.Jwt("EnterpriseOneDevJwtSecretKey256BitMinimumLength2026!", 900000, 604800000, "enterpriseone-erp"),
                new AppProperties.Security(5, 15, new AppProperties.BootstrapAdmin(true, "admin", "admin@enterpriseone.local", "Admin@12345")),
                new AppProperties.Mail(false, "noreply@enterpriseone.local")
        );

        new ProdConfigGuardrail(devEnv, defaultProps).run(new DefaultApplicationArguments());

        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        AppProperties hardenedProps = new AppProperties(
                "EnterpriseOne ERP",
                "0.1.0",
                new AppProperties.Cors(List.of("https://erp.example.com")),
                new AppProperties.Jwt("CustomProductionSecretKeyThatIsMuchLongerThan32Bytes!", 900000, 604800000, "enterpriseone-erp"),
                new AppProperties.Security(5, 15, new AppProperties.BootstrapAdmin(false, "admin", "admin@enterpriseone.local", "")),
                new AppProperties.Mail(false, "noreply@enterpriseone.local")
        );

        new ProdConfigGuardrail(prodEnv, hardenedProps).run(new DefaultApplicationArguments());

        assertThat(output.getOut()).doesNotContain("SECURITY WARNING:");
    }
}
