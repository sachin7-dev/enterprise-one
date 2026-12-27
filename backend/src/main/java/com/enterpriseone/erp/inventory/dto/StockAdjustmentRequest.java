package com.enterpriseone.erp.inventory.dto;

import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record StockAdjustmentRequest(
        @NotNull(message = "Transaction type is required")
        InventoryTransactionType transactionType,

        int quantityDelta,

        @Size(max = 80)
        String referenceNo,

        @Size(max = 500)
        String remarks
) {
}
