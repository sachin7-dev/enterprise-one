package com.enterpriseone.erp.attendance.service;

import com.enterpriseone.erp.attendance.dto.AttendanceResponse;
import com.enterpriseone.erp.attendance.dto.CheckInOutRequest;
import com.enterpriseone.erp.attendance.dto.ManualAttendanceRequest;
import com.enterpriseone.erp.attendance.dto.MonthlyAttendanceSummaryResponse;
import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles daily check-in/check-out, manual HR corrections, and monthly attendance calculations.
 */
@Service
public class AttendanceService {

    private static final BigDecimal HALF_DAY_THRESHOLD_HOURS = new BigDecimal("4.00");

    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeService employeeService;

    public AttendanceService(
            AttendanceRepository attendanceRepository,
            EmployeeRepository employeeRepository,
            EmployeeService employeeService
    ) {
        this.attendanceRepository = attendanceRepository;
        this.employeeRepository = employeeRepository;
        this.employeeService = employeeService;
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public AttendanceResponse checkIn(CheckInOutRequest request) {
        Long requestedId = request != null ? request.employeeId() : null;
        Employee employee = employeeService.resolveAuthorizedEmployee(requestedId, "ADMIN", "HR");
        LocalDate today = LocalDate.now();

        attendanceRepository.findByEmployeeIdAndWorkDate(employee.getId(), today).ifPresent(existing -> {
            if (existing.getCheckInTime() != null) {
                throw new BusinessException("Employee has already checked in for " + today, HttpStatus.CONFLICT);
            }
        });

        Attendance attendance = attendanceRepository.findByEmployeeIdAndWorkDate(employee.getId(), today)
                .orElseGet(Attendance::new);
        attendance.setEmployee(employee);
        attendance.setWorkDate(today);
        attendance.setCheckInTime(Instant.now());
        attendance.setStatus(AttendanceStatus.PRESENT);
        if (request != null && request.notes() != null) {
            attendance.setNotes(request.notes());
        }

        return AttendanceResponse.from(attendanceRepository.save(attendance));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public AttendanceResponse checkOut(CheckInOutRequest request) {
        Long requestedId = request != null ? request.employeeId() : null;
        Employee employee = employeeService.resolveAuthorizedEmployee(requestedId, "ADMIN", "HR");
        LocalDate today = LocalDate.now();

        Attendance attendance = attendanceRepository.findByEmployeeIdAndWorkDate(employee.getId(), today)
                .orElseThrow(() -> new BusinessException("No check-in record found for today", HttpStatus.BAD_REQUEST));

        if (attendance.getCheckInTime() == null) {
            throw new BusinessException("Check-in must be recorded before check-out", HttpStatus.BAD_REQUEST);
        }
        if (attendance.getCheckOutTime() != null) {
            throw new BusinessException("Employee has already checked out for " + today, HttpStatus.CONFLICT);
        }

        Instant now = Instant.now();
        attendance.setCheckOutTime(now);
        long minutes = Math.max(0, Duration.between(attendance.getCheckInTime(), now).toMinutes());
        BigDecimal hours = BigDecimal.valueOf(minutes)
                .divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP);
        attendance.setWorkedHours(hours);
        attendance.setStatus(hours.compareTo(HALF_DAY_THRESHOLD_HOURS) < 0
                ? AttendanceStatus.HALF_DAY
                : AttendanceStatus.PRESENT);
        if (request != null && request.notes() != null && !request.notes().isBlank()) {
            attendance.setNotes(request.notes());
        }

        return AttendanceResponse.from(attendanceRepository.save(attendance));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public AttendanceResponse recordManual(ManualAttendanceRequest request) {
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee", request.employeeId()));

        Attendance attendance = attendanceRepository.findByEmployeeIdAndWorkDate(employee.getId(), request.workDate())
                .orElseGet(Attendance::new);
        attendance.setEmployee(employee);
        attendance.setWorkDate(request.workDate());
        attendance.setStatus(request.status());
        attendance.setWorkedHours(request.workedHours() != null ? request.workedHours() : BigDecimal.ZERO);
        attendance.setNotes(request.notes());

        return AttendanceResponse.from(attendanceRepository.save(attendance));
    }

    @Transactional(readOnly = true)
    public PagedResponse<AttendanceResponse> search(
            Long employeeId,
            LocalDate startDate,
            LocalDate endDate,
            AttendanceStatus status,
            Pageable pageable
    ) {
        Long scopedEmployeeId = employeeId;
        if (!SecurityUtils.hasAnyRole("ADMIN", "HR", "MANAGER")) {
            Employee own = employeeService.resolveAuthorizedEmployee(null);
            scopedEmployeeId = own.getId();
        }

        Long finalEmployeeId = scopedEmployeeId;
        Specification<Attendance> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (finalEmployeeId != null) {
                predicates.add(cb.equal(root.get("employee").get("id"), finalEmployeeId));
            }
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("workDate"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("workDate"), endDate));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<AttendanceResponse> page = attendanceRepository.findAll(spec, pageable).map(AttendanceResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public MonthlyAttendanceSummaryResponse getMonthlySummary(Long employeeId, int year, int month) {
        if (month < 1 || month > 12) {
            throw new BusinessException("Month must be between 1 and 12", HttpStatus.BAD_REQUEST);
        }
        Employee employee = employeeService.resolveAuthorizedEmployee(employeeId, "ADMIN", "HR", "MANAGER", "FINANCE");

        YearMonth ym = YearMonth.of(year, month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Attendance> records = attendanceRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(employee.getId(), start, end);

        long present = records.stream().filter(a -> a.getStatus() == AttendanceStatus.PRESENT).count();
        long half = records.stream().filter(a -> a.getStatus() == AttendanceStatus.HALF_DAY).count();
        long absent = records.stream().filter(a -> a.getStatus() == AttendanceStatus.ABSENT).count();
        long leave = records.stream().filter(a -> a.getStatus() == AttendanceStatus.ON_LEAVE).count();
        long holiday = records.stream().filter(a -> a.getStatus() == AttendanceStatus.HOLIDAY).count();
        BigDecimal totalHours = records.stream()
                .map(Attendance::getWorkedHours)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new MonthlyAttendanceSummaryResponse(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFirstName() + " " + employee.getLastName(),
                year,
                month,
                countWeekdays(ym),
                present,
                half,
                absent,
                leave,
                holiday,
                totalHours
        );
    }

    public static int countWeekdays(YearMonth yearMonth) {
        int workingDays = 0;
        for (int day = 1; day <= yearMonth.lengthOfMonth(); day++) {
            DayOfWeek dow = yearMonth.atDay(day).getDayOfWeek();
            if (dow != DayOfWeek.SATURDAY && dow != DayOfWeek.SUNDAY) {
                workingDays++;
            }
        }
        return workingDays;
    }
}
