package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.auth.dto.UserSummaryResponse;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.employee.entity.Employee;
import com.enterpriseone.erp.employee.repository.EmployeeRepository;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Shared mapper converting {@link User} entities into API-safe {@link UserSummaryResponse} records.
 */
@Component
public class UserMapper {

    private final EmployeeRepository employeeRepository;

    public UserMapper(EmployeeRepository employeeRepository) {
        this.employeeRepository = employeeRepository;
    }

    public UserSummaryResponse toSummary(User user) {
        Long employeeId = employeeRepository.findByUserId(user.getId())
                .map(Employee::getId)
                .orElse(null);

        List<String> roleNames = user.getRoles().stream()
                .map(role -> role.getName().name())
                .sorted()
                .toList();

        return new UserSummaryResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.isEnabled(),
                user.isAccountLocked(),
                roleNames,
                employeeId,
                user.getLastLoginAt(),
                user.getCreatedAt()
        );
    }
}
