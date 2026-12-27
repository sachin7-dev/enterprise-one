import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { authApi } from '../../api/authApi';
import ErrorAlert from '../../components/common/ErrorAlert';
import { TextField } from '../../components/common/FormFields';
import AuthLayout from '../../components/layout/AuthLayout';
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
    <AuthLayout
      title="Set a new password"
      subtitle="Paste your single-use reset token and confirm a new password."
    >
      {error && (
        <div className="mb-4">
          <ErrorAlert message={error} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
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
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60 dark:bg-brand-600 dark:hover:bg-brand-700"
        >
          <KeyRound className="h-4 w-4" />
          {submitting ? 'Resetting...' : 'Reset Password'}
        </button>
      </form>

      <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs dark:border-slate-800">
        <Link to="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-200">
          Return to login
        </Link>
      </p>
    </AuthLayout>
  );
}
