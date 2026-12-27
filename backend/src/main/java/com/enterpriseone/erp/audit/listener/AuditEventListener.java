package com.enterpriseone.erp.audit.listener;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.audit.service.AuditService;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Subscribes to domain {@link AuditEvent} publications and persists them via {@link AuditService}.
 */
@Component
public class AuditEventListener {

    private final AuditService auditService;

    public AuditEventListener(AuditService auditService) {
        this.auditService = auditService;
    }

    @EventListener
    public void onAuditEvent(AuditEvent event) {
        auditService.record(
                event.actorUserId(),
                event.actorUsername(),
                event.action(),
                event.entityType(),
                event.entityId(),
                event.details(),
                event.ipAddress()
        );
    }
}
