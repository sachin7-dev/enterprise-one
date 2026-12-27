package com.enterpriseone.erp.project.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.project.dto.AssignProjectMemberRequest;
import com.enterpriseone.erp.project.dto.ProjectMemberResponse;
import com.enterpriseone.erp.project.dto.ProjectRequest;
import com.enterpriseone.erp.project.dto.ProjectResponse;
import com.enterpriseone.erp.project.dto.ProjectTaskRequest;
import com.enterpriseone.erp.project.dto.ProjectTaskResponse;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.entity.TaskStatus;
import com.enterpriseone.erp.project.service.ProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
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

@RestController
@RequestMapping("/api/v1/projects")
@Tag(name = "Projects", description = "Project planning, team assignments, tasks, and deadline alerts")
public class ProjectController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "projectCode", "name", "deadline", "status", "progressPercent");

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    @Operation(summary = "Search and paginate projects")
    public ApiResponse<PagedResponse<ProjectResponse>> search(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) ProjectStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", ALLOWED_SORTS);
        return ApiResponse.ok(projectService.search(query, status, pageable));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get project details")
    public ApiResponse<ProjectResponse> getById(@PathVariable Long id) {
        return ApiResponse.ok(projectService.getById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Create project")
    public ApiResponse<ProjectResponse> create(@Valid @RequestBody ProjectRequest request) {
        return ApiResponse.ok("Project created", projectService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Update project")
    public ApiResponse<ProjectResponse> update(@PathVariable Long id, @Valid @RequestBody ProjectRequest request) {
        return ApiResponse.ok("Project updated", projectService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Delete project")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        projectService.delete(id);
        return ApiResponse.ok("Project deleted", null);
    }

    @GetMapping("/{id}/members")
    @Operation(summary = "List assigned project members")
    public ApiResponse<List<ProjectMemberResponse>> listMembers(@PathVariable Long id) {
        return ApiResponse.ok(projectService.listMembers(id));
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Assign employee to project")
    public ApiResponse<ProjectMemberResponse> assignMember(
            @PathVariable Long id,
            @Valid @RequestBody AssignProjectMemberRequest request
    ) {
        return ApiResponse.ok("Employee assigned to project", projectService.assignMember(id, request));
    }

    @DeleteMapping("/{id}/members/{employeeId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Remove employee from project")
    public ApiResponse<Void> removeMember(@PathVariable Long id, @PathVariable Long employeeId) {
        projectService.removeMember(id, employeeId);
        return ApiResponse.ok("Member removed", null);
    }

    @GetMapping("/{id}/tasks")
    @Operation(summary = "List project tasks")
    public ApiResponse<List<ProjectTaskResponse>> listTasks(@PathVariable Long id) {
        return ApiResponse.ok(projectService.listTasks(id));
    }

    @PostMapping("/{id}/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Create project task")
    public ApiResponse<ProjectTaskResponse> createTask(
            @PathVariable Long id,
            @Valid @RequestBody ProjectTaskRequest request
    ) {
        return ApiResponse.ok("Task created", projectService.createTask(id, request));
    }

    @PatchMapping("/{id}/tasks/{taskId}/status")
    @Operation(summary = "Update task status and recalculate project progress")
    public ApiResponse<ProjectTaskResponse> updateTaskStatus(
            @PathVariable Long id,
            @PathVariable Long taskId,
            @RequestParam TaskStatus status
    ) {
        return ApiResponse.ok("Task status updated", projectService.updateTaskStatus(id, taskId, status));
    }

    @PostMapping("/reminders/check")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Trigger deadline reminders for projects due within N days")
    public ApiResponse<Map<String, Integer>> triggerReminders(@RequestParam(defaultValue = "3") int daysAhead) {
        int count = projectService.sendUpcomingDeadlineReminders(daysAhead);
        return ApiResponse.ok("Deadline reminders processed", Map.of("remindersSent", count));
    }
}
