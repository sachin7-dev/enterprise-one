package com.enterpriseone.erp.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.dto.ProductRequest;
import com.enterpriseone.erp.inventory.dto.ProductResponse;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderRequest;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderResponse;
import com.enterpriseone.erp.inventory.dto.StockAdjustmentRequest;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.entity.PurchaseOrder;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderItem;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderStatus;
import com.enterpriseone.erp.inventory.entity.Supplier;
import com.enterpriseone.erp.inventory.repository.InventoryTransactionRepository;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.inventory.repository.PurchaseOrderRepository;
import com.enterpriseone.erp.inventory.repository.SupplierRepository;
import com.enterpriseone.erp.inventory.service.InventoryService;
import com.enterpriseone.erp.inventory.service.PurchaseOrderService;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class InventoryAndPurchaseOrderServiceTest {

    @Mock private SupplierRepository supplierRepository;
    @Mock private ProductRepository productRepository;
    @Mock private InventoryTransactionRepository transactionRepository;
    @Mock private PurchaseOrderRepository purchaseOrderRepository;
    @Mock private UserRepository userRepository;
    @Mock private FinancialTransactionRepository financialTransactionRepository;
    @Mock private NotificationService notificationService;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private InventoryService inventoryService;

    @Test
    void rejectsDuplicateSkuZeroDeltaAndNegativeStockAndNotifiesOnLowStock() {
        when(productRepository.existsBySkuIgnoreCase("SKU-100")).thenReturn(true);
        assertThatThrownBy(() -> inventoryService.createProduct(new ProductRequest(
                "sku-100", "Mouse", "Peripherals", null, null, new BigDecimal("25.00"), 5, 5, "UNIT", true)))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        Product p = new Product();
        p.setId(3L);
        p.setSku("SKU-300");
        p.setName("Switch");
        p.setCategory("Network");
        p.setUnitPrice(new BigDecimal("120.00"));
        p.setStockQuantity(8);
        p.setReorderLevel(5);
        p.setActive(true);

        when(productRepository.findById(3L)).thenReturn(Optional.of(p));

        assertThatThrownBy(() -> inventoryService.adjustStock(3L,
                new StockAdjustmentRequest(InventoryTransactionType.ADJUSTMENT, 0, "REF-0", null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("non-zero");

        assertThatThrownBy(() -> inventoryService.adjustStock(3L,
                new StockAdjustmentRequest(InventoryTransactionType.STOCK_OUT, 20, "REF-1", null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Insufficient stock");

        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        ProductResponse res = inventoryService.adjustStock(3L,
                new StockAdjustmentRequest(InventoryTransactionType.STOCK_OUT, 5, "REF-2", "Office setup"));

        assertThat(res.stockQuantity()).isEqualTo(3);
        assertThat(res.lowStock()).isTrue();
        verify(notificationService).notifyRole(
                eq(RoleName.ROLE_ADMIN), eq(NotificationCategory.INVENTORY), anyString(), anyString(), eq(true));
        verify(notificationService).notifyRole(
                eq(RoleName.ROLE_MANAGER), eq(NotificationCategory.INVENTORY), anyString(), anyString(), eq(false));
    }

    @Test
    void purchaseOrderValidatesDatesUpdatesStockAndRecordsExpenseOnReceipt() {
        PurchaseOrderService poService = new PurchaseOrderService(
                purchaseOrderRepository,
                supplierRepository,
                productRepository,
                userRepository,
                financialTransactionRepository,
                inventoryService
        );

        assertThatThrownBy(() -> poService.create(new PurchaseOrderRequest(
                1L, LocalDate.of(2026, 6, 15), LocalDate.of(2026, 6, 10), "Invalid",
                List.of(new PurchaseOrderRequest.ItemRequest(2L, 5, new BigDecimal("10.00"))))))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Expected delivery date");

        Supplier supplier = new Supplier();
        supplier.setId(1L);
        supplier.setName("Tech Depot");

        Product product = new Product();
        product.setId(2L);
        product.setSku("SKU-2");
        product.setName("Keyboard");
        product.setStockQuantity(4);

        PurchaseOrder po = new PurchaseOrder();
        po.setId(77L);
        po.setPoNumber("PO-2026-0001");
        po.setSupplier(supplier);
        po.setOrderDate(LocalDate.of(2026, 6, 1));
        po.setStatus(PurchaseOrderStatus.ORDERED);
        po.setTotalAmount(new BigDecimal("500.00"));

        PurchaseOrderItem item = new PurchaseOrderItem();
        item.setPurchaseOrder(po);
        item.setProduct(product);
        item.setQuantity(10);
        item.setUnitCost(new BigDecimal("50.00"));
        item.setLineTotal(new BigDecimal("500.00"));
        po.getItems().add(item);

        when(purchaseOrderRepository.findById(77L)).thenReturn(Optional.of(po));
        when(purchaseOrderRepository.save(any(PurchaseOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        PurchaseOrderResponse res = poService.updateStatus(77L, PurchaseOrderStatus.RECEIVED);

        assertThat(res.status()).isEqualTo(PurchaseOrderStatus.RECEIVED);
        assertThat(product.getStockQuantity()).isEqualTo(14);
        verify(transactionRepository).save(any());
        verify(financialTransactionRepository).save(any(FinancialTransaction.class));

        // Transitioning already RECEIVED PO must fail
        assertThatThrownBy(() -> poService.updateStatus(77L, PurchaseOrderStatus.CANCELLED))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Cannot change status");
    }
}
