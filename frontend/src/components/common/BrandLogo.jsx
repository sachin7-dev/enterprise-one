import { Building2 } from 'lucide-react';

export default function BrandLogo({ size = 'md', inverted = false, showTagline = false }) {
  const boxSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const titleSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base';

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex ${boxSize} shrink-0 items-center justify-center rounded-lg ${
          inverted
            ? 'bg-white/10 text-white ring-1 ring-white/20'
            : 'bg-navy-900 text-white shadow-sm dark:bg-brand-600'
        }`}
      >
        <Building2 className={iconSize} />
      </div>
      <div className="leading-tight">
        <span
          className={`block ${titleSize} font-semibold tracking-tight ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          EnterpriseOne
        </span>
        {showTagline && (
          <span
            className={`block text-[11px] font-medium ${
              inverted ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Enterprise Resource Suite
          </span>
        )}
      </div>
    </div>
  );
}
