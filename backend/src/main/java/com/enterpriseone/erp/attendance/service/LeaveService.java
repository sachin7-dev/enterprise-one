package com.enterpriseone.erp.attendance.service;

import com.enterpriseone.erp.attendance.dto.ApplyLeaveRequest;
import com.enterpriseone.erp.attendance.dto.LeaveResponse;
import com.enterpriseone.erp.attendance.dto.ReviewLeaveRequest;
import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.entity.LeaveRequest;
import com.enterpriseone.erp.attendance.entity.LeaveStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.attendance.repository.LeaveRequestRepository;
import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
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
 * Handles leave applications, overlap checks, HR/Manager approvals, attendance synchronization, and notifications.
 */
@Service
public class LeaveService {

    private final LeaveRequestRepository leaveRequestRepository;
    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeService employeeService;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    public LeaveService(
            LeaveRequestRepository leaveRequestRepository,
            AttendanceRepository attendanceRepository,
            EmployeeRepository employeeRepository,
            EmployeeService employeeService,
            NotificationService notificationService,
            ApplicationEventPublisher eventPublisher
    ) {
        this.leaveRequestRepository = leaveRequestRepository;
        this.attendanceRepository = attendanceRepository;
        this.employeeRepository = employeeRepository;
        this.employeeService = employeeService;
        this.notificationService = notificationService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public LeaveResponse apply(ApplyLeaveRequest request) {
        if (request.endDate().isBefore(request.startDate())) {
            throw new BusinessException("Leave end date cannot precede start date", HttpStatus.BAD_REQUEST);
        }

        Employee employee = employeeService.resolveAuthorizedEmployee(request.employeeId(), "ADMIN", "HR");
        List<LeaveRequest> overlapping = leaveRequestRepository.findOverlappingActiveLeaves(
                employee.getId(), request.startDate(), request.endDate());
        if (!overlapping.isEmpty()) {
            throw new BusinessException("An overlapping pending or approved leave already exists", HttpStatus.CONFLICT);
        }

        int totalDays = (int) ChronoUnit.DAYS.between(request.startDate(), request.endDate()) + 1;

        LeaveRequest leave = new LeaveRequest();
        leave.setEmployee(employee);
        leave.setLeaveType(request.leaveType());
        leave.setStartDate(request.startDate());
        leave.setEndDate(request.endDate());
        leave.setTotalDays(totalDays);
        leave.setReason(request.reason().trim());
        leave.setStatus(LeaveStatus.PENDING);

        LeaveRequest saved = leaveRequestRepository.save(leave);

        notificationService.notifyRole(
                RoleName.ROLE_HR,
                NotificationCategory.LEAVE,
                "New Leave Request Submitted",
                employee.getFirstName() + " " + employee.getLastName() + " requested "
                        + totalDays + " day(s) of " + request.leaveType() + " leave ("
                        + request.startDate() + " to " + request.endDate() + ").",
                false
        );

        return LeaveResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public LeaveResponse review(Long leaveId, ReviewLeaveRequest request) {
        LeaveRequest leave = leaveRequestRepository.findById(leaveId)
                .orElseThrow(() -> new ResourceNotFoundException("LeaveRequest", leaveId));

        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessException("Only PENDING leave requests can be reviewed", HttpStatus.BAD_REQUEST);
        }

        Employee reviewer = SecurityUtils.getCurrentUserId() != null
                ? employeeRepository.findByUserId(SecurityUtils.getCurrentUserId()).orElse(null)
                : null;

        leave.setStatus(request.approved() ? LeaveStatus.APPROVED : LeaveStatus.REJECTED);
        leave.setApprovedBy(reviewer);
        leave.setReviewedAt(Instant.now());
        leave.setReviewerComment(request.reviewerComment());

        LeaveRequest saved = leaveRequestRepository.save(leave);

        if (request.approved()) {
            LocalDate date = saved.getStartDate();
            while (!date.isAfter(saved.getEndDate())) {
                Attendance att = attendanceRepository.findByEmployeeIdAndWorkDate(saved.getEmployee().getId(), date)
                        .orElseGet(Attendance::new);
                att.setEmployee(saved.getEmployee());
                att.setWorkDate(date);
                att.setStatus(AttendanceStatus.ON_LEAVE);
                att.setNotes("Approved " + saved.getLeaveType() + " leave");
                attendanceRepository.save(att);
                date = date.plusDays(1);
            }
        }

        if (saved.getEmployee().getUser() != null) {
            String decision = request.approved() ? "approved" : "rejected";
            notificationService.notifyUser(
                    saved.getEmployee().getUser(),
                    NotificationCategory.LEAVE,
                    "Leave Request " + (request.approved() ? "Approved" : "Rejected"),
                    "Your " + saved.getLeaveType() + " leave from " + saved.getStartDate()
                            + " to " + saved.getEndDate() + " was " + decision + ".",
                    true
            );
        }

        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                request.approved() ? "APPROVE_LEAVE" : "REJECT_LEAVE",
                "LEAVE",
                String.valueOf(saved.getId()),
                "Reviewed leave #" + saved.getId() + " -> " + saved.getStatus(),
                null
        ));

        return LeaveResponse.from(saved);
    }

    @Transactional
    public LeaveResponse cancel(Long leaveId) {
        LeaveRequest leave = leaveRequestRepository.findById(leaveId)
                .orElseThrow(() -> new ResourceNotFoundException("LeaveRequest", leaveId));

        if (!SecurityUtils.hasAnyRole("ADMIN", "HR")) {
            Long currentUserId = SecurityUtils.getCurrentUserId();
            if (leave.getEmployee().getUser() == null
                    || !leave.getEmployee().getUser().getId().equals(currentUserId)) {
                throw new BusinessException("You can only cancel your own leave requests", HttpStatus.FORBIDDEN);
            }
        }
        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessException("Only PENDING leave requests can be cancelled", HttpStatus.BAD_REQUEST);
        }

        leave.setStatus(LeaveStatus.CANCELLED);
        return LeaveResponse.from(leaveRequestRepository.save(leave));
    }

    @Transactional(readOnly = true)
    public PagedResponse<LeaveResponse> search(Long employeeId, LeaveStatus status, Pageable pageable) {
        Long scopedEmployeeId = employeeId;
        if (!SecurityUtils.hasAnyRole("ADMIN", "HR", "MANAGER")) {
            scopedEmployeeId = employeeService.resolveAuthorizedEmployee(null).getId();
        }

        Long finalEmployeeId = scopedEmployeeId;
        Specification<LeaveRequest> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (finalEmployeeId != null) {
                predicates.add(cb.equal(root.get("employee").get("id"), finalEmployeeId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<LeaveResponse> page = leaveRequestRepository.findAll(spec, pageable).map(LeaveResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }
}
