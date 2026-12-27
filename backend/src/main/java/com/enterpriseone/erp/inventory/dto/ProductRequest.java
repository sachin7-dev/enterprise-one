package com.enterpriseone.erp.inventory.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank(message = "SKU is required")
        @Size(max = 50)
        String sku,

        @NotBlank(message = "Product name is required")
        @Size(max = 150)
        String name,

        @NotBlank(message = "Category is required")
        @Size(max = 80)
        String category,

        @Size(max = 500)
        String description,

        Long supplierId,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0.00")
        BigDecimal unitPrice,

        @Min(0)
        Integer initialStock,

        @Min(0)
        int reorderLevel,

        @Size(max = 30)
        String unitOfMeasure,

        Boolean active
) {
}
