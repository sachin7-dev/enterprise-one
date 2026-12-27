package com.enterpriseone.erp.analytics.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Aggregated executive dashboard KPIs and chart datasets queried from live ERP repositories.
 */
public record DashboardAnalyticsResponse(
        KpiSummary kpis,
        List<MonthlyFinancialPoint> financialTrend,
        List<CategoryCountPoint> departmentHeadcount,
        List<CategoryCountPoint> projectStatusBreakdown,
        Instant generatedAt
) {
    public record KpiSummary(
            long totalEmployees,
            long activeEmployees,
            long presentToday,
            long absentToday,
            long onLeaveToday,
            long totalDepartments,
            BigDecimal monthlyPayrollExpense,
            long totalProducts,
            long lowStockProducts,
            long totalStockUnits,
            BigDecimal inventoryValuation,
            long activeProjects
    ) {
    }

    public record MonthlyFinancialPoint(
            String month,
            BigDecimal income,
            BigDecimal expenses,
            BigDecimal payroll
    ) {
    }

    public record CategoryCountPoint(
            String name,
            long count
    ) {
    }
}
