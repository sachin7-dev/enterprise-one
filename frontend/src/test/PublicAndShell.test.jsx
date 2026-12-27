import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import LandingPage from '../pages/public/LandingPage';
import FeaturesPage from '../pages/public/FeaturesPage';
import ContactPage from '../pages/public/ContactPage';
import Sidebar from '../components/layout/Sidebar';
import OverviewPage from '../pages/OverviewPage';
import EmployeeDetailsPage from '../pages/EmployeeDetailsPage';
import { analyticsApi } from '../api/analyticsApi';
import { attendanceApi } from '../api/attendanceApi';
import { userAdminApi } from '../api/authApi';
import { employeeApi } from '../api/employeeApi';
import { financeApi, notificationApi } from '../api/financeAndReportApi';
import { fetchSystemHealth } from '../api/healthApi';
import { inventoryApi } from '../api/inventoryApi';
import { payrollApi } from '../api/payrollApi';
import { projectApi } from '../api/projectApi';

const authMockState = {
  isAuthenticated: false,
  user: null,
  roles: [],
  logout: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: authMockState.isAuthenticated,
    user: authMockState.user,
    logout: authMockState.logout,
    hasAnyRole: (...allowed) =>
      allowed.some((role) =>
        authMockState.roles.includes(role.startsWith('ROLE_') ? role : `ROLE_${role}`)
      ),
  }),
}));

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children, height = 280 }) => (
      <div style={{ width: 640, height }}>{children}</div>
    ),
  };
});

vi.mock('../api/analyticsApi', () => ({
  analyticsApi: { getDashboard: vi.fn() },
}));
vi.mock('../api/attendanceApi', () => ({
  attendanceApi: {
    searchLeaves: vi.fn(),
    searchAttendance: vi.fn(),
    monthlySummary: vi.fn(),
    reviewLeave: vi.fn(),
  },
}));
vi.mock('../api/authApi', () => ({
  userAdminApi: { listAuditLogs: vi.fn() },
}));
vi.mock('../api/employeeApi', () => ({
  employeeApi: {
    searchEmployees: vi.fn(),
    getMyProfile: vi.fn(),
    getEmployee: vi.fn(),
  },
}));
vi.mock('../api/financeAndReportApi', () => ({
  financeApi: { searchTransactions: vi.fn() },
  notificationApi: { list: vi.fn() },
}));
vi.mock('../api/healthApi', () => ({
  fetchSystemHealth: vi.fn(),
}));
vi.mock('../api/inventoryApi', () => ({
  inventoryApi: { listLowStock: vi.fn() },
}));
vi.mock('../api/payrollApi', () => ({
  payrollApi: {
    searchPayroll: vi.fn(),
    listComponents: vi.fn(),
    downloadPayslip: vi.fn(),
  },
}));
vi.mock('../api/projectApi', () => ({
  projectApi: { searchProjects: vi.fn() },
}));

