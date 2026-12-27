package com.enterpriseone.erp.analytics.service;

import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.CategoryCountPoint;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.KpiSummary;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.MonthlyFinancialPoint;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.config.CacheNames;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Aggregates real-time enterprise KPIs and multi-month time series for the executive dashboard.
 */
@Service
public class AnalyticsService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final PayrollRepository payrollRepository;
    private final ProductRepository productRepository;
    private final ProjectRepository projectRepository;
    private final FinancialTransactionRepository financialTransactionRepository;

    public AnalyticsService(
            EmployeeRepository employeeRepository,
            DepartmentRepository departmentRepository,
            AttendanceRepository attendanceRepository,
            PayrollRepository payrollRepository,
            ProductRepository productRepository,
            ProjectRepository projectRepository,
            FinancialTransactionRepository financialTransactionRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.attendanceRepository = attendanceRepository;
        this.payrollRepository = payrollRepository;
        this.productRepository = productRepository;
        this.projectRepository = projectRepository;
        this.financialTransactionRepository = financialTransactionRepository;
    }

    @Transactional(readOnly = true)
    @Cacheable(value = CacheNames.DASHBOARD_KPIS, key = "#months")
    public DashboardAnalyticsResponse getDashboardAnalytics(int months) {
        int safeMonths = Math.max(1, Math.min(months, 12));
        LocalDate today = LocalDate.now();
        YearMonth currentMonth = YearMonth.from(today);

        long totalEmployees = employeeRepository.count();
        long activeEmployees = employeeRepository.countByEmploymentStatus(EmploymentStatus.ACTIVE);
        long presentToday = attendanceRepository.countByWorkDateAndStatus(today, AttendanceStatus.PRESENT)
                + attendanceRepository.countByWorkDateAndStatus(today, AttendanceStatus.HALF_DAY);
        long absentToday = attendanceRepository.countByWorkDateAndStatus(today, AttendanceStatus.ABSENT);
        long onLeaveToday = attendanceRepository.countByWorkDateAndStatus(today, AttendanceStatus.ON_LEAVE);
        long totalDepartments = departmentRepository.countByActiveTrue();

        BigDecimal currentPayroll = payrollRepository.sumNetSalaryByPeriod(
                currentMonth.getYear(), currentMonth.getMonthValue());

        long totalProducts = productRepository.countByActiveTrue();
        long lowStockProducts = productRepository.countLowStockProducts();
        long totalStockUnits = productRepository.sumActiveStockUnits();
        BigDecimal inventoryValuation = productRepository.sumInventoryValuation();
        long activeProjects = projectRepository.countByStatus(ProjectStatus.IN_PROGRESS)
                + projectRepository.countByStatus(ProjectStatus.PLANNED);

        KpiSummary kpis = new KpiSummary(
                totalEmployees,
                activeEmployees,
                presentToday,
                absentToday,
                onLeaveToday,
                totalDepartments,
                currentPayroll,
                totalProducts,
                lowStockProducts,
                totalStockUnits,
                inventoryValuation,
                activeProjects
        );

        List<MonthlyFinancialPoint> trend = new ArrayList<>();
        for (int offset = safeMonths - 1; offset >= 0; offset--) {
            YearMonth ym = currentMonth.minusMonths(offset);
            LocalDate start = ym.atDay(1);
            LocalDate end = ym.atEndOfMonth();
            BigDecimal income = financialTransactionRepository.sumByTypeAndPeriod(
                    FinancialEntryType.INCOME, start, end);
            BigDecimal expenses = financialTransactionRepository.sumByTypeAndPeriod(
                    FinancialEntryType.EXPENSE, start, end);
            BigDecimal payroll = payrollRepository.sumNetSalaryByPeriod(ym.getYear(), ym.getMonthValue());
            trend.add(new MonthlyFinancialPoint(ym.toString(), income, expenses, payroll));
        }

        List<CategoryCountPoint> deptBreakdown = employeeRepository.countActiveEmployeesByDepartment().stream()
                .map(row -> new CategoryCountPoint(String.valueOf(row[0]), ((Number) row[1]).longValue()))
                .toList();

        List<CategoryCountPoint> projectBreakdown = projectRepository.countProjectsByStatus().stream()
                .map(row -> new CategoryCountPoint(String.valueOf(row[0]), ((Number) row[1]).longValue()))
                .toList();

        return new DashboardAnalyticsResponse(
                kpis,
                trend,
                deptBreakdown,
                projectBreakdown,
                Instant.now()
        );
    }
}
