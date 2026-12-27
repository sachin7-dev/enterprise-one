package com.enterpriseone.erp.common.api;

import java.util.List;

/**
 * Standardized pagination payload wrapping list responses for tables and exports.
 */
public record PagedResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean last
) {
}
