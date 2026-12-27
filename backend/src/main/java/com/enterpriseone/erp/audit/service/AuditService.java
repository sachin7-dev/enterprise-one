package com.enterpriseone.erp.audit.service;

import com.enterpriseone.erp.audit.dto.AuditLogResponse;
import com.enterpriseone.erp.audit.entity.AuditLog;
import com.enterpriseone.erp.audit.repository.AuditLogRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists and queries immutable security and domain audit records.
 */
@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public AuditLogResponse record(
            Long actorUserId,
            String actorUsername,
            String action,
            String entityType,
            String entityId,
            String details,
            String ipAddress
    ) {
        AuditLog entry = new AuditLog();
        if (actorUserId != null) {
            entry.setActorUser(userRepository.getReferenceById(actorUserId));
        }
        entry.setActorUsername(actorUsername);
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setDetails(details);
        entry.setIpAddress(ipAddress);

        return AuditLogResponse.from(auditLogRepository.save(entry));
    }

    @Transactional(readOnly = true)
    public PagedResponse<AuditLogResponse> findLogs(String entityType, Pageable pageable) {
        Page<AuditLog> page = (entityType != null && !entityType.isBlank())
                ? auditLogRepository.findByEntityTypeOrderByCreatedAtDesc(entityType.trim(), pageable)
                : auditLogRepository.findAll(pageable);

        return PaginationUtils.toPagedResponse(page.map(AuditLogResponse::from));
    }
}
