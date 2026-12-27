package com.enterpriseone.erp.project.dto;

import com.enterpriseone.erp.project.entity.TaskPriority;
import com.enterpriseone.erp.project.entity.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record ProjectTaskRequest(
        Long assigneeEmployeeId,

        @NotBlank(message = "Task title is required")
        @Size(max = 180)
        String title,

        @Size(max = 1000)
        String description,

        TaskPriority priority,
        TaskStatus status,
        LocalDate dueDate
) {
}
