import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { authApi } from '../../api/authApi';
import ErrorAlert from '../../components/common/ErrorAlert';
import { TextField } from '../../components/common/FormFields';
import { useDocumentTitle } from '../../utils/useDocumentTitle';

export default function ResetPasswordPage() {
  useDocumentTitle('Reset Password');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reset Password</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Paste your single-use reset token and choose a new password.
        </p>

        {error && <div className="mt-4"><ErrorAlert message={error} /></div>}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <TextField
            label="Reset Token"
            required
            autoComplete="one-time-code"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
          />
          <TextField
            label="New Password"
            type="password"
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 8 characters"
          />
          <TextField
            label="Confirm New Password"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs">
          <Link to="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-100">
            Return to login
          </Link>
        </p>
      </div>
    </div>
  );
}
