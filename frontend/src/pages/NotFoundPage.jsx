import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useDocumentTitle } from '../utils/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-100">
        <Compass className="h-7 w-7" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-100">
        404 · Route Not Found
      </p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        Workspace page unavailable
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        The requested ERP route does not exist or may have moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Return to Overview
      </Link>
    </div>
  );
}
