import { AlertTriangle, CheckCircle2, MinusCircle, ThumbsUp } from 'lucide-react';
import { CATEGORY_STYLES } from '../utils/constants';

const ICONS = {
  Excellent: CheckCircle2,
  Good: ThumbsUp,
  Average: MinusCircle,
  'Needs Improvement': AlertTriangle,
};

export default function CategoryBadge({ category, size = 'md', showIcon = false }) {
  const style = CATEGORY_STYLES[category] || {
    bgClass: 'bg-surface-subtle',
    textClass: 'text-ink-primary',
    dotClass: 'bg-ink-secondary',
  };
  const Icon = ICONS[category] || CheckCircle2;

  const sizeClass =
    size === 'lg'
      ? 'px-4 py-1.5 text-sm font-medium gap-1.5'
      : size === 'sm'
      ? 'px-2.5 py-0.5 text-xs font-medium gap-1'
      : 'px-3 py-1 text-xs font-medium gap-1.5';

  return (
    <span
      role="status"
      className={`inline-flex items-center rounded-full ${style.bgClass} ${style.textClass} ${sizeClass}`}
    >
      {showIcon ? (
        <Icon className={size === 'lg' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`} aria-hidden="true" />
      )}
      <span>{category}</span>
    </span>
  );
}
