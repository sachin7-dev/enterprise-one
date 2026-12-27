# EnterpriseOne – Smart Enterprise Resource Planning System

EnterpriseOne is a production-style, full-stack **Enterprise Resource Planning (ERP)** web platform built from scratch using **Java 21**, **Spring Boot 3.4**, **Spring Security (JWT + RBAC)**, **Spring Data JPA / Hibernate**, **MySQL 8**, **Redis**, **React 18**, **Tailwind CSS**, **Recharts**, and **Docker**.

---

## Core Modules

1. **Authentication & Security Governance**
   - Self-registration, JWT Bearer authentication (`HS256`), BCrypt password hashing (`strength=12`), refresh token rotation with replay reuse detection, brute-force account locking, forgot/reset password flow, active session listing/revocation, admin user/role provisioning (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_MANAGER`, `ROLE_EMPLOYEE`, `ROLE_FINANCE`), and immutable audit logging.
2. **Employees & Organization**
   - Department and job designation catalogs, automated sequential employee ID generation (`EMP-YYYY-NNNN`), employee search & multi-filter pagination, joining/resignation tracking, and self-service profile endpoint (`/employees/me`).
3. **Attendance & Leave Management**
   - Daily check-in/check-out with automatic worked-hours and half-day calculation, manual HR entries, monthly attendance summaries, overlap-validated leave applications, manager/HR approvals (auto-syncing `ON_LEAVE` attendance rows), and notifications.
4. **Payroll & PDF Payslips**
   - Configurable employee salary structures (percentage or flat allowances, deductions, and tax), monthly batch/individual payroll processing integrated with attendance proration, automated ledger expense posting, disbursement tracking (`PROCESSED` -> `PAID`), and downloadable PDF payslips (`OpenPDF`).
5. **Inventory & Procurement**
   - Supplier directory, product catalog (`SKU`, reorder levels), stock movement ledger (`STOCK_IN`, `STOCK_OUT`, `ADJUSTMENT`, `PO_RECEIPT`), low-stock alerts to admins/managers, and purchase orders (`DRAFT` -> `ORDERED` -> `RECEIVED`) atomically updating stock and recording procurement expenses.
6. **Project & Task Tracking**
   - Project budgets/deadlines (`PRJ-YYYY-NNNN`), team member assignments, prioritized tasks (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), automatic `progressPercent` recalculation, member/assignee authorization on task updates, and deadline reminder dispatch.
7. **Financial Management**
   - General ledger for income & expense transactions, multi-line client invoicing (`INV-YYYY-NNNN`), partial/full payment reconciliation with overpayment & invalid-transition protection, and real-time financial summary KPIs.
8. **Executive Analytics Dashboard**
   - Interactive Recharts visualizations (monthly Income vs. Expenses vs. Payroll bar chart, Department Headcount bar chart, Project Status donut chart), timeframe selector (`3`/`6`/`12` months), and cached KPI summary cards.
9. **Notification System**
   - Persisted in-app notification inbox with unread count badge, mark-as-read controls, cross-module triggers (leave approvals, low stock, payroll runs, project deadlines), and optional async SMTP email delivery.
10. **Reports & Binary Exports**
    - Filterable on-screen previews and formatted exports to **PDF** (`OpenPDF`) and **Excel (`.xlsx`)** (`Apache POI`) across Employees, Attendance, Payroll, Inventory, and Finance.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Java 21, Spring Boot 3.4.3, Spring Security, Spring Data JPA, Hibernate, Flyway, OpenPDF, Apache POI, SpringDoc OpenAPI |
| **Frontend** | React 18, Vite 6, React Router 6, Tailwind CSS 3 (`darkMode: 'class'`), Axios, Recharts, Lucide Icons |
| **Database & Cache** | MySQL 8 (H2 `MODE=MySQL` for isolated `test`/`local` profiles), Redis 7 (`simple` cache fallback locally) |
| **Testing & DevOps** | JUnit 5, Mockito, Spring MockMvc, Vitest, React Testing Library, Docker, Nginx, GitHub Actions CI |

---

## Repository Layout

```text
enterprise-one/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/enterpriseone/erp/
│       │   ├── analytics/       attendance/      audit/
│       │   ├── auth/            common/          config/
│       │   ├── employee/        finance/         inventory/
│       │   ├── notification/    payroll/         project/
│       │   ├── report/          security/
│       ├── main/resources/
│       │   ├── application.yml
│       │   ├── application-dev.yml
│       │   ├── application-local.yml
│       │   ├── application-prod.yml
│       │   └── db/migration/    # Flyway V1__init_schema.sql, V2__seed_core_data.sql
│       └── test/                # JUnit 5 + Mockito unit & MockMvc integration tests
├── frontend/
│   ├── package.json
│   └── src/
│       ├── api/                 # Axios clients + auto JWT refresh + blob download
│       ├── components/          # DataTable, Modal, ConfirmDialog, BrandLogo, PublicLayout, AuthLayout, Sidebar, Topbar
│       ├── context/             # AuthContext, ThemeContext (light/dark), ToastContext
│       ├── pages/               # Public SaaS pages, Auth flows, Executive Dashboard, Kanban, Calendar, Finance & System views
│       ├── routes/              # React Router & RBAC ProtectedRoute
│       └── test/                # Vitest + React Testing Library suites (4 suites, 19 tests)
├── .github/workflows/
│   └── ci.yml                   # Automated backend & frontend CI checks
├── docker/
│   ├── backend.Dockerfile
│   ├── frontend.Dockerfile
│   ├── nginx.conf
│   └── docker-compose.yml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   └── API_REFERENCE.md
└── .env.example
```

---

## Database Architecture & ER Diagram

EnterpriseOne persists data across **26 normalized MySQL 8 tables** managed by Flyway ([V1__init_schema.sql](backend/src/main/resources/db/migration/V1__init_schema.sql) & [V2__seed_core_data.sql](backend/src/main/resources/db/migration/V2__seed_core_data.sql)).

```mermaid
erDiagram
    users {
        bigint id PK
        varchar username UK
        varchar email UK
    }
    roles {
        bigint id PK
        varchar name UK
    }
    departments {
        bigint id PK
        varchar code UK
        varchar name UK
        bigint manager_employee_id FK
    }
    designations {
        bigint id PK
        varchar code UK
        varchar title UK
    }
    employees {
        bigint id PK
        varchar employee_code UK
        bigint user_id FK
        bigint department_id FK
        bigint designation_id FK
        decimal base_salary
    }
    attendance {
        bigint id PK
        bigint employee_id FK
        date work_date
        varchar status
    }
    leaves {
        bigint id PK
        bigint employee_id FK
        varchar leave_type
        varchar status
    }
    payroll {
        bigint id PK
        bigint employee_id FK
        int pay_year
        int pay_month
        decimal net_salary
    }
    suppliers {
        bigint id PK
        varchar supplier_code UK
        varchar name
    }
    products {
        bigint id PK
        varchar sku UK
        bigint supplier_id FK
        int stock_quantity
        int reorder_level
    }
    purchase_orders {
        bigint id PK
        varchar po_number UK
        bigint supplier_id FK
        decimal total_amount
        varchar status
    }
    projects {
        bigint id PK
        varchar project_code UK
        bigint manager_employee_id FK
        int progress_percent
        varchar status
    }
    project_tasks {
        bigint id PK
        bigint project_id FK
        bigint assignee_employee_id FK
        varchar status
    }
    invoices {
        bigint id PK
        varchar invoice_number UK
        bigint project_id FK
        decimal total_amount
        decimal paid_amount
        varchar status
    }
    payments {
        bigint id PK
        bigint invoice_id FK
        decimal amount
        varchar payment_method
    }

    users }o--o{ roles : "assigned"
    users |o--o| employees : "links login"
    departments ||--o{ employees : "contains"
    designations ||--o{ employees : "grades"
    employees |o--o{ departments : "manages"
    employees ||--o{ attendance : "logs daily"
    employees ||--o{ leaves : "requests"
    employees ||--o{ payroll : "receives"
    suppliers |o--o{ products : "supplies"
    suppliers ||--o{ purchase_orders : "fulfills"
    purchase_orders }o--o{ products : "orders via PO items"
    employees |o--o{ projects : "leads"
    projects ||--o{ project_tasks : "contains"
    employees |o--o{ project_tasks : "assigned to"
    projects |o--o{ invoices : "bills"
    invoices ||--o{ payments : "settled by"
```

> **Explore module-by-module detailed diagrams (all 26 tables, full column lists, composite PKs, audit & notification FKs):**
> - [Domain 1: Security, Auth, Sessions & Telemetry](docs/DATABASE_SCHEMA.md#domain-1-security-authentication-sessions-and-telemetry) (`users`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens`, `notifications`, `audit_logs`)
> - [Domain 2: Organization, HR, Attendance & Payroll](docs/DATABASE_SCHEMA.md#domain-2-organization-hr-attendance-and-payroll) (`departments`, `designations`, `employees`, `attendance`, `leaves`, `salary_components`, `payroll`)
> - [Domain 3: Inventory, Suppliers & Procurement](docs/DATABASE_SCHEMA.md#domain-3-inventory-suppliers-and-procurement) (`suppliers`, `products`, `purchase_orders`, `purchase_order_items`, `inventory_transactions`)
> - [Domain 4: Projects, Tasks, Invoicing & Finance](docs/DATABASE_SCHEMA.md#domain-4-projects-tasks-invoicing-and-finance) (`projects`, `project_members`, `project_tasks`, `invoices`, `invoice_items`, `payments`, `financial_transactions`)

---

## Quick Start Guides

### Option 1: Docker Compose (Recommended for Full Stack)
Runs **MySQL 8.4**, **Redis 7**, **EnterpriseOne Spring Boot API (`prod` profile)**, and **Nginx SPA Frontend** with health checks:

```bash
cp .env.example .env
# Edit .env to set strong values for DB_PASSWORD, MYSQL_ROOT_PASSWORD, JWT_SECRET, and BOOTSTRAP_ADMIN_PASSWORD

docker compose -f docker/docker-compose.yml --env-file .env up -d --build
```

- **Web Application:** `http://localhost`
- **Backend Healthcheck:** `http://localhost/api/v1/health` (or `http://localhost:8080/api/v1/health`)
- **Swagger UI:** Disabled by default in `prod` (`SWAGGER_ENABLED=false`; set `SWAGGER_ENABLED=true` in `.env` when inspecting `/swagger-ui.html`)
- **Initial Admin (when `BOOTSTRAP_ADMIN_ENABLED=true`):** `admin` / `Admin@12345` (override in `.env`)

---

### Option 2: Local Development with MySQL 8 (`dev` profile)

1. **Prepare MySQL 8 database** (or let JDBC `createDatabaseIfNotExist=true` create it):
   ```bash
   mysql -u root -p < backend/src/main/resources/db/setup_mysql.sql
   ```
2. **Start Spring Boot backend (`dev` profile):**
   ```bash
   cd backend
   DB_PASSWORD=your_mysql_password mvn spring-boot:run
   ```
3. **Start React Vite dev server (proxies `/api` to `http://localhost:8080`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

### Option 3: Instant Local Demo Mode Without MySQL or Redis (`local` profile)
Ideal for rapid local inspection using MySQL-compatible embedded H2 (`MODE=MySQL`) and Flyway migrations:

```bash
# Terminal 1 – Backend API on :8080
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local

# Terminal 2 – Frontend UI on :5173
cd frontend
npm install && npm run dev
```
Sign in at `http://localhost:5173/login` with bootstrapped admin credentials: `admin` / `Admin@12345`.

---

## Automated Tests & Production Builds

**Backend (JUnit 5 + Mockito + MockMvc on Flyway + H2 `MODE=MySQL`):**
```bash
cd backend
mvn test
mvn package -DskipTests
```
- Verified **54 tests passing** (`Tests run: 54, Failures: 0, Errors: 0, Skipped: 0`) across 24 test classes (`src/test/java`) covering authentication, JWT security, RBAC boundaries, payroll math, invoicing reconciliation, inventory stock rules, projects, reports, cache serialization, analytics, production guardrails, and database constraints.

**Frontend (Vitest + React Testing Library + Vite):**
```bash
cd frontend
npm test
npm run build
```
- Verified **19 Vitest tests passing** across 4 suites (`AuthAndRouting.test.jsx`, `ComponentsAndSecurity.test.jsx`, `PublicAndShell.test.jsx`, `ClientAndFormatters.test.js`) and code-split Vite production bundle (`dist/`).

---

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & ER Diagram](docs/DATABASE_SCHEMA.md)
- [REST API & RBAC Reference](docs/API_REFERENCE.md)
- [Docker & Compose Guide](docker/README.md)

## Implementation Checklist
- [x] **Phase 1:** Project architecture, folder structure, backend & frontend base setup
- [x] **Phase 2:** MySQL database design & configuration
- [x] **Phase 3:** Spring Boot core backend setup
- [x] **Phase 4:** Authentication & authorization (JWT + RBAC)
- [x] **Phase 5:** Business modules (HR, Attendance, Payroll, Inventory, Projects, Finance, Notifications, Reports)
- [x] **Phase 6:** React frontend UI & theme system
- [x] **Phase 7:** Frontend–backend integration
- [x] **Phase 8:** Analytics dashboard & charts
- [x] **Phase 9:** Automated & integration testing
- [x] **Phase 10:** Docker & deployment configuration
- [x] **Phase 11:** Final documentation & GitHub README
