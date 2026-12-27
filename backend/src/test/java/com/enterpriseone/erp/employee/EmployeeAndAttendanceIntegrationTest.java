package com.enterpriseone.erp.employee;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.attendance.dto.ApplyLeaveRequest;
import com.enterpriseone.erp.attendance.dto.ReviewLeaveRequest;
import com.enterpriseone.erp.attendance.entity.LeaveType;
import com.enterpriseone.erp.auth.dto.RegisterRequest;
import com.enterpriseone.erp.employee.dto.DepartmentRequest;
import com.enterpriseone.erp.employee.dto.DesignationRequest;
import com.enterpriseone.erp.employee.dto.EmployeeRequest;
import com.enterpriseone.erp.employee.dto.ResignEmployeeRequest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EmployeeAndAttendanceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @WithMockUser(username = "hr.admin", roles = {"ADMIN", "HR"})
    void createsEmployeesWithSequentialCodesAndSearchesCleanly() throws Exception {
        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new DepartmentRequest("ENG", "Engineering", "Core product engineering", null, true))))
                .andExpect(status().isCreated())
                .andReturn();
        long deptId = objectMapper.readTree(deptRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult desigRes = mockMvc.perform(post("/api/v1/designations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new DesignationRequest("SWE", "Software Engineer", 3, "Backend/Fullstack", true))))
                .andExpect(status().isCreated())
                .andReturn();
        long desigId = objectMapper.readTree(desigRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        EmployeeRequest emp1 = new EmployeeRequest(
                null, deptId, desigId, "Maya", "Sharma", "maya.sharma@enterpriseone.local",
                "+1-555-0101", "100 Tech Park", LocalDate.of(1995, 5, 12),
                LocalDate.of(2026, 1, 10), new BigDecimal("90000.00"), null);

        MvcResult emp1Res = mockMvc.perform(post("/api/v1/employees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emp1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employeeCode").value(org.hamcrest.Matchers.endsWith("-0001")))
                .andReturn();
        long emp1Id = objectMapper.readTree(emp1Res.getResponse().getContentAsString()).path("data").path("id").asLong();

        EmployeeRequest emp2 = new EmployeeRequest(
                null, deptId, desigId, "Rohan", "Kapoor", "rohan.kapoor@enterpriseone.local",
                null, null, null, LocalDate.of(2026, 2, 1), new BigDecimal("75000.00"), null);
        mockMvc.perform(post("/api/v1/employees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emp2)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employeeCode").value(org.hamcrest.Matchers.endsWith("-0002")));

        mockMvc.perform(get("/api/v1/employees").param("query", "Maya"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(post("/api/v1/employees/" + emp1Id + "/resign")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResignEmployeeRequest(LocalDate.of(2026, 12, 1)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.employmentStatus").value("RESIGNED"));
    }

    @Test
    void employeeRoleCannotPerformHrMutationsAndCanReadNotifications() throws Exception {
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new RegisterRequest("dev.emp", "dev.emp@enterpriseone.local", "StrongPass!2026"))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode regData = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data");
        String empJwt = regData.path("accessToken").asText();

        mockMvc.perform(post("/api/v1/departments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new DepartmentRequest("OPS", "Operations", "Ops", null, true))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").value(0));

        mockMvc.perform(patch("/api/v1/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empJwt))
                .andExpect(status().isOk());
    }
}
