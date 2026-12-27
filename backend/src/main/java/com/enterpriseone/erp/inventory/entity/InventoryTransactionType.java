package com.enterpriseone.erp.inventory.entity;

/**
 * Stock movement classification in the inventory ledger.
 */
public enum InventoryTransactionType {
    STOCK_IN,
    STOCK_OUT,
    ADJUSTMENT,
    PO_RECEIPT
}
