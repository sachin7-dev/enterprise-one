package com.enterpriseone.erp.report.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.report.dto.ReportData;
import com.enterpriseone.erp.report.dto.ReportExportFormat;
import com.enterpriseone.erp.report.dto.ReportType;
import com.enterpriseone.erp.report.service.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
@PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE')")
@Tag(name = "Reports", description = "Tabular report previews and PDF / Excel XLSX downloads")
public class ReportController {

    private static final MediaType XLSX_MEDIA_TYPE = MediaType.parseMediaType(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/{type}")
    @Operation(summary = "Preview report data as JSON")
    public ApiResponse<ReportData> preview(
            @PathVariable ReportType type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month
    ) {
        return ApiResponse.ok(reportService.generateReport(type, startDate, endDate, year, month));
    }

    @GetMapping("/{type}/export")
    @Operation(summary = "Export report to PDF or Excel (XLSX)")
    public ResponseEntity<byte[]> export(
            @PathVariable ReportType type,
            @RequestParam(defaultValue = "PDF") ReportExportFormat format,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month
    ) {
        byte[] content = reportService.exportReport(type, format, startDate, endDate, year, month);
        String ext = format == ReportExportFormat.PDF ? "pdf" : "xlsx";
        MediaType mediaType = format == ReportExportFormat.PDF ? MediaType.APPLICATION_PDF : XLSX_MEDIA_TYPE;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("enterpriseone-" + type.name().toLowerCase() + "-report." + ext)
                .build());
        return ResponseEntity.ok().headers(headers).body(content);
    }
}
