package com.enterpriseone.erp.notification.controller;

import com.enterpriseone.erp.common.api.ApiResponse;
import com.enterpriseone.erp.common.api.PagedResponse;
import com.enterpriseone.erp.common.api.PaginationUtils;
import com.enterpriseone.erp.notification.dto.NotificationResponse;
import com.enterpriseone.erp.notification.service.NotificationService;
import com.enterpriseone.erp.security.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * In-app notification inbox endpoints for authenticated users.
 */
@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications", description = "In-app notifications and unread counter management")
public class NotificationController {

    private static final Set<String> ALLOWED_SORTS = Set.of("id", "createdAt", "read");

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "List notifications for current user")
    public ApiResponse<PagedResponse<NotificationResponse>> listMyNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PaginationUtils.toPageable(page, size, "createdAt", "desc", "createdAt", ALLOWED_SORTS);
        return ApiResponse.ok(notificationService.listForUser(SecurityUtils.getCurrentUserId(), pageable));
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Get unread notification count for current user")
    public ApiResponse<Map<String, Long>> unreadCount() {
        long count = notificationService.countUnread(SecurityUtils.getCurrentUserId());
        return ApiResponse.ok(Map.of("unreadCount", count));
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark a notification as read")
    public ApiResponse<NotificationResponse> markAsRead(@PathVariable Long id) {
        return ApiResponse.ok(notificationService.markAsRead(SecurityUtils.getCurrentUserId(), id));
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Mark all notifications for the current user as read")
    public ApiResponse<Map<String, Integer>> markAllAsRead() {
        int updated = notificationService.markAllAsRead(SecurityUtils.getCurrentUserId());
        return ApiResponse.ok("Notifications marked as read", Map.of("updatedCount", updated));
    }
}
