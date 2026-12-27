package com.enterpriseone.erp.inventory.dto;

import com.enterpriseone.erp.inventory.entity.InventoryTransaction;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import java.time.Instant;

public record InventoryTransactionResponse(
        Long id,
        Long productId,
        String sku,
        String productName,
        InventoryTransactionType transactionType,
        int quantityDelta,
        int balanceAfter,
        String referenceNo,
        String remarks,
        Instant createdAt
) {
    public static InventoryTransactionResponse from(InventoryTransaction tx) {
        return new InventoryTransactionResponse(
                tx.getId(),
                tx.getProduct().getId(),
                tx.getProduct().getSku(),
                tx.getProduct().getName(),
                tx.getTransactionType(),
                tx.getQuantityDelta(),
                tx.getBalanceAfter(),
                tx.getReferenceNo(),
                tx.getRemarks(),
                tx.getCreatedAt()
        );
    }
}
