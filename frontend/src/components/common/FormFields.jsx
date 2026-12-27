import { useId } from 'react';

const BASE_INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export function TextField({ label, error, required, className = '', id, name, ...props }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const fieldName = name || id || generatedId;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <input
        {...props}
        id={fieldId}
        name={fieldName}
        required={required}
        className={`${BASE_INPUT_CLASS} ${error ? 'border-rose-400 focus:border-rose-500' : ''}`}
      />
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function SelectField({ label, error, required, options = [], children, className = '', id, name, ...props }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const fieldName = name || id || generatedId;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <select
        {...props}
        id={fieldId}
        name={fieldName}
        required={required}
        className={`${BASE_INPUT_CLASS} ${error ? 'border-rose-400 focus:border-rose-500' : ''}`}
      >
        {children ||
          options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </select>
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export function TextareaField({ label, error, required, className = '', rows = 3, id, name, ...props }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const fieldName = name || id || generatedId;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <textarea
        {...props}
        id={fieldId}
        name={fieldName}
        rows={rows}
        required={required}
        className={`${BASE_INPUT_CLASS} ${error ? 'border-rose-400 focus:border-rose-500' : ''}`}
      />
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}