function renderWithProviders(ui, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider>
        <ToastProvider>{ui}</ToastProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Public SaaS Website, AppShell Sidebar & Redesigned ERP Views', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    authMockState.isAuthenticated = false;
    authMockState.user = null;
    authMockState.roles = [];
  });

  it('renders LandingPage hero, CTAs, sample testimonials, and toggles FAQ items', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LandingPage />);

    expect(
      screen.getByRole('heading', { name: /One Platform\. Complete Control Over Your Enterprise\./i })
    ).toBeInTheDocument();
    const getStartedLinks = screen.getAllByRole('link', { name: /Get Started/i });
    expect(getStartedLinks.length).toBeGreaterThanOrEqual(2);
    expect(getStartedLinks[0]).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: /Explore Platform/i })).toHaveAttribute('href', '/features');
    expect(screen.getAllByText(/\(Sample\)/i).length).toBeGreaterThanOrEqual(1);

    const faqButtons = screen.getAllByRole('button', { expanded: false });
    expect(faqButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(faqButtons[0]);
    expect(faqButtons[0]).toHaveAttribute('aria-expanded', 'true');
  });

  it('filters FeaturesPage modules by selected category pill', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FeaturesPage />);

    expect(screen.getByRole('heading', { name: 'People', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Operations', level: 2 })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Operations' }));
    expect(screen.getByRole('heading', { name: 'Operations', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'People', level: 2 })).not.toBeInTheDocument();
  });

  it('validates ContactPage locally and discloses missing public inquiry API endpoint', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ContactPage />);

    await user.type(screen.getByLabelText(/Full Name/i), 'Jordan Lee');
    await user.type(screen.getByLabelText(/Work Email/i), 'jordan@northbridge.io');
    await user.type(screen.getByLabelText(/How can we help\?/i), 'Interested in self-hosted EnterpriseOne rollout.');
    await user.click(screen.getByRole('button', { name: /Prepare Inquiry/i }));

    expect(screen.getByText(/Inquiry validated locally/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Brief/i })).toBeInTheDocument();
  });

  it('renders RBAC-scoped Sidebar groups for ROLE_EMPLOYEE vs ROLE_ADMIN', () => {
    authMockState.isAuthenticated = true;
    authMockState.user = { username: 'emp1', roles: ['ROLE_EMPLOYEE'] };
    authMockState.roles = ['ROLE_EMPLOYEE'];

    const { rerender } = renderWithProviders(
      <Sidebar isOpen={false} onClose={vi.fn()} collapsed={false} onToggleCollapse={vi.fn()} unreadCount={2} />,
      ['/dashboard']
    );

    expect(screen.getByText('OVERVIEW')).toBeInTheDocument();
    expect(screen.getByText('Attendance')).toBeInTheDocument();
    expect(screen.queryByText('FINANCE')).not.toBeInTheDocument();
    expect(screen.queryByText('Audit Logs')).not.toBeInTheDocument();

    authMockState.user = { username: 'admin', roles: ['ROLE_ADMIN'] };
    authMockState.roles = ['ROLE_ADMIN'];

    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ThemeProvider>
          <ToastProvider>
            <Sidebar isOpen={false} onClose={vi.fn()} collapsed={false} onToggleCollapse={vi.fn()} unreadCount={2} />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('FINANCE')).toBeInTheDocument();
    expect(screen.getByText('INSIGHTS')).toBeInTheDocument();
    expect(screen.getByText('Audit Logs')).toBeInTheDocument();
  });

  it('loads executive Dashboard KPI cards and telemetry for ROLE_ADMIN', async () => {
    authMockState.isAuthenticated = true;
    authMockState.user = { username: 'admin', roles: ['ROLE_ADMIN'] };
    authMockState.roles = ['ROLE_ADMIN'];

    fetchSystemHealth.mockResolvedValue({
      data: {
        service: 'EnterpriseOne ERP API',
        version: '0.1.0-SNAPSHOT',
        status: 'UP',
        database: { product: 'MySQL', version: '8.4', status: 'UP' },
        activeProfiles: ['local'],
        checkedAt: '2026-12-27T12:00:00Z',
      },
    });
    analyticsApi.getDashboard.mockResolvedValue({
      data: {
        kpis: {
          totalEmployees: 24,
          activeEmployees: 20,
          presentToday: 18,
          absentToday: 1,
          onLeaveToday: 1,
          totalDepartments: 4,
          monthlyPayrollExpense: 92000,
          totalProducts: 35,
          lowStockProducts: 3,
          activeProjects: 6,
        },
        financialTrend: [{ month: '2026-12', income: 145000, expenses: 38000, payroll: 92000 }],
        generatedAt: '2026-12-27T12:00:00Z',
      },
    });
    employeeApi.searchEmployees.mockResolvedValue({ data: { items: [] } });
    projectApi.searchProjects.mockResolvedValue({ data: { items: [] } });
    attendanceApi.searchLeaves.mockResolvedValue({ data: { items: [] } });
    inventoryApi.listLowStock.mockResolvedValue({ data: [] });
    financeApi.searchTransactions.mockResolvedValue({ data: { items: [] } });
    userAdminApi.listAuditLogs.mockResolvedValue({ data: { items: [] } });

    renderWithProviders(<OverviewPage />, ['/dashboard']);

    await waitFor(() => {
      expect(screen.getByText('Total Employees')).toBeInTheDocument();
    });
    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('Monthly Revenue')).toBeInTheDocument();
    expect(screen.getByText('Monthly Expenses')).toBeInTheDocument();
    expect(screen.getByText('Attendance Rate')).toBeInTheDocument();
    expect(screen.getByText('Inventory Alerts')).toBeInTheDocument();
    expect(screen.getByText('$145,000.00')).toBeInTheDocument();
  });

  it('renders EmployeeDetailsPage dossier with attendance, salary components, and payroll', async () => {
    authMockState.isAuthenticated = true;
    authMockState.user = { username: 'admin', roles: ['ROLE_ADMIN'] };
    authMockState.roles = ['ROLE_ADMIN'];

    employeeApi.getEmployee.mockResolvedValue({
      data: {
        id: 12,
        employeeCode: 'EMP-2026-0012',
        firstName: 'Priya',
        lastName: 'Nair',
        fullName: 'Priya Nair',
        designationTitle: 'Principal Architect',
        departmentName: 'Engineering',
        employmentStatus: 'ACTIVE',
        baseSalary: 8500,
        workEmail: 'priya@enterpriseone.local',
        joiningDate: '2024-03-01',
      },
    });
    attendanceApi.monthlySummary.mockResolvedValue({
      data: { year: 2026, month: 12, presentDays: 19, halfDays: 1, leaveDays: 1, totalWorkedHours: 156 },
    });
    payrollApi.listComponents.mockResolvedValue({ data: [] });
    payrollApi.searchPayroll.mockResolvedValue({ data: { items: [] } });
    attendanceApi.searchLeaves.mockResolvedValue({ data: { items: [] } });

    render(
      <MemoryRouter initialEntries={['/employees/12']}>
        <ThemeProvider>
          <ToastProvider>
            <Routes>
              <Route path="/employees/:id" element={<EmployeeDetailsPage />} />
            </Routes>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    });
    expect(screen.getByText('EMP-2026-0012')).toBeInTheDocument();
    expect(screen.getByText('$8,500.00')).toBeInTheDocument();
  });
});
