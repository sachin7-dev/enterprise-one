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
| **Testing & DevOps** | JUnit 5, Mockito, Spring MockMvc, Vitest, React Testing Library, Docker, Nginx |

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
│       ├── components/          # Shared DataTable, Modal, FormFields, Sidebar, Topbar
│       ├── context/             # AuthContext, ThemeContext (light/dark)
│       ├── pages/               # Full SPA modules & Recharts Analytics
│       ├── routes/              # React Router & RBAC ProtectedRoute
│       └── test/                # Vitest + React Testing Library suites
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
- **Swagger UI:** `http://localhost/swagger-ui.html`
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
- Verified **52 tests passing** (`Tests run: 52, Failures: 0, Errors: 0, Skipped: 0`) across 23 test classes (`src/test/java`) covering authentication, JWT security, RBAC boundaries, payroll math, invoicing reconciliation, inventory stock rules, projects, reports, cache serialization, analytics, and database constraints.

**Frontend (Vitest + React Testing Library + Vite):**
```bash
cd frontend
npm test
npm run build
```
- Verified **9 Vitest tests passing** across 3 suites (`AuthAndRouting.test.jsx`, `ComponentsAndSecurity.test.jsx`, `ClientAndFormatters.test.js`) and clean Vite production bundle (`dist/`).

---

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & ER Diagram](docs/DATABASE_SCHEMA.md)
- [REST API & RBAC Reference](docs/API_REFERENCE.md)
- [Docker & Compose Guide](docker/README.md)

## Database ER Diagram (26 Normalized Tables)

> Full column definitions, indexes, and constraints are documented in [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) and defined in [V1__init_schema.sql](backend/src/main/resources/db/migration/V1__init_schema.sql).

```mermaid
erDiagram
    users ||--o{ user_roles : grants
    roles ||--o{ user_roles : assigned_to
    users ||--o{ refresh_tokens : holds
    users ||--o{ password_reset_tokens : requests
    users ||--o| employees : linked_profile
    departments ||--o{ employees : contains
    designations ||--o{ employees : assigns
    employees ||--o{ departments : manages
    employees ||--o{ attendance : logs
    employees ||--o{ leaves : applies
    employees ||--o{ leaves : approves
    employees ||--o{ salary_components : configures
    employees ||--o{ payroll : earns
    users ||--o{ payroll : processes
    suppliers ||--o{ products : supplies
    suppliers ||--o{ purchase_orders : fulfills
    users ||--o{ purchase_orders : creates
    purchase_orders ||--o{ purchase_order_items : itemizes
    products ||--o{ purchase_order_items : ordered_in
    products ||--o{ inventory_transactions : tracks
    users ||--o{ inventory_transactions : adjusts
    employees ||--o{ projects : manages
    projects ||--o{ project_members : staffs
    employees ||--o{ project_members : joins
    projects ||--o{ project_tasks : breaks_down
    employees ||--o{ project_tasks : assigned_to
    projects ||--o{ invoices : bills
    invoices ||--o{ invoice_items : details
    invoices ||--o{ payments : receives
    users ||--o{ payments : records
    users ||--o{ financial_transactions : records
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : triggers
```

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
