package com.enterpriseone.erp.inventory.dto;

import com.enterpriseone.erp.inventory.entity.Supplier;

public record SupplierResponse(
        Long id,
        String supplierCode,
        String name,
        String contactPerson,
        String email,
        String phone,
        String address,
        boolean active
) {
    public static SupplierResponse from(Supplier s) {
        return new SupplierResponse(
                s.getId(),
                s.getSupplierCode(),
                s.getName(),
                s.getContactPerson(),
                s.getEmail(),
                s.getPhone(),
                s.getAddress(),
                s.isActive()
        );
    }
}
