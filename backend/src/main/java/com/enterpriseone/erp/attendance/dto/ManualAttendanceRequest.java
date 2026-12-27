package com.enterpriseone.erp.attendance.dto;

import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ManualAttendanceRequest(
        @NotNull(message = "Employee ID is required")
        Long employeeId,

        @NotNull(message = "Work date is required")
        LocalDate workDate,

        @NotNull(message = "Status is required")
        AttendanceStatus status,

        @DecimalMin(value = "0.00")
        BigDecimal workedHours,

        @Size(max = 500)
        String notes
) {
}
