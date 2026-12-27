package com.enterpriseone.erp.payroll.dto;

import com.enterpriseone.erp.payroll.entity.Payroll;
import com.enterpriseone.erp.payroll.entity.PayrollStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record PayrollResponse(
        Long id,
        Long employeeId,
        String employeeCode,
        String employeeName,
        String departmentName,
        int payYear,
        int payMonth,
        int workingDays,
        int presentDays,
        BigDecimal basicSalary,
        BigDecimal totalAllowances,
        BigDecimal totalDeductions,
        BigDecimal taxAmount,
        BigDecimal netSalary,
        PayrollStatus status,
        Instant processedAt
) {
    public static PayrollResponse from(Payroll p) {
        return new PayrollResponse(
                p.getId(),
                p.getEmployee().getId(),
                p.getEmployee().getEmployeeCode(),
                p.getEmployee().getFirstName() + " " + p.getEmployee().getLastName(),
                p.getEmployee().getDepartment().getName(),
                p.getPayYear(),
                p.getPayMonth(),
                p.getWorkingDays(),
                p.getPresentDays(),
                p.getBasicSalary(),
                p.getTotalAllowances(),
                p.getTotalDeductions(),
                p.getTaxAmount(),
                p.getNetSalary(),
                p.getStatus(),
                p.getProcessedAt()
        );
    }
}
