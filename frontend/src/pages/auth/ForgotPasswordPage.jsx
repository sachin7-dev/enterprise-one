import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { authApi } from '../../api/authApi';
import ErrorAlert from '../../components/common/ErrorAlert';
import { TextField } from '../../components/common/FormFields';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

export default function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSentMessage('');
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setSentMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Forgot Password</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Enter your registered email to receive a single-use password reset token.
        </p>

        {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
        {sentMessage && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            {sentMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <TextField
            label="Email Address"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@enterpriseone.local"
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Send Reset Instructions'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-xs">
          <Link to="/reset-password" className="font-semibold text-brand-600 hover:underline dark:text-brand-100">
            Already have a reset token?
          </Link>
          <Link to="/login" className="text-slate-500 hover:text-slate-800 dark:text-slate-400">
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
