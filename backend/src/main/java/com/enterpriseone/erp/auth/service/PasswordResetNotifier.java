package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.auth.entity.User;
import java.time.Instant;

/**
 * Abstraction for delivering password reset tokens (logged in dev, SMTP email in Phase 5).
 */
public interface PasswordResetNotifier {

    void notifyResetToken(User user, String rawToken, Instant expiresAt);
}
