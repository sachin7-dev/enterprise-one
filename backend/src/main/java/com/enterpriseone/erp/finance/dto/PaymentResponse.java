package com.enterpriseone.erp.finance.dto;

import com.enterpriseone.erp.finance.entity.Payment;
import com.enterpriseone.erp.finance.entity.PaymentMethod;
import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(
        Long id,
        Long invoiceId,
        String invoiceNumber,
        BigDecimal amount,
        PaymentMethod paymentMethod,
        String referenceNo,
        Instant paidAt,
        String notes
) {
    public static PaymentResponse from(Payment p) {
        return new PaymentResponse(
                p.getId(),
                p.getInvoice().getId(),
                p.getInvoice().getInvoiceNumber(),
                p.getAmount(),
                p.getPaymentMethod(),
                p.getReferenceNo(),
                p.getPaidAt(),
                p.getNotes()
        );
    }
}
