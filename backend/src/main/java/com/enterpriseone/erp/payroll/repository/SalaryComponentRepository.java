package com.enterpriseone.erp.payroll.repository;

import com.enterpriseone.erp.payroll.entity.SalaryComponent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryComponentRepository extends JpaRepository<SalaryComponent, Long> {

    List<SalaryComponent> findByEmployeeIdAndActiveTrue(Long employeeId);
}
