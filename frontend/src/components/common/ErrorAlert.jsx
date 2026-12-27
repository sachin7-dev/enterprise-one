import { AlertCircle } from 'lucide-react';

export default function ErrorAlert({ title, message, hint }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          {title && <p className="font-semibold">{title}</p>}
          <p className="mt-0.5 text-xs opacity-90">{message}</p>
          {hint && <p className="mt-2 text-xs opacity-80">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
