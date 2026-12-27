package com.enterpriseone.erp.employee.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DepartmentRequest(
        @NotBlank(message = "Department code is required")
        @Size(max = 20)
        String code,

        @NotBlank(message = "Department name is required")
        @Size(max = 100)
        String name,

        @Size(max = 500)
        String description,

        Long managerEmployeeId,

        Boolean active
) {
}
