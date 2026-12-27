package com.enterpriseone.erp.finance.dto;

import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record FinancialTransactionRequest(
        @NotNull(message = "Entry type is required")
        FinancialEntryType entryType,

        @NotBlank(message = "Category is required")
        @Size(max = 80)
        String category,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal amount,

        @NotNull(message = "Transaction date is required")
        LocalDate transactionDate,

        @NotBlank(message = "Description is required")
        @Size(max = 500)
        String description
) {
}
