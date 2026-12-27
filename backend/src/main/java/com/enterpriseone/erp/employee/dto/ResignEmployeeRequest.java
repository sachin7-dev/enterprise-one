package com.enterpriseone.erp.employee.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record ResignEmployeeRequest(
        @NotNull(message = "Resignation date is required")
        LocalDate resignationDate
) {
}
