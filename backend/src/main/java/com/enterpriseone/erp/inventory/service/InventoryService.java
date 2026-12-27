package com.enterpriseone.erp.inventory.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.CacheNames;
import com.enterpriseone.erp.inventory.dto.InventoryTransactionResponse;
import com.enterpriseone.erp.inventory.dto.ProductRequest;
import com.enterpriseone.erp.inventory.dto.ProductResponse;
import com.enterpriseone.erp.inventory.dto.StockAdjustmentRequest;
import com.enterpriseone.erp.inventory.dto.SupplierRequest;
import com.enterpriseone.erp.inventory.dto.SupplierResponse;
import com.enterpriseone.erp.inventory.entity.InventoryTransaction;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.entity.Supplier;
import com.enterpriseone.erp.inventory.repository.InventoryTransactionRepository;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.inventory.repository.SupplierRepository;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.security.SecurityUtils;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages suppliers, product catalog, stock movements, and low-stock notifications.
 */
@Service
public class InventoryService {

    private final SupplierRepository supplierRepository;
    private final ProductRepository productRepository;
    private final InventoryTransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    public InventoryService(
            SupplierRepository supplierRepository,
            ProductRepository productRepository,
            InventoryTransactionRepository transactionRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            ApplicationEventPublisher eventPublisher
    ) {
        this.supplierRepository = supplierRepository;
        this.productRepository = productRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public List<SupplierResponse> listSuppliers() {
        return supplierRepository.findAllByOrderByNameAsc().stream()
                .map(SupplierResponse::from)
                .toList();
    }

    @Transactional
    public SupplierResponse createSupplier(SupplierRequest request) {
        String code = request.supplierCode().trim().toUpperCase();
        if (supplierRepository.existsBySupplierCodeIgnoreCase(code)) {
            throw new BusinessException("Supplier code already exists", HttpStatus.CONFLICT);
        }
        Supplier s = new Supplier();
        applySupplier(s, code, request);
        return SupplierResponse.from(supplierRepository.save(s));
    }

    @Transactional
    public SupplierResponse updateSupplier(Long id, SupplierRequest request) {
        Supplier s = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", id));
        String code = request.supplierCode().trim().toUpperCase();
        if (!s.getSupplierCode().equalsIgnoreCase(code) && supplierRepository.existsBySupplierCodeIgnoreCase(code)) {
            throw new BusinessException("Supplier code already exists", HttpStatus.CONFLICT);
        }
        applySupplier(s, code, request);
        return SupplierResponse.from(supplierRepository.save(s));
    }

    @Transactional(readOnly = true)
    public PagedResponse<ProductResponse> searchProducts(
            String query,
            String category,
            Boolean lowStockOnly,
            Pageable pageable
    ) {
        Specification<Product> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String like = "%" + query.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("sku")), like),
                        cb.like(cb.lower(root.get("name")), like)
                ));
            }
            if (category != null && !category.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("category")), category.trim().toLowerCase()));
            }
            if (Boolean.TRUE.equals(lowStockOnly)) {
                predicates.add(cb.isTrue(root.get("active")));
                predicates.add(cb.lessThanOrEqualTo(root.get("stockQuantity"), root.get("reorderLevel")));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<ProductResponse> page = productRepository.findAll(spec, pageable).map(ProductResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getLowStockProducts() {
        return productRepository.findLowStockProducts().stream()
                .map(ProductResponse::from)
                .toList();
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public ProductResponse createProduct(ProductRequest request) {
        String sku = request.sku().trim().toUpperCase();
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw new BusinessException("Product SKU already exists", HttpStatus.CONFLICT);
        }

        Product p = new Product();
        p.setSku(sku);
        applyProductFields(p, request);
        int initialStock = request.initialStock() != null ? request.initialStock() : 0;
        p.setStockQuantity(initialStock);

        Product saved = productRepository.save(p);
        if (initialStock > 0) {
            recordStockTransaction(saved, InventoryTransactionType.STOCK_IN, initialStock, "INITIAL", "Initial stock");
        }
        checkLowStockAlert(saved);
        return ProductResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public ProductResponse updateProduct(Long id, ProductRequest request) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product", id));
        String sku = request.sku().trim().toUpperCase();
        if (!p.getSku().equalsIgnoreCase(sku) && productRepository.existsBySkuIgnoreCase(sku)) {
            throw new BusinessException("Product SKU already exists", HttpStatus.CONFLICT);
        }
        p.setSku(sku);
        applyProductFields(p, request);
        Product saved = productRepository.save(p);
        checkLowStockAlert(saved);
        return ProductResponse.from(saved);
    }

    @Transactional
    @CacheEvict(value = CacheNames.DASHBOARD_KPIS, allEntries = true)
    public ProductResponse adjustStock(Long productId, StockAdjustmentRequest request) {
        if (request.quantityDelta() == 0) {
            throw new BusinessException("Quantity delta must be non-zero", HttpStatus.BAD_REQUEST);
        }
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", productId));

        int delta = switch (request.transactionType()) {
            case STOCK_IN, PO_RECEIPT -> Math.abs(request.quantityDelta());
            case STOCK_OUT -> -Math.abs(request.quantityDelta());
            case ADJUSTMENT -> request.quantityDelta();
        };

        int nextBalance = product.getStockQuantity() + delta;
        if (nextBalance < 0) {
            throw new BusinessException(
                    "Insufficient stock for SKU " + product.getSku() + " (available: " + product.getStockQuantity() + ")",
                    HttpStatus.BAD_REQUEST
            );
        }

        product.setStockQuantity(nextBalance);
        Product saved = productRepository.save(product);
        recordStockTransaction(saved, request.transactionType(), delta, request.referenceNo(), request.remarks());
        checkLowStockAlert(saved);

        eventPublisher.publishEvent(new AuditEvent(
                SecurityUtils.getCurrentUserId(),
                SecurityUtils.getCurrentUsername(),
                "INVENTORY_" + request.transactionType().name(),
                "PRODUCT",
                String.valueOf(saved.getId()),
                "Adjusted SKU " + saved.getSku() + " by " + delta + " (balance=" + nextBalance + ")",
                null
        ));

        return ProductResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<InventoryTransactionResponse> listTransactions(Long productId, Pageable pageable) {
        Page<InventoryTransactionResponse> page = (productId != null
                ? transactionRepository.findByProductIdOrderByCreatedAtDesc(productId, pageable)
                : transactionRepository.findAll(pageable))
                .map(InventoryTransactionResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    public void recordStockTransaction(
            Product product,
            InventoryTransactionType type,
            int delta,
            String referenceNo,
            String remarks
    ) {
        User actor = SecurityUtils.getCurrentUserId() != null
                ? userRepository.findById(SecurityUtils.getCurrentUserId()).orElse(null)
                : null;
        InventoryTransaction tx = new InventoryTransaction();
        tx.setProduct(product);
        tx.setTransactionType(type);
        tx.setQuantityDelta(delta);
        tx.setBalanceAfter(product.getStockQuantity());
        tx.setReferenceNo(referenceNo);
        tx.setRemarks(remarks);
        tx.setCreatedBy(actor);
        transactionRepository.save(tx);
    }

    public void checkLowStockAlert(Product product) {
        if (product.isActive() && product.getStockQuantity() <= product.getReorderLevel()) {
            String title = "Low Inventory Alert: " + product.getSku();
            String msg = product.getName() + " (" + product.getSku() + ") has "
                    + product.getStockQuantity() + " unit(s) left (reorder level: " + product.getReorderLevel() + ").";
            notificationService.notifyRole(RoleName.ROLE_ADMIN, NotificationCategory.INVENTORY, title, msg, true);
            notificationService.notifyRole(RoleName.ROLE_MANAGER, NotificationCategory.INVENTORY, title, msg, false);
        }
    }

    private void applySupplier(Supplier s, String code, SupplierRequest request) {
        s.setSupplierCode(code);
        s.setName(request.name().trim());
        s.setContactPerson(request.contactPerson());
        s.setEmail(request.email().trim().toLowerCase());
        s.setPhone(request.phone());
        s.setAddress(request.address());
        if (request.active() != null) {
            s.setActive(request.active());
        }
    }

    private void applyProductFields(Product p, ProductRequest request) {
        p.setName(request.name().trim());
        p.setCategory(request.category().trim());
        p.setDescription(request.description());
        p.setUnitPrice(request.unitPrice());
        p.setReorderLevel(request.reorderLevel());
        if (request.unitOfMeasure() != null && !request.unitOfMeasure().isBlank()) {
            p.setUnitOfMeasure(request.unitOfMeasure().trim().toUpperCase());
        }
        if (request.active() != null) {
            p.setActive(request.active());
        }
        if (request.supplierId() != null) {
            Supplier supplier = supplierRepository.findById(request.supplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier", request.supplierId()));
            p.setSupplier(supplier);
        } else {
            p.setSupplier(null);
        }
    }
}
