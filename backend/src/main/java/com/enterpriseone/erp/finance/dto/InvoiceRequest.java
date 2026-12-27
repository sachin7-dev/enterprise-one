package com.enterpriseone.erp.finance.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record InvoiceRequest(
        Long projectId,

        @NotBlank(message = "Client name is required")
        @Size(max = 150)
        String clientName,

        @Email
        @Size(max = 150)
        String clientEmail,

        @NotNull(message = "Issue date is required")
        LocalDate issueDate,

        @NotNull(message = "Due date is required")
        LocalDate dueDate,

        @DecimalMin(value = "0.00")
        BigDecimal taxAmount,

        @Size(max = 500)
        String notes,

        @NotEmpty(message = "Invoice must contain at least one item")
        @Valid
        List<ItemRequest> items
) {
    public record ItemRequest(
            @NotBlank(message = "Item description is required")
            @Size(max = 255)
            String description,

            @Min(value = 1)
            int quantity,

            @NotNull
            @DecimalMin(value = "0.00")
            BigDecimal unitPrice
    ) {
    }
}
