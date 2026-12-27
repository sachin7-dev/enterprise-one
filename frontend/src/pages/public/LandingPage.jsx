import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  Database,
  DollarSign,
  FileSpreadsheet,
  FolderKanban,
  KeyRound,
  Layers,
  Lock,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

const KEY_STATS = [
  { label: 'Core ERP Modules', value: '10', detail: 'Unified People, Operations & Finance workflows' },
  { label: 'Relational Tables', value: '26', detail: 'Flyway-governed MySQL 8 schema & constraints' },
  { label: 'Role Scopes', value: '5', detail: 'Admin, HR, Manager, Finance & Employee RBAC' },
  { label: 'Native Exports', value: 'PDF / XLSX', detail: 'OpenPDF payslips & Apache POI reports' },
];

const PRODUCT_FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Zero-Trust Role Governance',
    desc: 'JWT Bearer tokens, rotating refresh sessions, BCrypt hashing, account lockout protection, and immutable audit trails across every write action.',
  },
  {
    icon: DollarSign,
    title: 'Attendance-Linked Payroll',
    desc: 'Configure percentage or flat allowances and deductions, process monthly runs automatically, post financial expenses, and issue PDF payslips.',
  },
  {
    icon: Package,
    title: 'Real-Time Inventory & Procurement',
    desc: 'Track SKU levels, reorder alerts, supplier catalogs, stock ledger adjustments, and purchase order workflows with automatic receipt valuation.',
  },
  {
    icon: FolderKanban,
    title: 'Projects, Kanban & Deadlines',
    desc: 'Organize teams, manage tasks across statuses, monitor milestone timelines, compute project completion, and dispatch upcoming deadline alerts.',
  },
  {
    icon: Briefcase,
    title: 'Invoicing & Financial Ledger',
    desc: 'Create multi-line client invoices, reconcile partial or full payments safely, prevent overpayments, and monitor net profitability.',
  },
  {
    icon: BarChart3,
    title: 'Executive Analytics & Exports',
    desc: 'Inspect Redis-cached multi-month revenue trends, department headcount distributions, and export operational datasets cleanly.',
  },
];

const MODULES = [
  { name: 'Employees & Org', icon: Users, desc: 'Automated EMP IDs, directories, departments, designations, and resignation records.' },
  { name: 'Attendance & Leaves', icon: CalendarCheck, desc: 'Daily check-in/out, worked-hour calculations, calendar views, and leave approvals.' },
  { name: 'Payroll Engine', icon: DollarSign, desc: 'Structured allowances, tax withholdings, batch processing, and PDF payslips.' },
  { name: 'Inventory & Suppliers', icon: Package, desc: 'Stock movements, reorder thresholds, supplier management, and PO receipts.' },
  { name: 'Projects & Tasks', icon: FolderKanban, desc: 'Kanban boards, member allocation, progress tracking, and reminder triggers.' },
  { name: 'Finance & Reports', icon: FileSpreadsheet, desc: 'Client invoices, ledger transactions, cashflow charts, and PDF/XLSX exports.' },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote: 'Replacing five disconnected spreadsheets with one role-governed ERP reduced our monthly payroll and invoice reconciliation cycle dramatically.',
    author: 'Priya Nair',
    role: 'VP of Finance, Northbridge Logistics (Sample)',
  },
  {
    quote: 'Our engineering managers track project progress and leave coverage together while finance keeps real-time visibility into vendor POs.',
    author: 'Daniel Park',
    role: 'Head of Operations, Veridian Manufacturing (Sample)',
  },
  {
    quote: 'Strict RBAC and session audit trails gave our compliance review clean traceability from day one without extra middleware.',
    author: 'Elena Vance',
    role: 'Director of IT, Crestline Services (Sample)',
  },
];

