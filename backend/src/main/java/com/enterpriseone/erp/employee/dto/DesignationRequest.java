package com.enterpriseone.erp.employee.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DesignationRequest(
        @NotBlank(message = "Designation code is required")
        @Size(max = 20)
        String code,

        @NotBlank(message = "Designation title is required")
        @Size(max = 100)
        String title,

        @Min(value = 1, message = "Grade level must be at least 1")
        int gradeLevel,

        @Size(max = 500)
        String description,

        Boolean active
) {
}
