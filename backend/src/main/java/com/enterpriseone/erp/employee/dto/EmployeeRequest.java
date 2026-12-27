package com.enterpriseone.erp.employee.dto;

import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record EmployeeRequest(
        Long userId,

        @NotNull(message = "Department is required")
        Long departmentId,

        @NotNull(message = "Designation is required")
        Long designationId,

        @NotBlank(message = "First name is required")
        @Size(max = 80)
        String firstName,

        @NotBlank(message = "Last name is required")
        @Size(max = 80)
        String lastName,

        @NotBlank(message = "Work email is required")
        @Email
        @Size(max = 150)
        String workEmail,

        @Size(max = 30)
        String phone,

        @Size(max = 500)
        String address,

        LocalDate dateOfBirth,

        @NotNull(message = "Joining date is required")
        LocalDate joiningDate,

        @NotNull(message = "Base salary is required")
        @DecimalMin(value = "0.00", message = "Base salary cannot be negative")
        BigDecimal baseSalary,

        EmploymentStatus employmentStatus
) {
}
