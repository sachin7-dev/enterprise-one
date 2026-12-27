package com.enterpriseone.erp.audit.dto;

import com.enterpriseone.erp.audit.entity.AuditLog;
import java.time.Instant;

/**
 * Read-only API representation of an immutable audit trail entry.
 */
public record AuditLogResponse(
        Long id,
        Long actorUserId,
        String actorUsername,
        String action,
        String entityType,
        String entityId,
        String details,
        String ipAddress,
        Instant createdAt
) {
    public static AuditLogResponse from(AuditLog log) {
        Long userId = log.getActorUser() != null ? log.getActorUser().getId() : null;
        return new AuditLogResponse(
                log.getId(),
                userId,
                log.getActorUsername(),
                log.getAction(),
                log.getEntityType(),
                log.getEntityId(),
                log.getDetails(),
                log.getIpAddress(),
                log.getCreatedAt()
        );
    }
}
