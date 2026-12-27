# EnterpriseOne – Database Schema & ER Diagrams

EnterpriseOne uses a normalized **MySQL 8** relational schema (**26 InnoDB tables**, `utf8mb4_unicode_ci`) versioned with **Flyway** under [`backend/src/main/resources/db/migration/`](../backend/src/main/resources/db/migration/):
- `V1__init_schema.sql` — All 26 tables, primary/foreign keys, unique & check constraints, and query indexes.
- `V2__seed_core_data.sql` — Initial 5 RBAC roles (`ROLE_ADMIN`, `ROLE_HR`, `ROLE_MANAGER`, `ROLE_EMPLOYEE`, `ROLE_FINANCE`).

All entities inherit `id`, `created_at`, and `updated_at` via `BaseEntity` and pass Hibernate `ddl-auto: validate`.

## How to Read the Diagrams (Crow's Foot Legend)
- `||--o{` : Mandatory **one** (`NOT NULL` FK) to **zero or many**
- `|o--o{` : Optional **zero or one** (nullable FK) to **zero or many**
- `|o--o|` : Optional **one-to-one** relationship
- **Key tags:** `PK` Primary Key · `FK` Foreign Key · `UK` Unique Key

---

## Domain 1: Security, Authentication, Sessions and Telemetry

Covers JWT authentication, RBAC roles, refresh token rotation sessions, password resets, user notifications, and immutable audit logs.

```mermaid
erDiagram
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
    roles {
        bigint id PK
        varchar name UK
        varchar description
    }
    user_roles {
        bigint user_id FK "Composite PK"
        bigint role_id FK "Composite PK"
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
    password_reset_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK
        timestamp expires_at
        boolean used
    }
    notifications {
        bigint id PK
        bigint recipient_user_id FK
        varchar category
        varchar title
        text message
        boolean is_read
        timestamp read_at
    }
    audit_logs {
        bigint id PK
        bigint actor_user_id FK "Nullable for system/failed auth"
        varchar actor_username
        varchar action
        varchar entity_type
        varchar entity_id
        text details
        varchar ip_address
    }

    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "assigned via"
    users ||--o{ refresh_tokens : "owns session"
    users ||--o{ password_reset_tokens : "requests reset"
    users ||--o{ notifications : "receives"
    users |o--o{ audit_logs : "performs"
```

---

## Domain 2: Organization, HR, Attendance and Payroll

Covers departments, job designations, employees (optionally linked `1:1` to `users`), daily attendance check-in/out, leave approvals, salary structure components, and monthly payroll runs.

```mermaid
erDiagram
    users {
        bigint id PK
        varchar username UK
    }
    departments {
        bigint id PK
        varchar code UK
        varchar name UK
        bigint manager_employee_id FK "Nullable"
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
        bigint user_id FK "Unique optional login link"
        bigint department_id FK
        bigint designation_id FK
        varchar first_name
        varchar last_name
        varchar work_email UK
        date joining_date
        date resignation_date
        decimal base_salary
        varchar employment_status
    }
    attendance {
        bigint id PK
        bigint employee_id FK "Unique per employee + work_date"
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
        bigint approved_by_employee_id FK "Nullable"
        timestamp reviewed_at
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
        bigint employee_id FK "Unique per year + month"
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
        bigint processed_by_user_id FK "Nullable"
    }

    users |o--o| employees : "links login"
    departments ||--o{ employees : "contains"
    designations ||--o{ employees : "classifies"
    employees |o--o{ departments : "manages"
    employees ||--o{ attendance : "logs daily"
    employees ||--o{ leaves : "applies for"
    employees |o--o{ leaves : "approves"
    employees ||--o{ salary_components : "configures"
    employees ||--o{ payroll : "earns"
    users |o--o{ payroll : "processes"
```

---

## Domain 3: Inventory, Suppliers and Procurement

Covers suppliers, product SKUs with reorder thresholds, multi-item purchase orders, and the immutable inventory transaction ledger.

```mermaid
erDiagram
    users {
        bigint id PK
        varchar username UK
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
        bigint supplier_id FK "Nullable"
        decimal unit_price
        int stock_quantity
        int reorder_level
        varchar unit_of_measure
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
        bigint created_by_user_id FK "Nullable"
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
        bigint created_by_user_id FK "Nullable"
    }

    suppliers |o--o{ products : "supplies"
    suppliers ||--o{ purchase_orders : "fulfills"
    users |o--o{ purchase_orders : "creates"
    purchase_orders ||--o{ purchase_order_items : "contains"
    products ||--o{ purchase_order_items : "ordered via"
    products ||--o{ inventory_transactions : "tracks stock"
    users |o--o{ inventory_transactions : "records"
```

---

## Domain 4: Projects, Tasks, Invoicing and Finance

Covers project planning, employee task/team assignments, client invoices (optionally linked to projects), payment reconciliation, and the company income/expense ledger.

