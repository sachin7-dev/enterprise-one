package com.enterpriseone.erp.payroll.service;

import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.attendance.service.AttendanceService;
import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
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
import com.enterpriseone.erp.security.SecurityUtils;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import jakarta.persistence.criteria.Predicate;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Month;
import java.time.YearMonth;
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
 * Processes monthly payroll runs, integrates attendance and salary components,
 * posts payroll expense entries, and generates downloadable PDF payslips.
 */
@Service
public class PayrollService {

    private final PayrollRepository payrollRepository;
    private final SalaryComponentRepository salaryComponentRepository;
    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;
    private final UserRepository userRepository;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final EmployeeService employeeService;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    public PayrollService(
            PayrollRepository payrollRepository,
            SalaryComponentRepository salaryComponentRepository,
            EmployeeRepository employeeRepository,
            AttendanceRepository attendanceRepository,
            UserRepository userRepository,
            FinancialTransactionRepository financialTransactionRepository,
            EmployeeService employeeService,
            NotificationService notificationService,
            ApplicationEventPublisher eventPublisher
    ) {
        this.payrollRepository = payrollRepository;
        this.salaryComponentRepository = salaryComponentRepository;
        this.employeeRepository = employeeRepository;
        this.attendanceRepository = attendanceRepository;
        this.userRepository = userRepository;
        this.financialTransactionRepository = financialTransactionRepository;
        this.employeeService = employeeService;
        this.notificationService = notificationService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public List<PayrollResponse> processPayroll(ProcessPayrollRequest request) {
        YearMonth ym = YearMonth.of(request.payYear(), request.payMonth());
        int workingDays = AttendanceService.countWeekdays(ym);
        User processor = SecurityUtils.getCurrentUserId() != null
                ? userRepository.findById(SecurityUtils.getCurrentUserId()).orElse(null)
                : null;

        List<Employee> targets;
        boolean singleEmployee = request.employeeId() != null;
        if (singleEmployee) {
            Employee emp = employeeRepository.findById(request.employeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Employee", request.employeeId()));
            if (payrollRepository.findByEmployeeIdAndPayYearAndPayMonth(
                    emp.getId(), request.payYear(), request.payMonth()).isPresent()) {
                throw new BusinessException(
                        "Payroll already processed for employee " + emp.getEmployeeCode() + " in " + ym,
                        HttpStatus.CONFLICT
                );
            }
            targets = List.of(emp);
        } else {
            targets = employeeRepository.findByEmploymentStatus(EmploymentStatus.ACTIVE);
        }

        List<PayrollResponse> processed = new ArrayList<>();
        for (Employee emp : targets) {
            if (!singleEmployee && payrollRepository.findByEmployeeIdAndPayYearAndPayMonth(
                    emp.getId(), request.payYear(), request.payMonth()).isPresent()) {
                continue;
            }
            processed.add(PayrollResponse.from(runEmployeePayroll(emp, ym, workingDays, processor)));
        }

        if (processed.isEmpty() && !singleEmployee) {
            throw new BusinessException("No eligible unprocessed active employees found for " + ym, HttpStatus.BAD_REQUEST);
        }

        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                "PROCESS_PAYROLL",
                "PAYROLL",
                ym.toString(),
                "Processed payroll for " + processed.size() + " employee(s) for " + ym,
                null
        ));

        return processed;
    }

