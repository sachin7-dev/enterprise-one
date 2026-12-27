package com.enterpriseone.erp.finance.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.finance.dto.FinancialSummaryResponse;
import com.enterpriseone.erp.finance.dto.FinancialTransactionRequest;
import com.enterpriseone.erp.finance.dto.FinancialTransactionResponse;
import com.enterpriseone.erp.finance.dto.InvoiceRequest;
import com.enterpriseone.erp.finance.dto.InvoiceResponse;
import com.enterpriseone.erp.finance.dto.PaymentResponse;
import com.enterpriseone.erp.finance.dto.RecordPaymentRequest;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.InvoiceStatus;
import com.enterpriseone.erp.finance.service.FinanceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/v1/finance")
@PreAuthorize("hasAnyRole('ADMIN', 'FINANCE', 'MANAGER')")
@Tag(name = "Finance", description = "Income/expense ledger, invoicing, payment recording, and financial summaries")
public class FinanceController {

    private static final Set<String> INVOICE_SORTS = Set.of("id", "issueDate", "dueDate", "totalAmount", "status");
    private static final Set<String> TX_SORTS = Set.of("id", "transactionDate", "amount", "entryType");

    private final FinanceService financeService;

    public FinanceController(FinanceService financeService) {
        this.financeService = financeService;
    }

    @GetMapping("/invoices")
    @Operation(summary = "Search and paginate invoices")
    public ApiResponse<PagedResponse<InvoiceResponse>> searchInvoices(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) InvoiceStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", INVOICE_SORTS);
        return ApiResponse.ok(financeService.searchInvoices(query, status, pageable));
    }

    @PostMapping("/invoices")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    @Operation(summary = "Create client invoice")
    public ApiResponse<InvoiceResponse> createInvoice(@Valid @RequestBody InvoiceRequest request) {
        return ApiResponse.ok("Invoice created", financeService.createInvoice(request));
    }

    @PatchMapping("/invoices/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    @Operation(summary = "Update invoice status")
    public ApiResponse<InvoiceResponse> updateInvoiceStatus(
            @PathVariable Long id,
            @RequestParam InvoiceStatus status
    ) {
        return ApiResponse.ok("Invoice status updated", financeService.updateInvoiceStatus(id, status));
    }

    @PostMapping("/invoices/{id}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    @Operation(summary = "Record invoice payment and post income ledger entry")
    public ApiResponse<PaymentResponse> recordPayment(
            @PathVariable Long id,
            @Valid @RequestBody RecordPaymentRequest request
    ) {
        return ApiResponse.ok("Payment recorded", financeService.recordPayment(id, request));
    }

    @GetMapping("/invoices/{id}/payments")
    @Operation(summary = "List payments for an invoice")
    public ApiResponse<List<PaymentResponse>> listPayments(@PathVariable Long id) {
        return ApiResponse.ok(financeService.listPaymentsForInvoice(id));
    }

    @GetMapping("/transactions")
    @Operation(summary = "Search income and expense ledger transactions")
    public ApiResponse<PagedResponse<FinancialTransactionResponse>> searchTransactions(
            @RequestParam(required = false) FinancialEntryType entryType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "transactionDate") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "transactionDate", TX_SORTS);
        return ApiResponse.ok(financeService.searchTransactions(entryType, startDate, endDate, pageable));
    }

    @PostMapping("/transactions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'FINANCE')")
    @Operation(summary = "Record a manual income or expense transaction")
    public ApiResponse<FinancialTransactionResponse> recordTransaction(
            @Valid @RequestBody FinancialTransactionRequest request
    ) {
        return ApiResponse.ok("Transaction recorded", financeService.recordTransaction(request));
    }

    @GetMapping("/summary")
    @Operation(summary = "Compute financial income/expense/profit summary for a date range")
    public ApiResponse<FinancialSummaryResponse> summary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        return ApiResponse.ok(financeService.getSummary(startDate, endDate));
    }
}
