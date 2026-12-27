package com.enterpriseone.erp.analytics;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.DesignationRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.payroll.entity.Payroll;
import com.enterpriseone.erp.payroll.entity.PayrollStatus;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AnalyticsControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private CacheManager cacheManager;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private DesignationRepository designationRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private AttendanceRepository attendanceRepository;
    @Autowired private PayrollRepository payrollRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private FinancialTransactionRepository financialTransactionRepository;

    @BeforeEach
    void clearAnalyticsCache() {
        Cache cache = cacheManager.getCache(CacheNames.DASHBOARD_KPIS);
        if (cache != null) {
            cache.clear();
        }
    }

    @Test
    @WithMockUser(roles = "EMPLOYEE")
    void employeeRoleIsForbiddenFromExecutiveAnalytics() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/dashboard"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void dashboardEndpointAggregatesLiveDatabaseKpisAndSeries() throws Exception {
        Department eng = new Department();
        eng.setCode("ENG-A");
        eng.setName("Engineering");
        eng = departmentRepository.save(eng);

        Designation dev = new Designation();
        dev.setCode("DEV-A");
        dev.setTitle("Developer");
        dev.setGradeLevel(2);
        dev = designationRepository.save(dev);

        Employee e1 = new Employee();
        e1.setEmployeeCode("EMP-AN-001");
        e1.setDepartment(eng);
        e1.setDesignation(dev);
        e1.setFirstName("Kiran");
        e1.setLastName("Patel");
        e1.setWorkEmail("kiran@enterpriseone.local");
        e1.setJoiningDate(LocalDate.of(2026, 1, 5));
        e1.setBaseSalary(new BigDecimal("6000.00"));
        e1.setEmploymentStatus(EmploymentStatus.ACTIVE);
        e1 = employeeRepository.save(e1);

        Employee e2 = new Employee();
        e2.setEmployeeCode("EMP-AN-002");
        e2.setDepartment(eng);
        e2.setDesignation(dev);
        e2.setFirstName("Neha");
        e2.setLastName("Verma");
        e2.setWorkEmail("neha@enterpriseone.local");
        e2.setJoiningDate(LocalDate.of(2026, 2, 1));
        e2.setBaseSalary(new BigDecimal("5000.00"));
        e2.setEmploymentStatus(EmploymentStatus.ACTIVE);
        e2 = employeeRepository.save(e2);

        LocalDate today = LocalDate.now();
        Attendance a1 = new Attendance();
        a1.setEmployee(e1);
        a1.setWorkDate(today);
        a1.setStatus(AttendanceStatus.PRESENT);
        attendanceRepository.save(a1);

        Attendance a2 = new Attendance();
        a2.setEmployee(e2);
        a2.setWorkDate(today);
        a2.setStatus(AttendanceStatus.ABSENT);
        attendanceRepository.save(a2);

        YearMonth ym = YearMonth.from(today);
        Payroll p = new Payroll();
        p.setEmployee(e1);
        p.setPayYear(ym.getYear());
        p.setPayMonth(ym.getMonthValue());
        p.setBasicSalary(new BigDecimal("6000.00"));
        p.setNetSalary(new BigDecimal("6200.00"));
        p.setStatus(PayrollStatus.PROCESSED);
        payrollRepository.save(p);

        Product prod = new Product();
        prod.setSku("SKU-AN-1");
        prod.setName("Router");
        prod.setCategory("Networking");
        prod.setUnitPrice(new BigDecimal("200.00"));
        prod.setStockQuantity(3);
        prod.setReorderLevel(5);
        productRepository.save(prod);

        Project proj = new Project();
        proj.setProjectCode("PRJ-AN-1");
        proj.setName("Cloud Upgrade");
        proj.setStartDate(today);
        proj.setStatus(ProjectStatus.IN_PROGRESS);
        projectRepository.save(proj);

        FinancialTransaction inc = new FinancialTransaction();
        inc.setEntryType(FinancialEntryType.INCOME);
        inc.setCategory("CLIENT_BILLING");
        inc.setAmount(new BigDecimal("15000.00"));
        inc.setTransactionDate(today);
        inc.setDescription("Retainer");
        financialTransactionRepository.save(inc);

        mockMvc.perform(get("/api/v1/analytics/dashboard").param("months", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.kpis.totalEmployees").value(2))
                .andExpect(jsonPath("$.data.kpis.activeEmployees").value(2))
                .andExpect(jsonPath("$.data.kpis.presentToday").value(1))
                .andExpect(jsonPath("$.data.kpis.absentToday").value(1))
                .andExpect(jsonPath("$.data.kpis.totalDepartments").value(1))
                .andExpect(jsonPath("$.data.kpis.monthlyPayrollExpense").value(6200.00))
                .andExpect(jsonPath("$.data.kpis.totalProducts").value(1))
                .andExpect(jsonPath("$.data.kpis.lowStockProducts").value(1))
                .andExpect(jsonPath("$.data.kpis.inventoryValuation").value(600.00))
                .andExpect(jsonPath("$.data.kpis.activeProjects").value(1))
                .andExpect(jsonPath("$.data.financialTrend.length()").value(3))
                .andExpect(jsonPath("$.data.departmentHeadcount[0].name").value("Engineering"))
                .andExpect(jsonPath("$.data.departmentHeadcount[0].count").value(2));
    }
}
