import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../common/BrandLogo';

const TRUST_POINTS = [
  'Stateless JWT authentication with refresh token rotation',
  'Role-scoped access across Admin, HR, Manager, Finance & Employee',
  'Real-time MySQL 8 ledger consistency & immutable audit logging',
];

export default function AuthLayout({ title, subtitle, children }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-screen grid-cols-1 bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100 lg:grid-cols-12">
      {/* Left Deep Navy Brand Column */}
      <aside className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:col-span-5 lg:flex">
        <div>
          <Link to="/" className="inline-block">
            <BrandLogo size="lg" inverted showTagline />
          </Link>

          <div className="mt-14 max-w-md space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 ring-1 ring-white/15">
              <ShieldCheck className="h-3.5 w-3.5" />
              Enterprise Security Architecture
            </span>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
              One platform to govern operations, people, and finance.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Built for operational precision with strict server-side authorization, automated payroll runs, live analytics, and audit compliance.
            </p>
          </div>

          <ul className="mt-10 space-y-3.5 text-sm text-slate-200">
            {TRUST_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-200" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} EnterpriseOne · Smart Enterprise Resource Suite
        </p>
      </aside>

      {/* Right Auth Workspace */}
      <div className="flex flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 lg:px-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Website
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <BrandLogo size="sm" />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-elevated dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 dark:text-white">{title}</h1>
          {subtitle && (
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
        </div>

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          Need assistance?{' '}
          <Link to="/contact" className="font-medium text-brand-600 hover:underline dark:text-brand-200">
            Contact EnterpriseOne Support
          </Link>
        </div>
      </div>
    </div>
  );
}
