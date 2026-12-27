package com.enterpriseone.erp.inventory.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.inventory.dto.InventoryTransactionResponse;
import com.enterpriseone.erp.inventory.dto.ProductRequest;
import com.enterpriseone.erp.inventory.dto.ProductResponse;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderRequest;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderResponse;
import com.enterpriseone.erp.inventory.dto.StockAdjustmentRequest;
import com.enterpriseone.erp.inventory.dto.SupplierRequest;
import com.enterpriseone.erp.inventory.dto.SupplierResponse;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderStatus;
import com.enterpriseone.erp.inventory.service.InventoryService;
import com.enterpriseone.erp.inventory.service.PurchaseOrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/inventory")
@Tag(name = "Inventory", description = "Products, suppliers, purchase orders, stock tracking, and low-stock alerts")
public class InventoryController {

    private static final Set<String> PRODUCT_SORTS = Set.of("id", "sku", "name", "stockQuantity", "unitPrice");
    private static final Set<String> TX_SORTS = Set.of("id", "createdAt", "transactionType");
    private static final Set<String> PO_SORTS = Set.of("id", "orderDate", "status", "totalAmount");

    private final InventoryService inventoryService;
    private final PurchaseOrderService purchaseOrderService;

    public InventoryController(InventoryService inventoryService, PurchaseOrderService purchaseOrderService) {
        this.inventoryService = inventoryService;
        this.purchaseOrderService = purchaseOrderService;
    }

    @GetMapping("/suppliers")
    @Operation(summary = "List suppliers")
    public ApiResponse<List<SupplierResponse>> listSuppliers() {
        return ApiResponse.ok(inventoryService.listSuppliers());
    }

    @PostMapping("/suppliers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    @Operation(summary = "Create supplier")
    public ApiResponse<SupplierResponse> createSupplier(@Valid @RequestBody SupplierRequest request) {
        return ApiResponse.ok("Supplier created", inventoryService.createSupplier(request));
    }

    @PutMapping("/suppliers/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    @Operation(summary = "Update supplier")
    public ApiResponse<SupplierResponse> updateSupplier(
            @PathVariable Long id,
            @Valid @RequestBody SupplierRequest request
    ) {
        return ApiResponse.ok("Supplier updated", inventoryService.updateSupplier(id, request));
    }

    @GetMapping("/products")
    @Operation(summary = "Search and paginate products")
    public ApiResponse<PagedResponse<ProductResponse>> searchProducts(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean lowStockOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "id", PRODUCT_SORTS);
        return ApiResponse.ok(inventoryService.searchProducts(query, category, lowStockOnly, pageable));
    }

    @GetMapping("/products/low-stock")
    @Operation(summary = "List active products at or below reorder threshold")
    public ApiResponse<List<ProductResponse>> lowStockProducts() {
        return ApiResponse.ok(inventoryService.getLowStockProducts());
    }

    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Register a new product")
    public ApiResponse<ProductResponse> createProduct(@Valid @RequestBody ProductRequest request) {
        return ApiResponse.ok("Product registered", inventoryService.createProduct(request));
    }

    @PutMapping("/products/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Update product details")
    public ApiResponse<ProductResponse> updateProduct(
            @PathVariable Long id,
            @Valid @RequestBody ProductRequest request
    ) {
        return ApiResponse.ok("Product updated", inventoryService.updateProduct(id, request));
    }

    @PostMapping("/products/{id}/stock-adjust")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    @Operation(summary = "Adjust stock quantity and append ledger transaction")
    public ApiResponse<ProductResponse> adjustStock(
            @PathVariable Long id,
            @Valid @RequestBody StockAdjustmentRequest request
    ) {
        return ApiResponse.ok("Stock updated", inventoryService.adjustStock(id, request));
    }

    @GetMapping("/transactions")
    @Operation(summary = "View stock movement ledger history")
    public ApiResponse<PagedResponse<InventoryTransactionResponse>> listTransactions(
            @RequestParam(required = false) Long productId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "createdAt", TX_SORTS);
        return ApiResponse.ok(inventoryService.listTransactions(productId, pageable));
    }

    @GetMapping("/purchase-orders")
    @Operation(summary = "List purchase orders")
    public ApiResponse<PagedResponse<PurchaseOrderResponse>> listPurchaseOrders(
            @RequestParam(required = false) PurchaseOrderStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "orderDate") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, sortBy, sortDir, "orderDate", PO_SORTS);
        return ApiResponse.ok(purchaseOrderService.list(status, pageable));
    }

    @PostMapping("/purchase-orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    @Operation(summary = "Create a purchase order")
    public ApiResponse<PurchaseOrderResponse> createPurchaseOrder(@Valid @RequestBody PurchaseOrderRequest request) {
        return ApiResponse.ok("Purchase order created", purchaseOrderService.create(request));
    }

    @PatchMapping("/purchase-orders/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    @Operation(summary = "Transition purchase order status (updates stock and ledger on RECEIVED)")
    public ApiResponse<PurchaseOrderResponse> updatePurchaseOrderStatus(
            @PathVariable Long id,
            @RequestParam PurchaseOrderStatus status
    ) {
        return ApiResponse.ok("Purchase order status updated", purchaseOrderService.updateStatus(id, status));
    }
}
