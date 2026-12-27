package com.enterpriseone.erp.attendance.controller;

import com.enterpriseone.erp.attendance.dto.AttendanceResponse;
import com.enterpriseone.erp.attendance.dto.CheckInOutRequest;
import com.enterpriseone.erp.attendance.dto.ManualAttendanceRequest;
import com.enterpriseone.erp.attendance.dto.MonthlyAttendanceSummaryResponse;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.service.AttendanceService;
import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/attendance")
@Tag(name = "Attendance", description = "Daily check-in/check-out, manual corrections, and monthly attendance reports")
public class AttendanceController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "workDate", "status", "workedHours");

    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @PostMapping("/check-in")
    @Operation(summary = "Check in for today")
    public ApiResponse<AttendanceResponse> checkIn(@Valid @RequestBody(required = false) CheckInOutRequest request) {
        return ApiResponse.ok("Checked in successfully", attendanceService.checkIn(request));
    }

    @PostMapping("/check-out")
    @Operation(summary = "Check out for today and calculate worked hours")
    public ApiResponse<AttendanceResponse> checkOut(@Valid @RequestBody(required = false) CheckInOutRequest request) {
        return ApiResponse.ok("Checked out successfully", attendanceService.checkOut(request));
    }

    @PostMapping("/record")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Record or override daily attendance (Admin/HR)")
    public ApiResponse<AttendanceResponse> recordManual(@Valid @RequestBody ManualAttendanceRequest request) {
        return ApiResponse.ok("Attendance recorded", attendanceService.recordManual(request));
    }

    @GetMapping
    @Operation(summary = "Search attendance logs")
    public ApiResponse<PagedResponse<AttendanceResponse>> search(
            @RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) AttendanceStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "workDate") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "workDate", ALLOWED_SORTS);
        return ApiResponse.ok(attendanceService.search(employeeId, startDate, endDate, status, pageable));
    }

    @GetMapping("/monthly-summary")
    @Operation(summary = "Calculate monthly attendance summary")
    public ApiResponse<MonthlyAttendanceSummaryResponse> monthlySummary(
            @RequestParam(required = false) Long employeeId,
            @RequestParam int year,
            @RequestParam int month
    ) {
        return ApiResponse.ok(attendanceService.getMonthlySummary(employeeId, year, month));
    }
}
