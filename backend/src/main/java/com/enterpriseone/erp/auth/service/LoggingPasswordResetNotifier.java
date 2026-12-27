package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.notification.service.NotificationService;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Dispatches password reset instructions via log + optional SMTP email.
 */
@Component
public class LoggingPasswordResetNotifier implements PasswordResetNotifier {

    private static final Logger log = LoggerFactory.getLogger(LoggingPasswordResetNotifier.class);

    private final NotificationService notificationService;

    public LoggingPasswordResetNotifier(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Override
    public void notifyResetToken(User user, String rawToken, Instant expiresAt) {
        log.info("Issued password reset token for user '{}' (expires at {}).", user.getUsername(), expiresAt);
        notificationService.dispatchEmailAsync(
                user.getEmail(),
                "Password Reset Request",
                "Use the following single-use reset token before " + expiresAt + ": " + rawToken
        );
    }
}

