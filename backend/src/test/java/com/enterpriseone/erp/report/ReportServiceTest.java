package com.enterpriseone.erp.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.report.dto.ReportExportFormat;
import com.enterpriseone.erp.report.dto.ReportType;
import com.enterpriseone.erp.report.service.ReportService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    @Mock private EmployeeRepository employeeRepository;
    @Mock private AttendanceRepository attendanceRepository;
    @Mock private PayrollRepository payrollRepository;
    @Mock private ProductRepository productRepository;
    @Mock private FinancialTransactionRepository financialTransactionRepository;

    @InjectMocks
    private ReportService reportService;

    @Test
    void rejectsInvalidDateRangeAndMonthFilters() {
        assertThatThrownBy(() -> reportService.generateReport(
                ReportType.FINANCE,
                LocalDate.of(2026, 7, 10),
                LocalDate.of(2026, 7, 1),
                null,
                null
        ))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("End date cannot precede start date");

        assertThatThrownBy(() -> reportService.generateReport(ReportType.PAYROLL, null, null, 2026, 13))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("between 1 and 12");
    }

    @Test
    void rendersValidPdfAndExcelExportsFromLiveEntities() {
        Department dept = new Department();
        dept.setName("Operations");
        Designation desig = new Designation();
        desig.setTitle("Lead");

        Employee emp = new Employee();
        emp.setEmployeeCode("EMP-2026-0001");
        emp.setFirstName("Sam");
        emp.setLastName("Lee");
        emp.setWorkEmail("sam.lee@enterpriseone.local");
        emp.setDepartment(dept);
        emp.setDesignation(desig);
        emp.setJoiningDate(LocalDate.of(2026, 1, 2));
        emp.setBaseSalary(new BigDecimal("7200.00"));
        emp.setEmploymentStatus(EmploymentStatus.ACTIVE);

        when(employeeRepository.findAll(any(Sort.class))).thenReturn(List.of(emp));

        byte[] pdf = reportService.exportReport(ReportType.EMPLOYEES, ReportExportFormat.PDF, null, null, null, null);
        assertThat(new String(pdf, 0, 4)).isEqualTo("%PDF");

        Product product = new Product();
        product.setSku("SKU-001");
        product.setName("Barcode Scanner");
        product.setCategory("Hardware");
        product.setUnitPrice(new BigDecimal("140.00"));
        product.setStockQuantity(2);
        product.setReorderLevel(5);
        when(productRepository.findAll(any(Sort.class))).thenReturn(List.of(product));

        var invReport = reportService.generateReport(ReportType.INVENTORY, null, null, null, null);
        assertThat(invReport.rows()).hasSize(1);
        assertThat(invReport.rows().get(0)).contains("LOW_STOCK");

        byte[] xlsx = reportService.exportReport(ReportType.INVENTORY, ReportExportFormat.XLSX, null, null, null, null);
        assertThat(xlsx.length).isGreaterThan(100);
        assertThat((char) xlsx[0]).isEqualTo('P');
        assertThat((char) xlsx[1]).isEqualTo('K');
    }
}
