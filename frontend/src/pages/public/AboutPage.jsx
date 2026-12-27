import { Link } from 'react-router-dom';
import { ArrowRight, Code2, Cpu, Database, Lock, Server, Shield } from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

const PRINCIPLES = [
  {
    icon: Database,
    title: 'Single Source of Operational Truth',
    desc: 'Every attendance log, approved leave, payroll run, purchase receipt, and invoice shares a normalized 26-table relational database schema governed by Flyway migrations.',
  },
  {
    icon: Lock,
    title: 'Security Enforced at Every Boundary',
    desc: 'Role checks live inside Spring Security controllers rather than UI guards alone—ensuring employees, managers, HR, finance, and admins stay strictly within scope.',
  },
  {
    icon: Cpu,
    title: 'Fast Executive Visibility',
    desc: 'Redis caching accelerates frequently queried organizational catalogs and multi-month dashboard KPIs while automatically evicting caches upon underlying ledger changes.',
  },
  {
    icon: Code2,
    title: 'Production-Ready Maintainability',
    desc: 'Modular service boundaries, Swagger/OpenAPI specifications, JUnit + Mockito + MockMvc tests, Vitest component coverage, and multi-stage Docker deployments.',
  },
];

export default function AboutPage() {
  useDocumentTitle('About EnterpriseOne');

  return (
    <PublicLayout>
      <section className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
            About EnterpriseOne
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-4xl">
            Engineered to unite HR, operations, projects, and finance into one coherent system
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            EnterpriseOne was architected as a clean, reliable ERP platform for growing organizations that outgrow fragmented spreadsheets and disconnected point tools. Built cleanly on Java 21, Spring Boot, MySQL 8, Redis, and React, it pairs enterprise governance with fast, focused daily workflows.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {PRINCIPLES.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-white dark:bg-brand-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">{p.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{p.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                  <Server className="h-4 w-4" />
                  Technology Foundation
                </div>
                <h3 className="mt-2 text-xl font-bold text-navy-900 dark:text-white">
                  Proven open-standard infrastructure
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Spring Boot 3.4 · Java 21 · Spring Security JWT · Flyway & MySQL 8 · Redis 7 · OpenPDF & Apache POI · React 18 · Tailwind CSS · Nginx · Docker Compose.
                </p>
              </div>
              <div className="flex gap-3">
                <Link
                  to="/features"
                  className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 dark:bg-brand-600"
                >
                  Explore Modules
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Shield className="h-4 w-4" />
                  Console Login
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
