package com.enterpriseone.erp.employee.dto;

import com.enterpriseone.erp.employee.entity.Department;

public record DepartmentResponse(
        Long id,
        String code,
        String name,
        String description,
        Long managerEmployeeId,
        String managerName,
        boolean active
) {
    public static DepartmentResponse from(Department dept) {
        Long managerId = dept.getManager() != null ? dept.getManager().getId() : null;
        String managerName = dept.getManager() != null
                ? dept.getManager().getFirstName() + " " + dept.getManager().getLastName()
                : null;
        return new DepartmentResponse(
                dept.getId(),
                dept.getCode(),
                dept.getName(),
                dept.getDescription(),
                managerId,
                managerName,
                dept.isActive()
        );
    }
}
