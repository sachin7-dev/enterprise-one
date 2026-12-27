package com.enterpriseone.erp.project.dto;

import com.enterpriseone.erp.project.entity.ProjectTask;
import com.enterpriseone.erp.project.entity.TaskPriority;
import com.enterpriseone.erp.project.entity.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;

public record ProjectTaskResponse(
        Long id,
        Long projectId,
        Long assigneeEmployeeId,
        String assigneeName,
        String title,
        String description,
        TaskPriority priority,
        TaskStatus status,
        LocalDate dueDate,
        Instant completedAt,
        Instant createdAt
) {
    public static ProjectTaskResponse from(ProjectTask t) {
        Long assigneeId = t.getAssignee() != null ? t.getAssignee().getId() : null;
        String assigneeName = t.getAssignee() != null
                ? t.getAssignee().getFirstName() + " " + t.getAssignee().getLastName()
                : null;
        return new ProjectTaskResponse(
                t.getId(),
                t.getProject().getId(),
                assigneeId,
                assigneeName,
                t.getTitle(),
                t.getDescription(),
                t.getPriority(),
                t.getStatus(),
                t.getDueDate(),
                t.getCompletedAt(),
                t.getCreatedAt()
        );
    }
}
