package com.enterpriseone.erp.analytics.controller;

import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse;
import com.enterpriseone.erp.analytics.service.AnalyticsService;
import com.enterpriseone.erp.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/analytics")
@PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE')")
@Tag(name = "Analytics", description = "Live aggregated KPIs and trend charts for the executive dashboard")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Fetch executive KPIs, financial trends, and department/project distributions")
    public ApiResponse<DashboardAnalyticsResponse> getDashboard(
            @RequestParam(defaultValue = "6") int months
    ) {
        return ApiResponse.ok(analyticsService.getDashboardAnalytics(months));
    }
}
