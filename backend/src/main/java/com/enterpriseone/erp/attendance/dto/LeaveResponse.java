package com.enterpriseone.erp.attendance.dto;

import com.enterpriseone.erp.attendance.entity.LeaveRequest;
import com.enterpriseone.erp.attendance.entity.LeaveStatus;
import com.enterpriseone.erp.attendance.entity.LeaveType;
import java.time.Instant;
import java.time.LocalDate;

public record LeaveResponse(
        Long id,
        Long employeeId,
        String employeeCode,
        String employeeName,
        LeaveType leaveType,
        LocalDate startDate,
        LocalDate endDate,
        int totalDays,
        String reason,
        LeaveStatus status,
        Long approvedByEmployeeId,
        String approvedByName,
        Instant reviewedAt,
        String reviewerComment,
        Instant createdAt
) {
    public static LeaveResponse from(LeaveRequest l) {
        Long approverId = l.getApprovedBy() != null ? l.getApprovedBy().getId() : null;
        String approverName = l.getApprovedBy() != null
                ? l.getApprovedBy().getFirstName() + " " + l.getApprovedBy().getLastName()
                : null;
        return new LeaveResponse(
                l.getId(),
                l.getEmployee().getId(),
                l.getEmployee().getEmployeeCode(),
                l.getEmployee().getFirstName() + " " + l.getEmployee().getLastName(),
                l.getLeaveType(),
                l.getStartDate(),
                l.getEndDate(),
                l.getTotalDays(),
                l.getReason(),
                l.getStatus(),
                approverId,
                approverName,
                l.getReviewedAt(),
                l.getReviewerComment(),
                l.getCreatedAt()
        );
    }
}
