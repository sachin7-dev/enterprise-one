package com.enterpriseone.erp.employee.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.dto.DepartmentRequest;
import com.enterpriseone.erp.employee.dto.DepartmentResponse;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages organizational departments with cached read lookups and audit tracking.
 */
@Service
public class DepartmentService {

    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final ApplicationEventPublisher eventPublisher;

    public DepartmentService(
            DepartmentRepository departmentRepository,
            EmployeeRepository employeeRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    @Cacheable(CacheNames.DEPARTMENTS)
    public List<DepartmentResponse> listAll() {
        return departmentRepository.findAllByOrderByNameAsc().stream()
                .map(DepartmentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public DepartmentResponse getById(Long id) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department", id));
        return DepartmentResponse.from(dept);
    }

    @Transactional
    @CacheEvict(value = {CacheNames.DEPARTMENTS, CacheNames.DASHBOARD_KPIS}, allEntries = true)
    public DepartmentResponse create(DepartmentRequest request) {
        String code = request.code().trim().toUpperCase();
        String name = request.name().trim();

        if (departmentRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Department code already exists", HttpStatus.CONFLICT);
        }
        if (departmentRepository.existsByNameIgnoreCase(name)) {
            throw new BusinessException("Department name already exists", HttpStatus.CONFLICT);
        }

        Department dept = new Department();
        applyFields(dept, code, name, request);
        Department saved = departmentRepository.save(dept);
        publishAudit("CREATE_DEPARTMENT", saved.getId(), "Created department " + saved.getCode());
        return DepartmentResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = {CacheNames.DEPARTMENTS, CacheNames.DASHBOARD_KPIS}, allEntries = true)
    public DepartmentResponse update(Long id, DepartmentRequest request) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department", id));

        String code = request.code().trim().toUpperCase();
        String name = request.name().trim();

        if (!dept.getCode().equalsIgnoreCase(code) && departmentRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Department code already exists", HttpStatus.CONFLICT);
        }
        if (!dept.getName().equalsIgnoreCase(name) && departmentRepository.existsByNameIgnoreCase(name)) {
            throw new BusinessException("Department name already exists", HttpStatus.CONFLICT);
        }

        applyFields(dept, code, name, request);
        Department saved = departmentRepository.save(dept);
        publishAudit("UPDATE_DEPARTMENT", saved.getId(), "Updated department " + saved.getCode());
        return DepartmentResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = {CacheNames.DEPARTMENTS, CacheNames.DASHBOARD_KPIS}, allEntries = true)
    public void delete(Long id) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department", id));
        departmentRepository.delete(dept);
        publishAudit("DELETE_DEPARTMENT", id, "Deleted department " + dept.getCode());
    }

    private void applyFields(Department dept, String code, String name, DepartmentRequest request) {
        dept.setCode(code);
        dept.setName(name);
        dept.setDescription(request.description());
        if (request.active() != null) {
            dept.setActive(request.active());
        }
        if (request.managerEmployeeId() != null) {
            Employee manager = employeeRepository.findById(request.managerEmployeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager employee", request.managerEmployeeId()));
            dept.setManager(manager);
        } else {
            dept.setManager(null);
        }
    }

    private void publishAudit(String action, Long entityId, String details) {
        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                action,
                "DEPARTMENT",
                String.valueOf(entityId),
                details,
                null
        ));
    }
}
