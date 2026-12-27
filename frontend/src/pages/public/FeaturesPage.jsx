import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  DollarSign,
  FolderKanban,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

const FEATURE_GROUPS = [
  {
    category: 'People',
    icon: Users,
    items: [
      {
        title: 'Employee Directory & Lifecycle',
        points: ['Sequential EMP-YYYY-NNNN employee IDs', 'Profiles, designations, and departments', 'Resignation workflows & role-filtered directory'],
      },
      {
        title: 'Attendance & Leave Workflows',
        points: ['Check-in / check-out & worked-hour calculations', 'Calendar & monthly summary breakdowns', 'Overlap-checked leave requests with approvals'],
      },
      {
        title: 'Payroll & Payslip Generation',
        points: ['Configurable percentage or flat salary components', 'Automated tax/deduction calculations & ledger posting', 'One-click preview modal and OpenPDF payslip export'],
      },
    ],
  },
  {
    category: 'Operations',
    icon: Package,
    items: [
      {
        title: 'Inventory & Warehouse Control',
        points: ['Real-time SKU stock levels & valuation', 'Automated low-stock alerts & reorder thresholds', 'Atomic stock adjustment ledger history'],
      },
      {
        title: 'Supplier & Procurement POs',
        points: ['Vendor catalog & contact directory', 'Draft, Ordered, Received, and Cancelled lifecycles', 'Automatic stock replenishment on PO receipt'],
      },
      {
        title: 'Projects, Kanban & Timelines',
        points: ['Kanban task board with real-time status updates', 'Team member allocation & workload visibility', 'Deadline timeline & automated reminder notifications'],
      },
    ],
  },
  {
    category: 'Finance & Insights',
    icon: Briefcase,
    items: [
      {
        title: 'Invoicing & Payments',
        points: ['Multi-line client invoices (INV-YYYY-NNNN)', 'Partial & full payment reconciliation history', 'Income/expense general ledger transactions'],
      },
      {
        title: 'Executive Analytics & Reports',
        points: ['Redis-cached revenue, expense & payroll charts', '3, 6, and 12-month time-range exploration', 'Live preview tables with PDF & Excel exports'],
      },
    ],
  },
  {
    category: 'Governance',
    icon: ShieldCheck,
    items: [
      {
        title: 'RBAC, Sessions & Audit Logs',
        points: ['5 enforced roles: Admin, HR, Manager, Finance, Employee', 'Active refresh token sessions & device revocation', 'Immutable audit log tracking sensitive actions'],
      },
      {
        title: 'Notifications & Account Preferences',
        points: ['Cross-module alerts for leaves, stock, payroll & deadlines', 'Unread inbox badges and batch mark-as-read', 'Light & dark themes plus password self-service'],
      },
    ],
  },
];

const RBAC_MATRIX = [
  { capability: 'Dashboard & Analytics', admin: true, hr: true, manager: true, finance: true, employee: 'Self' },
  { capability: 'Employees & Departments', admin: 'Full', hr: 'Full', manager: 'View', finance: 'View', employee: 'Own Profile' },
  { capability: 'Attendance & Leaves', admin: 'Full', hr: 'Full', manager: 'Review', finance: 'Self', employee: 'Self' },
  { capability: 'Payroll & Salary Components', admin: 'Full', hr: 'Process', manager: 'Self', finance: 'Full', employee: 'Own Payslips' },
  { capability: 'Inventory & Suppliers', admin: 'Full', hr: 'View', manager: 'Full', finance: 'POs', employee: 'View' },
  { capability: 'Projects & Tasks', admin: 'Full', hr: 'View', manager: 'Full', finance: 'View', employee: 'Assigned Tasks' },
  { capability: 'Finance & Invoices', admin: 'Full', hr: false, manager: 'View', finance: 'Full', employee: false },
  { capability: 'User Provisioning & Audit Logs', admin: 'Full', hr: false, manager: false, finance: false, employee: false },
];

function renderAccessCell(val) {
  if (val === false) return <span className="text-slate-400">—</span>;
  if (val === true) return <span className="font-semibold text-green-600 dark:text-emerald-400">Yes</span>;
  return <span className="font-medium text-slate-800 dark:text-slate-200">{val}</span>;
}

export default function FeaturesPage() {
  useDocumentTitle('Features');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', ...FEATURE_GROUPS.map((g) => g.category)];
  const visibleGroups =
    selectedCategory === 'All'
      ? FEATURE_GROUPS
      : FEATURE_GROUPS.filter((g) => g.category === selectedCategory);

  return (
    <PublicLayout>
      <section className="border-b border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              Platform Capabilities
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-4xl">
              Every module designed for precision enterprise execution
            </h1>
            <p className="mt-4 text-base text-slate-600 dark:text-slate-300">
              Explore how EnterpriseOne connects HR, attendance, payroll, procurement, projects, invoicing, and governance under one unified web application.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-navy-900 text-white dark:bg-brand-600'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          {visibleGroups.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.category}>
                <div className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-brand-600 dark:text-brand-300" />
                  <h2 className="text-xl font-bold text-navy-900 dark:text-white">{group.category}</h2>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
                    >
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                      <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                        {item.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* RBAC Role Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white">
                  Built-In Role-Based Access Control (RBAC)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Enforced by Spring Security on every API endpoint.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                Sign In to Console <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Module / Capability</th>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">HR</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Finance</th>
                    <th className="px-4 py-3">Employee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {RBAC_MATRIX.map((row) => (
                    <tr key={row.capability}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{row.capability}</td>
                      <td className="px-4 py-3">{renderAccessCell(row.admin)}</td>
                      <td className="px-4 py-3">{renderAccessCell(row.hr)}</td>
                      <td className="px-4 py-3">{renderAccessCell(row.manager)}</td>
                      <td className="px-4 py-3">{renderAccessCell(row.finance)}</td>
                      <td className="px-4 py-3">{renderAccessCell(row.employee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
