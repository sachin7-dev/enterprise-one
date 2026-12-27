package com.enterpriseone.erp.payroll.service;

import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.employee.service.EmployeeService;
import com.enterpriseone.erp.payroll.dto.SalaryComponentRequest;
import com.enterpriseone.erp.payroll.dto.SalaryComponentResponse;
import com.enterpriseone.erp.payroll.entity.SalaryComponent;
import com.enterpriseone.erp.payroll.repository.SalaryComponentRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages employee salary structure components (allowances, deductions, and taxes).
 */
@Service
public class SalaryComponentService {

    private final SalaryComponentRepository salaryComponentRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeService employeeService;

    public SalaryComponentService(
            SalaryComponentRepository salaryComponentRepository,
            EmployeeRepository employeeRepository,
            EmployeeService employeeService
    ) {
        this.salaryComponentRepository = salaryComponentRepository;
        this.employeeRepository = employeeRepository;
        this.employeeService = employeeService;
    }

    @Transactional(readOnly = true)
    public List<SalaryComponentResponse> listForEmployee(Long employeeId) {
        Employee employee = employeeService.resolveAuthorizedEmployee(employeeId, "ADMIN", "HR", "FINANCE");
        return salaryComponentRepository.findByEmployeeIdAndActiveTrue(employee.getId()).stream()
                .map(SalaryComponentResponse::from)
                .toList();
    }

    @Transactional
    public SalaryComponentResponse create(SalaryComponentRequest request) {
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee", request.employeeId()));

        SalaryComponent sc = new SalaryComponent();
        sc.setEmployee(employee);
        sc.setComponentName(request.componentName().trim());
        sc.setComponentType(request.componentType());
        sc.setAmount(request.amount());
        sc.setPercentage(request.percentage());
        sc.setActive(request.active() == null || request.active());

        return SalaryComponentResponse.from(salaryComponentRepository.save(sc));
    }

    @Transactional
    public void deactivate(Long id) {
        SalaryComponent sc = salaryComponentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("SalaryComponent", id));
        sc.setActive(false);
        salaryComponentRepository.save(sc);
    }
}
