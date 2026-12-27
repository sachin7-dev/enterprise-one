package com.enterpriseone.erp.employee.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.dto.EmployeeRequest;
import com.enterpriseone.erp.employee.dto.EmployeeResponse;
import com.enterpriseone.erp.employee.dto.ResignEmployeeRequest;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.DesignationRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Core employee directory, auto-ID generation, profile updates, and resignation lifecycle service.
 */
@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final DesignationRepository designationRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            DepartmentRepository departmentRepository,
            DesignationRepository designationRepository,
            UserRepository userRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.designationRepository = designationRepository;
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PagedResponse<EmployeeResponse> search(
            String query,
            Long departmentId,
            EmploymentStatus status,
            Pageable pageable
    ) {
        Specification<Employee> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String like = "%" + query.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("firstName")), like),
                        cb.like(cb.lower(root.get("lastName")), like),
                        cb.like(cb.lower(root.get("employeeCode")), like),
                        cb.like(cb.lower(root.get("workEmail")), like)
                ));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("employmentStatus"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<EmployeeResponse> page = employeeRepository.findAll(spec, pageable).map(EmployeeResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getById(Long id) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", id));

        if (!SecurityUtils.hasAnyRole("ADMIN", "HR", "MANAGER", "FINANCE")) {
            Long currentUserId = SecurityUtils.getCurrentUserId();
            if (emp.getUser() == null || !emp.getUser().getId().equals(currentUserId)) {
                throw new BusinessException("You can only view your own employee profile", HttpStatus.FORBIDDEN);
            }
        }
        return EmployeeResponse.from(emp);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getMyProfile() {
        Long userId = SecurityUtils.getCurrentUserId();
        Employee emp = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile for user", userId));
        return EmployeeResponse.from(emp);
    }

    @Transactional(readOnly = true)
    public Employee resolveAuthorizedEmployee(Long requestedEmployeeId, String... privilegedRoles) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        if (requestedEmployeeId != null) {
            Employee emp = employeeRepository.findById(requestedEmployeeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Employee", requestedEmployeeId));
            if (!SecurityUtils.hasAnyRole(privilegedRoles)) {
                if (emp.getUser() == null || !emp.getUser().getId().equals(currentUserId)) {
                    throw new BusinessException("You are not authorized to access another employee's records", HttpStatus.FORBIDDEN);
                }
            }
            return emp;
        }
        return employeeRepository.findByUserId(currentUserId)
                .orElseThrow(() -> new BusinessException(
                        "No employee profile is linked to the signed-in user",
                        HttpStatus.BAD_REQUEST
                ));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public EmployeeResponse create(EmployeeRequest request) {
        String email = request.workEmail().trim().toLowerCase();
        if (employeeRepository.existsByWorkEmailIgnoreCase(email)) {
            throw new BusinessException("Work email is already assigned to another employee", HttpStatus.CONFLICT);
        }

        Employee emp = new Employee();
        emp.setEmployeeCode(generateNextEmployeeCode());
        applyFields(emp, email, request);

        Employee saved = employeeRepository.save(emp);
        publishAudit("CREATE_EMPLOYEE", saved.getId(), "Created employee " + saved.getEmployeeCode());
        return EmployeeResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public EmployeeResponse update(Long id, EmployeeRequest request) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", id));

        String email = request.workEmail().trim().toLowerCase();
        if (!emp.getWorkEmail().equalsIgnoreCase(email) && employeeRepository.existsByWorkEmailIgnoreCase(email)) {
            throw new BusinessException("Work email is already assigned to another employee", HttpStatus.CONFLICT);
        }

        applyFields(emp, email, request);
        Employee saved = employeeRepository.save(emp);
        publishAudit("UPDATE_EMPLOYEE", saved.getId(), "Updated employee " + saved.getEmployeeCode());
        return EmployeeResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public EmployeeResponse recordResignation(Long id, ResignEmployeeRequest request) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", id));

        if (request.resignationDate().isBefore(emp.getJoiningDate())) {
            throw new BusinessException("Resignation date cannot precede joining date", HttpStatus.BAD_REQUEST);
        }
        emp.setResignationDate(request.resignationDate());
        emp.setEmploymentStatus(EmploymentStatus.RESIGNED);

        Employee saved = employeeRepository.save(emp);
        publishAudit("RESIGN_EMPLOYEE", saved.getId(), "Recorded resignation for " + saved.getEmployeeCode());
        return EmployeeResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public void delete(Long id) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee", id));
        String code = emp.getEmployeeCode();
        employeeRepository.delete(emp);
        publishAudit("DELETE_EMPLOYEE", id, "Deleted employee " + code);
    }

    private void applyFields(Employee emp, String email, EmployeeRequest request) {
        Department department = departmentRepository.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        Designation designation = designationRepository.findById(request.designationId())
                .orElseThrow(() -> new ResourceNotFoundException("Designation", request.designationId()));

        if (request.userId() != null) {
            User user = userRepository.findById(request.userId())
                    .orElseThrow(() -> new ResourceNotFoundException("User", request.userId()));
            employeeRepository.findByUserId(user.getId()).ifPresent(existing -> {
                if (!existing.getId().equals(emp.getId())) {
                    throw new BusinessException("User account is already linked to another employee", HttpStatus.CONFLICT);
                }
            });
            emp.setUser(user);
        } else {
            emp.setUser(null);
        }

        emp.setDepartment(department);
        emp.setDesignation(designation);
        emp.setFirstName(request.firstName().trim());
        emp.setLastName(request.lastName().trim());
        emp.setWorkEmail(email);
        emp.setPhone(request.phone());
        emp.setAddress(request.address());
        emp.setDateOfBirth(request.dateOfBirth());
        emp.setJoiningDate(request.joiningDate());
        emp.setBaseSalary(request.baseSalary());
        if (request.employmentStatus() != null) {
            emp.setEmploymentStatus(request.employmentStatus());
        }
    }

    private String generateNextEmployeeCode() {
        String prefix = "EMP-" + Year.now().getValue() + "-";
        int nextSeq = employeeRepository.findTopByEmployeeCodeStartingWithOrderByEmployeeCodeDesc(prefix)
                .map(last -> {
                    String suffix = last.getEmployeeCode().substring(prefix.length());
                    return Integer.parseInt(suffix) + 1;
                })
                .orElse(1);
        return String.format("%s%04d", prefix, nextSeq);
    }

    private void publishAudit(String action, Long entityId, String details) {
        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                action,
                "EMPLOYEE",
                String.valueOf(entityId),
                details,
                null
        ));
    }
}
