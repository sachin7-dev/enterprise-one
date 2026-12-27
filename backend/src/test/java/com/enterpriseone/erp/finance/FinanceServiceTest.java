package com.enterpriseone.erp.finance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.finance.dto.FinancialSummaryResponse;
import com.enterpriseone.erp.finance.dto.InvoiceRequest;
import com.enterpriseone.erp.finance.dto.InvoiceResponse;
import com.enterpriseone.erp.finance.dto.PaymentResponse;
import com.enterpriseone.erp.finance.dto.RecordPaymentRequest;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.entity.Invoice;
import com.enterpriseone.erp.finance.entity.InvoiceStatus;
import com.enterpriseone.erp.finance.entity.Payment;
import com.enterpriseone.erp.finance.entity.PaymentMethod;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.finance.repository.InvoiceRepository;
import com.enterpriseone.erp.finance.repository.PaymentRepository;
import com.enterpriseone.erp.finance.service.FinanceService;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class FinanceServiceTest {

    @Mock private InvoiceRepository invoiceRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private FinancialTransactionRepository financialTransactionRepository;
    @Mock private ProjectRepository projectRepository;
    @Mock private UserRepository userRepository;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private FinanceService financeService;

    @Test
    void createsInvoiceComputesLineTotalsAndRejectsDueDateBeforeIssueDate() {
        InvoiceRequest invalid = new InvoiceRequest(
                null, "Client A", "a@client.local",
                LocalDate.of(2026, 6, 15), LocalDate.of(2026, 6, 10),
                BigDecimal.ZERO, null,
                List.of(new InvoiceRequest.ItemRequest("Consulting", 2, new BigDecimal("100.00"))));

        assertThatThrownBy(() -> financeService.createInvoice(invalid))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("due date");

        InvoiceRequest valid = new InvoiceRequest(
                null, "Acme Ltd", "billing@acme.local",
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 15),
                new BigDecimal("50.00"), "Net 15",
                List.of(new InvoiceRequest.ItemRequest("Setup", 3, new BigDecimal("200.00"))));

        when(invoiceRepository.findTopByInvoiceNumberStartingWithOrderByInvoiceNumberDesc(any()))
                .thenReturn(Optional.empty());
        when(invoiceRepository.save(any(Invoice.class))).thenAnswer(inv -> {
            Invoice saved = inv.getArgument(0);
            saved.setId(101L);
            return saved;
        });

        InvoiceResponse response = financeService.createInvoice(valid);
        assertThat(response.subtotal()).isEqualByComparingTo("600.00");
        assertThat(response.totalAmount()).isEqualByComparingTo("650.00");
        assertThat(response.balanceDue()).isEqualByComparingTo("650.00");
        assertThat(response.invoiceNumber()).endsWith("-0001");
    }

    @Test
    void enforcesInvoiceStatusTransitionGuardsAndPaymentReconciliation() {
        Invoice invoice = new Invoice();
        invoice.setId(12L);
        invoice.setInvoiceNumber("INV-2026-0012");
        invoice.setTotalAmount(new BigDecimal("1000.00"));
        invoice.setPaidAmount(new BigDecimal("400.00"));
        invoice.setStatus(InvoiceStatus.PARTIAL);

        when(invoiceRepository.findById(12L)).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> financeService.updateInvoiceStatus(12L, InvoiceStatus.PAID))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        assertThatThrownBy(() -> financeService.updateInvoiceStatus(12L, InvoiceStatus.CANCELLED))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("recorded payments");

        // Overpayment > remaining 600 must fail
        assertThatThrownBy(() -> financeService.recordPayment(12L,
                new RecordPaymentRequest(new BigDecimal("650.00"), PaymentMethod.CARD, "REF-BAD", null, null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("exceeds remaining balance");

        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> {
            Payment p = inv.getArgument(0);
            p.setId(88L);
            return p;
        });

        PaymentResponse payment = financeService.recordPayment(12L,
                new RecordPaymentRequest(new BigDecimal("600.00"), PaymentMethod.BANK_TRANSFER, "REF-OK", null, "Final"));

        assertThat(payment.amount()).isEqualByComparingTo("600.00");
        assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.PAID);
        assertThat(invoice.getPaidAmount()).isEqualByComparingTo("1000.00");
        verify(financialTransactionRepository).save(any(FinancialTransaction.class));
    }

    @Test
    void computesFinancialSummaryAndRejectsInvertedDateRange() {
        LocalDate start = LocalDate.of(2026, 6, 1);
        LocalDate end = LocalDate.of(2026, 6, 30);

        when(financialTransactionRepository.sumByTypeAndPeriod(FinancialEntryType.INCOME, start, end))
                .thenReturn(new BigDecimal("12000.00"));
        when(financialTransactionRepository.sumByTypeAndPeriod(FinancialEntryType.EXPENSE, start, end))
                .thenReturn(new BigDecimal("4500.00"));
        when(invoiceRepository.sumOutstandingReceivables()).thenReturn(new BigDecimal("3000.00"));
        when(invoiceRepository.countOverdueInvoices(any())).thenReturn(2L);

        FinancialSummaryResponse summary = financeService.getSummary(start, end);
        assertThat(summary.netProfit()).isEqualByComparingTo("7500.00");
        assertThat(summary.outstandingReceivables()).isEqualByComparingTo("3000.00");
        assertThat(summary.overdueInvoicesCount()).isEqualTo(2L);

        assertThatThrownBy(() -> financeService.getSummary(end, start))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("End date cannot precede start date");
    }
}
