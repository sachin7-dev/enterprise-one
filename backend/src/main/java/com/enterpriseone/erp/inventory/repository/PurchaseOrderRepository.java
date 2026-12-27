package com.enterpriseone.erp.inventory.repository;

import com.enterpriseone.erp.inventory.entity.PurchaseOrder;
import com.enterpriseone.erp.inventory.entity.PurchaseOrderStatus;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface PurchaseOrderRepository
        extends JpaRepository<PurchaseOrder, Long>, JpaSpecificationExecutor<PurchaseOrder> {

    Optional<PurchaseOrder> findByPoNumber(String poNumber);

    Optional<PurchaseOrder> findTopByPoNumberStartingWithOrderByPoNumberDesc(String prefix);

    Page<PurchaseOrder> findByStatusOrderByOrderDateDesc(PurchaseOrderStatus status, Pageable pageable);
}
