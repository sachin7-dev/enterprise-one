package com.enterpriseone.erp.finance.entity;

/**
 * Payment settlement lifecycle for client invoices.
 */
public enum InvoiceStatus {
    DRAFT,
    SENT,
    PARTIAL,
    PAID,
    OVERDUE,
    CANCELLED
}
