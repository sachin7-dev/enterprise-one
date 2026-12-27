package com.enterpriseone.erp.auth.controller;

import com.enterpriseone.erp.auth.dto.CreateUserRequest;
import com.enterpriseone.erp.auth.dto.UpdateUserRolesRequest;
import com.enterpriseone.erp.auth.dto.UpdateUserStatusRequest;
import com.enterpriseone.erp.auth.dto.UserSummaryResponse;
import com.enterpriseone.erp.auth.service.UserManagementService;
import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.security.SecurityUtils;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative endpoints for user provisioning, role assignment, and account lock/enable controls.
 */
@RestController
@RequestMapping("/api/v1/users")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "User Management", description = "Admin-only RBAC user and role governance")
public class UserManagementController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "username", "email", "createdAt");

    private final UserManagementService userManagementService;

    public UserManagementController(UserManagementService userManagementService) {
        this.userManagementService = userManagementService;
    }

    @GetMapping
    @Operation(summary = "List all user accounts (Admin only)")
    public ApiResponse<PagedResponse<UserSummaryResponse>> listUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", ALLOWED_SORTS);
        return ApiResponse.ok(userManagementService.listUsers(pageable));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a user with explicit RBAC roles (Admin only)")
    public ApiResponse<UserSummaryResponse> createUser(@Valid @RequestBody CreateUserRequest request) {
        UserSummaryResponse created = userManagementService.createUser(
                request,
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername()
        );
        return ApiResponse.ok("User created successfully", created);
    }

    @PutMapping("/{id}/roles")
    @Operation(summary = "Assign roles to an existing user (Admin only)")
    public ApiResponse<UserSummaryResponse> updateRoles(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRolesRequest request
    ) {
        UserSummaryResponse updated = userManagementService.updateUserRoles(
                id,
                request,
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername()
        );
        return ApiResponse.ok("User roles updated", updated);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Enable, disable, or unlock a user account (Admin only)")
    public ApiResponse<UserSummaryResponse> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request
    ) {
        UserSummaryResponse updated = userManagementService.updateUserStatus(
                id,
                request,
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername()
        );
        return ApiResponse.ok("User account status updated", updated);
    }
}
