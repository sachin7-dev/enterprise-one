package com.enterpriseone.erp.notification.service;

import com.enterpriseone.erp.auth.entity.RoleName;
import com.enterpriseone.erp.auth.entity.User;
import com.enterpriseone.erp.auth.repository.UserRepository;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.common.exception.BusinessException;
import com.enterpriseone.erp.common.exception.ResourceNotFoundException;
import com.enterpriseone.erp.config.AppProperties;
import com.enterpriseone.erp.notification.dto.NotificationResponse;
import com.enterpriseone.erp.notification.entity.Notification;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import com.enterpriseone.erp.notification.repository.NotificationRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages persisted in-app notifications and optional asynchronous SMTP email dispatch.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties appProperties;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            AppProperties appProperties
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.mailSenderProvider = mailSenderProvider;
        this.appProperties = appProperties;
    }

    @Transactional
    public NotificationResponse notifyUser(
            User recipient,
            NotificationCategory category,
            String title,
            String message,
            boolean sendEmail
    ) {
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setCategory(category);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setRead(false);

        Notification saved = notificationRepository.save(notification);
        if (sendEmail && recipient.getEmail() != null) {
            dispatchEmailAsync(recipient.getEmail(), title, message);
        }
        return NotificationResponse.from(saved);
    }

    @Transactional
    public void notifyRole(
            RoleName roleName,
            NotificationCategory category,
            String title,
            String message,
            boolean sendEmail
    ) {
        List<User> recipients = userRepository.findByRolesName(roleName);
        for (User recipient : recipients) {
            if (recipient.isEnabled()) {
                notifyUser(recipient, category, title, message, sendEmail);
            }
        }
    }

    @Transactional(readOnly = true)
    public PagedResponse<NotificationResponse> listForUser(Long userId, Pageable pageable) {
        Page<NotificationResponse> page = notificationRepository
                .findByRecipientIdOrderByCreatedAtDesc(userId, pageable)
                .map(NotificationResponse::from);
        return PaginationUtils.toPagedResponse(page);
    }

    @Transactional(readOnly = true)
    public long countUnread(Long userId) {
        return notificationRepository.countByRecipientIdAndReadFalse(userId);
    }

    @Transactional
    public NotificationResponse markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification", notificationId));

        if (!notification.getRecipient().getId().equals(userId)) {
            throw new BusinessException("Cannot access another user's notification", HttpStatus.FORBIDDEN);
        }

        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        return NotificationResponse.from(notification);
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        return notificationRepository.markAllReadByRecipientId(userId, Instant.now());
    }

    @Async("erpTaskExecutor")
    public void dispatchEmailAsync(String toAddress, String subject, String body) {
        AppProperties.Mail mailProps = appProperties.mail();
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailProps == null || !mailProps.enabled() || mailSender == null) {
            log.debug("Email delivery skipped (mail.enabled={}) for recipient '{}': {}",
                    mailProps != null && mailProps.enabled(), toAddress, subject);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailProps.from());
            message.setTo(toAddress);
            message.setSubject("[EnterpriseOne] " + subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception ex) {
            log.warn("Failed to send email notification to '{}': {}", toAddress, ex.getMessage());
        }
    }
}
