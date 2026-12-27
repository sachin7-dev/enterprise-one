package com.enterpriseone.erp.inventory.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SupplierRequest(
        @NotBlank(message = "Supplier code is required")
        @Size(max = 30)
        String supplierCode,

        @NotBlank(message = "Supplier name is required")
        @Size(max = 150)
        String name,

        @Size(max = 100)
        String contactPerson,

        @NotBlank(message = "Email is required")
        @Email
        @Size(max = 150)
        String email,

        @Size(max = 30)
        String phone,

        @Size(max = 500)
        String address,

        Boolean active
) {
}
