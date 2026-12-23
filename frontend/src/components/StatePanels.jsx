import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

export function LoadingState({ message = 'Loading live data from backend…' }) {
  return (
    <div
      className="surface-card flex flex-col items-center justify-center gap-3 px-6 py-14 text-center"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-7 w-7 animate-spin text-royal-blue" aria-hidden="true" />
      <p className="text-sm font-medium text-ink-secondary">{message}</p>
    </div>
  );
}

export function ErrorState({ title = 'Could not load data', message, onRetry }) {
  return (
    <div
      className="rounded-md border border-rose-200 bg-danger-soft p-6 text-on-danger-soft"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div className="flex-1 space-y-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm leading-relaxed">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors duration-150 hover:bg-surface-subtle"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-md bg-canvas-bg border border-border-subtle flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded bg-surface-subtle text-ink-secondary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-[15px] font-semibold text-ink-primary">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-ink-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
