package com.enterpriseone.erp.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse;
import com.enterpriseone.erp.analytics.service.AnalyticsService;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AnalyticsServiceTest {

    @Mock private EmployeeRepository employeeRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private AttendanceRepository attendanceRepository;
    @Mock private PayrollRepository payrollRepository;
    @Mock private ProductRepository productRepository;
    @Mock private ProjectRepository projectRepository;
    @Mock private FinancialTransactionRepository financialTransactionRepository;

    @InjectMocks
    private AnalyticsService analyticsService;

    @Test
    void clampsMonthsAndMapsAggregationsCleanly() {
        when(employeeRepository.count()).thenReturn(20L);
        when(employeeRepository.countByEmploymentStatus(EmploymentStatus.ACTIVE)).thenReturn(18L);
        when(attendanceRepository.countByWorkDateAndStatus(any(), eq(AttendanceStatus.PRESENT))).thenReturn(12L);
        when(attendanceRepository.countByWorkDateAndStatus(any(), eq(AttendanceStatus.HALF_DAY))).thenReturn(2L);
        when(attendanceRepository.countByWorkDateAndStatus(any(), eq(AttendanceStatus.ABSENT))).thenReturn(3L);
        when(attendanceRepository.countByWorkDateAndStatus(any(), eq(AttendanceStatus.ON_LEAVE))).thenReturn(1L);
        when(departmentRepository.countByActiveTrue()).thenReturn(4L);
        when(payrollRepository.sumNetSalaryByPeriod(anyInt(), anyInt())).thenReturn(new BigDecimal("42000.00"));
        when(productRepository.countByActiveTrue()).thenReturn(15L);
        when(productRepository.countLowStockProducts()).thenReturn(2L);
        when(productRepository.sumActiveStockUnits()).thenReturn(300L);
        when(productRepository.sumInventoryValuation()).thenReturn(new BigDecimal("19500.00"));
        when(projectRepository.countByStatus(ProjectStatus.IN_PROGRESS)).thenReturn(3L);
        when(projectRepository.countByStatus(ProjectStatus.PLANNED)).thenReturn(1L);
        when(financialTransactionRepository.sumByTypeAndPeriod(eq(FinancialEntryType.INCOME), any(), any()))
                .thenReturn(new BigDecimal("60000.00"));
        when(financialTransactionRepository.sumByTypeAndPeriod(eq(FinancialEntryType.EXPENSE), any(), any()))
                .thenReturn(new BigDecimal("25000.00"));
        when(employeeRepository.countActiveEmployeesByDepartment())
                .thenReturn(List.<Object[]>of(new Object[]{"Engineering", 10L}));
        when(projectRepository.countProjectsByStatus())
                .thenReturn(List.<Object[]>of(new Object[]{ProjectStatus.IN_PROGRESS, 3L}));

        DashboardAnalyticsResponse clampedHigh = analyticsService.getDashboardAnalytics(99);
        assertThat(clampedHigh.financialTrend()).hasSize(12);
        assertThat(clampedHigh.kpis().presentToday()).isEqualTo(14);
        assertThat(clampedHigh.kpis().activeProjects()).isEqualTo(4);
        assertThat(clampedHigh.departmentHeadcount().get(0).name()).isEqualTo("Engineering");

        DashboardAnalyticsResponse clampedLow = analyticsService.getDashboardAnalytics(-5);
        assertThat(clampedLow.financialTrend()).hasSize(1);
    }
}
