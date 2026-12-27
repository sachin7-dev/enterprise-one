# EnterpriseOne – System Architecture

## Overview
**EnterpriseOne – Smart Enterprise Resource Planning System** is a full-stack **Modular Monolith** built with **Java 21**, **Spring Boot 3.4.3**, **Spring Security + JWT**, **Spring Data JPA / Hibernate**, **MySQL 8**, **Redis**, and **React 18 (Vite + Tailwind CSS + Recharts)**.

All domain modules execute within a single Spring Boot application while maintaining clean package boundaries, ACID transactions across multi-table operations (such as payroll disbursement posting expense ledger entries, or purchase-order receipt updating stock + inventory ledger + procurement expenses), and asynchronous event listeners for auditing and notifications.

```mermaid
flowchart LR
    User["Browser User"] --> Nginx["Nginx / Vite Dev Server :80 / :5173"]
    Nginx -- "SPA static & routes" --> UI["React 18 + Tailwind + Recharts"]
    Nginx -- "/api/* & /swagger-ui/*" --> API["Spring Boot 3.4 API :8080"]
    API --> Sec["JwtAuthenticationFilter + RBAC SecurityConfig"]
    Sec --> Services["Domain Services (@Transactional)"]
    Services --> MySQL[("MySQL 8.4 (Flyway V1/V2)")]
    Services --> Cache[("Redis 7 (prod) / Simple Cache (dev/local/test)")]
    Services --> Events["Spring Events (Audit & Notifications)"]
```

## Architectural Layers

1. **Presentation Layer (`frontend/`):**
   - React 18 Single-Page Application styled with Tailwind CSS (`darkMode: 'class'`).
   - Centralized Axios HTTP client (`frontend/src/api/client.js`) attaching Bearer JWT access tokens, performing single-flight refresh token rotation on `401` responses (including binary `blob` exports), and translating validation/business errors into UI alerts.
   - Route-level and UI-level role gating (`ProtectedRoute.jsx`, `Sidebar.jsx`, `AuthContext.jsx`).
   - Interactive executive analytics powered by **Recharts** (`AnalyticsPage.jsx`, `OverviewPage.jsx`).

2. **Security Layer (`security/`, `config/SecurityConfig.java`, `auth/`):**
   - Stateless `SessionCreationPolicy.STATELESS` HTTP filter chain (`JwtAuthenticationFilter` + `JwtService` HMAC-SHA256).
   - BCrypt password hashing (`strength=12`).
   - Persisted SHA-256 hashed refresh tokens with rotation, **reuse detection** (revoking all active user sessions on stale token replay), account lockout after configurable failed login attempts (`max-failed-login-attempts: 5`), and single-use password reset tokens.
   - Method-level RBAC enforced via `@EnableMethodSecurity` and `@PreAuthorize` across `ROLE_ADMIN`, `ROLE_HR`, `ROLE_MANAGER`, `ROLE_EMPLOYEE`, and `ROLE_FINANCE`.

3. **API & Cross-Cutting Layer (`controller/`, `common/`, `config/`):**
   - Versioned `/api/v1/...` REST controllers documented via `springdoc-openapi` (`/swagger-ui.html` and `/v3/api-docs`).
   - Uniform JSON response envelopes (`ApiResponse<T>` and `PagedResponse<T>`) with SQL-safe sort whitelisting (`PaginationUtils`).
   - Centralized `GlobalExceptionHandler` translating `@Valid`, domain `BusinessException`, `AccessDeniedException` (403), `DataIntegrityViolationException` (409), malformed JSON (400), and unexpected errors without leaking stack traces.

4. **Domain Service & Event Layer (`service/`):**
   - Domain packages: `auth`, `employee`, `attendance`, `payroll`, `inventory`, `project`, `finance`, `analytics`, `notification`, `report`, and `audit`.
   - Spring Cache integration (`CacheConfig.java`): typed `Jackson2JsonRedisSerializer` configurations for Java records and collections (`departments`, `designations`, `dashboardKpis`) in `prod` Redis mode, with automatic `ConcurrentMapCacheManager` fallback when `spring.cache.type=simple`.
   - Asynchronous `@Async` SMTP dispatch (when enabled) + persisted in-app notifications, and `ApplicationEventPublisher`-driven audit logging.

5. **Persistence Layer (`entity/`, `repository/`, `db/migration/`):**
   - `spring.jpa.open-in-view=false` and `hibernate.ddl-auto=validate`.
   - Normalized 26-table schema managed by Flyway (`V1__init_schema.sql`, `V2__seed_core_data.sql`).

## Spring Profiles

| Profile | Database | Cache | Admin Bootstrap | Use Case |
|---|---|---|---|---|
| `dev` (default) | MySQL 8 (`localhost:3306/enterpriseone_db`) | `simple` | Enabled (`admin` / `Admin@12345`) | Local development with MySQL |
| `local` | In-memory H2 (`MODE=MySQL`) | `simple` | Enabled (`admin` / `Admin@12345`) | Zero-setup local verification without MySQL/Redis |
| `test` | In-memory H2 (`MODE=MySQL`) | `simple` | Disabled | Automated JUnit 5 + Mockito + MockMvc tests |
| `prod` | MySQL 8 (`DB_HOST`) | `redis` (`REDIS_HOST`) | Configurable via `BOOTSTRAP_ADMIN_ENABLED` | Docker Compose & production deployment |
