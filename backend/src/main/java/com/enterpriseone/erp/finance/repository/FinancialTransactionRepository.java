package com.enterpriseone.erp.finance.repository;

import com.enterpriseone.erp.finance.entity.FinancialEntryType;
import com.enterpriseone.erp.finance.entity.FinancialTransaction;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FinancialTransactionRepository
        extends JpaRepository<FinancialTransaction, Long>, JpaSpecificationExecutor<FinancialTransaction> {

    Page<FinancialTransaction> findByEntryTypeOrderByTransactionDateDesc(FinancialEntryType entryType, Pageable pageable);

    @Query("SELECT COALESCE(SUM(f.amount), 0) FROM FinancialTransaction f "
            + "WHERE f.entryType = :entryType AND f.transactionDate BETWEEN :startDate AND :endDate")
    BigDecimal sumByTypeAndPeriod(
            @Param("entryType") FinancialEntryType entryType,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
