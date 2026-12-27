import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

const PLANS = [
  {
    name: 'Growth',
    desc: 'Essential HR, attendance, and project tracking for growing teams.',
    monthly: 19,
    annual: 15,
    cta: 'Start with Growth',
    to: '/register',
    features: [
      'Up to 100 employees',
      'Employee directory & departments',
      'Daily attendance & leave workflows',
      'Project Kanban & tasks',
      'Standard notifications & dark mode',
    ],
  },
  {
    name: 'Business',
    featured: true,
    desc: 'Complete ERP suite connecting payroll, inventory, invoicing, and analytics.',
    monthly: 39,
    annual: 32,
    cta: 'Get Started',
    to: '/register',
    features: [
      'Unlimited employees & custom designations',
      'Automated payroll runs & PDF payslips',
      'Inventory, suppliers & purchase orders',
      'Client invoicing, payments & ledger',
      'PDF & Excel (.xlsx) exports + Redis analytics',
    ],
  },
  {
    name: 'Enterprise',
    desc: 'Dedicated infrastructure, custom retention, and compliance controls.',
    monthly: null,
    annual: null,
    cta: 'Contact Sales',
    to: '/contact',
    features: [
      'Self-hosted Docker / private VPC deployment',
      'MySQL 8 high-availability configuration',
      'Immutable security & audit log retention',
      'Multi-role provisioning & session governance',
      'Dedicated onboarding & engineering support',
    ],
  },
];

export default function PricingPage() {
  useDocumentTitle('Pricing');
  const [annual, setAnnual] = useState(true);

  return (
    <PublicLayout>
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              Transparent Packaging
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 dark:text-white sm:text-4xl">
              Predictable pricing built for scaling organizations
            </h1>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
              Choose the plan aligned with your team structure. Sample commercial SaaS tiers below reflect standard deployment packaging.
            </p>

            <div className="mt-7 inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  !annual ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  annual ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Annual (Save 18%)
              </button>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => {
              const price = annual ? plan.annual : plan.monthly;
              return (
                <div
                  key={plan.name}
                  className={`flex flex-col justify-between rounded-2xl border p-7 shadow-card ${
                    plan.featured
                      ? 'border-brand-600 bg-white ring-1 ring-brand-600 dark:bg-slate-900'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-navy-900 dark:text-white">{plan.name}</h2>
                      {plan.featured && (
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-600/20 dark:text-brand-200">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{plan.desc}</p>

                    <div className="mt-6 flex items-baseline gap-1">
                      {price !== null ? (
                        <>
                          <span className="text-4xl font-bold tabular-nums text-navy-900 dark:text-white">
                            ${price}
                          </span>
                          <span className="text-xs text-slate-500">/ user / month</span>
                        </>
                      ) : (
                        <span className="text-3xl font-bold text-navy-900 dark:text-white">Custom</span>
                      )}
                    </div>

                    <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={plan.to}
                    className={`mt-8 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                      plan.featured
                        ? 'bg-brand-600 text-white hover:bg-brand-700'
                        : 'border border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                    }`}
                  >
                    {plan.cta}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
