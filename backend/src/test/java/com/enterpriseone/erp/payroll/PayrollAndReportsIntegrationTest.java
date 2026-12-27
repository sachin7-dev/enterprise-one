package com.enterpriseone.erp.payroll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.attendance.dto.ApplyLeaveRequest;
import com.enterpriseone.erp.attendance.dto.ManualAttendanceRequest;
import com.enterpriseone.erp.attendance.dto.ReviewLeaveRequest;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import com.enterpriseone.erp.attendance.entity.LeaveType;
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
import com.enterpriseone.erp.notification.repository.NotificationRepository;
import com.enterpriseone.erp.payroll.dto.ProcessPayrollRequest;
import com.enterpriseone.erp.payroll.dto.SalaryComponentRequest;
import com.enterpriseone.erp.payroll.entity.SalaryComponentType;
import com.enterpriseone.erp.security.CustomUserDetails;
import com.enterpriseone.erp.security.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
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
class PayrollAndReportsIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private DesignationRepository designationRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private String hrToken;
    private String empToken;
    private Employee employee;
    private User empUser;

    @BeforeEach
    void setupActors() {
        User hrUser = new User();
        hrUser.setUsername("hr.ops");
        hrUser.setEmail("hr.ops@enterpriseone.local");
        hrUser.setPasswordHash(passwordEncoder.encode("HrPass!2026"));
        hrUser.getRoles().add(roleRepository.findByName(RoleName.ROLE_HR).orElseThrow());
        hrUser.getRoles().add(roleRepository.findByName(RoleName.ROLE_FINANCE).orElseThrow());
        hrUser = userRepository.save(hrUser);
        hrToken = jwtService.generateAccessToken(new CustomUserDetails(hrUser));

        empUser = new User();
        empUser.setUsername("ananya.emp");
        empUser.setEmail("ananya@enterpriseone.local");
        empUser.setPasswordHash(passwordEncoder.encode("EmpPass!2026"));
        empUser.getRoles().add(roleRepository.findByName(RoleName.ROLE_EMPLOYEE).orElseThrow());
        empUser = userRepository.save(empUser);
        empToken = jwtService.generateAccessToken(new CustomUserDetails(empUser));

        Department dept = new Department();
        dept.setCode("FIN");
        dept.setName("Finance");
        dept = departmentRepository.save(dept);

        Designation desig = new Designation();
        desig.setCode("ANL");
        desig.setTitle("Financial Analyst");
        desig.setGradeLevel(2);
        desig = designationRepository.save(desig);

        employee = new Employee();
        employee.setEmployeeCode("EMP-2026-0100");
        employee.setUser(empUser);
        employee.setDepartment(dept);
        employee.setDesignation(desig);
        employee.setFirstName("Ananya");
        employee.setLastName("Rao");
        employee.setWorkEmail("ananya@enterpriseone.local");
        employee.setJoiningDate(LocalDate.of(2026, 1, 1));
        employee.setBaseSalary(new BigDecimal("10000.00"));
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        employee = employeeRepository.save(employee);
    }

    @Test
    void endToEndAttendanceLeavePayrollPayslipAndReportExports() throws Exception {
        // Employee checks in and checks out today
        mockMvc.perform(post("/api/v1/attendance/check-in")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PRESENT"));

        mockMvc.perform(post("/api/v1/attendance/check-out")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.checkOutTime").isNotEmpty());

        // Employee applies for leave and HR approves it
        MvcResult leaveRes = mockMvc.perform(post("/api/v1/leaves")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ApplyLeaveRequest(
                                null, LeaveType.ANNUAL, LocalDate.of(2026, 5, 4), LocalDate.of(2026, 5, 5), "Family trip"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.totalDays").value(2))
                .andReturn();
        long leaveId = objectMapper.readTree(leaveRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewLeaveRequest(true, "Approved"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        // Verify employee received in-app notification
        assertThat(notificationRepository.countByRecipientIdAndReadFalse(empUser.getId())).isGreaterThanOrEqualTo(1);

        // HR marks one day present for May 2026 and checks monthly attendance summary
        mockMvc.perform(post("/api/v1/attendance/record")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ManualAttendanceRequest(
                                employee.getId(), LocalDate.of(2026, 5, 6), AttendanceStatus.PRESENT,
                                new BigDecimal("8.00"), "Office"))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/attendance/monthly-summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empToken)
                        .param("year", "2026")
                        .param("month", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.leaveDays").value(2))
                .andExpect(jsonPath("$.data.presentDays").value(1));

        // Configure salary components: 20% HRA Allowance, $500 Health Deduction, 10% Income Tax
        mockMvc.perform(post("/api/v1/payroll/components")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SalaryComponentRequest(
                                employee.getId(), "HRA", SalaryComponentType.ALLOWANCE,
                                new BigDecimal("20.00"), true, true))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/payroll/components")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SalaryComponentRequest(
                                employee.getId(), "Health Plan", SalaryComponentType.DEDUCTION,
                                new BigDecimal("500.00"), false, true))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/payroll/components")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SalaryComponentRequest(
                                employee.getId(), "Income Tax", SalaryComponentType.TAX,
                                new BigDecimal("10.00"), true, true))))
                .andExpect(status().isCreated());

        // Process payroll for 2026-05: 10000 + 2000 - 500 - 1000 = 10500.00
        MvcResult payrollRes = mockMvc.perform(post("/api/v1/payroll/process")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProcessPayrollRequest(employee.getId(), 2026, 5))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data[0].netSalary").value(10500.00))
                .andReturn();
        long payrollId = objectMapper.readTree(payrollRes.getResponse().getContentAsString())
                .path("data").get(0).path("id").asLong();

        // Employee downloads PDF payslip
        MvcResult pdfRes = mockMvc.perform(get("/api/v1/payroll/" + payrollId + "/payslip")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, 4)).isEqualTo("%PDF");

        // HR/Finance exports Payroll PDF and Employees XLSX reports
        MvcResult reportPdf = mockMvc.perform(get("/api/v1/reports/PAYROLL/export")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .param("format", "PDF"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn();
        assertThat(new String(reportPdf.getResponse().getContentAsByteArray(), 0, 4)).isEqualTo("%PDF");

        MvcResult reportXlsx = mockMvc.perform(get("/api/v1/reports/EMPLOYEES/export")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + hrToken)
                        .param("format", "XLSX"))
                .andExpect(status().isOk())
                .andReturn();
        byte[] xlsxBytes = reportXlsx.getResponse().getContentAsByteArray();
        assertThat(xlsxBytes.length).isGreaterThan(100);
        assertThat((char) xlsxBytes[0]).isEqualTo('P');
        assertThat((char) xlsxBytes[1]).isEqualTo('K');
    }
}
