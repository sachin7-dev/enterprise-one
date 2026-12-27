package com.enterpriseone.erp.payroll.dto;

import com.enterpriseone.erp.payroll.entity.SalaryComponentType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record SalaryComponentRequest(
        @NotNull(message = "Employee ID is required")
        Long employeeId,

        @NotBlank(message = "Component name is required")
        @Size(max = 100)
        String componentName,

        @NotNull(message = "Component type is required")
        SalaryComponentType componentType,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.00")
        BigDecimal amount,

        boolean percentage,
        Boolean active
) {
}
