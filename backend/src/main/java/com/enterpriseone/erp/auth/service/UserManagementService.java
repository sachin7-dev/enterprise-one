package com.enterpriseone.erp.auth.service;

import com.enterpriseone.erp.audit.event.AuditEvent;
import com.enterpriseone.erp.auth.dto.CreateUserRequest;
import com.enterpriseone.erp.auth.dto.UpdateUserRolesRequest;
import com.enterpriseone.erp.auth.dto.UpdateUserStatusRequest;
import com.enterpriseone.erp.auth.dto.UserSummaryResponse;
import com.enterpriseone.erp.auth.entity.Role;
import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.RefreshTokenRepository;
import com.enterpriseone.erp.auth.repository.RoleRepository;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import java.util.HashSet;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative user account and RBAC role assignment service.
 */
@Service
public class UserManagementService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final ApplicationEventPublisher eventPublisher;

    public UserManagementService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            UserMapper userMapper,
            ApplicationEventPublisher eventPublisher
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public PagedResponse<UserSummaryResponse> listUsers(Pageable pageable) {
        Page<UserSummaryResponse> page = userRepository.findAll(pageable).map(userMapper::toSummary);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional
    public UserSummaryResponse createUser(CreateUserRequest request, Long actorId, String actorUsername) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();

        if (userRepository.existsByUsername(username)) {
            throw new BusinessException("Username is already registered", HttpStatus.CONFLICT);
        }
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException("Email address is already registered", HttpStatus.CONFLICT);
        }

        Set<Role> resolvedRoles = resolveRoles(request.roles());

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRoles(resolvedRoles);
        user.setEnabled(true);
        user.setAccountLocked(false);

        User saved = userRepository.save(user);
        eventPublisher.publishEvent(new AuditEvent(
                actorId,
                actorUsername,
                "ADMIN_CREATE_USER",
                "USER",
                String.valueOf(saved.getId()),
                "Provisioned user " + saved.getUsername() + " with roles " + request.roles(),
                null
        ));
        return userMapper.toSummary(saved);
    }

    @Transactional
    public UserSummaryResponse updateUserRoles(
            Long targetUserId,
            UpdateUserRolesRequest request,
            Long actorId,
            String actorUsername
    ) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", targetUserId));

        user.setRoles(resolveRoles(request.roles()));
        User saved = userRepository.save(user);

        eventPublisher.publishEvent(new AuditEvent(
                actorId,
                actorUsername,
                "ADMIN_UPDATE_ROLES",
                "USER",
                String.valueOf(saved.getId()),
                "Updated roles to " + request.roles(),
                null
        ));
        return userMapper.toSummary(saved);
    }

    @Transactional
    public UserSummaryResponse updateUserStatus(
            Long targetUserId,
            UpdateUserStatusRequest request,
            Long actorId,
            String actorUsername
    ) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", targetUserId));

        user.setEnabled(request.enabled());
        user.setAccountLocked(request.accountLocked());
        if (!request.accountLocked()) {
            user.setFailedLoginAttempts(0);
        }
        User saved = userRepository.save(user);

        if (!request.enabled() || request.accountLocked()) {
            var activeTokens = refreshTokenRepository.findAllByUserIdAndRevokedFalse(saved.getId());
            activeTokens.forEach(token -> token.setRevoked(true));
            refreshTokenRepository.saveAll(activeTokens);
        }

        eventPublisher.publishEvent(new AuditEvent(
                actorId,
                actorUsername,
                "ADMIN_UPDATE_USER_STATUS",
                "USER",
                String.valueOf(saved.getId()),
                "Updated status enabled=" + request.enabled() + ", locked=" + request.accountLocked(),
                null
        ));
        return userMapper.toSummary(saved);
    }

    private Set<Role> resolveRoles(Set<RoleName> roleNames) {
        Set<Role> roles = new HashSet<>();
        for (RoleName roleName : roleNames) {
            Role role = roleRepository.findByName(roleName)
                    .orElseThrow(() -> new ResourceNotFoundException("Role", roleName.name()));
            roles.add(role);
        }
        return roles;
    }
}
