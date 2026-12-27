package com.enterpriseone.erp.payroll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.payroll.dto.PayrollResponse;
import com.enterpriseone.erp.payroll.dto.ProcessPayrollRequest;
import com.enterpriseone.erp.payroll.entity.Payroll;
import com.enterpriseone.erp.payroll.entity.PayrollStatus;
import com.enterpriseone.erp.payroll.entity.SalaryComponent;
import com.enterpriseone.erp.payroll.entity.SalaryComponentType;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.payroll.repository.SalaryComponentRepository;
import com.enterpriseone.erp.payroll.service.PayrollService;
import com.enterpriseone.erp.security.CustomUserDetails;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@ExtendWith(MockitoExtension.class)
class PayrollServiceTest {

    @Mock private PayrollRepository payrollRepository;
    @Mock private SalaryComponentRepository salaryComponentRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private AttendanceRepository attendanceRepository;
    @Mock private UserRepository userRepository;
    @Mock private FinancialTransactionRepository financialTransactionRepository;
    @Mock private EmployeeService employeeService;
    @Mock private NotificationService notificationService;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private PayrollService payrollService;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private Employee sampleEmployee(Long id, User user) {
        Department dept = new Department();
        dept.setName("Engineering");
        Designation desig = new Designation();
        desig.setTitle("Senior Engineer");

        Employee emp = new Employee();
        emp.setId(id);
        emp.setEmployeeCode("EMP-2026-000" + id);
        emp.setFirstName("Arjun");
        emp.setLastName("Mehta");
        emp.setDepartment(dept);
        emp.setDesignation(desig);
        emp.setUser(user);
        emp.setBaseSalary(new BigDecimal("10000.00"));
        emp.setEmploymentStatus(EmploymentStatus.ACTIVE);
        return emp;
    }

    private User sampleUser(Long id, RoleName roleName) {
        Role role = new Role();
        role.setName(roleName);
        User user = new User();
        user.setId(id);
        user.setUsername("user" + id);
        user.setEmail("user" + id + "@enterpriseone.local");
        user.setPasswordHash("hash");
        user.setRoles(Set.of(role));
        return user;
    }

    @Test
    void processesPayrollWithAttendanceProrationComponentsExpenseAndNotification() {
        User empUser = sampleUser(10L, RoleName.ROLE_EMPLOYEE);
        Employee emp = sampleEmployee(1L, empUser);

        // June 2026 has 22 weekdays. 1 ABSENT + 2 HALF_DAY = 2.0 missed days -> 20/22 payable.
        // Effective basic = 10000 * 20 / 22 = 9090.91
        Attendance absent = new Attendance();
        absent.setStatus(AttendanceStatus.ABSENT);
        Attendance half1 = new Attendance();
        half1.setStatus(AttendanceStatus.HALF_DAY);
        Attendance half2 = new Attendance();
        half2.setStatus(AttendanceStatus.HALF_DAY);
        Attendance present = new Attendance();
        present.setStatus(AttendanceStatus.PRESENT);

        SalaryComponent hra = new SalaryComponent();
        hra.setComponentType(SalaryComponentType.ALLOWANCE);
        hra.setAmount(new BigDecimal("10.00"));
        hra.setPercentage(true);

        SalaryComponent insurance = new SalaryComponent();
        insurance.setComponentType(SalaryComponentType.DEDUCTION);
        insurance.setAmount(new BigDecimal("200.00"));
        insurance.setPercentage(false);

        SalaryComponent tax = new SalaryComponent();
        tax.setComponentType(SalaryComponentType.TAX);
        tax.setAmount(new BigDecimal("10.00"));
        tax.setPercentage(true);

        when(employeeRepository.findById(1L)).thenReturn(Optional.of(emp));
        when(payrollRepository.findByEmployeeIdAndPayYearAndPayMonth(1L, 2026, 6)).thenReturn(Optional.empty());
        when(attendanceRepository.findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(
                eq(1L), eq(LocalDate.of(2026, 6, 1)), eq(LocalDate.of(2026, 6, 30))))
                .thenReturn(List.of(absent, half1, half2, present));
        when(salaryComponentRepository.findByEmployeeIdAndActiveTrue(1L))
                .thenReturn(List.of(hra, insurance, tax));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> {
            Payroll p = inv.getArgument(0);
            p.setId(55L);
            return p;
        });

        List<PayrollResponse> results = payrollService.processPayroll(new ProcessPayrollRequest(1L, 2026, 6));

        assertThat(results).hasSize(1);
        PayrollResponse res = results.get(0);
        // Basic: 9090.91, HRA (10%): 909.09, Deductions: 200.00, Tax (10%): 909.09 => Net: 8890.91
        assertThat(res.workingDays()).isEqualTo(22);
        assertThat(res.presentDays()).isEqualTo(3);
        assertThat(res.basicSalary()).isEqualByComparingTo("9090.91");
        assertThat(res.totalAllowances()).isEqualByComparingTo("909.09");
        assertThat(res.totalDeductions()).isEqualByComparingTo("200.00");
        assertThat(res.taxAmount()).isEqualByComparingTo("909.09");
        assertThat(res.netSalary()).isEqualByComparingTo("8890.91");

        ArgumentCaptor<FinancialTransaction> txCaptor = ArgumentCaptor.forClass(FinancialTransaction.class);
        verify(financialTransactionRepository).save(txCaptor.capture());
        assertThat(txCaptor.getValue().getCategory()).isEqualTo("PAYROLL");
        assertThat(txCaptor.getValue().getAmount()).isEqualByComparingTo("8890.91");

        verify(notificationService).notifyUser(
                eq(empUser), eq(NotificationCategory.PAYROLL), any(), any(), eq(true));
    }

    @Test
    void rejectsDuplicatePayrollRunForSameEmployeeAndPeriod() {
        Employee emp = sampleEmployee(1L, null);
        when(employeeRepository.findById(1L)).thenReturn(Optional.of(emp));
        when(payrollRepository.findByEmployeeIdAndPayYearAndPayMonth(1L, 2026, 7))
                .thenReturn(Optional.of(new Payroll()));

        assertThatThrownBy(() -> payrollService.processPayroll(new ProcessPayrollRequest(1L, 2026, 7)))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void rejectsMarkPaidWhenAlreadyPaidAndBlocksUnauthorizedPayslipAccess() {
        User owner = sampleUser(10L, RoleName.ROLE_EMPLOYEE);
        User otherEmployee = sampleUser(20L, RoleName.ROLE_EMPLOYEE);
        Employee emp = sampleEmployee(1L, owner);

        Payroll payroll = new Payroll();
        payroll.setId(9L);
        payroll.setEmployee(emp);
        payroll.setStatus(PayrollStatus.PAID);

        when(payrollRepository.findById(9L)).thenReturn(Optional.of(payroll));

        assertThatThrownBy(() -> payrollService.markPaid(9L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("already marked PAID");

        CustomUserDetails otherPrincipal = new CustomUserDetails(otherEmployee);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(otherPrincipal, null, otherPrincipal.getAuthorities()));

        assertThatThrownBy(() -> payrollService.generatePayslipPdf(9L))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
