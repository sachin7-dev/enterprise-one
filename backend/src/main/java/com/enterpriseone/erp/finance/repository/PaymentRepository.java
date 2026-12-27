package com.enterpriseone.erp.finance.repository;

import com.enterpriseone.erp.finance.entity.Payment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByInvoiceIdOrderByPaidAtDesc(Long invoiceId);
}
