package com.enterpriseone.erp.employee.dto;

import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record EmployeeResponse(
        Long id,
        String employeeCode,
        Long userId,
        Long departmentId,
        String departmentName,
        Long designationId,
        String designationTitle,
        String firstName,
        String lastName,
        String fullName,
        String workEmail,
        String phone,
        String address,
        LocalDate dateOfBirth,
        LocalDate joiningDate,
        LocalDate resignationDate,
        BigDecimal baseSalary,
        EmploymentStatus employmentStatus,
        Instant createdAt
) {
    public static EmployeeResponse from(Employee emp) {
        return new EmployeeResponse(
                emp.getId(),
                emp.getEmployeeCode(),
                emp.getUser() != null ? emp.getUser().getId() : null,
                emp.getDepartment().getId(),
                emp.getDepartment().getName(),
                emp.getDesignation().getId(),
                emp.getDesignation().getTitle(),
                emp.getFirstName(),
                emp.getLastName(),
                emp.getFirstName() + " " + emp.getLastName(),
                emp.getWorkEmail(),
                emp.getPhone(),
                emp.getAddress(),
                emp.getDateOfBirth(),
                emp.getJoiningDate(),
                emp.getResignationDate(),
                emp.getBaseSalary(),
                emp.getEmploymentStatus(),
                emp.getCreatedAt()
        );
    }
}
