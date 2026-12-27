package com.enterpriseone.erp.finance.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.finance.dto.FinancialSummaryResponse;
import com.enterpriseone.erp.finance.dto.FinancialTransactionRequest;
import com.enterpriseone.erp.finance.dto.FinancialTransactionResponse;
import com.enterpriseone.erp.finance.dto.InvoiceRequest;
import com.enterpriseone.erp.finance.dto.InvoiceResponse;
import com.enterpriseone.erp.finance.dto.PaymentResponse;
import com.enterpriseone.erp.finance.dto.RecordPaymentRequest;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.entity.Invoice;
import com.enterpriseone.erp.finance.entity.InvoiceItem;
import com.enterpriseone.erp.finance.entity.InvoiceStatus;
import com.enterpriseone.erp.finance.entity.Payment;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.finance.repository.InvoiceRepository;
import com.enterpriseone.erp.finance.repository.PaymentRepository;
import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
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
 * Manages client invoicing, payment reconciliation, general ledger entries, and financial reporting summaries.
 */
@Service
public class FinanceService {

    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    public FinanceService(
            InvoiceRepository invoiceRepository,
            PaymentRepository paymentRepository,
            FinancialTransactionRepository financialTransactionRepository,
            ProjectRepository projectRepository,
            UserRepository userRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.financialTransactionRepository = financialTransactionRepository;
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PagedResponse<InvoiceResponse> searchInvoices(String query, InvoiceStatus status, Pageable pageable) {
        Specification<Invoice> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String like = "%" + query.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("invoiceNumber")), like),
                        cb.like(cb.lower(root.get("clientName")), like)
                ));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        Page<InvoiceResponse> page = invoiceRepository.findAll(spec, pageable).map(InvoiceResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public InvoiceResponse createInvoice(InvoiceRequest request) {
        if (request.dueDate().isBefore(request.issueDate())) {
            throw new BusinessException("Invoice due date cannot precede issue date", HttpStatus.BAD_REQUEST);
        }

        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(generateInvoiceNumber());
        invoice.setClientName(request.clientName().trim());
        invoice.setClientEmail(request.clientEmail());
        invoice.setIssueDate(request.issueDate());
        invoice.setDueDate(request.dueDate());
        invoice.setNotes(request.notes());
        invoice.setStatus(InvoiceStatus.DRAFT);

        if (request.projectId() != null) {
            Project project = projectRepository.findById(request.projectId())
                    .orElseThrow(() -> new ResourceNotFoundException("Project", request.projectId()));
            invoice.setProject(project);
        }

        BigDecimal subtotal = BigDecimal.ZERO;
        for (InvoiceRequest.ItemRequest itemReq : request.items()) {
            BigDecimal lineTotal = itemReq.unitPrice()
                    .multiply(BigDecimal.valueOf(itemReq.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            InvoiceItem item = new InvoiceItem();
            item.setInvoice(invoice);
            item.setDescription(itemReq.description().trim());
            item.setQuantity(itemReq.quantity());
            item.setUnitPrice(itemReq.unitPrice());
            item.setLineTotal(lineTotal);
            invoice.getItems().add(item);
            subtotal = subtotal.add(lineTotal);
        }

        BigDecimal tax = request.taxAmount() != null
                ? request.taxAmount().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        if (tax.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Tax amount cannot be negative", HttpStatus.BAD_REQUEST);
        }
        invoice.setSubtotal(subtotal);
        invoice.setTaxAmount(tax);
        invoice.setTotalAmount(subtotal.add(tax));
        invoice.setPaidAmount(BigDecimal.ZERO);

        Invoice saved = invoiceRepository.save(invoice);
        publishAudit("CREATE_INVOICE", saved.getId(), "Created invoice " + saved.getInvoiceNumber());
        return InvoiceResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public InvoiceResponse updateInvoiceStatus(Long invoiceId, InvoiceStatus status) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));

        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw new BusinessException("Cannot alter status of a PAID invoice", HttpStatus.BAD_REQUEST);
        }
        if (status == InvoiceStatus.PAID) {
            throw new BusinessException(
                    "Use payment recording to settle an invoice as PAID",
                    HttpStatus.BAD_REQUEST
            );
        }
        if ((status == InvoiceStatus.CANCELLED || status == InvoiceStatus.DRAFT)
                && invoice.getPaidAmount().compareTo(BigDecimal.ZERO) > 0) {
            throw new BusinessException(
                    "Cannot revert or cancel an invoice with recorded payments",
                    HttpStatus.BAD_REQUEST
            );
        }
        invoice.setStatus(status);
        return InvoiceResponse.from(invoiceRepository.save(invoice));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public PaymentResponse recordPayment(Long invoiceId, RecordPaymentRequest request) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ResourceNotFoundException("Invoice", invoiceId));

        if (invoice.getStatus() == InvoiceStatus.CANCELLED) {
            throw new BusinessException("Cannot record payment on a cancelled invoice", HttpStatus.BAD_REQUEST);
        }
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw new BusinessException("Invoice is already fully paid", HttpStatus.BAD_REQUEST);
        }

        BigDecimal newPaidAmount = invoice.getPaidAmount().add(request.amount());
        if (newPaidAmount.compareTo(invoice.getTotalAmount()) > 0) {
            throw new BusinessException(
                    "Payment exceeds remaining balance of " + invoice.getTotalAmount().subtract(invoice.getPaidAmount()),
                    HttpStatus.BAD_REQUEST
            );
        }

        User actor = resolveCurrentUser();
        Instant paidAt = request.paidAt() != null ? request.paidAt() : Instant.now();

        Payment payment = new Payment();
        payment.setInvoice(invoice);
        payment.setAmount(request.amount());
        payment.setPaymentMethod(request.paymentMethod());
        payment.setReferenceNo(request.referenceNo());
        payment.setPaidAt(paidAt);
        payment.setRecordedBy(actor);
        payment.setNotes(request.notes());
        Payment savedPayment = paymentRepository.save(payment);

        invoice.setPaidAmount(newPaidAmount);
        invoice.setStatus(newPaidAmount.compareTo(invoice.getTotalAmount()) == 0
                ? InvoiceStatus.PAID
                : InvoiceStatus.PARTIAL);
        invoiceRepository.save(invoice);

        FinancialTransaction finTx = new FinancialTransaction();
        finTx.setEntryType(FinancialEntryType.INCOME);
        finTx.setCategory("INVOICE_PAYMENT");
        finTx.setReferenceType("INVOICE");
        finTx.setReferenceId(invoice.getId());
        finTx.setAmount(request.amount());
        finTx.setTransactionDate(LocalDate.now());
        finTx.setDescription("Payment for Invoice " + invoice.getInvoiceNumber());
        finTx.setRecordedBy(actor);
        financialTransactionRepository.save(finTx);

        publishAudit("RECORD_PAYMENT", savedPayment.getId(),
                "Recorded payment of " + request.amount() + " for " + invoice.getInvoiceNumber());
        return PaymentResponse.from(savedPayment);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> listPaymentsForInvoice(Long invoiceId) {
        if (!invoiceRepository.existsById(invoiceId)) {
            throw new ResourceNotFoundException("Invoice", invoiceId);
        }
        return paymentRepository.findByInvoiceIdOrderByPaidAtDesc(invoiceId).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public FinancialTransactionResponse recordTransaction(FinancialTransactionRequest request) {
        FinancialTransaction tx = new FinancialTransaction();
        tx.setEntryType(request.entryType());
        tx.setCategory(request.category().trim().toUpperCase());
        tx.setReferenceType("MANUAL");
        tx.setAmount(request.amount());
        tx.setTransactionDate(request.transactionDate());
        tx.setDescription(request.description().trim());
        tx.setRecordedBy(resolveCurrentUser());

        FinancialTransaction saved = financialTransactionRepository.save(tx);
        publishAudit("RECORD_FINANCIAL_TX", saved.getId(),
                saved.getEntryType() + " " + saved.getAmount() + " (" + saved.getCategory() + ")");
        return FinancialTransactionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<FinancialTransactionResponse> searchTransactions(
            FinancialEntryType entryType,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable
    ) {
        Specification<FinancialTransaction> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (entryType != null) {
                predicates.add(cb.equal(root.get("entryType"), entryType));
            }
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), endDate));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        Page<FinancialTransactionResponse> page = financialTransactionRepository
                .findAll(spec, pageable)
                .map(FinancialTransactionResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public FinancialSummaryResponse getSummary(LocalDate startDate, LocalDate endDate) {
        YearMonth currentMonth = YearMonth.now();
        LocalDate start = startDate != null ? startDate : currentMonth.atDay(1);
        LocalDate end = endDate != null ? endDate : currentMonth.atEndOfMonth();

        if (end.isBefore(start)) {
            throw new BusinessException("End date cannot precede start date", HttpStatus.BAD_REQUEST);
        }

        BigDecimal income = financialTransactionRepository.sumByTypeAndPeriod(FinancialEntryType.INCOME, start, end);
        BigDecimal expenses = financialTransactionRepository.sumByTypeAndPeriod(FinancialEntryType.EXPENSE, start, end);
        BigDecimal receivables = invoiceRepository.sumOutstandingReceivables();
        long overdue = invoiceRepository.countOverdueInvoices(LocalDate.now());

        return new FinancialSummaryResponse(
                start,
                end,
                income,
                expenses,
                income.subtract(expenses),
                receivables,
                overdue
        );
    }

    private User resolveCurrentUser() {
        Long userId = SecurityUtils.getCurrentUserId();
        return userId != null ? userRepository.findById(userId).orElse(null) : null;
    }

    private String generateInvoiceNumber() {
        String prefix = "INV-" + Year.now().getValue() + "-";
        int nextSeq = invoiceRepository.findTopByInvoiceNumberStartingWithOrderByInvoiceNumberDesc(prefix)
                .map(last -> Integer.parseInt(last.getInvoiceNumber().substring(prefix.length())) + 1)
                .orElse(1);
        return String.format("%s%04d", prefix, nextSeq);
    }

    private void publishAudit(String action, Long entityId, String details) {
        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                action,
                "FINANCE",
                String.valueOf(entityId),
                details,
                null
        ));
    }
}
