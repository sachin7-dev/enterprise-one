package com.enterpriseone.erp.security;

import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Loads EnterpriseOne user accounts by username or email for Spring Security authentication.
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String usernameOrEmail) throws UsernameNotFoundException {
        String normalized = usernameOrEmail == null ? "" : usernameOrEmail.trim();
        User user = userRepository.findByUsernameOrEmail(normalized, normalized.toLowerCase())
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + normalized));
        return new CustomUserDetails(user);
    }
}
