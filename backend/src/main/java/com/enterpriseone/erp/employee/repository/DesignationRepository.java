package com.enterpriseone.erp.employee.repository;

import com.enterpriseone.erp.employee.entity.Designation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DesignationRepository extends JpaRepository<Designation, Long> {

    List<Designation> findAllByOrderByGradeLevelAscTitleAsc();

    Optional<Designation> findByCode(String code);

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByTitleIgnoreCase(String title);
}
