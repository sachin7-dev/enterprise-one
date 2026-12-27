package com.enterpriseone.erp.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * Enables automatic population of JPA auditing timestamps on entities extending BaseEntity.
 */
@Configuration
@EnableJpaAuditing
public class JpaConfig {
}
