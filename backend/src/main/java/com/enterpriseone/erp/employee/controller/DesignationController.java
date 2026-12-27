package com.enterpriseone.erp.employee.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.employee.dto.DesignationRequest;
import com.enterpriseone.erp.employee.dto.DesignationResponse;
import com.enterpriseone.erp.employee.service.DesignationService;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/designations")
@Tag(name = "Designations", description = "Job title and grade management")
public class DesignationController {

    private final DesignationService designationService;

    public DesignationController(DesignationService designationService) {
        this.designationService = designationService;
    }

    @GetMapping
    @Operation(summary = "List all designations")
    public ApiResponse<List<DesignationResponse>> list() {
        return ApiResponse.ok(designationService.listAll());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Create designation")
    public ApiResponse<DesignationResponse> create(@Valid @RequestBody DesignationRequest request) {
        return ApiResponse.ok("Designation created", designationService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Update designation")
    public ApiResponse<DesignationResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody DesignationRequest request
    ) {
        return ApiResponse.ok("Designation updated", designationService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Delete designation")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        designationService.delete(id);
        return ApiResponse.ok("Designation deleted", null);
    }
}
