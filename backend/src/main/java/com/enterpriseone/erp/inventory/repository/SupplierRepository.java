package com.enterpriseone.erp.inventory.repository;

import com.enterpriseone.erp.inventory.entity.Supplier;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    List<Supplier> findAllByOrderByNameAsc();

    Optional<Supplier> findBySupplierCode(String supplierCode);

    boolean existsBySupplierCodeIgnoreCase(String supplierCode);
}
