package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.RoleRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.config.AppProperties;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds an initial {@code ROLE_ADMIN} account on fresh databases when enabled via properties.
 */
@Component
public class AdminBootstrapInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapInitializer.class);

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties appProperties;

    public AdminBootstrapInitializer(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.appProperties = appProperties;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AppProperties.Security sec = appProperties.security();
        if (sec == null || sec.bootstrapAdmin() == null || !sec.bootstrapAdmin().enabled()) {
            return;
        }
        AppProperties.BootstrapAdmin cfg = sec.bootstrapAdmin();
        if (cfg.password() == null || cfg.password().isBlank()) {
            return;
        }
        if (userRepository.countByRolesName(RoleName.ROLE_ADMIN) > 0) {
            return;
        }

        Role adminRole = roleRepository.findByName(RoleName.ROLE_ADMIN)
                .orElseThrow(() -> new IllegalStateException("System role ROLE_ADMIN must exist before bootstrap"));

        User admin = new User();
        admin.setUsername(cfg.username().trim());
        admin.setEmail(cfg.email().trim().toLowerCase());
        admin.setPasswordHash(passwordEncoder.encode(cfg.password()));
        admin.getRoles().add(adminRole);
        admin.setEnabled(true);
        admin.setAccountLocked(false);

        userRepository.save(admin);
        log.info("Bootstrapped initial administrator account '{}'.", admin.getUsername());
    }
}
