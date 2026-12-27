# EnterpriseOne – REST API Reference

Base URL: `/api/v1` (Swagger UI available at `/swagger-ui.html`, OpenAPI JSON at `/v3/api-docs`).

All JSON responses follow `ApiResponse<T>`:
```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "errors": null,
  "timestamp": "2026-12-27T08:00:00Z"
}
```
Paginated endpoints wrap records in `PagedResponse<T>` (`items`, `page`, `size`, `totalElements`, `totalPages`, `last`).

## Authentication, Sessions & User Governance

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Backend runtime & database health status |
| `POST` | `/api/v1/auth/register` | Public | Register a `ROLE_EMPLOYEE` account & issue JWT + refresh token |
| `POST` | `/api/v1/auth/login` | Public | Authenticate via username or email; locks after failed attempts |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate refresh token (revokes all sessions if replay detected) |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generate time-limited reset token |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password using single-use token |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke current refresh token or all active sessions (`logoutAll`) |
| `GET` | `/api/v1/auth/me` | Authenticated | Current user summary & linked employee ID |
| `POST` | `/api/v1/auth/change-password` | Authenticated | Update password and revoke active sessions |
| `GET` | `/api/v1/auth/sessions` | Authenticated | List active refresh sessions |
| `DELETE` | `/api/v1/auth/sessions/{sessionId}` | Authenticated | Revoke own session |
| `GET` | `/api/v1/users` | `ADMIN` | Paginated user accounts |
| `POST` | `/api/v1/users` | `ADMIN` | Provision user with explicit RBAC roles |
| `PUT` | `/api/v1/users/{id}/roles` | `ADMIN` | Replace user roles |
| `PATCH` | `/api/v1/users/{id}/status` | `ADMIN` | Enable, disable, or unlock user account |
| `GET` | `/api/v1/audit-logs` | `ADMIN` | Query security and domain audit logs (`entityType` filter) |

## Employees, Departments & Designations

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/departments` | Authenticated | List departments (cached) |
| `GET` | `/api/v1/departments/{id}` | Authenticated | Get department details |
| `POST` / `PUT` / `DELETE` | `/api/v1/departments[/{id}]` | `ADMIN`, `HR` | Create, update, delete department |
| `GET` | `/api/v1/designations` | Authenticated | List job designations (cached) |
| `POST` / `PUT` / `DELETE` | `/api/v1/designations[/{id}]` | `ADMIN`, `HR` | Create, update, delete designation |
| `GET` | `/api/v1/employees` | `ADMIN`, `HR`, `MANAGER`, `FINANCE` | Search & paginate employees (`query`, `departmentId`, `status`) |
| `GET` | `/api/v1/employees/me` | Authenticated | Get signed-in user's linked employee profile |
| `GET` | `/api/v1/employees/{id}` | Authenticated (`ADMIN`/`HR`/`MANAGER`/`FINANCE` or owner) | Get employee profile by ID |
| `POST` / `PUT` / `DELETE` | `/api/v1/employees[/{id}]` | `ADMIN`, `HR` | Create (auto ID `EMP-YYYY-NNNN`), update, delete employee |
| `POST` | `/api/v1/employees/{id}/resign` | `ADMIN`, `HR` | Record resignation date and mark `RESIGNED` |

## Attendance & Leaves

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/attendance/check-in` | Authenticated (`ADMIN`/`HR` may specify `employeeId`) | Check in for today |
| `POST` | `/api/v1/attendance/check-out` | Authenticated (`ADMIN`/`HR` may specify `employeeId`) | Check out and compute worked hours / half-day status |
| `POST` | `/api/v1/attendance/record` | `ADMIN`, `HR` | Record or override daily attendance |
| `GET` | `/api/v1/attendance` | Authenticated (scoped to own records unless `ADMIN`/`HR`/`MANAGER`) | Search attendance logs |
| `GET` | `/api/v1/attendance/monthly-summary` | Authenticated (scoped unless `ADMIN`/`HR`/`MANAGER`/`FINANCE`) | Calculate monthly working/present/half/absent/leave days |
| `POST` | `/api/v1/leaves` | Authenticated | Apply for leave (with overlap prevention) |
| `GET` | `/api/v1/leaves` | Authenticated (scoped unless `ADMIN`/`HR`/`MANAGER`) | Search leave applications |
| `PATCH` | `/api/v1/leaves/{id}/review` | `ADMIN`, `HR`, `MANAGER` | Approve or reject pending leave (writes `ON_LEAVE` attendance + notifies user) |
| `PATCH` | `/api/v1/leaves/{id}/cancel` | Authenticated (owner or `ADMIN`/`HR`) | Cancel pending leave |

