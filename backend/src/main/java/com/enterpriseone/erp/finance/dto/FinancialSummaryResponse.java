package com.enterpriseone.erp.finance.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record FinancialSummaryResponse(
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal totalIncome,
        BigDecimal totalExpenses,
        BigDecimal netProfit,
        BigDecimal outstandingReceivables,
        long overdueInvoicesCount
) {
}
