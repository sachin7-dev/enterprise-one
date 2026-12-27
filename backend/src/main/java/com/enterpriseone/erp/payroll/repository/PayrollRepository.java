package com.enterpriseone.erp.payroll.repository;

import com.enterpriseone.erp.payroll.entity.Payroll;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PayrollRepository extends JpaRepository<Payroll, Long>, JpaSpecificationExecutor<Payroll> {

    Optional<Payroll> findByEmployeeIdAndPayYearAndPayMonth(Long employeeId, int payYear, int payMonth);

    Page<Payroll> findByPayYearAndPayMonthOrderByIdDesc(int payYear, int payMonth, Pageable pageable);

    Page<Payroll> findByEmployeeIdOrderByPayYearDescPayMonthDesc(Long employeeId, Pageable pageable);

    @Query("SELECT COALESCE(SUM(p.netSalary), 0) FROM Payroll p WHERE p.payYear = :year AND p.payMonth = :month")
    BigDecimal sumNetSalaryByPeriod(@Param("year") int year, @Param("month") int month);
}
