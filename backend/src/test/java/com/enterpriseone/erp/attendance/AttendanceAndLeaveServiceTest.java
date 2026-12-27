package com.enterpriseone.erp.attendance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.attendance.dto.ApplyLeaveRequest;
import com.enterpriseone.erp.attendance.dto.AttendanceResponse;
import com.enterpriseone.erp.attendance.dto.CheckInOutRequest;
import com.enterpriseone.erp.attendance.dto.LeaveResponse;
import com.enterpriseone.erp.attendance.dto.ReviewLeaveRequest;
import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.entity.LeaveRequest;
import com.enterpriseone.erp.attendance.entity.LeaveStatus;
import com.enterpriseone.erp.attendance.entity.LeaveType;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.attendance.repository.LeaveRequestRepository;
import com.enterpriseone.erp.attendance.service.AttendanceService;
import com.enterpriseone.erp.attendance.service.LeaveService;
import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.security.CustomUserDetails;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@ExtendWith(MockitoExtension.class)
class AttendanceAndLeaveServiceTest {

    @Mock private AttendanceRepository attendanceRepository;
    @Mock private LeaveRequestRepository leaveRequestRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private EmployeeService employeeService;
    @Mock private NotificationService notificationService;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks private AttendanceService attendanceService;
    @InjectMocks private LeaveService leaveService;

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    private Employee sampleEmployee(Long empId, Long userId, RoleName roleName) {
        Role role = new Role();
        role.setName(roleName);
        User user = new User();
        user.setId(userId);
        user.setUsername("emp" + userId);
        user.setEmail("emp" + userId + "@enterpriseone.local");
        user.setPasswordHash("pw");
        user.setRoles(Set.of(role));

        Employee emp = new Employee();
        emp.setId(empId);
        emp.setEmployeeCode("EMP-2026-00" + empId);
        emp.setFirstName("Priya");
        emp.setLastName("Nair");
        emp.setUser(user);
        return emp;
    }

    @Test
    void preventsDoubleCheckInRequiresPriorCheckInAndMarksShortShiftsHalfDay() {
        Employee emp = sampleEmployee(1L, 10L, RoleName.ROLE_EMPLOYEE);
        LocalDate today = LocalDate.now();
        when(employeeService.resolveAuthorizedEmployee(null, "ADMIN", "HR")).thenReturn(emp);

        Attendance alreadyCheckedIn = new Attendance();
        alreadyCheckedIn.setEmployee(emp);
        alreadyCheckedIn.setWorkDate(today);
        alreadyCheckedIn.setCheckInTime(Instant.now().minus(2, ChronoUnit.HOURS));
        when(attendanceRepository.findByEmployeeIdAndWorkDate(1L, today))
                .thenReturn(Optional.of(alreadyCheckedIn));

        assertThatThrownBy(() -> attendanceService.checkIn(new CheckInOutRequest(null, null)))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        when(attendanceRepository.save(any(Attendance.class))).thenAnswer(inv -> inv.getArgument(0));
        AttendanceResponse out = attendanceService.checkOut(new CheckInOutRequest(null, "Half day"));
        assertThat(out.status()).isEqualTo(AttendanceStatus.HALF_DAY);
        assertThat(out.workedHours()).isBetween(new java.math.BigDecimal("1.90"), new java.math.BigDecimal("2.10"));

        assertThat(AttendanceService.countWeekdays(YearMonth.of(2026, 6))).isEqualTo(22);
        assertThatThrownBy(() -> attendanceService.getMonthlySummary(1L, 2026, 13))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("between 1 and 12");
    }

    @Test
    void validatesLeaveOverlapSyncsApprovedAttendanceAndEnforcesCancelOwnership() {
        Employee emp = sampleEmployee(1L, 10L, RoleName.ROLE_EMPLOYEE);
        when(employeeService.resolveAuthorizedEmployee(null, "ADMIN", "HR")).thenReturn(emp);

        assertThatThrownBy(() -> leaveService.apply(new ApplyLeaveRequest(
                null, LeaveType.SICK, LocalDate.of(2026, 8, 5), LocalDate.of(2026, 8, 3), "Fever")))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("precede start date");

        when(leaveRequestRepository.findOverlappingActiveLeaves(1L, LocalDate.of(2026, 8, 1), LocalDate.of(2026, 8, 2)))
                .thenReturn(List.of(new LeaveRequest()));

        assertThatThrownBy(() -> leaveService.apply(new ApplyLeaveRequest(
                null, LeaveType.ANNUAL, LocalDate.of(2026, 8, 1), LocalDate.of(2026, 8, 2), "Trip")))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        // Approve 3-day leave creates 3 ON_LEAVE attendance records
        LeaveRequest pending = new LeaveRequest();
        pending.setId(44L);
        pending.setEmployee(emp);
        pending.setLeaveType(LeaveType.ANNUAL);
        pending.setStartDate(LocalDate.of(2026, 9, 1));
        pending.setEndDate(LocalDate.of(2026, 9, 3));
        pending.setTotalDays(3);
        pending.setStatus(LeaveStatus.PENDING);

        when(leaveRequestRepository.findById(44L)).thenReturn(Optional.of(pending));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(attendanceRepository.findByEmployeeIdAndWorkDate(eq(1L), any())).thenReturn(Optional.empty());

        LeaveResponse reviewed = leaveService.review(44L, new ReviewLeaveRequest(true, "Approved"));
        assertThat(reviewed.status()).isEqualTo(LeaveStatus.APPROVED);
        verify(attendanceRepository, times(3)).save(any(Attendance.class));
        verify(notificationService).notifyUser(eq(emp.getUser()), eq(NotificationCategory.LEAVE), any(), any(), eq(true));

        // Cannot re-review an already approved leave
        assertThatThrownBy(() -> leaveService.review(44L, new ReviewLeaveRequest(false, "Late")))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Only PENDING");

        // Another employee cannot cancel someone else's pending leave
        Employee stranger = sampleEmployee(2L, 99L, RoleName.ROLE_EMPLOYEE);
        pending.setStatus(LeaveStatus.PENDING);
        CustomUserDetails strangerDetails = new CustomUserDetails(stranger.getUser());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(strangerDetails, null, strangerDetails.getAuthorities()));

        assertThatThrownBy(() -> leaveService.cancel(44L))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
