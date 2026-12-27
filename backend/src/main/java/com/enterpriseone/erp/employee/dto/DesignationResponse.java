package com.enterpriseone.erp.employee.dto;

import com.enterpriseone.erp.employee.entity.Designation;

public record DesignationResponse(
        Long id,
        String code,
        String title,
        int gradeLevel,
        String description,
        boolean active
) {
    public static DesignationResponse from(Designation d) {
        return new DesignationResponse(
                d.getId(),
                d.getCode(),
                d.getTitle(),
                d.getGradeLevel(),
                d.getDescription(),
                d.isActive()
        );
    }
}
