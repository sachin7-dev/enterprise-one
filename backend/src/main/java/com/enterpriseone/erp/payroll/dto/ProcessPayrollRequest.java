package com.enterpriseone.erp.payroll.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record ProcessPayrollRequest(
        Long employeeId,

        @Min(2000) @Max(2100)
        int payYear,

        @Min(1) @Max(12)
        int payMonth
) {
}
