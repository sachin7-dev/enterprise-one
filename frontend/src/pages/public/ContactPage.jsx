import { useState } from 'react';
import { Building, CheckCircle2, Copy, Info, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';
import ErrorAlert from '../../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../../components/common/FormFields';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

export default function ContactPage() {
  useDocumentTitle('Contact Sales & Engineering');
  const { showToast } = useToast();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    company: '',
    teamSize: '50-200',
    topic: 'Enterprise Demo',
    message: '',
  });
  const [error, setError] = useState('');
  const [submittedDraft, setSubmittedDraft] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (form.fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!form.email.includes('@')) {
      setError('Please provide a valid work email address.');
      return;
    }
    if (form.message.trim().length < 10) {
      setError('Please include at least 10 characters describing your inquiry.');
      return;
    }

    setSubmittedDraft({ ...form });
    showToast('Inquiry brief prepared.', 'info');
  };

  const copyBrief = async () => {
    if (!submittedDraft) return;
    const text = `EnterpriseOne Inquiry\nName: ${submittedDraft.fullName}\nEmail: ${submittedDraft.email}\nCompany: ${submittedDraft.company || 'N/A'}\nTeam Size: ${submittedDraft.teamSize}\nTopic: ${submittedDraft.topic}\nMessage: ${submittedDraft.message}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied inquiry summary to clipboard.');
    } catch {
      showToast('Clipboard copy unavailable in this browser.', 'error');
    }
  };

  return (
    <PublicLayout>
      <section className="py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                Contact Us
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 dark:text-white">
                Talk with the EnterpriseOne team
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Questions about deployment, MySQL/Redis infrastructure, or module capabilities? Prepare your inquiry brief below.
              </p>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 text-brand-600 dark:text-brand-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Direct Engineering & Sales</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">sales@enterpriseone.local</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building className="mt-0.5 h-5 w-5 text-brand-600 dark:text-brand-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Deployment Model</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Docker Compose · Private Cloud · Self-Hosted</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-600 dark:text-brand-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">API Status Transparency</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    The Spring Boot backend currently focuses strictly on authenticated ERP modules and does not expose a public <code className="text-[11px]">POST /api/v1/public/inquiries</code> endpoint yet.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              <h2 className="text-lg font-bold text-navy-900 dark:text-white">Request Information</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Validated locally with instant clipboard/email handoff until a public lead API is connected.
              </p>

              {error && (
                <div className="mt-4">
                  <ErrorAlert message={error} />
                </div>
              )}

              {submittedDraft && (
                <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs text-navy-900 dark:border-brand-700/60 dark:bg-slate-800 dark:text-slate-100">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
                    <div className="space-y-2">
                      <p className="font-semibold">
                        Inquiry validated locally (backend endpoint <code className="font-mono">POST /api/v1/public/inquiries</code> not configured)
                      </p>
                      <p className="leading-relaxed opacity-90">
                        Your message was not falsely saved to a mock server. Copy the formatted brief or open it in your email client below.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={copyBrief}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-brand-600"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy Brief
                        </button>
                        <a
                          href={`mailto:sales@enterpriseone.local?subject=${encodeURIComponent(
                            `${submittedDraft.topic} – ${submittedDraft.company || submittedDraft.fullName}`
                          )}&body=${encodeURIComponent(submittedDraft.message)}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                          Open Email Draft
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  label="Full Name"
                  required
                  placeholder="Alex Morgan"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
                <TextField
                  label="Work Email"
                  type="email"
                  required
                  placeholder="alex@company.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <TextField
                  label="Company Name"
                  placeholder="Acme Enterprises"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                />
                <SelectField
                  label="Team Size"
                  value={form.teamSize}
                  onChange={(e) => setForm({ ...form, teamSize: e.target.value })}
                  options={[
                    { value: '1-50', label: '1 – 50 employees' },
                    { value: '50-200', label: '50 – 200 employees' },
                    { value: '200-1000', label: '200 – 1,000 employees' },
                    { value: '1000+', label: '1,000+ employees' },
                  ]}
                />
                <SelectField
                  label="Topic"
                  className="sm:col-span-2"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  options={[
                    { value: 'Enterprise Demo', label: 'Schedule Enterprise Walkthrough' },
                    { value: 'Architecture Review', label: 'Technical / Security Review' },
                    { value: 'Deployment Support', label: 'Docker & Self-Hosting Guidance' },
                  ]}
                />
                <TextareaField
                  label="How can we help?"
                  className="sm:col-span-2"
                  required
                  rows={4}
                  placeholder="Share your operational goals, modules of interest, or deployment timeline..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 sm:w-auto"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Prepare Inquiry
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
