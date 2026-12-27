package com.enterpriseone.erp.project.dto;

import com.enterpriseone.erp.project.entity.ProjectMember;
import java.time.Instant;

public record ProjectMemberResponse(
        Long id,
        Long projectId,
        Long employeeId,
        String employeeCode,
        String employeeName,
        String projectRole,
        Instant assignedAt
) {
    public static ProjectMemberResponse from(ProjectMember m) {
        return new ProjectMemberResponse(
                m.getId(),
                m.getProject().getId(),
                m.getEmployee().getId(),
                m.getEmployee().getEmployeeCode(),
                m.getEmployee().getFirstName() + " " + m.getEmployee().getLastName(),
                m.getProjectRole(),
                m.getAssignedAt()
        );
    }
}
