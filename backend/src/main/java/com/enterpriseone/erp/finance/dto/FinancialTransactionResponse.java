package com.enterpriseone.erp.finance.dto;

import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record FinancialTransactionResponse(
        Long id,
        FinancialEntryType entryType,
        String category,
        String referenceType,
        Long referenceId,
        BigDecimal amount,
        LocalDate transactionDate,
        String description,
        Instant createdAt
) {
    public static FinancialTransactionResponse from(FinancialTransaction tx) {
        return new FinancialTransactionResponse(
                tx.getId(),
                tx.getEntryType(),
                tx.getCategory(),
                tx.getReferenceType(),
                tx.getReferenceId(),
                tx.getAmount(),
                tx.getTransactionDate(),
                tx.getDescription(),
                tx.getCreatedAt()
        );
    }
}
