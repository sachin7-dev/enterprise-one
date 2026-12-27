package com.enterpriseone.erp.report.dto;

import java.time.Instant;
import java.util.List;

/**
 * Tabular report representation shared by JSON preview, PDF export, and Excel export.
 */
public record ReportData(
        ReportType reportType,
        String title,
        List<String> headers,
        List<List<String>> rows,
        Instant generatedAt
) {
}
