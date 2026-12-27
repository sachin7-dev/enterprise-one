package com.enterpriseone.erp.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.audit.dto.AuditLogResponse;
import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.audit.service.AuditService;
import com.enterpriseone.erp.common.api.PagedResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuditServiceIntegrationTest {

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private AuditService auditService;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void publishesAuditEventAndPersistsAuditLog() {
        eventPublisher.publishEvent(new AuditEvent(
                null,
                "system.admin",
                "CREATE_DEPARTMENT",
                "DEPARTMENT",
                "42",
                "Created Engineering department",
                "127.0.0.1"
        ));

        PagedResponse<AuditLogResponse> logs = auditService.findLogs("DEPARTMENT", PageRequest.of(0, 10));
        assertThat(logs.items()).isNotEmpty();
        assertThat(logs.items().get(0).action()).isEqualTo("CREATE_DEPARTMENT");
        assertThat(logs.items().get(0).entityId()).isEqualTo("42");
    }

    @Test
    @WithMockUser(roles = "EMPLOYEE")
    void employeeRoleIsForbiddenFromReadingAuditLogs() throws Exception {
        mockMvc.perform(get("/api/v1/audit-logs"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("You do not have permission to perform this action"));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminRoleCanListAuditLogs() throws Exception {
        auditService.record(null, "admin", "LOGIN_SUCCESS", "AUTH", "1", "Admin login", "127.0.0.1");

        mockMvc.perform(get("/api/v1/audit-logs").param("entityType", "AUTH"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.items[0].action").value("LOGIN_SUCCESS"));
    }
}
