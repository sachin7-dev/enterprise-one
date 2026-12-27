package com.enterpriseone.erp.payroll.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.payroll.dto.PayrollResponse;
import com.enterpriseone.erp.payroll.dto.ProcessPayrollRequest;
import com.enterpriseone.erp.payroll.entity.PayrollStatus;
import com.enterpriseone.erp.payroll.service.PayrollService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payroll")
@Tag(name = "Payroll", description = "Monthly payroll processing, history, and PDF payslip generation")
public class PayrollController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "payYear", "payMonth", "netSalary", "status");

    private final PayrollService payrollService;

    public PayrollController(PayrollService payrollService) {
        this.payrollService = payrollService;
    }

    @PostMapping("/process")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    @Operation(summary = "Process monthly payroll for one employee or all active employees")
    public ApiResponse<List<PayrollResponse>> process(@Valid @RequestBody ProcessPayrollRequest request) {
        return ApiResponse.ok("Payroll processed successfully", payrollService.processPayroll(request));
    }

    @PatchMapping("/{id}/mark-paid")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    @Operation(summary = "Mark processed payroll as PAID")
    public ApiResponse<PayrollResponse> markPaid(@PathVariable Long id) {
        return ApiResponse.ok("Payroll marked as paid", payrollService.markPaid(id));
    }

    @GetMapping
    @Operation(summary = "Search payroll history")
    public ApiResponse<PagedResponse<PayrollResponse>> search(
            @RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) Integer payYear,
            @RequestParam(required = false) Integer payMonth,
            @RequestParam(required = false) PayrollStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", ALLOWED_SORTS);
        return ApiResponse.ok(payrollService.search(employeeId, payYear, payMonth, status, pageable));
    }

    @GetMapping(value = "/{id}/payslip", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download salary payslip as PDF")
    public ResponseEntity<byte[]> downloadPayslip(@PathVariable Long id) {
        byte[] pdfBytes = payrollService.generatePayslipPdf(id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename("payslip-" + id + ".pdf").build());
        return ResponseEntity.ok().headers(headers).body(pdfBytes);
    }
}
