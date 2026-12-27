-- =============================================================================
-- EnterpriseOne ERP - Seed Core RBAC Roles
-- =============================================================================

INSERT INTO roles (name, description) VALUES
    ('ROLE_ADMIN', 'Full system administration, user/role governance, and audit access'),
    ('ROLE_HR', 'Employee lifecycle, attendance, leave approvals, and payroll administration'),
    ('ROLE_MANAGER', 'Department, project, task assignment, and team leave oversight'),
    ('ROLE_EMPLOYEE', 'Self-service attendance, leave applications, payslips, and assigned tasks'),
    ('ROLE_FINANCE', 'Financial ledger, invoicing, payment reconciliation, and payroll/financial reports');
