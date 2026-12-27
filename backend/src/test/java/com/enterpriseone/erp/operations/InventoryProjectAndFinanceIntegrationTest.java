package com.enterpriseone.erp.operations;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.enterpriseone.erp.finance.dto.InvoiceRequest;
import com.enterpriseone.erp.finance.dto.RecordPaymentRequest;
import com.enterpriseone.erp.finance.entity.PaymentMethod;
import com.enterpriseone.erp.inventory.dto.ProductRequest;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderRequest;
import com.enterpriseone.erp.inventory.dto.StockAdjustmentRequest;
import com.enterpriseone.erp.inventory.dto.SupplierRequest;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import com.enterpriseone.erp.project.dto.ProjectRequest;
import com.enterpriseone.erp.project.dto.ProjectTaskRequest;
import com.enterpriseone.erp.project.entity.TaskPriority;
import com.enterpriseone.erp.project.entity.TaskStatus;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
class InventoryProjectAndFinanceIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @Test
    @WithMockUser(username = "ops.admin", roles = {"ADMIN", "MANAGER", "FINANCE"})
    void inventoryPurchaseOrdersProjectsAndFinanceWorkflowsOperateEndToEnd() throws Exception {
        // 1. Inventory: Supplier -> Product -> Stock Out -> Low Stock -> PO Receipt
        MvcResult supRes = mockMvc.perform(post("/api/v1/inventory/suppliers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SupplierRequest(
                                "SUP-TECH", "TechWorld Distribution", "Sam", "sam@techworld.local",
                                "555-2211", "Silicon Blvd", true))))
                .andExpect(status().isCreated())
                .andReturn();
        long supplierId = objectMapper.readTree(supRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult prodRes = mockMvc.perform(post("/api/v1/inventory/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProductRequest(
                                "SKU-MON-27", "27-inch Monitor", "Hardware", "4K IPS",
                                supplierId, new BigDecimal("350.00"), 6, 5, "UNIT", true))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.lowStock").value(false))
                .andReturn();
        long productId = objectMapper.readTree(prodRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Stock out 2 units -> 4 units left (<= reorderLevel 5 -> lowStock true)
        mockMvc.perform(post("/api/v1/inventory/products/" + productId + "/stock-adjust")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StockAdjustmentRequest(
                                InventoryTransactionType.STOCK_OUT, 2, "ISS-101", "Desk setup"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stockQuantity").value(4))
                .andExpect(jsonPath("$.data.lowStock").value(true));

        // Reject excessive stock out
        mockMvc.perform(post("/api/v1/inventory/products/" + productId + "/stock-adjust")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StockAdjustmentRequest(
                                InventoryTransactionType.STOCK_OUT, 50, "ISS-ERR", "Overdraw"))))
                .andExpect(status().isBadRequest());

        // Create and receive Purchase Order for 10 units @ $300.00 = $3000.00 expense
        MvcResult poRes = mockMvc.perform(post("/api/v1/inventory/purchase-orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new PurchaseOrderRequest(
                                supplierId, LocalDate.now(), LocalDate.now().plusDays(5), "Restock",
                                List.of(new PurchaseOrderRequest.ItemRequest(productId, 10, new BigDecimal("300.00")))))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.totalAmount").value(3000.00))
                .andReturn();
        long poId = objectMapper.readTree(poRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(patch("/api/v1/inventory/purchase-orders/" + poId + "/status")
                        .param("status", "RECEIVED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RECEIVED"));

        // 2. Projects & Tasks progress calculation
        MvcResult projRes = mockMvc.perform(post("/api/v1/projects")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest(
                                "ERP Rollout", "Enterprise rollout", "Acme Corp", null,
                                LocalDate.now(), LocalDate.now().plusDays(30), null, new BigDecimal("25000.00")))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.progressPercent").value(0))
                .andReturn();
        long projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult task1Res = mockMvc.perform(post("/api/v1/projects/" + projectId + "/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectTaskRequest(
                                null, "DB Migration", "Set up MySQL", TaskPriority.HIGH, TaskStatus.TODO, LocalDate.now().plusDays(3)))))
                .andExpect(status().isCreated())
                .andReturn();
        long task1Id = objectMapper.readTree(task1Res.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(post("/api/v1/projects/" + projectId + "/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectTaskRequest(
                                null, "UI Integration", "Wire APIs", TaskPriority.MEDIUM, TaskStatus.TODO, LocalDate.now().plusDays(10)))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/v1/projects/" + projectId + "/tasks/" + task1Id + "/status")
                        .param("status", "DONE"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/projects/" + projectId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.progressPercent").value(50));

        // 3. Finance: Invoice -> Partial Payment -> Full Payment -> Financial Summary
        MvcResult invRes = mockMvc.perform(post("/api/v1/finance/invoices")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InvoiceRequest(
                                projectId, "Acme Corp", "billing@acme.local",
                                LocalDate.now(), LocalDate.now().plusDays(15), new BigDecimal("500.00"), "Phase 1 Milestone",
                                List.of(new InvoiceRequest.ItemRequest("Implementation Services", 1, new BigDecimal("5000.00")))))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.totalAmount").value(5500.00))
                .andReturn();
        long invoiceId = objectMapper.readTree(invRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(post("/api/v1/finance/invoices/" + invoiceId + "/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RecordPaymentRequest(
                                new BigDecimal("2500.00"), PaymentMethod.BANK_TRANSFER, "TXN-1", null, "Deposit"))))
                .andExpect(status().isCreated());

        // Overpayment rejected
        mockMvc.perform(post("/api/v1/finance/invoices/" + invoiceId + "/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RecordPaymentRequest(
                                new BigDecimal("4000.00"), PaymentMethod.CARD, "TXN-ERR", null, "Too high"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/finance/invoices/" + invoiceId + "/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RecordPaymentRequest(
                                new BigDecimal("3000.00"), PaymentMethod.UPI, "TXN-2", null, "Final settlement"))))
                .andExpect(status().isCreated());

        // Summary: 5500 income, 3000 PO expense => 2500 net profit
        mockMvc.perform(get("/api/v1/finance/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncome").value(5500.00))
                .andExpect(jsonPath("$.data.totalExpenses").value(3000.00))
                .andExpect(jsonPath("$.data.netProfit").value(2500.00));
    }
}
