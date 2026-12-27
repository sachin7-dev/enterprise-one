# EnterpriseOne – Database Schema & ER Design

Database migrations are versioned with **Flyway** under [`backend/src/main/resources/db/migration/`](../backend/src/main/resources/db/migration/):
- `V1__init_schema.sql` creates **26 normalized InnoDB tables** (`utf8mb4_unicode_ci`) with foreign keys, unique constraints, and query indexes.
- `V2__seed_core_data.sql` seeds the 5 core RBAC roles (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_MANAGER`, `ROLE_EMPLOYEE`, `ROLE_FINANCE`).

All entities inherit `id`, `created_at`, and `updated_at` auditing columns via `BaseEntity` and enforce strict Hibernate validation (`ddl-auto: validate`).

## Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    users ||--o{ refresh_tokens : owns
    users ||--o{ password_reset_tokens : requests
    users ||--o| employees : links
    departments ||--o{ employees : employs
    designations ||--o{ employees : classifies
    employees ||--o{ attendance : logs
    employees ||--o{ leaves : submits
    employees ||--o{ salary_components : configures
    employees ||--o{ payroll : receives
    suppliers ||--o{ products : supplies
    suppliers ||--o{ purchase_orders : fulfills
    purchase_orders ||--o{ purchase_order_items : contains
    products ||--o{ purchase_order_items : ordered_in
    products ||--o{ inventory_transactions : tracks
    projects ||--o{ project_members : staffs
    employees ||--o{ project_members : joins
    projects ||--o{ project_tasks : breaks_down
    employees ||--o{ project_tasks : assigned
    projects ||--o{ invoices : bills
    invoices ||--o{ invoice_items : itemizes
    invoices ||--o{ payments : settles
    users ||--o{ financial_transactions : records
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : triggers
```

## Table Catalog (26 Tables)

| Domain | Tables | Key Purpose |
|---|---|---|
| **Auth & Security** | `users`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens` | User identities, lockout counters, M:N RBAC roles, hashed refresh token sessions, single-use reset tokens |
| **HR & Organization** | `departments`, `designations`, `employees` | Organizational hierarchy, job grades, auto-generated `employee_code`, salary & resignation tracking |
| **Attendance & Leaves** | `attendance`, `leaves` | Daily check-in/check-out & worked hours (`UNIQUE(employee_id, work_date)`), multi-day leave approvals |
| **Payroll** | `salary_components`, `payroll` | Employee-level allowances/deductions/tax %, monthly processed salary (`UNIQUE(employee_id, pay_year, pay_month)`) |
| **Inventory & Procurement** | `suppliers`, `products`, `purchase_orders`, `purchase_order_items`, `inventory_transactions` | Vendor directory, SKU stock levels & reorder thresholds, procurement POs, immutable stock movement ledger |
| **Projects & Tasks** | `projects`, `project_members`, `project_tasks` | Project budgets/deadlines/progress %, team assignments (`UNIQUE(project_id, employee_id)`), prioritized task tracking |
| **Finance & Invoicing** | `invoices`, `invoice_items`, `payments`, `financial_transactions` | Client invoicing, line items, partial/full payment reconciliation, company-wide income & expense general ledger |
| **Platform Telemetry** | `notifications`, `audit_logs` | Per-user unread alerts across modules and immutable security/domain action audit logs |
