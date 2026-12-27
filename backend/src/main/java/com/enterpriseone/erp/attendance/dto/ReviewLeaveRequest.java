package com.enterpriseone.erp.attendance.dto;

import jakarta.validation.constraints.Size;

public record ReviewLeaveRequest(
        boolean approved,
        @Size(max = 500)
        String reviewerComment
) {
}