    @Transactional
    public PayrollResponse markPaid(Long payrollId) {
        Payroll payroll = payrollRepository.findById(payrollId)
                .orElseThrow(() -> new ResourceNotFoundException("Payroll", payrollId));

        if (payroll.getStatus() == PayrollStatus.PAID) {
            throw new BusinessException("Payroll record is already marked PAID", HttpStatus.BAD_REQUEST);
        }
        payroll.setStatus(PayrollStatus.PAID);
        Payroll saved = payrollRepository.save(payroll);

        if (saved.getEmployee().getUser() != null) {
            notificationService.notifyUser(
                    saved.getEmployee().getUser(),
                    NotificationCategory.PAYROLL,
                    "Salary Paid",
                    "Your salary for " + Month.of(saved.getPayMonth()) + " " + saved.getPayYear()
                            + " (Net: " + saved.getNetSalary() + ") has been disbursed.",
                    true
            );
        }
        return PayrollResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<PayrollResponse> search(
            Long employeeId,
            Integer payYear,
            Integer payMonth,
            PayrollStatus status,
            Pageable pageable
    ) {
        Long scopedEmployeeId = employeeId;
        if (!SecurityUtils.hasAnyRole("ADMIN", "HR", "FINANCE")) {
            scopedEmployeeId = employeeService.resolveAuthorizedEmployee(null).getId();
        }

        Long finalEmpId = scopedEmployeeId;
        Specification<Payroll> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (finalEmpId != null) {
                predicates.add(cb.equal(root.get("employee").get("id"), finalEmpId));
            }
            if (payYear != null) {
                predicates.add(cb.equal(root.get("payYear"), payYear));
            }
            if (payMonth != null) {
                predicates.add(cb.equal(root.get("payMonth"), payMonth));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<PayrollResponse> page = payrollRepository.findAll(spec, pageable).map(PayrollResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public byte[] generatePayslipPdf(Long payrollId) {
        Payroll payroll = payrollRepository.findById(payrollId)
                .orElseThrow(() -> new ResourceNotFoundException("Payroll", payrollId));

        if (!SecurityUtils.hasAnyRole("ADMIN", "HR", "FINANCE")) {
            Long currentUserId = SecurityUtils.getCurrentUserId();
            if (payroll.getEmployee().getUser() == null
                    || !payroll.getEmployee().getUser().getId().equals(currentUserId)) {
                throw new BusinessException("You can only download your own payslips", HttpStatus.FORBIDDEN);
            }
        }

        return renderPayslipPdf(payroll);
    }

    private Payroll runEmployeePayroll(Employee emp, YearMonth ym, int workingDays, User processor) {
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();
        List<Attendance> attendanceRecords = attendanceRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(emp.getId(), start, end);

        long presentAndLeaveCount = attendanceRecords.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.PRESENT
                        || a.getStatus() == AttendanceStatus.ON_LEAVE
                        || a.getStatus() == AttendanceStatus.HOLIDAY)
                .count();
        long halfDayCount = attendanceRecords.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.HALF_DAY)
                .count();
        long absentCount = attendanceRecords.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.ABSENT)
                .count();

        BigDecimal base = emp.getBaseSalary();
        BigDecimal effectiveBasic = base;
        if (workingDays > 0 && (absentCount > 0 || halfDayCount > 0)) {
            BigDecimal missedDays = BigDecimal.valueOf(absentCount)
                    .add(BigDecimal.valueOf(halfDayCount).multiply(new BigDecimal("0.5")));
            BigDecimal payableDays = BigDecimal.valueOf(workingDays).subtract(missedDays).max(BigDecimal.ZERO);
            effectiveBasic = base.multiply(payableDays)
                    .divide(BigDecimal.valueOf(workingDays), 2, RoundingMode.HALF_UP);
        }

        List<SalaryComponent> components = salaryComponentRepository.findByEmployeeIdAndActiveTrue(emp.getId());
        BigDecimal allowances = BigDecimal.ZERO;
        BigDecimal deductions = BigDecimal.ZERO;
        BigDecimal tax = BigDecimal.ZERO;

        for (SalaryComponent sc : components) {
            BigDecimal value = sc.isPercentage()
                    ? effectiveBasic.multiply(sc.getAmount()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP)
                    : sc.getAmount().setScale(2, RoundingMode.HALF_UP);

            if (sc.getComponentType() == SalaryComponentType.ALLOWANCE) {
                allowances = allowances.add(value);
            } else if (sc.getComponentType() == SalaryComponentType.DEDUCTION) {
                deductions = deductions.add(value);
            } else if (sc.getComponentType() == SalaryComponentType.TAX) {
                tax = tax.add(value);
            }
        }

        BigDecimal net = effectiveBasic.add(allowances).subtract(deductions).subtract(tax).max(BigDecimal.ZERO);

        Payroll payroll = new Payroll();
        payroll.setEmployee(emp);
        payroll.setPayYear(ym.getYear());
        payroll.setPayMonth(ym.getMonthValue());
        payroll.setWorkingDays(workingDays);
        payroll.setPresentDays((int) (presentAndLeaveCount + halfDayCount));
        payroll.setBasicSalary(effectiveBasic);
        payroll.setTotalAllowances(allowances);
        payroll.setTotalDeductions(deductions);
        payroll.setTaxAmount(tax);
        payroll.setNetSalary(net);
        payroll.setStatus(PayrollStatus.PROCESSED);
        payroll.setProcessedBy(processor);
        payroll.setProcessedAt(Instant.now());

        Payroll saved = payrollRepository.save(payroll);

        if (net.compareTo(BigDecimal.ZERO) > 0) {
            FinancialTransaction finTx = new FinancialTransaction();
            finTx.setEntryType(FinancialEntryType.EXPENSE);
            finTx.setCategory("PAYROLL");
            finTx.setReferenceType("PAYROLL");
            finTx.setReferenceId(saved.getId());
            finTx.setAmount(net);
            finTx.setTransactionDate(LocalDate.now());
            finTx.setDescription("Payroll " + ym + " - " + emp.getEmployeeCode());
            finTx.setRecordedBy(processor);
            financialTransactionRepository.save(finTx);
        }

        if (emp.getUser() != null) {
            notificationService.notifyUser(
                    emp.getUser(),
                    NotificationCategory.PAYROLL,
                    "Payslip Generated for " + Month.of(ym.getMonthValue()) + " " + ym.getYear(),
                    "Your payroll for " + ym + " has been processed. Net salary: " + net,
                    true
            );
        }

        return saved;
    }

    private byte[] renderPayslipPdf(Payroll payroll) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document();
            PdfWriter.getInstance(document, baos);
            document.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, new Color(30, 64, 175));
            Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11);
            Font regularFont = FontFactory.getFont(FontFactory.HELVETICA, 10);

            document.add(new Paragraph("EnterpriseOne ERP — Salary Payslip", titleFont));
            document.add(new Paragraph("Pay Period: " + Month.of(payroll.getPayMonth()) + " " + payroll.getPayYear(), regularFont));
            document.add(new Paragraph(" "));

            Employee emp = payroll.getEmployee();
            document.add(new Paragraph("Employee: " + emp.getFirstName() + " " + emp.getLastName()
                    + " (" + emp.getEmployeeCode() + ")", sectionFont));
            document.add(new Paragraph("Department: " + emp.getDepartment().getName()
                    + " | Designation: " + emp.getDesignation().getTitle(), regularFont));
            document.add(new Paragraph("Status: " + payroll.getStatus()
                    + " | Working Days: " + payroll.getWorkingDays()
                    + " | Credited Days: " + payroll.getPresentDays(), regularFont));
            document.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(2);
            table.setWidthPercentage(100);
            addRow(table, "Component", "Amount", sectionFont);
            addRow(table, "Basic Salary", payroll.getBasicSalary().toPlainString(), regularFont);
            addRow(table, "Total Allowances", payroll.getTotalAllowances().toPlainString(), regularFont);
            addRow(table, "Total Deductions", "-" + payroll.getTotalDeductions().toPlainString(), regularFont);
            addRow(table, "Tax Deducted", "-" + payroll.getTaxAmount().toPlainString(), regularFont);
            addRow(table, "Net Salary Payable", payroll.getNetSalary().toPlainString(), sectionFont);

            document.add(table);
            document.close();
            return baos.toByteArray();
        } catch (DocumentException | java.io.IOException ex) {
            throw new IllegalStateException("Failed to generate PDF payslip", ex);
        }
    }

    private void addRow(PdfPTable table, String label, String value, Font font) {
        PdfPCell c1 = new PdfPCell(new Phrase(label, font));
        c1.setPadding(6);
        PdfPCell c2 = new PdfPCell(new Phrase(value, font));
        c2.setPadding(6);
        table.addCell(c1);
        table.addCell(c2);
    }
}
