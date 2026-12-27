import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import ErrorBoundary from '../components/common/ErrorBoundary';
import NotFoundPage from '../pages/NotFoundPage';
import ProtectedRoute from '../routes/ProtectedRoute';
import LoginPage from '../pages/auth/LoginPage';
import { authApi } from '../api/authApi';

vi.mock('../api/authApi', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
}));

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      Theme: {theme}
    </button>
  );
}

function RoleProbe() {
  const { user, hasAnyRole, logout } = useAuth();
  return (
    <div>
      <span>User: {user?.username}</span>
      <span>Admin: {String(hasAnyRole('ADMIN'))}</span>
      <span>Finance: {String(hasAnyRole('FINANCE'))}</span>
      <button type="button" onClick={() => logout(false)}>
        DoLogout
      </button>
    </div>
  );
}

describe('Theme, AuthContext, ProtectedRoute & LoginPage', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.clearAllMocks();
  });

  it('toggles light/dark theme and persists selection in localStorage', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    const btn = screen.getByRole('button', { name: /Theme:/i });
    expect(btn).toHaveTextContent('Theme: light');
    await user.click(btn);
    expect(btn).toHaveTextContent('Theme: dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('enterpriseone-theme')).toBe('dark');
  });

  it('authenticates via LoginPage, evaluates role helpers, and guards restricted routes', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValue({
      data: {
        accessToken: 'acc-123',
        refreshToken: 'ref-123',
        user: { username: 'alice.emp', roles: ['ROLE_EMPLOYEE'] },
      },
    });
    authApi.logout.mockResolvedValue({});

    render(
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route
                  path="/"
                  element={
                    <>
                      <h1>Overview Home</h1>
                      <RoleProbe />
                    </>
                  }
                />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'FINANCE']} />}>
                <Route path="/finance" element={<h1>Finance Secret</h1>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    );

    await user.type(screen.getByPlaceholderText(/admin or user/i), 'alice.emp');
    const pwdInput = screen.getByPlaceholderText(/Enter password/i);
    expect(pwdInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pwdInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(pwdInput).toHaveAttribute('type', 'password');
    await user.type(pwdInput, 'StrongPass!1');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Overview Home')).toBeInTheDocument();
    });
    expect(screen.getByText('User: alice.emp')).toBeInTheDocument();
    expect(screen.getByText('Admin: false')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'DoLogout' }));
    await waitFor(() => {
      expect(localStorage.getItem('enterpriseone-auth')).toBeNull();
    });
  });

  it('redirects unauthenticated or unauthorized users away from protected routes', async () => {
    localStorage.setItem(
      'enterpriseone-auth',
      JSON.stringify({
        accessToken: 'emp-token',
        refreshToken: 'emp-ref',
        user: { username: 'bob.emp', roles: ['ROLE_EMPLOYEE'] },
      })
    );
    authApi.me.mockResolvedValue({
      data: { username: 'bob.emp', roles: ['ROLE_EMPLOYEE'] },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/finance']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/login" element={<h1>Login Screen</h1>} />
            <Route path="/" element={<h1>Dashboard Home</h1>} />
            <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'FINANCE']} />}>
              <Route path="/finance" element={<h1>Finance Page</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
    });
    expect(screen.queryByText('Finance Page')).not.toBeInTheDocument();
  });

  it('renders ErrorBoundary recovery UI when a descendant throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const suppressWindowError = (event) => event.preventDefault();
    window.addEventListener('error', suppressWindowError);
    function BrokenView() {
      throw new Error('Synthetic render failure');
    }
    try {
      render(
        <ErrorBoundary>
          <BrokenView />
        </ErrorBoundary>
      );
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
      expect(screen.getByText('Synthetic render failure')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Reload App/i })).toBeInTheDocument();
    } finally {
      window.removeEventListener('error', suppressWindowError);
      spy.mockRestore();
    }
  });

  it('renders NotFoundPage with navigation back to Overview', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/404 · Route Not Found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Return to Overview/i })).toHaveAttribute('href', '/');
  });
});
