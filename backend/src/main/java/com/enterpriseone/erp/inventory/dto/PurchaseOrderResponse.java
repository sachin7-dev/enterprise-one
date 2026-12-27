package com.enterpriseone.erp.inventory.dto;

import com.enterpriseone.erp.inventory.entity.PurchaseOrder;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderItem;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record PurchaseOrderResponse(
        Long id,
        String poNumber,
        Long supplierId,
        String supplierName,
        LocalDate orderDate,
        LocalDate expectedDeliveryDate,
        PurchaseOrderStatus status,
        BigDecimal totalAmount,
        String notes,
        List<ItemResponse> items,
        Instant createdAt
) {
    public record ItemResponse(
            Long id,
            Long productId,
            String sku,
            String productName,
            int quantity,
            BigDecimal unitCost,
            BigDecimal lineTotal
    ) {
        public static ItemResponse from(PurchaseOrderItem item) {
            return new ItemResponse(
                    item.getId(),
                    item.getProduct().getId(),
                    item.getProduct().getSku(),
                    item.getProduct().getName(),
                    item.getQuantity(),
                    item.getUnitCost(),
                    item.getLineTotal()
            );
        }
    }

    public static PurchaseOrderResponse from(PurchaseOrder po) {
        return new PurchaseOrderResponse(
                po.getId(),
                po.getPoNumber(),
                po.getSupplier().getId(),
                po.getSupplier().getName(),
                po.getOrderDate(),
                po.getExpectedDeliveryDate(),
                po.getStatus(),
                po.getTotalAmount(),
                po.getNotes(),
                po.getItems().stream().map(ItemResponse::from).toList(),
                po.getCreatedAt()
        );
    }
}
