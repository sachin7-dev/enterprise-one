package com.enterpriseone.erp.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Extracts authenticated user identity safely across JWT requests and test security contexts.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails userDetails) {
            return userDetails.getId();
        }
        return null;
    }

    public static String getCurrentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null ? auth.getName() : null;
    }

    public static boolean hasAnyRole(String... roleNames) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            return false;
        }
        for (String roleName : roleNames) {
            String target = roleName.startsWith("ROLE_") ? roleName : "ROLE_" + roleName;
            boolean match = auth.getAuthorities().stream()
                    .anyMatch(a -> target.equals(a.getAuthority()));
            if (match) {
                return true;
            }
        }
        return false;
    }
}
