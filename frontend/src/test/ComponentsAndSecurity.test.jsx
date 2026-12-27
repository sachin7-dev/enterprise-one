import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DataTable from '../components/common/DataTable';
import SearchFilterBar from '../components/common/SearchFilterBar';
import { ToastProvider } from '../context/ToastContext';
import AnalyticsPage from '../pages/AnalyticsPage';
import SecurityPage from '../pages/SecurityPage';
import { analyticsApi } from '../api/analyticsApi';
import { authApi, userAdminApi } from '../api/authApi';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children, height = 280 }) => (
      <div style={{ width: 640, height }}>{children}</div>
    ),
  };
});

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { username: 'admin', roles: ['ROLE_ADMIN'] },
    hasAnyRole: (...roles) => roles.some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN'),
    logout: vi.fn(),
  }),
}));

vi.mock('../api/analyticsApi', () => ({
  analyticsApi: {
    getDashboard: vi.fn(),
  },
}));

vi.mock('../api/authApi', () => ({
  authApi: {
    listSessions: vi.fn(),
    changePassword: vi.fn(),
    revokeSession: vi.fn(),
  },
  userAdminApi: {
    listUsers: vi.fn(),
    createUser: vi.fn(),
    updateRoles: vi.fn(),
    updateStatus: vi.fn(),
    listAuditLogs: vi.fn(),
  },
}));

describe('DataTable, AnalyticsPage & SecurityPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders DataTable pagination and triggers next page callback', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <DataTable
        columns={[{ key: 'name', label: 'Name' }]}
        rows={[{ id: 1, name: 'Engineering' }]}
        page={0}
        totalPages={3}
        totalElements={25}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Prev/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('loads AnalyticsPage live KPIs and switches timeframe selector', async () => {
    const user = userEvent.setup();
    analyticsApi.getDashboard.mockResolvedValue({
      data: {
        kpis: {
          totalEmployees: 12,
          activeEmployees: 10,
          presentToday: 8,
          absentToday: 1,
          onLeaveToday: 1,
          totalDepartments: 3,
          monthlyPayrollExpense: 54000,
          totalProducts: 18,
          lowStockProducts: 2,
          totalStockUnits: 420,
          inventoryValuation: 12500,
          activeProjects: 4,
        },
        financialTrend: [{ month: '2026-12', income: 80000, expenses: 25000, payroll: 54000 }],
        departmentHeadcount: [{ name: 'Engineering', count: 6 }],
        projectStatusBreakdown: [{ name: 'IN_PROGRESS', count: 4 }],
        generatedAt: '2026-12-27T12:00:00Z',
      },
    });

    render(<AnalyticsPage />);

    await waitFor(() => {
      expect(screen.getByText('$54,000.00')).toBeInTheDocument();
    });
    expect(analyticsApi.getDashboard).toHaveBeenCalledWith(6);

    await user.selectOptions(screen.getByRole('combobox'), '12');
    await waitFor(() => {
      expect(analyticsApi.getDashboard).toHaveBeenCalledWith(12);
    });
  });

  it('unlocks a locked-but-enabled user with enabled=true and accountLocked=false', async () => {
    const user = userEvent.setup();
    authApi.listSessions.mockResolvedValue({ data: [] });
    userAdminApi.listUsers.mockResolvedValue({
      data: {
        items: [
          {
            id: 7,
            username: 'locked.user',
            email: 'locked@enterpriseone.local',
            enabled: true,
            accountLocked: true,
            roles: ['ROLE_EMPLOYEE'],
          },
        ],
        page: 0,
        totalPages: 1,
        totalElements: 1,
      },
    });
    userAdminApi.updateStatus.mockResolvedValue({ data: {} });

    render(<SecurityPage />);

    await user.click(screen.getByRole('button', { name: 'Users & Roles' }));
    await waitFor(() => {
      expect(screen.getByText('locked.user')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Unlock' }));
    await waitFor(() => {
      expect(userAdminApi.updateStatus).toHaveBeenCalledWith(7, {
        enabled: true,
        accountLocked: false,
      });
    });
  });

  it('requires confirmation before revoking an active session and shows a toast', async () => {
    const user = userEvent.setup();
    authApi.listSessions.mockResolvedValue({
      data: [{ id: 42, deviceInfo: 'Chrome Mac', ipAddress: '127.0.0.1', expiresAt: '2026-12-30T12:00:00Z' }],
    });
    authApi.revokeSession.mockResolvedValue({ data: {} });

    render(
      <ToastProvider>
        <SecurityPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Revoke session 42' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Revoke session 42' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(authApi.revokeSession).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Revoke Session' }));
    await waitFor(() => {
      expect(authApi.revokeSession).toHaveBeenCalledWith(42);
    });
    expect(screen.getByText('Session #42 revoked.')).toBeInTheDocument();
  });

  it('clears active SearchFilterBar query when Clear search is clicked', async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();

    render(
      <SearchFilterBar searchValue="alpha" onSearchChange={onSearchChange} searchPlaceholder="Search projects..." />
    );

    const clearBtn = screen.getByRole('button', { name: 'Clear search' });
    await user.click(clearBtn);
    expect(onSearchChange).toHaveBeenCalledWith('');
  });
});
