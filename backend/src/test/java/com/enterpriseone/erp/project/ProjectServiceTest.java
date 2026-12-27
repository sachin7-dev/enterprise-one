package com.enterpriseone.erp.project;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.project.dto.AssignProjectMemberRequest;
import com.enterpriseone.erp.project.dto.ProjectRequest;
import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.entity.ProjectTask;
import com.enterpriseone.erp.project.entity.TaskStatus;
import com.enterpriseone.erp.project.repository.ProjectMemberRepository;
import com.enterpriseone.erp.project.repository.ProjectRepository;
import com.enterpriseone.erp.project.repository.ProjectTaskRepository;
import com.enterpriseone.erp.project.service.ProjectService;
import com.enterpriseone.erp.security.CustomUserDetails;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@ExtendWith(MockitoExtension.class)
class ProjectServiceTest {

    @Mock private ProjectRepository projectRepository;
    @Mock private ProjectMemberRepository projectMemberRepository;
    @Mock private ProjectTaskRepository projectTaskRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private NotificationService notificationService;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private ProjectService projectService;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private User user(Long id, RoleName roleName) {
        Role role = new Role();
        role.setName(roleName);
        User u = new User();
        u.setId(id);
        u.setUsername("u" + id);
        u.setEmail("u" + id + "@enterpriseone.local");
        u.setPasswordHash("pw");
        u.setRoles(Set.of(role));
        return u;
    }

    @Test
    void validatesProjectDatesDuplicateMemberAndUpcomingReminders() {
        assertThatThrownBy(() -> projectService.create(new ProjectRequest(
                "ERP", null, "Client", null,
                LocalDate.of(2026, 7, 10), LocalDate.of(2026, 7, 1),
                ProjectStatus.PLANNED, BigDecimal.TEN)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("deadline cannot precede start date");

        Project proj = new Project();
        proj.setId(5L);
        proj.setProjectCode("PRJ-2026-0005");
        proj.setName("Analytics Upgrade");
        proj.setDeadline(LocalDate.now().plusDays(2));
        proj.setProgressPercent(40);

        User mgrUser = user(7L, RoleName.ROLE_MANAGER);
        Employee mgr = new Employee();
        mgr.setId(15L);
        mgr.setUser(mgrUser);
        proj.setManager(mgr);

        when(projectRepository.findById(5L)).thenReturn(Optional.of(proj));
        when(employeeRepository.findById(15L)).thenReturn(Optional.of(mgr));
        when(projectMemberRepository.existsByProjectIdAndEmployeeId(5L, 15L)).thenReturn(true);

        assertThatThrownBy(() -> projectService.assignMember(5L, new AssignProjectMemberRequest(15L, "Lead")))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        when(projectRepository.findByStatusInAndDeadlineBetween(any(), any(), any())).thenReturn(List.of(proj));
        int sent = projectService.sendUpcomingDeadlineReminders(3);
        assertThat(sent).isEqualTo(1);
        verify(notificationService).notifyUser(eq(mgrUser), eq(NotificationCategory.PROJECT), any(), any(), eq(true));
    }

    @Test
    void enforcesTaskOwnershipForEmployeesAndRecalculatesProgress() {
        Project project = new Project();
        project.setId(11L);
        project.setProjectCode("PRJ-2026-0011");

        User assigneeUser = user(50L, RoleName.ROLE_EMPLOYEE);
        Employee assignee = new Employee();
        assignee.setId(21L);
        assignee.setFirstName("Riya");
        assignee.setLastName("Sen");
        assignee.setUser(assigneeUser);

        User outsiderUser = user(99L, RoleName.ROLE_EMPLOYEE);
        Employee outsider = new Employee();
        outsider.setId(29L);
        outsider.setUser(outsiderUser);

        ProjectTask task = new ProjectTask();
        task.setId(33L);
        task.setProject(project);
        task.setAssignee(assignee);
        task.setTitle("Implement Dashboard");
        task.setStatus(TaskStatus.TODO);

        when(projectTaskRepository.findById(33L)).thenReturn(Optional.of(task));
        when(employeeRepository.findByUserId(99L)).thenReturn(Optional.of(outsider));
        when(projectMemberRepository.existsByProjectIdAndEmployeeId(11L, 29L)).thenReturn(false);

        CustomUserDetails outsiderPrincipal = new CustomUserDetails(outsiderUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(outsiderPrincipal, null, outsiderPrincipal.getAuthorities()));

        assertThatThrownBy(() -> projectService.updateTaskStatus(11L, 33L, TaskStatus.DONE))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Now assignee updates task -> succeeds and recalculates progress (2/3 = 67%)
        CustomUserDetails assigneePrincipal = new CustomUserDetails(assigneeUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(assigneePrincipal, null, assigneePrincipal.getAuthorities()));
        when(employeeRepository.findByUserId(50L)).thenReturn(Optional.of(assignee));
        when(projectTaskRepository.save(any(ProjectTask.class))).thenAnswer(inv -> inv.getArgument(0));
        when(projectTaskRepository.countByProjectId(11L)).thenReturn(3L);
        when(projectTaskRepository.countByProjectIdAndStatus(11L, TaskStatus.DONE)).thenReturn(2L);

        var updated = projectService.updateTaskStatus(11L, 33L, TaskStatus.DONE);
        assertThat(updated.status()).isEqualTo(TaskStatus.DONE);
        assertThat(updated.completedAt()).isNotNull();
        assertThat(project.getProgressPercent()).isEqualTo(67);
    }
}
