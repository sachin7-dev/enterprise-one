package com.enterpriseone.erp.common.health;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.config.AppProperties;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes platform readiness, runtime metadata, and live database connectivity verification.
 */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final AppProperties appProperties;
    private final Environment environment;
    private final DataSource dataSource;

    public HealthController(AppProperties appProperties, Environment environment, DataSource dataSource) {
        this.appProperties = appProperties;
        this.environment = environment;
        this.dataSource = dataSource;
    }

    @GetMapping
    public ApiResponse<HealthStatus> getHealth() {
        List<String> profiles = Arrays.asList(environment.getActiveProfiles());
        DatabaseHealth dbHealth = inspectDatabase();

        HealthStatus status = new HealthStatus(
                "UP".equals(dbHealth.status()) ? "UP" : "DEGRADED",
                appProperties.name(),
                appProperties.version(),
                System.getProperty("java.version"),
                profiles.isEmpty() ? List.of("default") : profiles,
                dbHealth,
                Instant.now()
        );
        return ApiResponse.ok("EnterpriseOne backend is operational", status);
    }

    private DatabaseHealth inspectDatabase() {
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData metaData = connection.getMetaData();
            boolean valid = connection.isValid(2);
            return new DatabaseHealth(
                    valid ? "UP" : "DOWN",
                    metaData.getDatabaseProductName(),
                    metaData.getDatabaseProductVersion()
            );
        } catch (SQLException ex) {
            return new DatabaseHealth("DOWN", "Unknown", ex.getMessage());
        }
    }

    public record DatabaseHealth(
            String status,
            String product,
            String version
    ) {
    }

    public record HealthStatus(
            String status,
            String service,
            String version,
            String javaVersion,
            List<String> activeProfiles,
            DatabaseHealth database,
            Instant checkedAt
    ) {
    }
}
