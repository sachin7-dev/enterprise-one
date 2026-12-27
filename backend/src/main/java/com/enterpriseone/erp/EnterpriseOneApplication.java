package com.enterpriseone.erp;

import com.enterpriseone.erp.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class EnterpriseOneApplication {

    public static void main(String[] args) {
        SpringApplication.run(EnterpriseOneApplication.class, args);
    }
}
