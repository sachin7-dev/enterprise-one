package com.enterpriseone.erp.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.RoleRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.employee.entity.Department;
import com.enterpriseone.erp.employee.entity.Designation;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.entity.EmploymentStatus;
import com.enterpriseone.erp.employee.repository.DepartmentRepository;
import com.enterpriseone.erp.employee.repository.DesignationRepository;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import com.enterpriseone.erp.inventory.entity.InventoryTransaction;
import com.enterpriseone.erp.inventory.entity.InventoryTransactionType;
import com.enterpriseone.erp.inventory.entity.Product;
import com.enterpriseone.erp.inventory.entity.Supplier;
import com.enterpriseone.erp.inventory.repository.InventoryTransactionRepository;
import com.enterpriseone.erp.inventory.repository.ProductRepository;
import com.enterpriseone.erp.inventory.repository.SupplierRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class DatabaseSchemaIntegrationTest {

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private DesignationRepository designationRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private SupplierRepository supplierRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private InventoryTransactionRepository inventoryTransactionRepository;

    @Test
    void flywaySeededAllCoreRbacRoles() {
        assertThat(roleRepository.findAll())
                .extracting(Role::getName)
                .containsExactlyInAnyOrder(
                        RoleName.ROLE_ADMIN,
                        RoleName.ROLE_HR,
                        RoleName.ROLE_MANAGER,
                        RoleName.ROLE_EMPLOYEE,
                        RoleName.ROLE_FINANCE
                );
    }

    @Test
    void persistsNormalizedRelationshipsAndEnforcesUniqueConstraints() {
        Role hrRole = roleRepository.findByName(RoleName.ROLE_HR).orElseThrow();

        User user = new User();
        user.setUsername("hr.lead");
        user.setEmail("hr.lead@enterpriseone.local");
        user.setPasswordHash("$2a$12$examplehashedpasswordvalue00000000000000000000000000");
        user.setRoles(Set.of(hrRole));
        User savedUser = userRepository.saveAndFlush(user);

        Department department = new Department();
        department.setCode("HR");
        department.setName("Human Resources");
        Department savedDept = departmentRepository.saveAndFlush(department);

        Designation designation = new Designation();
        designation.setCode("HR-MGR");
        designation.setTitle("HR Manager");
        designation.setGradeLevel(4);
        Designation savedDesig = designationRepository.saveAndFlush(designation);

        Employee employee = new Employee();
        employee.setEmployeeCode("EMP-2026-0001");
        employee.setUser(savedUser);
        employee.setDepartment(savedDept);
        employee.setDesignation(savedDesig);
        employee.setFirstName("Aarav");
        employee.setLastName("Mehta");
        employee.setWorkEmail("aarav.mehta@enterpriseone.local");
        employee.setJoiningDate(LocalDate.of(2026, 1, 15));
        employee.setBaseSalary(new BigDecimal("85000.00"));
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        Employee savedEmployee = employeeRepository.saveAndFlush(employee);

        assertThat(savedEmployee.getId()).isNotNull();
        assertThat(savedEmployee.getCreatedAt()).isNotNull();
        assertThat(employeeRepository.findByEmployeeCode("EMP-2026-0001")).isPresent();

        Employee duplicateCodeEmployee = new Employee();
        duplicateCodeEmployee.setEmployeeCode("EMP-2026-0001");
        duplicateCodeEmployee.setDepartment(savedDept);
        duplicateCodeEmployee.setDesignation(savedDesig);
        duplicateCodeEmployee.setFirstName("Duplicate");
        duplicateCodeEmployee.setLastName("User");
        duplicateCodeEmployee.setWorkEmail("duplicate@enterpriseone.local");
        duplicateCodeEmployee.setJoiningDate(LocalDate.of(2026, 2, 1));
        duplicateCodeEmployee.setBaseSalary(new BigDecimal("50000.00"));

        assertThatThrownBy(() -> employeeRepository.saveAndFlush(duplicateCodeEmployee))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void persistsInventorySupplierProductAndLedgerTransactions() {
        Supplier supplier = new Supplier();
        supplier.setSupplierCode("SUP-001");
        supplier.setName("Apex Office Supplies");
        supplier.setEmail("orders@apexsupplies.local");
        Supplier savedSupplier = supplierRepository.saveAndFlush(supplier);

        Product product = new Product();
        product.setSku("SKU-LAPTOP-14");
        product.setName("Enterprise Laptop 14");
        product.setCategory("IT Hardware");
        product.setSupplier(savedSupplier);
        product.setUnitPrice(new BigDecimal("1250.00"));
        product.setStockQuantity(5);
        product.setReorderLevel(10);
        Product savedProduct = productRepository.saveAndFlush(product);

        InventoryTransaction tx = new InventoryTransaction();
        tx.setProduct(savedProduct);
        tx.setTransactionType(InventoryTransactionType.STOCK_IN);
        tx.setQuantityDelta(5);
        tx.setBalanceAfter(5);
        tx.setReferenceNo("INIT-001");
        inventoryTransactionRepository.saveAndFlush(tx);

        assertThat(productRepository.findLowStockProducts())
                .extracting(Product::getSku)
                .contains("SKU-LAPTOP-14");
    }
}
