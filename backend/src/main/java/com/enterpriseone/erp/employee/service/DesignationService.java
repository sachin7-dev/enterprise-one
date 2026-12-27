package com.enterpriseone.erp.employee.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.dto.DesignationRequest;
import com.enterpriseone.erp.employee.dto.DesignationResponse;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.repository.DesignationRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages job designations and grades with cached read lookups.
 */
@Service
public class DesignationService {

    private final DesignationRepository designationRepository;
    private final ApplicationEventPublisher eventPublisher;

    public DesignationService(
            DesignationRepository designationRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.designationRepository = designationRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    @Cacheable(CacheNames.DESIGNATIONS)
    public List<DesignationResponse> listAll() {
        return designationRepository.findAllByOrderByGradeLevelAscTitleAsc().stream()
                .map(DesignationResponse::from)
                .toList();
    }

    @Transactional
    @CacheEvict(value = CacheNames.DESIGNATIONS, allEntries = true)
    public DesignationResponse create(DesignationRequest request) {
        String code = request.code().trim().toUpperCase();
        String title = request.title().trim();

        if (designationRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Designation code already exists", HttpStatus.CONFLICT);
        }
        if (designationRepository.existsByTitleIgnoreCase(title)) {
            throw new BusinessException("Designation title already exists", HttpStatus.CONFLICT);
        }

        Designation d = new Designation();
        d.setCode(code);
        d.setTitle(title);
        d.setGradeLevel(request.gradeLevel());
        d.setDescription(request.description());
        if (request.active() != null) {
            d.setActive(request.active());
        }
        Designation saved = designationRepository.save(d);
        publishAudit("CREATE_DESIGNATION", saved.getId(), "Created designation " + saved.getCode());
        return DesignationResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DESIGNATIONS, allEntries = true)
    public DesignationResponse update(Long id, DesignationRequest request) {
        Designation d = designationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Designation", id));

        String code = request.code().trim().toUpperCase();
        String title = request.title().trim();

        if (!d.getCode().equalsIgnoreCase(code) && designationRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Designation code already exists", HttpStatus.CONFLICT);
        }
        if (!d.getTitle().equalsIgnoreCase(title) && designationRepository.existsByTitleIgnoreCase(title)) {
            throw new BusinessException("Designation title already exists", HttpStatus.CONFLICT);
        }

        d.setCode(code);
        d.setTitle(title);
        d.setGradeLevel(request.gradeLevel());
        d.setDescription(request.description());
        if (request.active() != null) {
            d.setActive(request.active());
        }
        Designation saved = designationRepository.save(d);
        publishAudit("UPDATE_DESIGNATION", saved.getId(), "Updated designation " + saved.getCode());
        return DesignationResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DESIGNATIONS, allEntries = true)
    public void delete(Long id) {
        Designation d = designationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Designation", id));
        designationRepository.delete(d);
        publishAudit("DELETE_DESIGNATION", id, "Deleted designation " + d.getCode());
    }

    private void publishAudit(String action, Long entityId, String details) {
        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                action,
                "DESIGNATION",
                String.valueOf(entityId),
                details,
                null
        ));
    }
}
