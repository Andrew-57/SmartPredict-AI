import { Info } from 'lucide-react';
import { CATEGORY_STYLES } from '../utils/constants';

export default function ConfidenceMeter({ confidencePct, category, label = 'Confidence' }) {
  const safePct = Math.max(0, Math.min(100, Number(confidencePct) || 0));
  const style = CATEGORY_STYLES[category] || {
    strokeClass: 'stroke-royal-blue',
  };

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safePct / 100);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-center py-1">
        <div
          className="relative w-36 h-36 flex items-center justify-center"
          role="img"
          aria-label={`Circular progress indicator showing ${safePct.toFixed(1)}% model confidence`}
        >
          <svg viewBox="0 0 120 120" className="w-36 h-36 -rotate-90">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              strokeWidth="10"
              className="stroke-surface-subtle"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`${style.strokeClass} transition-all duration-300`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-[22px] font-semibold leading-none text-ink-primary tabular-nums">
              {safePct.toFixed(1)}%
            </span>
            <span className="mt-1 text-xs font-medium text-ink-secondary">{label}</span>
          </div>
        </div>
      </div>

      <div className="p-3 rounded bg-canvas-bg border border-border-subtle flex items-start gap-2">
        <Info className="h-4 w-4 text-royal-blue mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-ink-secondary">
          Derived from the model&apos;s{' '}
          <code className="font-mono text-[11px] bg-surface-subtle px-1 py-0.5 rounded text-ink-primary">
            predict_proba
          </code>{' '}
          output for this profile. Confidence is not overall accuracy or a guarantee of future grades.
        </p>
      </div>
    </div>
  );
}
