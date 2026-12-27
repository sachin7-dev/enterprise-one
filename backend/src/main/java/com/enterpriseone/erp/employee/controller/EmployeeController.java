package com.enterpriseone.erp.employee.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.employee.dto.EmployeeRequest;
import com.enterpriseone.erp.employee.dto.EmployeeResponse;
import com.enterpriseone.erp.employee.dto.ResignEmployeeRequest;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.service.EmployeeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/employees")
@Tag(name = "Employees", description = "Employee master profiles, search, and lifecycle management")
public class EmployeeController {

    private static final Set<String> ALLOWED_SORTS = Set.of(
            "id", "employeeCode", "firstName", "lastName", "joiningDate", "employmentStatus"
    );

    private final EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE')")
    @Operation(summary = "Search and paginate employees")
    public ApiResponse<PagedResponse<EmployeeResponse>> search(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) EmploymentStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", ALLOWED_SORTS);
        return ApiResponse.ok(employeeService.search(query, departmentId, status, pageable));
    }

    @GetMapping("/me")
    @Operation(summary = "Get linked employee profile for the signed-in user")
    public ApiResponse<EmployeeResponse> me() {
        return ApiResponse.ok(employeeService.getMyProfile());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get employee profile by ID")
    public ApiResponse<EmployeeResponse> getById(@PathVariable Long id) {
        return ApiResponse.ok(employeeService.getById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Create employee with auto-generated ID")
    public ApiResponse<EmployeeResponse> create(@Valid @RequestBody EmployeeRequest request) {
        return ApiResponse.ok("Employee created", employeeService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Update employee profile and assignments")
    public ApiResponse<EmployeeResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody EmployeeRequest request
    ) {
        return ApiResponse.ok("Employee updated", employeeService.update(id, request));
    }

    @PostMapping("/{id}/resign")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Record employee resignation date")
    public ApiResponse<EmployeeResponse> resign(
            @PathVariable Long id,
            @Valid @RequestBody ResignEmployeeRequest request
    ) {
        return ApiResponse.ok("Resignation recorded", employeeService.recordResignation(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Delete employee record")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        employeeService.delete(id);
        return ApiResponse.ok("Employee deleted", null);
    }
}