const FAQS = [
  {
    q: 'How is data isolated and secured between employee and executive roles?',
    a: 'Every API route is enforced server-side via Spring Security method authorization across five distinct roles: Admin, HR, Manager, Finance, and Employee. Self-service users can access only their own profile, attendance, payslips, and assigned project tasks.',
  },
  {
    q: 'Does EnterpriseOne run on real production databases and caching?',
    a: 'Yes. EnterpriseOne uses a normalized 26-table MySQL 8 schema managed by Flyway migrations, paired with Redis 7 JSON caching for organizational catalogs and executive analytics.',
  },
  {
    q: 'What export formats are natively supported without third-party plugins?',
    a: 'Employees, Attendance, Payroll Summaries, Inventory Stock, and Financial Ledger reports can be previewed in-app and exported directly to PDF (OpenPDF) and Excel .xlsx (Apache POI), alongside individual PDF payslips.',
  },
  {
    q: 'Can we run EnterpriseOne locally or in containers using Docker?',
    a: 'Yes. A multi-container Docker Compose setup is included for MySQL 8.4, Redis 7, the Java 21 Spring Boot backend, and the Nginx reverse-proxied React frontend.',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const useConsolePath = isAuthenticated ? '/dashboard' : '/register';
  const [openFaq, setOpenFaq] = useState(0);

  useDocumentTitle('Unified Smart ERP Platform');

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold text-navy-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
              Enterprise Resource Planning · Spring Boot & React
            </span>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-5xl">
              One Platform. Complete Control Over Your Enterprise.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Manage your people, operations, finances, inventory, and projects through one intelligent enterprise management platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={useConsolePath}
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-700"
              >
                {isAuthenticated ? 'Open Console' : 'Get Started'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Explore Platform
              </Link>
            </div>
          </div>

          {/* Interactive-style ERP Product Preview Frame */}
          <div id="preview" className="mx-auto mt-14 max-w-6xl">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-elevated dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span className="ml-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                    EnterpriseOne Executive Console · Live Architecture Preview
                  </span>
                </div>
                <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-600/20 dark:text-brand-200">
                  Illustrative Preview
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Preview Mini Sidebar */}
                <div className="hidden border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-3 lg:block">
                  <div className="mb-4 flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-navy-900 text-white dark:bg-brand-600">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">EnterpriseOne</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    {[
                      { name: 'Dashboard', active: true },
                      { name: 'Employees & Org' },
                      { name: 'Attendance & Leaves' },
                      { name: 'Payroll Engine' },
                      { name: 'Inventory & POs' },
                      { name: 'Projects Kanban' },
                      { name: 'Finance & Invoices' },
                      { name: 'Reports & Export' },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className={`rounded-md px-2.5 py-1.5 font-medium ${
                          row.active
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.name}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Preview Workspace */}
                <div className="p-5 sm:p-6 lg:col-span-9">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { label: 'Active Workforce', val: '248', tone: 'text-navy-900 dark:text-white' },
                      { label: 'Monthly Revenue', val: '$184.5K', tone: 'text-green-600 dark:text-emerald-400' },
                      { label: 'Attendance Rate', val: '96.4%', tone: 'text-brand-600 dark:text-brand-300' },
                      { label: 'Inventory Alerts', val: '3 SKUs', tone: 'text-amber-600 dark:text-amber-400' },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-950"
                      >
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                        <p className={`mt-1 text-lg font-bold tabular-nums ${kpi.tone}`}>{kpi.val}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-950 md:col-span-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          Revenue, Expenses & Payroll Cashflow
                        </p>
                        <span className="text-[11px] text-slate-400">6-Month Ledger View</span>
                      </div>
                      <div className="mt-5 flex h-32 items-end gap-3">
                        {[
                          { m: 'Jul', rev: '64%', exp: '42%' },
                          { m: 'Aug', rev: '72%', exp: '45%' },
                          { m: 'Sep', rev: '68%', exp: '48%' },
                          { m: 'Oct', rev: '82%', exp: '51%' },
                          { m: 'Nov', rev: '88%', exp: '54%' },
                          { m: 'Dec', rev: '95%', exp: '52%' },
                        ].map((bar) => (
                          <div key={bar.m} className="flex flex-1 flex-col items-center gap-1.5">
                            <div className="flex h-24 w-full items-end justify-center gap-1">
                              <div
                                style={{ height: bar.rev }}
                                className="w-2.5 rounded-t bg-navy-900 dark:bg-brand-500"
                              />
                              <div
                                style={{ height: bar.exp }}
                                className="w-2.5 rounded-t bg-brand-200 dark:bg-slate-700"
                              />
                            </div>
                            <span className="text-[10px] font-medium text-slate-500">{bar.m}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-950">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">Project Milestones</p>
                      <div className="mt-4 space-y-3">
                        {[
                          { title: 'Cloud ERP Rollout', pct: 84 },
                          { title: 'Q4 Audit Automation', pct: 65 },
                          { title: 'Warehouse Barcode Sync', pct: 48 },
                        ].map((proj) => (
                          <div key={proj.title}>
                            <div className="flex justify-between text-[11px] font-medium">
                              <span className="text-slate-700 dark:text-slate-200">{proj.title}</span>
                              <span className="tabular-nums text-slate-500">{proj.pct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                style={{ width: `${proj.pct}%` }}
                                className="h-full rounded-full bg-brand-600"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Statistics */}
      <section className="border-b border-slate-200/80 bg-slate-50 py-12 dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {KEY_STATS.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-2xl font-bold tabular-nums text-navy-900 dark:text-white sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{stat.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{stat.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="bg-white py-16 dark:bg-navy-950 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              Core Platform Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-3xl">
              Built for operational clarity and financial accountability
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
              Every department operates on one normalized data model—eliminating manual reconciliations between HR, inventory, projects, and accounting.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 transition-shadow hover:shadow-card dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-900 dark:border-slate-700 dark:bg-slate-800 dark:text-brand-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Module Overview */}
      <section className="border-y border-slate-200/80 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/40 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                Modular Architecture
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-3xl">
                Connected Modules Under One Roof
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300"
            >
              View full module matrix
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.name}
                  className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-200">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{mod.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{mod.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Business Benefits & Security */}
      <section className="bg-white py-16 dark:bg-navy-950 lg:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              <Layers className="h-4 w-4" />
              Operational Impact
            </div>
            <h3 className="mt-3 text-xl font-bold text-navy-900 dark:text-white">
              Designed to replace fragmented spreadsheets
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Leave approvals automatically sync attendance and payroll calculations.',
                'Purchase order receipts adjust SKU stock and post ledger expenses atomically.',
                'Invoice payments update receivable balances and revenue trend charts in real time.',
                'Role-scoped dashboards protect executive financials while empowering employees.',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-navy-900 p-7 text-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-200">
              <Lock className="h-4 w-4" />
              Security & Reliability
            </div>
            <h3 className="mt-3 text-xl font-bold text-white">
              Enterprise authentication & immutable auditability
            </h3>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { icon: KeyRound, title: 'JWT & Session Governance', text: 'HMAC-SHA256 access tokens paired with refresh rotation and per-device revocation.' },
                { icon: ShieldCheck, title: 'BCrypt & Brute-Force Lock', text: 'Strength-12 BCrypt password hashing with configurable failed-attempt lockout.' },
                { icon: Database, title: 'Flyway & MySQL Validation', text: 'Strict schema migrations and transaction boundaries across operational ledgers.' },
                { icon: Activity, title: 'Immutable Audit Trail', text: 'Structured audit logs capturing actor, entity, timestamp, and client IP.' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
                    <Icon className="h-4 w-4 text-brand-200" />
                    <p className="mt-2 text-xs font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Sample Testimonials */}
      <section className="border-y border-slate-200/80 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-navy-900 dark:text-white">
                How Teams Use EnterpriseOne
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Sample customer stories illustrating multi-department ERP workflows.
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              Sample Content
            </span>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map((t) => (
              <blockquote
                key={t.author}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  “{t.quote}”
                </p>
                <footer className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.author}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.role}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="bg-white py-16 dark:bg-navy-950 lg:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800/60"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-12 rounded-2xl border border-slate-200 bg-navy-900 p-8 text-center text-white dark:border-slate-800">
            <h3 className="text-xl font-bold">Ready to streamline your enterprise operations?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Sign in to the EnterpriseOne console or explore role-based workflows in minutes.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={useConsolePath}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                className="rounded-lg border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Contact Team
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
