import { Info } from 'lucide-react';

export default function DisclaimerBanner({
  title = 'Educational Estimate Only',
  message = 'SmartPredict AI uses a transparently documented synthetic educational dataset for demonstration and portfolio purposes. Predictions are estimates—not official academic evaluations—and metrics reflect simulated data rather than real-world predictive validity.',
  tone = 'info',
  compact = false,
}) {
  const toneClass =
    tone === 'warning'
      ? 'bg-warning-soft text-on-warning-soft border-amber-200'
      : 'bg-primary-soft text-on-primary-soft border-blue-200/70';

  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-md border ${toneClass} ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3.5 text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed">
        <strong className="font-semibold">{title}: </strong>
        {message}
      </p>
    </div>
  );
}
