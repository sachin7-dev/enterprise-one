package com.enterpriseone.erp.project.dto;

import com.enterpriseone.erp.project.entity.ProjectStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ProjectRequest(
        @NotBlank(message = "Project name is required")
        @Size(max = 150)
        String name,

        @Size(max = 1000)
        String description,

        @Size(max = 150)
        String clientName,

        Long managerEmployeeId,

        @NotNull(message = "Start date is required")
        LocalDate startDate,

        LocalDate deadline,

        ProjectStatus status,

        @DecimalMin(value = "0.00")
        BigDecimal budget
) {
}