## Payroll & Salary Structures

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/payroll/components` | Authenticated (`ADMIN`/`HR`/`FINANCE` or owner) | List active salary components |
| `POST` / `DELETE` | `/api/v1/payroll/components[/{id}]` | `ADMIN`, `HR`, `FINANCE` | Add flat/% component or deactivate |
| `POST` | `/api/v1/payroll/process` | `ADMIN`, `HR`, `FINANCE` | Process monthly payroll (attendance proration + components + ledger expense + notification) |
| `PATCH` | `/api/v1/payroll/{id}/mark-paid` | `ADMIN`, `FINANCE` | Mark processed payroll `PAID` and notify employee |
| `GET` | `/api/v1/payroll` | Authenticated (scoped unless `ADMIN`/`HR`/`FINANCE`) | Search payroll history |
| `GET` | `/api/v1/payroll/{id}/payslip` | Authenticated (`ADMIN`/`HR`/`FINANCE` or owner) | Download OpenPDF payslip (`application/pdf`) |

## Inventory & Procurement

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/inventory/suppliers` | Authenticated | List suppliers |
| `POST` / `PUT` | `/api/v1/inventory/suppliers[/{id}]` | `ADMIN`, `MANAGER`, `FINANCE` | Create or update supplier |
| `GET` | `/api/v1/inventory/products` | Authenticated | Search products (`query`, `category`, `lowStockOnly`) |
| `GET` | `/api/v1/inventory/products/low-stock` | Authenticated | List active SKUs at/below reorder level |
| `POST` / `PUT` | `/api/v1/inventory/products[/{id}]` | `ADMIN`, `MANAGER` | Register or update product |
| `POST` | `/api/v1/inventory/products/{id}/stock-adjust` | `ADMIN`, `MANAGER` | `STOCK_IN` / `STOCK_OUT` / `ADJUSTMENT` + ledger & low-stock alerts |
| `GET` | `/api/v1/inventory/transactions` | Authenticated | Paginated stock movement ledger |
| `GET` | `/api/v1/inventory/purchase-orders` | Authenticated | List purchase orders |
| `POST` | `/api/v1/inventory/purchase-orders` | `ADMIN`, `MANAGER`, `FINANCE` | Create purchase order (`PO-YYYY-NNNN`) |
| `PATCH` | `/api/v1/inventory/purchase-orders/{id}/status` | `ADMIN`, `MANAGER`, `FINANCE` | Transition status (`RECEIVED` increments stock & posts `PROCUREMENT` expense) |

## Projects, Finance, Analytics, Notifications & Reports

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/projects[/{id}]` | Authenticated | Search or view project |
| `POST` / `PUT` / `DELETE` | `/api/v1/projects[/{id}]` | `ADMIN`, `MANAGER` | Manage project lifecycle |
| `GET` / `POST` / `DELETE` | `/api/v1/projects/{id}/members[/{employeeId}]` | Read: Auth; Mutate: `ADMIN`, `MANAGER` | Manage assigned team members |
| `GET` / `POST` | `/api/v1/projects/{id}/tasks` | Read: Auth; Create: `ADMIN`, `MANAGER` | View or create project tasks |
| `PATCH` | `/api/v1/projects/{id}/tasks/{taskId}/status` | `ADMIN`/`MANAGER` or assigned project member/assignee | Update task status & recalculate `progressPercent` |
| `POST` | `/api/v1/projects/reminders/check` | `ADMIN`, `MANAGER` | Dispatch upcoming deadline alerts (`daysAhead`) |
| `GET` / `POST` / `PATCH` | `/api/v1/finance/invoices...` | Read: `ADMIN`, `FINANCE`, `MANAGER`; Mutate: `ADMIN`, `FINANCE` | Create invoices (`INV-YYYY-NNNN`), transition statuses, record payments |
| `GET` / `POST` | `/api/v1/finance/transactions` | Read: `ADMIN`, `FINANCE`, `MANAGER`; Create: `ADMIN`, `FINANCE` | Search or add income/expense ledger entries |
| `GET` | `/api/v1/finance/summary` | `ADMIN`, `FINANCE`, `MANAGER` | Compute income, expenses, net profit, receivables, overdue count |
| `GET` | `/api/v1/analytics/dashboard` | `ADMIN`, `HR`, `MANAGER`, `FINANCE` | Live cached KPIs (`?months=3..12`), monthly trends, department & project charts |
| `GET` / `PATCH` | `/api/v1/notifications...` | Authenticated (scoped to current user) | List alerts, count unread, mark one or all read |
| `GET` | `/api/v1/reports/{type}` | `ADMIN`, `HR`, `MANAGER`, `FINANCE` | JSON preview (`EMPLOYEES`, `ATTENDANCE`, `PAYROLL`, `INVENTORY`, `FINANCE`) |
| `GET` | `/api/v1/reports/{type}/export` | `ADMIN`, `HR`, `MANAGER`, `FINANCE` | Export `PDF` (`OpenPDF`) or `XLSX` (`Apache POI`) binary download |
