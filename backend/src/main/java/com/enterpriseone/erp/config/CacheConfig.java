package com.enterpriseone.erp.config;

import com.enterpriseone.erp.analytics.dto.DashboardAnalyticsResponse;
import com.enterpriseone.erp.employee.dto.DepartmentResponse;
import com.enterpriseone.erp.employee.dto.DesignationResponse;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

/**
 * Configures Spring caching with typed Redis JSON serialization in production and
 * automatic simple in-memory cache fallback when {@code spring.cache.type=simple}.
 */
@Configuration
@EnableCaching
public class CacheConfig {

    @Bean
    @ConditionalOnProperty(name = "spring.cache.type", havingValue = "redis")
    public RedisCacheManager redisCacheManager(RedisConnectionFactory connectionFactory) {
        ObjectMapper redisMapper = redisObjectMapper();

        GenericJackson2JsonRedisSerializer defaultSerializer =
                new GenericJackson2JsonRedisSerializer(redisMapper);

        RedisCacheConfiguration baseConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(15))
                .disableCachingNullValues()
                .serializeKeysWith(
                        RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(
                        RedisSerializationContext.SerializationPair.fromSerializer(defaultSerializer));

        JavaType deptListType = redisMapper.getTypeFactory()
                .constructCollectionType(List.class, DepartmentResponse.class);
        JavaType desigListType = redisMapper.getTypeFactory()
                .constructCollectionType(List.class, DesignationResponse.class);

        Map<String, RedisCacheConfiguration> perCacheConfig = Map.of(
                CacheNames.ROLES, baseConfig.entryTtl(Duration.ofHours(6)),
                CacheNames.DEPARTMENTS, typedConfig(baseConfig, Duration.ofMinutes(30),
                        new Jackson2JsonRedisSerializer<>(redisMapper, deptListType)),
                CacheNames.DESIGNATIONS, typedConfig(baseConfig, Duration.ofMinutes(30),
                        new Jackson2JsonRedisSerializer<>(redisMapper, desigListType)),
                CacheNames.DASHBOARD_KPIS, typedConfig(baseConfig, Duration.ofMinutes(5),
                        new Jackson2JsonRedisSerializer<>(redisMapper, DashboardAnalyticsResponse.class))
        );

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(baseConfig)
                .withInitialCacheConfigurations(perCacheConfig)
                .build();
    }

    static ObjectMapper redisObjectMapper() {
        return new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    private static <T> RedisCacheConfiguration typedConfig(
            RedisCacheConfiguration baseConfig,
            Duration ttl,
            Jackson2JsonRedisSerializer<T> serializer
    ) {
        return baseConfig
                .entryTtl(ttl)
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(serializer));
    }
}
