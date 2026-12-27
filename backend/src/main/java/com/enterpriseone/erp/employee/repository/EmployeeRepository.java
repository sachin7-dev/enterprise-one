package com.enterpriseone.erp.employee.repository;

import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface EmployeeRepository extends JpaRepository<Employee, Long>, JpaSpecificationExecutor<Employee> {

    Optional<Employee> findByEmployeeCode(String employeeCode);

    Optional<Employee> findTopByEmployeeCodeStartingWithOrderByEmployeeCodeDesc(String prefix);

    Optional<Employee> findByUserId(Long userId);

    boolean existsByWorkEmailIgnoreCase(String workEmail);

    long countByEmploymentStatus(EmploymentStatus status);

    List<Employee> findByEmploymentStatus(EmploymentStatus status);

    @Query("SELECT d.name, COUNT(e) FROM Employee e JOIN e.department d "
            + "WHERE e.employmentStatus = 'ACTIVE' GROUP BY d.name ORDER BY COUNT(e) DESC")
    List<Object[]> countActiveEmployeesByDepartment();
}
