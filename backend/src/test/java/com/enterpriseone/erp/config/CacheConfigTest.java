package com.enterpriseone.erp.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.CategoryCountPoint;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.KpiSummary;
import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse.MonthlyFinancialPoint;
import com.enterpriseone.erp.employee.dto.DepartmentResponse;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;

class CacheConfigTest {

    @Test
    void typedRedisSerializersRoundTripRecordsAndImmutableListsCleanly() {
        ObjectMapper mapper = CacheConfig.redisObjectMapper();

        DashboardAnalyticsResponse analytics = new DashboardAnalyticsResponse(
                new KpiSummary(10, 8, 7, 1, 0, 3, new BigDecimal("25000.00"), 12, 1, 100, new BigDecimal("8000.00"), 2),
                List.of(new MonthlyFinancialPoint("2026-12", new BigDecimal("40000.00"), new BigDecimal("10000.00"), new BigDecimal("25000.00"))),
                List.of(new CategoryCountPoint("Engineering", 6)),
                List.of(new CategoryCountPoint("IN_PROGRESS", 2)),
                Instant.parse("2026-12-27T10:00:00Z")
        );

        Jackson2JsonRedisSerializer<DashboardAnalyticsResponse> analyticsSerializer =
                new Jackson2JsonRedisSerializer<>(mapper, DashboardAnalyticsResponse.class);
        byte[] bytes = analyticsSerializer.serialize(analytics);
        DashboardAnalyticsResponse restored = analyticsSerializer.deserialize(bytes);
        assertThat(restored).isNotNull();
        assertThat(restored.kpis().monthlyPayrollExpense()).isEqualByComparingTo("25000.00");
        assertThat(restored.departmentHeadcount().get(0).name()).isEqualTo("Engineering");

        JavaType deptListType = mapper.getTypeFactory().constructCollectionType(List.class, DepartmentResponse.class);
        Jackson2JsonRedisSerializer<List<DepartmentResponse>> deptSerializer =
                new Jackson2JsonRedisSerializer<>(mapper, deptListType);
        List<DepartmentResponse> depts = List.of(new DepartmentResponse(1L, "ENG", "Engineering", "Core", null, null, true));
        List<DepartmentResponse> restoredDepts = deptSerializer.deserialize(deptSerializer.serialize(depts));
        assertThat(restoredDepts).hasSize(1);
        assertThat(restoredDepts.get(0).code()).isEqualTo("ENG");
    }
}
