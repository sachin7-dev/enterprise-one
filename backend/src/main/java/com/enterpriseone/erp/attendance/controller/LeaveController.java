package com.enterpriseone.erp.attendance.controller;

import com.enterpriseone.erp.attendance.dto.ApplyLeaveRequest;
import com.enterpriseone.erp.attendance.dto.LeaveResponse;
import com.enterpriseone.erp.attendance.dto.ReviewLeaveRequest;
import com.enterpriseone.erp.attendance.entity.LeaveStatus;
import com.enterpriseone.erp.attendance.service.LeaveService;
import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/leaves")
@Tag(name = "Leaves", description = "Leave applications, approvals, and cancellations")
public class LeaveController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "startDate", "status", "createdAt");

    private final LeaveService leaveService;

    public LeaveController(LeaveService leaveService) {
        this.leaveService = leaveService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Submit a leave application")
    public ApiResponse<LeaveResponse> apply(@Valid @RequestBody ApplyLeaveRequest request) {
        return ApiResponse.ok("Leave request submitted", leaveService.apply(request));
    }

    @GetMapping
    @Operation(summary = "List and filter leave requests")
    public ApiResponse<PagedResponse<LeaveResponse>> search(
            @RequestParam(required = false) Long employeeId,
            @RequestParam(required = false) LeaveStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "createdAt", ALLOWED_SORTS);
        return ApiResponse.ok(leaveService.search(employeeId, status, pageable));
    }

    @PatchMapping("/{id}/review")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'MANAGER')")
    @Operation(summary = "Approve or reject a pending leave request")
    public ApiResponse<LeaveResponse> review(
            @PathVariable Long id,
            @Valid @RequestBody ReviewLeaveRequest request
    ) {
        return ApiResponse.ok("Leave request reviewed", leaveService.review(id, request));
    }

    @PatchMapping("/{id}/cancel")
    @Operation(summary = "Cancel a pending leave request")
    public ApiResponse<LeaveResponse> cancel(@PathVariable Long id) {
        return ApiResponse.ok("Leave request cancelled", leaveService.cancel(id));
    }
}
