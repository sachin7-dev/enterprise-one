package com.enterpriseone.erp.attendance.dto;

import java.math.BigDecimal;

public record MonthlyAttendanceSummaryResponse(
        Long employeeId,
        String employeeCode,
        String employeeName,
        int year,
        int month,
        int workingDays,
        long presentDays,
        long halfDays,
        long absentDays,
        long leaveDays,
        long holidayDays,
        BigDecimal totalWorkedHours
) {
}
