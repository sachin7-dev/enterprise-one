package com.enterpriseone.erp.inventory.service;

import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import com.enterpriseone.erp.finance.repository.FinancialTransactionRepository;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderRequest;
import com.enterpriseone.erp.inventory.dto.PurchaseOrderResponse;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.entity.PurchaseOrder;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderItem;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderStatus;
import com.enterpriseone.erp.inventory.entity.Supplier;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.inventory.repository.PurchaseOrderRepository;
import com.enterpriseone.erp.inventory.repository.SupplierRepository;
import com.enterpriseone.erp.security.SecurityUtils;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.Year;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages supplier purchase orders and atomic stock receipt into inventory and financial ledger.
 */
@Service
public class PurchaseOrderService {

    private final PurchaseOrderRepository purchaseOrderRepository;
    private final SupplierRepository supplierRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final InventoryService inventoryService;

    public PurchaseOrderService(
            PurchaseOrderRepository purchaseOrderRepository,
            SupplierRepository supplierRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            FinancialTransactionRepository financialTransactionRepository,
            InventoryService inventoryService
    ) {
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.supplierRepository = supplierRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.financialTransactionRepository = financialTransactionRepository;
        this.inventoryService = inventoryService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<PurchaseOrderResponse> list(PurchaseOrderStatus status, Pageable pageable) {
        Page<PurchaseOrderResponse> page = (status != null
                ? purchaseOrderRepository.findByStatusOrderByOrderDateDesc(status, pageable)
                : purchaseOrderRepository.findAll(pageable))
                .map(PurchaseOrderResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional
    public PurchaseOrderResponse create(PurchaseOrderRequest request) {
        if (request.expectedDeliveryDate() != null
                && request.expectedDeliveryDate().isBefore(request.orderDate())) {
            throw new BusinessException(
                    "Expected delivery date cannot precede order date",
                    HttpStatus.BAD_REQUEST
            );
        }
        Supplier supplier = supplierRepository.findById(request.supplierId())
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", request.supplierId()));
        User creator = SecurityUtils.getCurrentUserId() != null
                ? userRepository.findById(SecurityUtils.getCurrentUserId()).orElse(null)
                : null;

        PurchaseOrder po = new PurchaseOrder();
        po.setPoNumber(generatePoNumber());
        po.setSupplier(supplier);
        po.setOrderDate(request.orderDate());
        po.setExpectedDeliveryDate(request.expectedDeliveryDate());
        po.setNotes(request.notes());
        po.setStatus(PurchaseOrderStatus.DRAFT);
        po.setCreatedBy(creator);

        BigDecimal total = BigDecimal.ZERO;
        for (PurchaseOrderRequest.ItemRequest itemReq : request.items()) {
            Product product = productRepository.findById(itemReq.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product", itemReq.productId()));

            BigDecimal lineTotal = itemReq.unitCost()
                    .multiply(BigDecimal.valueOf(itemReq.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            PurchaseOrderItem item = new PurchaseOrderItem();
            item.setPurchaseOrder(po);
            item.setProduct(product);
            item.setQuantity(itemReq.quantity());
            item.setUnitCost(itemReq.unitCost());
            item.setLineTotal(lineTotal);
            po.getItems().add(item);
            total = total.add(lineTotal);
        }
        po.setTotalAmount(total);

        return PurchaseOrderResponse.from(purchaseOrderRepository.save(po));
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public PurchaseOrderResponse updateStatus(Long poId, PurchaseOrderStatus newStatus) {
        PurchaseOrder po = purchaseOrderRepository.findById(poId)
                .orElseThrow(() -> new ResourceNotFoundException("PurchaseOrder", poId));

        PurchaseOrderStatus current = po.getStatus();
        if (current == PurchaseOrderStatus.RECEIVED || current == PurchaseOrderStatus.CANCELLED) {
            throw new BusinessException("Cannot change status of a " + current + " purchase order", HttpStatus.BAD_REQUEST);
        }
        if (newStatus == PurchaseOrderStatus.RECEIVED && current != PurchaseOrderStatus.ORDERED && current != PurchaseOrderStatus.DRAFT) {
            throw new BusinessException("Invalid purchase order status transition", HttpStatus.BAD_REQUEST);
        }

        po.setStatus(newStatus);
        PurchaseOrder saved = purchaseOrderRepository.save(po);

        if (newStatus == PurchaseOrderStatus.RECEIVED) {
            for (PurchaseOrderItem item : saved.getItems()) {
                Product product = item.getProduct();
                product.setStockQuantity(product.getStockQuantity() + item.getQuantity());
                Product updatedProduct = productRepository.save(product);
                inventoryService.recordStockTransaction(
                        updatedProduct,
                        InventoryTransactionType.PO_RECEIPT,
                        item.getQuantity(),
                        saved.getPoNumber(),
                        "Received via Purchase Order " + saved.getPoNumber()
                );
            }

            if (saved.getTotalAmount().compareTo(BigDecimal.ZERO) > 0) {
                User actor = SecurityUtils.getCurrentUserId() != null
                        ? userRepository.findById(SecurityUtils.getCurrentUserId()).orElse(null)
                        : null;
                FinancialTransaction finTx = new FinancialTransaction();
                finTx.setEntryType(FinancialEntryType.EXPENSE);
                finTx.setCategory("PROCUREMENT");
                finTx.setReferenceType("PURCHASE_ORDER");
                finTx.setReferenceId(saved.getId());
                finTx.setAmount(saved.getTotalAmount());
                finTx.setTransactionDate(LocalDate.now());
                finTx.setDescription("Purchase Order Receipt " + saved.getPoNumber());
                finTx.setRecordedBy(actor);
                financialTransactionRepository.save(finTx);
            }
        }

        return PurchaseOrderResponse.from(saved);
    }

    private String generatePoNumber() {
        String prefix = "PO-" + Year.now().getValue() + "-";
        int nextSeq = purchaseOrderRepository.findTopByPoNumberStartingWithOrderByPoNumberDesc(prefix)
                .map(last -> Integer.parseInt(last.getPoNumber().substring(prefix.length())) + 1)
                .orElse(1);
        return String.format("%s%04d", prefix, nextSeq);
    }
}
