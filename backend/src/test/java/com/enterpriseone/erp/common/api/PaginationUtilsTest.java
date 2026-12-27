package com.enterpriseone.erp.common.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class PaginationUtilsTest {

    @Test
    void clampsNegativePageAndOversizedPageSizeAndWhitelistsSortField() {
        Pageable pageable = PaginationUtils.toPageable(
                -2,
                500,
                "maliciousSqlField",
                "asc",
                "createdAt",
                Set.of("id", "createdAt", "name")
        );

        assertThat(pageable.getPageNumber()).isZero();
        assertThat(pageable.getPageSize()).isEqualTo(PaginationUtils.MAX_PAGE_SIZE);
        Sort.Order order = pageable.getSort().getOrderFor("createdAt");
        assertThat(order).isNotNull();
        assertThat(order.getDirection()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    void mapsSpringPageToPagedResponse() {
        Pageable pageable = PaginationUtils.toPageable(0, 10, "name", "desc", "id", Set.of("id", "name"));
        PageImpl<String> springPage = new PageImpl<>(List.of("alpha", "beta"), pageable, 2);

        PagedResponse<String> response = PaginationUtils.toPagedResponse(springPage);

        assertThat(response.items()).containsExactly("alpha", "beta");
        assertThat(response.totalElements()).isEqualTo(2);
        assertThat(response.totalPages()).isEqualTo(1);
        assertThat(response.last()).isTrue();
    }
}
