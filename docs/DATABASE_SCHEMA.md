# EnterpriseOne – Database Schema & ER Design

Database migrations are versioned with **Flyway** under [`backend/src/main/resources/db/migration/`](../backend/src/main/resources/db/migration/):
- `V1__init_schema.sql` creates **26 normalized InnoDB tables** (`utf8mb4_unicode_ci`) with primary keys, foreign keys, unique constraints, check constraints, and query indexes.
- `V2__seed_core_data.sql` seeds the 5 core RBAC roles (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_MANAGER`, `ROLE_EMPLOYEE`, `ROLE_FINANCE`).

All tables include `id`, `created_at`, and `updated_at` auditing columns (except the composite join table `user_roles`) and are validated at startup via Hibernate `ddl-auto: validate`.

## Complete Entity Relationship Diagram (26 Tables / 33 Foreign Keys)

```mermaid
erDiagram
    roles {
        bigint id PK
        varchar name UK
        varchar description
    }
    users {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        boolean enabled
        boolean account_locked
        int failed_login_attempts
        timestamp last_login_at
    }
    user_roles {
        bigint user_id PK,FK
        bigint role_id PK,FK
    }
    password_reset_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK
        timestamp expires_at
        boolean used
    }
    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK
        varchar device_info
        varchar ip_address
        timestamp expires_at
        boolean revoked
    }
    departments {
        bigint id PK
        varchar code UK
        varchar name UK
        varchar description
        bigint manager_employee_id FK
        boolean active
    }
    designations {
        bigint id PK
        varchar code UK
        varchar title UK
        int grade_level
        boolean active
    }
    employees {
        bigint id PK
        varchar employee_code UK
        bigint user_id UK,FK
        bigint department_id FK
        bigint designation_id FK
        varchar first_name
        varchar last_name
        varchar work_email UK
        date date_of_birth
        date joining_date
        date resignation_date
        decimal base_salary
        varchar employment_status
    }
    attendance {
        bigint id PK
        bigint employee_id FK
        date work_date
        timestamp check_in_time
        timestamp check_out_time
        decimal worked_hours
        varchar status
    }
    leaves {
        bigint id PK
        bigint employee_id FK
        varchar leave_type
        date start_date
        date end_date
        int total_days
        varchar status
        bigint approved_by_employee_id FK
    }
    salary_components {
        bigint id PK
        bigint employee_id FK
        varchar component_name
        varchar component_type
        decimal amount
        boolean is_percentage
        boolean active
    }
    payroll {
        bigint id PK
        bigint employee_id FK
        int pay_year
        int pay_month
        int working_days
        int present_days
        decimal basic_salary
        decimal total_allowances
        decimal total_deductions
        decimal tax_amount
        decimal net_salary
        varchar status
        bigint processed_by_user_id FK
    }
    suppliers {
        bigint id PK
        varchar supplier_code UK
        varchar name
        varchar contact_person
        varchar email
        boolean active
    }
    products {
        bigint id PK
        varchar sku UK
        varchar name
        varchar category
        bigint supplier_id FK
        decimal unit_price
        int stock_quantity
        int reorder_level
        boolean active
    }
    purchase_orders {
        bigint id PK
        varchar po_number UK
        bigint supplier_id FK
        date order_date
        date expected_delivery_date
        varchar status
        decimal total_amount
        bigint created_by_user_id FK
    }
    purchase_order_items {
        bigint id PK
        bigint purchase_order_id FK
        bigint product_id FK
        int quantity
        decimal unit_cost
        decimal line_total
    }
    inventory_transactions {
        bigint id PK
        bigint product_id FK
        varchar transaction_type
        int quantity_delta
        int balance_after
        varchar reference_no
        bigint created_by_user_id FK
    }
    projects {
        bigint id PK
        varchar project_code UK
        varchar name
        varchar client_name
        bigint manager_employee_id FK
        date start_date
        date deadline
        varchar status
        decimal budget
        int progress_percent
    }
    project_members {
        bigint id PK
        bigint project_id FK
        bigint employee_id FK
        varchar project_role
        timestamp assigned_at
    }
    project_tasks {
        bigint id PK
        bigint project_id FK
        bigint assignee_employee_id FK
        varchar title
        varchar priority
        varchar status
        date due_date
    }
    invoices {
        bigint id PK
        varchar invoice_number UK
        bigint project_id FK
        varchar client_name
        date issue_date
        date due_date
        decimal subtotal
        decimal tax_amount
        decimal total_amount
        decimal paid_amount
        varchar status
    }
    invoice_items {
        bigint id PK
        bigint invoice_id FK
        varchar description
        int quantity
        decimal unit_price
        decimal line_total
    }
    payments {
        bigint id PK
        bigint invoice_id FK
        decimal amount
        varchar payment_method
        varchar reference_no
        timestamp paid_at
        bigint recorded_by_user_id FK
    }
    financial_transactions {
        bigint id PK
        varchar entry_type
        varchar category
        varchar reference_type
        bigint reference_id
        decimal amount
        date transaction_date
        bigint recorded_by_user_id FK
    }
    notifications {
        bigint id PK
        bigint recipient_user_id FK
        varchar category
        varchar title
        boolean is_read
    }
    audit_logs {
        bigint id PK
        bigint actor_user_id FK
        varchar actor_username
        varchar action
        varchar entity_type
        varchar entity_id
        varchar ip_address
    }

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

## Table Catalog (26 Tables)

| Domain | Tables | Key Purpose & Constraints |
|---|---|---|
| **Auth & Security** | `users`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens` | User identities, lockout counters, M:N RBAC roles, hashed refresh sessions, single-use reset tokens |
| **HR & Organization** | `departments`, `designations`, `employees` | Organizational hierarchy, job grades, auto-generated `employee_code` (`EMP-YYYY-NNNN`), manager FK, resignation tracking |
| **Attendance & Leaves** | `attendance`, `leaves` | Daily check-in/check-out & worked hours (`UNIQUE(employee_id, work_date)`), multi-day leave approvals (`CHECK(end_date >= start_date)`) |
| **Payroll** | `salary_components`, `payroll` | Employee-level allowances/deductions/tax %, monthly processed salary (`UNIQUE(employee_id, pay_year, pay_month)`) |
| **Inventory & Procurement** | `suppliers`, `products`, `purchase_orders`, `purchase_order_items`, `inventory_transactions` | Vendor directory, SKU stock & reorder levels, procurement POs (`PO-YYYY-NNNN`), immutable stock movement ledger |
| **Projects & Tasks** | `projects`, `project_members`, `project_tasks` | Project budgets/deadlines/progress % (`0..100`), team assignments (`UNIQUE(project_id, employee_id)`), prioritized task tracking |
| **Finance & Invoicing** | `invoices`, `invoice_items`, `payments`, `financial_transactions` | Client invoicing (`INV-YYYY-NNNN`), line items, partial/full payment reconciliation (`paid_amount <= total_amount`), income & expense general ledger |
| **Platform Telemetry** | `notifications`, `audit_logs` | Per-user unread alerts across modules and immutable security/domain action audit logs |
