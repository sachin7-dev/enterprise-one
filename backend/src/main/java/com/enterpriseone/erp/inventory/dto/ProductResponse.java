package com.enterpriseone.erp.inventory.dto;

import com.enterpriseone.erp.inventory.entity.Product;
import java.math.BigDecimal;

public record ProductResponse(
        Long id,
        String sku,
        String name,
        String category,
        String description,
        Long supplierId,
        String supplierName,
        BigDecimal unitPrice,
        int stockQuantity,
        int reorderLevel,
        boolean lowStock,
        String unitOfMeasure,
        boolean active
) {
    public static ProductResponse from(Product p) {
        return new ProductResponse(
                p.getId(),
                p.getSku(),
                p.getName(),
                p.getCategory(),
                p.getDescription(),
                p.getSupplier() != null ? p.getSupplier().getId() : null,
                p.getSupplier() != null ? p.getSupplier().getName() : null,
                p.getUnitPrice(),
                p.getStockQuantity(),
                p.getReorderLevel(),
                p.getStockQuantity() <= p.getReorderLevel(),
                p.getUnitOfMeasure(),
                p.isActive()
        );
    }
}
