package com.enterpriseone.erp.payroll.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.payroll.dto.SalaryComponentRequest;
import com.enterpriseone.erp.payroll.dto.SalaryComponentResponse;
import com.enterpriseone.erp.payroll.service.SalaryComponentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payroll/components")
@Tag(name = "Salary Components", description = "Salary structure allowances, deductions, and taxes")
public class SalaryComponentController {

    private final SalaryComponentService salaryComponentService;

    public SalaryComponentController(SalaryComponentService salaryComponentService) {
        this.salaryComponentService = salaryComponentService;
    }

    @GetMapping
    @Operation(summary = "List active salary components for an employee")
    public ApiResponse<List<SalaryComponentResponse>> list(@RequestParam(required = false) Long employeeId) {
        return ApiResponse.ok(salaryComponentService.listForEmployee(employeeId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    @Operation(summary = "Add a salary component to an employee structure")
    public ApiResponse<SalaryComponentResponse> create(@Valid @RequestBody SalaryComponentRequest request) {
        return ApiResponse.ok("Salary component created", salaryComponentService.create(request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'FINANCE')")
    @Operation(summary = "Deactivate a salary component")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        salaryComponentService.deactivate(id);
        return ApiResponse.ok("Salary component deactivated", null);
    }
}
