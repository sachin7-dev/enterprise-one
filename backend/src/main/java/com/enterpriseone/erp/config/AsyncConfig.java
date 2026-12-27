package com.enterpriseone.erp.config;

import java.util.concurrent.Executor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Bounded async executor for non-blocking notifications and event listeners.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean(name = "erpTaskExecutor")
    public Executor erpTaskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("erp-async-");
        executor.initialize();
        return executor;
    }
}
