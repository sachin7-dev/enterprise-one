package com.enterpriseone.erp.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.RoleRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.DesignationRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.finance.dto.InvoiceRequest;
import com.enterpriseone.erp.finance.dto.RecordPaymentRequest;
import com.enterpriseone.erp.finance.entity.PaymentMethod;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.payroll.entity.Payroll;
import com.enterpriseone.erp.payroll.entity.PayrollStatus;
import com.enterpriseone.erp.payroll.repository.PayrollRepository;
import com.enterpriseone.erp.project.dto.ProjectRequest;
import com.enterpriseone.erp.project.dto.ProjectTaskRequest;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import com.enterpriseone.erp.project.entity.TaskPriority;
import com.enterpriseone.erp.project.entity.TaskStatus;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ControllerSecurityAndEdgeCasesIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private DesignationRepository designationRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private PayrollRepository payrollRepository;
    @Autowired private NotificationService notificationService;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private String adminToken;
    private String emp1Token;
    private String emp2Token;
    private User emp1User;
    private User emp2User;
    private Employee emp1;
    private Employee emp2;

    @BeforeEach
    void setupUsers() {
        Role adminRole = roleRepository.findByName(RoleName.ROLE_ADMIN).orElseThrow();
        Role empRole = roleRepository.findByName(RoleName.ROLE_EMPLOYEE).orElseThrow();

        User admin = new User();
        admin.setUsername("rbac.admin");
        admin.setEmail("rbac.admin@enterpriseone.local");
        admin.setPasswordHash(passwordEncoder.encode("AdminPass!1"));
        admin.setRoles(Set.of(adminRole));
        admin = userRepository.save(admin);
        adminToken = jwtService.generateAccessToken(new CustomUserDetails(admin));

        emp1User = new User();
        emp1User.setUsername("rbac.emp1");
        emp1User.setEmail("rbac.emp1@enterpriseone.local");
        emp1User.setPasswordHash(passwordEncoder.encode("EmpPass!1"));
        emp1User.setRoles(Set.of(empRole));
        emp1User = userRepository.save(emp1User);
        emp1Token = jwtService.generateAccessToken(new CustomUserDetails(emp1User));

        emp2User = new User();
        emp2User.setUsername("rbac.emp2");
        emp2User.setEmail("rbac.emp2@enterpriseone.local");
        emp2User.setPasswordHash(passwordEncoder.encode("EmpPass!2"));
        emp2User.setRoles(Set.of(empRole));
        emp2User = userRepository.save(emp2User);
        emp2Token = jwtService.generateAccessToken(new CustomUserDetails(emp2User));

        Department dept = new Department();
        dept.setCode("RBAC-ENG");
        dept.setName("RBAC Engineering");
        dept = departmentRepository.save(dept);

        Designation desig = new Designation();
        desig.setCode("RBAC-SWE");
        desig.setTitle("Engineer");
        desig.setGradeLevel(2);
        desig = designationRepository.save(desig);

        emp1 = new Employee();
        emp1.setEmployeeCode("EMP-RBAC-1");
        emp1.setUser(emp1User);
        emp1.setDepartment(dept);
        emp1.setDesignation(desig);
        emp1.setFirstName("Emp");
        emp1.setLastName("One");
        emp1.setWorkEmail("emp1@enterpriseone.local");
        emp1.setJoiningDate(LocalDate.of(2026, 1, 5));
        emp1.setBaseSalary(new BigDecimal("5000.00"));
        emp1.setEmploymentStatus(EmploymentStatus.ACTIVE);
        emp1 = employeeRepository.save(emp1);

        emp2 = new Employee();
        emp2.setEmployeeCode("EMP-RBAC-2");
        emp2.setUser(emp2User);
        emp2.setDepartment(dept);
        emp2.setDesignation(desig);
        emp2.setFirstName("Emp");
        emp2.setLastName("Two");
        emp2.setWorkEmail("emp2@enterpriseone.local");
        emp2.setJoiningDate(LocalDate.of(2026, 1, 5));
        emp2.setBaseSalary(new BigDecimal("5000.00"));
        emp2.setEmploymentStatus(EmploymentStatus.ACTIVE);
        emp2 = employeeRepository.save(emp2);
    }

    @Test
    void handlesUnauthenticatedInvalidJsonValidationErrorsAndStaleJwtCleanly() throws Exception {
        mockMvc.perform(get("/api/v1/employees/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        // JWT signed for a user that no longer exists in DB must cleanly yield 401
        User ghost = new User();
        ghost.setId(999999L);
        ghost.setUsername("deleted.ghost");
        ghost.setEmail("ghost@enterpriseone.local");
        ghost.setPasswordHash("x");
        ghost.setRoles(Set.of(roleRepository.findByName(RoleName.ROLE_EMPLOYEE).orElseThrow()));
        String ghostJwt = jwtService.generateAccessToken(new CustomUserDetails(ghost));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ghostJwt))
                .andExpect(status().isUnauthorized());

        // Validation error returns 400 with field errors map
        mockMvc.perform(post("/api/v1/departments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"\",\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").isNotEmpty())
                .andExpect(jsonPath("$.errors.name").isNotEmpty());

        // Malformed JSON returns clean 400 envelope
        mockMvc.perform(post("/api/v1/departments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void enforcesRbacAndCrossUserIsolationAcrossModules() throws Exception {
        // Employee forbidden from admin/finance/report/employee-directory endpoints
        mockMvc.perform(get("/api/v1/employees").header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/finance/summary").header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reports/PAYROLL").header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Employee can read own profile, blocked from reading peer's profile
        mockMvc.perform(get("/api/v1/employees/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.employeeCode").value("EMP-RBAC-1"));

        mockMvc.perform(get("/api/v1/employees/" + emp2.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Employee blocked from downloading peer's payslip
        Payroll p2 = new Payroll();
        p2.setEmployee(emp2);
        p2.setPayYear(2026);
        p2.setPayMonth(6);
        p2.setBasicSalary(new BigDecimal("5000.00"));
        p2.setNetSalary(new BigDecimal("5000.00"));
        p2.setStatus(PayrollStatus.PROCESSED);
        p2 = payrollRepository.save(p2);

        mockMvc.perform(get("/api/v1/payroll/" + p2.getId() + "/payslip")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Employee blocked from marking another user's notification read
        var n2 = notificationService.notifyUser(
                emp2User, NotificationCategory.SYSTEM, "Private", "Confidential", false);
        mockMvc.perform(patch("/api/v1/notifications/" + n2.id() + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Non-member employee cannot update project task status; assignee can
        MvcResult projRes = mockMvc.perform(post("/api/v1/projects")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest(
                                "Security Audit", null, "Internal", emp1.getId(),
                                LocalDate.now(), LocalDate.now().plusDays(7), ProjectStatus.IN_PROGRESS, BigDecimal.ZERO))))
                .andExpect(status().isCreated())
                .andReturn();
        long projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult taskRes = mockMvc.perform(post("/api/v1/projects/" + projectId + "/tasks")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectTaskRequest(
                                emp1.getId(), "Verify Auth", null, TaskPriority.HIGH, TaskStatus.TODO, LocalDate.now().plusDays(2)))))
                .andExpect(status().isCreated())
                .andReturn();
        long taskId = objectMapper.readTree(taskRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(patch("/api/v1/projects/" + projectId + "/tasks/" + taskId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emp2Token)
                        .param("status", "DONE"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/projects/" + projectId + "/tasks/" + taskId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + emp1Token)
                        .param("status", "DONE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DONE"));
    }

    @Test
    void enforcesInvoiceStatusTransitionGuardsViaController() throws Exception {
        MvcResult invRes = mockMvc.perform(post("/api/v1/finance/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InvoiceRequest(
                                null, "Beta Corp", "ap@beta.local",
                                LocalDate.now(), LocalDate.now().plusDays(10), BigDecimal.ZERO, null,
                                List.of(new InvoiceRequest.ItemRequest("License", 1, new BigDecimal("1000.00")))))))
                .andExpect(status().isCreated())
                .andReturn();
        long invId = objectMapper.readTree(invRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Direct PAID transition blocked
        mockMvc.perform(patch("/api/v1/finance/invoices/" + invId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("status", "PAID"))
                .andExpect(status().isBadRequest());

        // Partial payment followed by CANCELLED blocked
        mockMvc.perform(post("/api/v1/finance/invoices/" + invId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RecordPaymentRequest(
                                new BigDecimal("250.00"), PaymentMethod.CARD, "PAY-1", null, "Deposit"))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/v1/finance/invoices/" + invId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("status", "CANCELLED"))
                .andExpect(status().isBadRequest());
    }
}
