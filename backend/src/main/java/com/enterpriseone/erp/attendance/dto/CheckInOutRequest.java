package com.enterpriseone.erp.attendance.dto;

import jakarta.validation.constraints.Size;

public record CheckInOutRequest(
        Long employeeId,
        @Size(max = 500)
        String notes
) {
}
