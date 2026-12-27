package com.enterpriseone.erp.finance.dto;

import com.enterpriseone.erp.finance.entity.Invoice;
import com.enterpriseone.erp.finance.entity.InvoiceItem;
import com.enterpriseone.erp.finance.entity.InvoiceStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record InvoiceResponse(
        Long id,
        String invoiceNumber,
        Long projectId,
        String projectName,
        String clientName,
        String clientEmail,
        LocalDate issueDate,
        LocalDate dueDate,
        BigDecimal subtotal,
        BigDecimal taxAmount,
        BigDecimal totalAmount,
        BigDecimal paidAmount,
        BigDecimal balanceDue,
        InvoiceStatus status,
        String notes,
        List<ItemResponse> items,
        Instant createdAt
) {
    public record ItemResponse(
            Long id,
            String description,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal
    ) {
        public static ItemResponse from(InvoiceItem item) {
            return new ItemResponse(
                    item.getId(),
                    item.getDescription(),
                    item.getQuantity(),
                    item.getUnitPrice(),
                    item.getLineTotal()
            );
        }
    }

    public static InvoiceResponse from(Invoice inv) {
        return new InvoiceResponse(
                inv.getId(),
                inv.getInvoiceNumber(),
                inv.getProject() != null ? inv.getProject().getId() : null,
                inv.getProject() != null ? inv.getProject().getName() : null,
                inv.getClientName(),
                inv.getClientEmail(),
                inv.getIssueDate(),
                inv.getDueDate(),
                inv.getSubtotal(),
                inv.getTaxAmount(),
                inv.getTotalAmount(),
                inv.getPaidAmount(),
                inv.getTotalAmount().subtract(inv.getPaidAmount()),
                inv.getStatus(),
                inv.getNotes(),
                inv.getItems().stream().map(ItemResponse::from).toList(),
                inv.getCreatedAt()
        );
    }
}
