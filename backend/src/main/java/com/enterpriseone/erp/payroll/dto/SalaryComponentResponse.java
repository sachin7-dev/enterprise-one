package com.enterpriseone.erp.payroll.dto;

import com.enterpriseone.erp.payroll.entity.SalaryComponent;
import com.enterpriseone.erp.payroll.entity.SalaryComponentType;
import java.math.BigDecimal;

public record SalaryComponentResponse(
        Long id,
        Long employeeId,
        String employeeName,
        String componentName,
        SalaryComponentType componentType,
        BigDecimal amount,
        boolean percentage,
        boolean active
) {
    public static SalaryComponentResponse from(SalaryComponent sc) {
        return new SalaryComponentResponse(
                sc.getId(),
                sc.getEmployee().getId(),
                sc.getEmployee().getFirstName() + " " + sc.getEmployee().getLastName(),
                sc.getComponentName(),
                sc.getComponentType(),
                sc.getAmount(),
                sc.isPercentage(),
                sc.isActive()
        );
    }
}
