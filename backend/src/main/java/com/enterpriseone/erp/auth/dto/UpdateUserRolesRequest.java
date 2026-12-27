package com.enterpriseone.erp.auth.dto;

import com.enterpriseone.erp.auth.entity.RoleName;
import jakarta.validation.constraints.NotEmpty;
import java.util.Set;

public record UpdateUserRolesRequest(
        @NotEmpty(message = "At least one role must be assigned")
        Set<RoleName> roles
) {
}
