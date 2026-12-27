package com.enterpriseone.erp.inventory.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record PurchaseOrderRequest(
        @NotNull(message = "Supplier ID is required")
        Long supplierId,

        @NotNull(message = "Order date is required")
        LocalDate orderDate,

        LocalDate expectedDeliveryDate,

        @Size(max = 500)
        String notes,

        @NotEmpty(message = "At least one purchase order item is required")
        @Valid
        List<ItemRequest> items
) {
    public record ItemRequest(
            @NotNull(message = "Product ID is required")
            Long productId,

            @Min(value = 1, message = "Quantity must be at least 1")
            int quantity,

            @NotNull(message = "Unit cost is required")
            @DecimalMin(value = "0.00")
            BigDecimal unitCost
    ) {
    }
}
