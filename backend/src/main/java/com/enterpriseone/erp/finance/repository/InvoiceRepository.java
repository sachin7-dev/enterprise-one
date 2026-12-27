package com.enterpriseone.erp.finance.repository;

import com.enterpriseone.erp.finance.entity.Invoice;
import com.enterpriseone.erp.finance.entity.InvoiceStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InvoiceRepository extends JpaRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {

    Optional<Invoice> findByInvoiceNumber(String invoiceNumber);

    Optional<Invoice> findTopByInvoiceNumberStartingWithOrderByInvoiceNumberDesc(String prefix);

    Page<Invoice> findByStatusOrderByDueDateAsc(InvoiceStatus status, Pageable pageable);

    @Query("SELECT COALESCE(SUM(i.totalAmount - i.paidAmount), 0) FROM Invoice i "
            + "WHERE i.status IN ('SENT', 'PARTIAL', 'OVERDUE')")
    BigDecimal sumOutstandingReceivables();

    @Query("SELECT COUNT(i) FROM Invoice i WHERE i.status IN ('SENT', 'PARTIAL', 'OVERDUE') AND i.dueDate < :today")
    long countOverdueInvoices(@Param("today") LocalDate today);
}
