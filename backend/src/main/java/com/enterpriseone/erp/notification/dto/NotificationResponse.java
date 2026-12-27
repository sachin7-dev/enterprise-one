package com.enterpriseone.erp.notification.dto;

import com.enterpriseone.erp.notification.entity.Notification;
import com.enterpriseone.erp.notification.entity.NotificationCategory;
import java.time.Instant;

public record NotificationResponse(
        Long id,
        NotificationCategory category,
        String title,
        String message,
        boolean read,
        Instant readAt,
        Instant createdAt
) {
    public static NotificationResponse from(Notification n) {
        return new NotificationResponse(
                n.getId(),
                n.getCategory(),
                n.getTitle(),
                n.getMessage(),
                n.isRead(),
                n.getReadAt(),
                n.getCreatedAt()
        );
    }
}
