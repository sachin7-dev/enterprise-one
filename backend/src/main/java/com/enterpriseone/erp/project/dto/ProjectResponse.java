package com.enterpriseone.erp.project.dto;

import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ProjectResponse(
        Long id,
        String projectCode,
        String name,
        String description,
        String clientName,
        Long managerEmployeeId,
        String managerName,
        LocalDate startDate,
        LocalDate deadline,
        ProjectStatus status,
        BigDecimal budget,
        int progressPercent,
        Instant createdAt
) {
    public static ProjectResponse from(Project p) {
        Long mgrId = p.getManager() != null ? p.getManager().getId() : null;
        String mgrName = p.getManager() != null
                ? p.getManager().getFirstName() + " " + p.getManager().getLastName()
                : null;
        return new ProjectResponse(
                p.getId(),
                p.getProjectCode(),
                p.getName(),
                p.getDescription(),
                p.getClientName(),
                mgrId,
                mgrName,
                p.getStartDate(),
                p.getDeadline(),
                p.getStatus(),
                p.getBudget(),
                p.getProgressPercent(),
                p.getCreatedAt()
        );
    }
}
