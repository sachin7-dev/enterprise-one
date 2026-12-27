package com.enterpriseone.erp.audit.event;

/**
 * Domain event published whenever a security-sensitive or business-critical action occurs.
 */
public record AuditEvent(
        Long actorUserId,
        String actorUsername,
        String action,
        String entityType,
        String entityId,
        String details,
        String ipAddress
) {
}
