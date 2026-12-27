package com.enterpriseone.erp.project.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.project.dto.AssignProjectMemberRequest;
import com.enterpriseone.erp.project.dto.ProjectMemberResponse;
import com.enterpriseone.erp.project.dto.ProjectRequest;
import com.enterpriseone.erp.project.dto.ProjectResponse;
import com.enterpriseone.erp.project.dto.ProjectTaskRequest;
import com.enterpriseone.erp.project.dto.ProjectTaskResponse;
import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.entity.ProjectMember;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.entity.ProjectTask;
import com.enterpriseone.erp.project.entity.TaskPriority;
import com.enterpriseone.erp.project.entity.TaskStatus;
import com.enterpriseone.erp.project.repository.ProjectMemberRepository;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import com.enterpriseone.erp.project.repository.ProjectTaskRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages projects, team member assignments, task execution, progress recalculation, and deadline reminders.
 */
@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final ProjectTaskRepository projectTaskRepository;
    private final EmployeeRepository employeeRepository;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    public ProjectService(
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            ProjectTaskRepository projectTaskRepository,
            EmployeeRepository employeeRepository,
            NotificationService notificationService,
            ApplicationEventPublisher eventPublisher
    ) {
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.projectTaskRepository = projectTaskRepository;
        this.employeeRepository = employeeRepository;
        this.notificationService = notificationService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProjectResponse> search(String query, ProjectStatus status, Pageable pageable) {
        Specification<Project> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String like = "%" + query.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("projectCode")), like),
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("clientName")), like)
                ));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<ProjectResponse> page = projectRepository.findAll(spec, pageable).map(ProjectResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public ProjectResponse getById(Long id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
        return ProjectResponse.from(project);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public ProjectResponse create(ProjectRequest request) {
        validateDates(request.startDate(), request.deadline());
        Project project = new Project();
        project.setProjectCode(generateNextProjectCode());
        applyProjectFields(project, request);
        Project saved = projectRepository.save(project);

        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                "CREATE_PROJECT",
                "PROJECT",
                String.valueOf(saved.getId()),
                "Created project " + saved.getProjectCode(),
                null
        ));
        return ProjectResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public ProjectResponse update(Long id, ProjectRequest request) {
        validateDates(request.startDate(), request.deadline());
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
        applyProjectFields(project, request);
        return ProjectResponse.from(projectRepository.save(project));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public void delete(Long id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
        projectRepository.delete(project);
    }

    @Transactional(readOnly = true)
    public List<ProjectMemberResponse> listMembers(Long projectId) {
        ensureProjectExists(projectId);
        return projectMemberRepository.findByProjectId(projectId).stream()
                .map(ProjectMemberResponse::from)
                .toList();
    }

    @Transactional
    public ProjectMemberResponse assignMember(Long projectId, AssignProjectMemberRequest request) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project", projectId));
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee", request.employeeId()));

        if (projectMemberRepository.existsByProjectIdAndEmployeeId(projectId, request.employeeId())) {
            throw new BusinessException("Employee is already assigned to this project", HttpStatus.CONFLICT);
        }

        ProjectMember member = new ProjectMember();
        member.setProject(project);
        member.setEmployee(employee);
        member.setProjectRole(request.projectRole().trim());
        member.setAssignedAt(Instant.now());
        ProjectMember saved = projectMemberRepository.save(member);

        if (employee.getUser() != null) {
            notificationService.notifyUser(
                    employee.getUser(),
                    NotificationCategory.PROJECT,
                    "Assigned to Project " + project.getProjectCode(),
                    "You have been assigned to project '" + project.getName() + "' as " + saved.getProjectRole() + ".",
                    false
            );
        }

        return ProjectMemberResponse.from(saved);
    }

    @Transactional
    public void removeMember(Long projectId, Long employeeId) {
        ProjectMember member = projectMemberRepository.findByProjectIdAndEmployeeId(projectId, employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("ProjectMember", projectId + ":" + employeeId));
        projectMemberRepository.delete(member);
    }

    @Transactional(readOnly = true)
    public List<ProjectTaskResponse> listTasks(Long projectId) {
        ensureProjectExists(projectId);
        return projectTaskRepository.findByProjectIdOrderByDueDateAsc(projectId).stream()
                .map(ProjectTaskResponse::from)
                .toList();
    }

    @Transactional
    public ProjectTaskResponse createTask(Long projectId, ProjectTaskRequest request) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project", projectId));

        ProjectTask task = new ProjectTask();
        task.setProject(project);
        applyTaskFields(task, request);
        if (task.getStatus() == TaskStatus.DONE) {
            task.setCompletedAt(Instant.now());
        }

        ProjectTask saved = projectTaskRepository.save(task);
        recalculateProgress(project);

        if (saved.getAssignee() != null && saved.getAssignee().getUser() != null) {
            notificationService.notifyUser(
                    saved.getAssignee().getUser(),
                    NotificationCategory.PROJECT,
                    "New Task Assigned: " + saved.getTitle(),
                    "You were assigned task '" + saved.getTitle() + "' on project " + project.getName() + ".",
                    false
            );
        }

        return ProjectTaskResponse.from(saved);
    }

    @Transactional
    public ProjectTaskResponse updateTaskStatus(Long projectId, Long taskId, TaskStatus newStatus) {
        ProjectTask task = projectTaskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("ProjectTask", taskId));
        if (!task.getProject().getId().equals(projectId)) {
            throw new BusinessException("Task does not belong to project " + projectId, HttpStatus.BAD_REQUEST);
        }

        if (!SecurityUtils.hasAnyRole("ADMIN", "MANAGER")) {
            Long currentUserId = SecurityUtils.getCurrentUserId();
            Employee currentEmployee = currentUserId != null
                    ? employeeRepository.findByUserId(currentUserId).orElse(null)
                    : null;
            boolean isAssignee = task.getAssignee() != null
                    && task.getAssignee().getUser() != null
                    && task.getAssignee().getUser().getId().equals(currentUserId);
            boolean isMember = currentEmployee != null
                    && projectMemberRepository.existsByProjectIdAndEmployeeId(projectId, currentEmployee.getId());
            if (!isAssignee && !isMember) {
                throw new BusinessException("You are not assigned to this project or task", HttpStatus.FORBIDDEN);
            }
        }

        task.setStatus(newStatus);
        task.setCompletedAt(newStatus == TaskStatus.DONE ? Instant.now() : null);
        ProjectTask saved = projectTaskRepository.save(task);
        recalculateProgress(task.getProject());
        return ProjectTaskResponse.from(saved);
    }

    @Transactional
    public int sendUpcomingDeadlineReminders(int daysAhead) {
        LocalDate today = LocalDate.now();
        LocalDate horizon = today.plusDays(Math.max(1, daysAhead));
        List<Project> upcoming = projectRepository.findByStatusInAndDeadlineBetween(
                List.of(ProjectStatus.PLANNED, ProjectStatus.IN_PROGRESS),
                today,
                horizon
        );

        int sent = 0;
        for (Project p : upcoming) {
            if (p.getManager() != null && p.getManager().getUser() != null) {
                notificationService.notifyUser(
                        p.getManager().getUser(),
                        NotificationCategory.PROJECT,
                        "Upcoming Project Deadline: " + p.getProjectCode(),
                        "Project '" + p.getName() + "' has an upcoming deadline on " + p.getDeadline()
                                + " (progress: " + p.getProgressPercent() + "%).",
                        true
                );
                sent++;
            }
        }
        return sent;
    }

    private void recalculateProgress(Project project) {
        long total = projectTaskRepository.countByProjectId(project.getId());
        long done = projectTaskRepository.countByProjectIdAndStatus(project.getId(), TaskStatus.DONE);
        int percent = total == 0 ? 0 : (int) Math.round((done * 100.0) / total);
        project.setProgressPercent(percent);
        projectRepository.save(project);
    }

    private void applyProjectFields(Project p, ProjectRequest request) {
        p.setName(request.name().trim());
        p.setDescription(request.description());
        p.setClientName(request.clientName());
        p.setStartDate(request.startDate());
        p.setDeadline(request.deadline());
        p.setBudget(request.budget() != null ? request.budget() : BigDecimal.ZERO);
        if (request.status() != null) {
            p.setStatus(request.status());
        }
        if (request.managerEmployeeId() != null) {
            Employee manager = employeeRepository.findById(request.managerEmployeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager employee", request.managerEmployeeId()));
            p.setManager(manager);
        } else {
            p.setManager(null);
        }
    }

    private void applyTaskFields(ProjectTask task, ProjectTaskRequest request) {
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setPriority(request.priority() != null ? request.priority() : TaskPriority.MEDIUM);
        task.setStatus(request.status() != null ? request.status() : TaskStatus.TODO);
        task.setDueDate(request.dueDate());
        if (request.assigneeEmployeeId() != null) {
            Employee assignee = employeeRepository.findById(request.assigneeEmployeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Employee", request.assigneeEmployeeId()));
            task.setAssignee(assignee);
        } else {
            task.setAssignee(null);
        }
    }

    private void ensureProjectExists(Long projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new ResourceNotFoundException("Project", projectId);
        }
    }

    private void validateDates(LocalDate start, LocalDate deadline) {
        if (deadline != null && deadline.isBefore(start)) {
            throw new BusinessException("Project deadline cannot precede start date", HttpStatus.BAD_REQUEST);
        }
    }

    private String generateNextProjectCode() {
        String prefix = "PRJ-" + Year.now().getValue() + "-";
        int nextSeq = projectRepository.findTopByProjectCodeStartingWithOrderByProjectCodeDesc(prefix)
                .map(last -> Integer.parseInt(last.getProjectCode().substring(prefix.length())) + 1)
                .orElse(1);
        return String.format("%s%04d", prefix, nextSeq);
    }
}