```mermaid
erDiagram
    users {
        bigint id PK
        varchar username UK
    }
    employees {
        bigint id PK
        varchar employee_code UK
    }
    projects {
        bigint id PK
        varchar project_code UK
        varchar name
        varchar client_name
        bigint manager_employee_id FK "Nullable"
        date start_date
        date deadline
        varchar status
        decimal budget
        int progress_percent
    }
    project_members {
        bigint id PK
        bigint project_id FK "Unique per project + employee"
        bigint employee_id FK
        varchar project_role
        timestamp assigned_at
    }
    project_tasks {
        bigint id PK
        bigint project_id FK
        bigint assignee_employee_id FK "Nullable"
        varchar title
        varchar priority
        varchar status
        date due_date
        timestamp completed_at
    }
    invoices {
        bigint id PK
        varchar invoice_number UK
        bigint project_id FK "Nullable"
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
        bigint recorded_by_user_id FK "Nullable"
    }
    financial_transactions {
        bigint id PK
        varchar entry_type
        varchar category
        varchar reference_type
        bigint reference_id
        decimal amount
        date transaction_date
        varchar description
        bigint recorded_by_user_id FK "Nullable"
    }

    employees |o--o{ projects : "manages"
    projects ||--o{ project_members : "staffs"
    employees ||--o{ project_members : "joins"
    projects ||--o{ project_tasks : "breaks down into"
    employees |o--o{ project_tasks : "assigned to"
    projects |o--o{ invoices : "billed via"
    invoices ||--o{ invoice_items : "itemizes"
    invoices ||--o{ payments : "settled by"
    users |o--o{ payments : "records"
    users |o--o{ financial_transactions : "posts ledger"
```

---

## Full System Overview (All 26 Tables)

```mermaid
erDiagram
    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "granted"
    users ||--o{ refresh_tokens : "sessions"
    users ||--o{ password_reset_tokens : "resets"
    users |o--o| employees : "account"
    departments ||--o{ employees : "employs"
    designations ||--o{ employees : "grades"
    employees |o--o{ departments : "manages"
    employees ||--o{ attendance : "logs"
    employees ||--o{ leaves : "requests"
    employees |o--o{ leaves : "reviews"
    employees ||--o{ salary_components : "structures"
    employees ||--o{ payroll : "paid"
    users |o--o{ payroll : "runs"
    suppliers |o--o{ products : "supplies"
    suppliers ||--o{ purchase_orders : "receives PO"
    users |o--o{ purchase_orders : "issues"
    purchase_orders ||--o{ purchase_order_items : "lines"
    products ||--o{ purchase_order_items : "items"
    products ||--o{ inventory_transactions : "ledger"
    users |o--o{ inventory_transactions : "adjusts"
    employees |o--o{ projects : "leads"
    projects ||--o{ project_members : "team"
    employees ||--o{ project_members : "assigned"
    projects ||--o{ project_tasks : "tasks"
    employees |o--o{ project_tasks : "owns"
    projects |o--o{ invoices : "bills"
    invoices ||--o{ invoice_items : "lines"
    invoices ||--o{ payments : "payments"
    users |o--o{ payments : "collects"
    users |o--o{ financial_transactions : "ledger"
    users ||--o{ notifications : "alerts"
    users |o--o{ audit_logs : "audits"
```

## Table Summary Catalog

| Domain | Tables | Uniqueness & Business Rules |
|---|---|---|
| **Auth & Security** | `users`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens` | Unique `username`, `email`, `roles.name`, hashed tokens; failed login attempts check `>= 0` |
| **HR & Organization** | `departments`, `designations`, `employees` | Unique `employee_code` (`EMP-YYYY-NNNN`), `work_email`, 1:1 optional `user_id` link, `base_salary >= 0` |
| **Attendance & Leaves** | `attendance`, `leaves` | 1 attendance log per `(employee_id, work_date)`; `end_date >= start_date`, `total_days >= 1` |
| **Payroll** | `salary_components`, `payroll` | 1 payroll per `(employee_id, pay_year, pay_month)`; `pay_month` `1..12`, `net_salary >= 0` |
| **Inventory & Procurement** | `suppliers`, `products`, `purchase_orders`, `purchase_order_items`, `inventory_transactions` | Unique `sku`, `po_number`, `supplier_code`; non-negative stock & prices; immutable stock ledger |
| **Projects & Tasks** | `projects`, `project_members`, `project_tasks` | Unique `project_code`, unique `(project_id, employee_id)`; `progress_percent` `0..100` |
| **Finance & Invoicing** | `invoices`, `invoice_items`, `payments`, `financial_transactions` | Unique `invoice_number`; `paid_amount <= total_amount`; positive payment & ledger amounts |
| **Platform Telemetry** | `notifications`, `audit_logs` | Per-user unread status tracking and immutable actor/action/entity audit trail |
