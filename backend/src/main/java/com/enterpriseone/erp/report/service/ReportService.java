package com.enterpriseone.erp.report.service;

import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.repository.AttendanceRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.payroll.entity.Payroll;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.report.dto.ReportData;
import com.enterpriseone.erp.report.dto.ReportExportFormat;
import com.enterpriseone.erp.report.dto.ReportType;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generates structured ERP reports across HR, Attendance, Payroll, Inventory, and Finance
 * and renders them to JSON preview, PDF (OpenPDF), or Excel XLSX (Apache POI).
 */
@Service
public class ReportService {

    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;
    private final PayrollRepository payrollRepository;
    private final ProductRepository productRepository;
    private final FinancialTransactionRepository financialTransactionRepository;

    public ReportService(
            EmployeeRepository employeeRepository,
            AttendanceRepository attendanceRepository,
            PayrollRepository payrollRepository,
            ProductRepository productRepository,
            FinancialTransactionRepository financialTransactionRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.attendanceRepository = attendanceRepository;
        this.payrollRepository = payrollRepository;
        this.productRepository = productRepository;
        this.financialTransactionRepository = financialTransactionRepository;
    }

    @Transactional(readOnly = true)
    public ReportData generateReport(
            ReportType type,
            LocalDate startDate,
            LocalDate endDate,
            Integer year,
            Integer month
    ) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw new BusinessException("End date cannot precede start date", HttpStatus.BAD_REQUEST);
        }
        if (month != null && (month < 1 || month > 12)) {
            throw new BusinessException("Month must be between 1 and 12", HttpStatus.BAD_REQUEST);
        }
        return switch (type) {
            case EMPLOYEES -> buildEmployeeReport();
            case ATTENDANCE -> buildAttendanceReport(startDate, endDate);
            case PAYROLL -> buildPayrollReport(year, month);
            case INVENTORY -> buildInventoryReport();
            case FINANCE -> buildFinanceReport(startDate, endDate);
        };
    }

    @Transactional(readOnly = true)
    public byte[] exportReport(
            ReportType type,
            ReportExportFormat format,
            LocalDate startDate,
            LocalDate endDate,
            Integer year,
            Integer month
    ) {
        ReportData data = generateReport(type, startDate, endDate, year, month);
        return switch (format) {
            case PDF -> renderPdf(data);
            case XLSX -> renderExcel(data);
        };
    }

    private ReportData buildEmployeeReport() {
        List<Employee> employees = employeeRepository.findAll(Sort.by(Sort.Direction.ASC, "employeeCode"));
        List<String> headers = List.of(
                "Employee ID", "Full Name", "Work Email", "Department", "Designation",
                "Joining Date", "Base Salary", "Status"
        );
        List<List<String>> rows = employees.stream()
                .map(e -> List.of(
                        e.getEmployeeCode(),
                        e.getFirstName() + " " + e.getLastName(),
                        e.getWorkEmail(),
                        e.getDepartment().getName(),
                        e.getDesignation().getTitle(),
                        e.getJoiningDate().toString(),
                        e.getBaseSalary().toPlainString(),
                        e.getEmploymentStatus().name()
                ))
                .toList();
        return new ReportData(ReportType.EMPLOYEES, "Employee Directory Report", headers, rows, Instant.now());
    }

    private ReportData buildAttendanceReport(LocalDate startDate, LocalDate endDate) {
        List<Attendance> records = attendanceRepository.findAll(Sort.by(Sort.Direction.DESC, "workDate"))
                .stream()
                .filter(a -> startDate == null || !a.getWorkDate().isBefore(startDate))
                .filter(a -> endDate == null || !a.getWorkDate().isAfter(endDate))
                .toList();

        List<String> headers = List.of(
                "Work Date", "Employee ID", "Employee Name", "Worked Hours", "Status", "Notes"
        );
        List<List<String>> rows = records.stream()
                .map(a -> List.of(
                        a.getWorkDate().toString(),
                        a.getEmployee().getEmployeeCode(),
                        a.getEmployee().getFirstName() + " " + a.getEmployee().getLastName(),
                        a.getWorkedHours().toPlainString(),
                        a.getStatus().name(),
                        a.getNotes() != null ? a.getNotes() : ""
                ))
                .toList();
        return new ReportData(ReportType.ATTENDANCE, "Attendance Report", headers, rows, Instant.now());
    }

    private ReportData buildPayrollReport(Integer year, Integer month) {
        List<Payroll> payrolls = payrollRepository.findAll(Sort.by(Sort.Direction.DESC, "payYear", "payMonth"))
                .stream()
                .filter(p -> year == null || p.getPayYear() == year)
                .filter(p -> month == null || p.getPayMonth() == month)
                .toList();

        List<String> headers = List.of(
                "Employee ID", "Employee Name", "Period", "Basic", "Allowances",
                "Deductions", "Tax", "Net Salary", "Status"
        );
        List<List<String>> rows = payrolls.stream()
                .map(p -> List.of(
                        p.getEmployee().getEmployeeCode(),
                        p.getEmployee().getFirstName() + " " + p.getEmployee().getLastName(),
                        String.format("%04d-%02d", p.getPayYear(), p.getPayMonth()),
                        p.getBasicSalary().toPlainString(),
                        p.getTotalAllowances().toPlainString(),
                        p.getTotalDeductions().toPlainString(),
                        p.getTaxAmount().toPlainString(),
                        p.getNetSalary().toPlainString(),
                        p.getStatus().name()
                ))
                .toList();
        return new ReportData(ReportType.PAYROLL, "Payroll Summary Report", headers, rows, Instant.now());
    }

    private ReportData buildInventoryReport() {
        List<Product> products = productRepository.findAll(Sort.by(Sort.Direction.ASC, "sku"));
        List<String> headers = List.of(
                "SKU", "Product Name", "Category", "Supplier", "Unit Price",
                "Stock Qty", "Reorder Level", "Stock Health"
        );
        List<List<String>> rows = products.stream()
                .map(p -> List.of(
                        p.getSku(),
                        p.getName(),
                        p.getCategory(),
                        p.getSupplier() != null ? p.getSupplier().getName() : "N/A",
                        p.getUnitPrice().toPlainString(),
                        String.valueOf(p.getStockQuantity()),
                        String.valueOf(p.getReorderLevel()),
                        p.getStockQuantity() <= p.getReorderLevel() ? "LOW_STOCK" : "HEALTHY"
                ))
                .toList();
        return new ReportData(ReportType.INVENTORY, "Inventory Stock Report", headers, rows, Instant.now());
    }

    private ReportData buildFinanceReport(LocalDate startDate, LocalDate endDate) {
        List<FinancialTransaction> entries = financialTransactionRepository
                .findAll(Sort.by(Sort.Direction.DESC, "transactionDate"))
                .stream()
                .filter(f -> startDate == null || !f.getTransactionDate().isBefore(startDate))
                .filter(f -> endDate == null || !f.getTransactionDate().isAfter(endDate))
                .toList();

        List<String> headers = List.of(
                "Date", "Type", "Category", "Reference", "Description", "Amount"
        );
        List<List<String>> rows = entries.stream()
                .map(f -> List.of(
                        f.getTransactionDate().toString(),
                        f.getEntryType().name(),
                        f.getCategory(),
                        f.getReferenceType() != null ? f.getReferenceType() : "",
                        f.getDescription(),
                        f.getAmount().toPlainString()
                ))
                .toList();
        return new ReportData(ReportType.FINANCE, "Financial Ledger Report", headers, rows, Instant.now());
    }

    private byte[] renderPdf(ReportData data) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4.rotate());
            PdfWriter.getInstance(document, baos);
            document.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 15, new Color(30, 64, 175));
            Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
            Font cellFont = FontFactory.getFont(FontFactory.HELVETICA, 8);

            document.add(new Paragraph("EnterpriseOne ERP — " + data.title(), titleFont));
            document.add(new Paragraph("Generated at: " + data.generatedAt() + " | Rows: " + data.rows().size(), cellFont));
            document.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(data.headers().size());
            table.setWidthPercentage(100);

            for (String header : data.headers()) {
                PdfPCell cell = new PdfPCell(new Phrase(header, headerFont));
                cell.setBackgroundColor(new Color(30, 64, 175));
                cell.setPadding(5);
                table.addCell(cell);
            }

            for (List<String> row : data.rows()) {
                for (String value : row) {
                    PdfPCell cell = new PdfPCell(new Phrase(value != null ? value : "", cellFont));
                    cell.setPadding(4);
                    table.addCell(cell);
                }
            }

            document.add(table);
            document.close();
            return baos.toByteArray();
        } catch (DocumentException | IOException ex) {
            throw new IllegalStateException("Failed to export report to PDF", ex);
        }
    }

    private byte[] renderExcel(ReportData data) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet(data.reportType().name());

            org.apache.poi.ss.usermodel.Font boldFont = workbook.createFont();
            boldFont.setBold(true);
            CellStyle headerStyle = workbook.createCellStyle();
            headerStyle.setFont(boldFont);

            Row headerRow = sheet.createRow(0);
            for (int col = 0; col < data.headers().size(); col++) {
                Cell cell = headerRow.createCell(col);
                cell.setCellValue(data.headers().get(col));
                cell.setCellStyle(headerStyle);
            }

            for (int rowIdx = 0; rowIdx < data.rows().size(); rowIdx++) {
                Row row = sheet.createRow(rowIdx + 1);
                List<String> values = data.rows().get(rowIdx);
                for (int col = 0; col < values.size(); col++) {
                    row.createCell(col).setCellValue(values.get(col));
                }
            }

            for (int col = 0; col < data.headers().size(); col++) {
                int maxLen = data.headers().get(col).length();
                for (List<String> row : data.rows()) {
                    if (col < row.size() && row.get(col) != null) {
                        maxLen = Math.max(maxLen, row.get(col).length());
                    }
                }
                int width = Math.min(60, Math.max(14, maxLen + 4)) * 256;
                sheet.setColumnWidth(col, width);
            }

            workbook.write(baos);
            return baos.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to export report to Excel", ex);
        }
    }
}
