import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import CategoryBadge from '../components/CategoryBadge';
import ConfidenceMeter from '../components/ConfidenceMeter';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { EmptyState } from '../components/StatePanels';
import { usePredictionSession } from '../hooks/usePredictionSession';
import { smartPredictApi } from '../services/api';
import { CATEGORY_STYLES, CLASS_ORDER, CLASS_ORDER_DESC, FIELD_DEFINITIONS } from '../utils/constants';
import { formatTimestamp } from '../utils/validation';

const PRIORITY_STYLE = {
  high: {
    label: 'Priority',
    badgeClass: 'bg-danger-soft text-on-danger-soft',
    iconWrap: 'bg-danger-soft text-danger',
    Icon: AlertCircle,
  },
  medium: {
    label: 'Guidance',
    badgeClass: 'bg-primary-soft text-on-primary-soft',
    iconWrap: 'bg-primary-soft text-on-primary-soft',
    Icon: Clock,
  },
  maintain: {
    label: 'Positive',
    badgeClass: 'bg-success-soft text-on-success-soft',
    iconWrap: 'bg-success-soft text-on-success-soft',
    Icon: CheckCircle2,
  },
};

const STATUS_BADGE = {
  strong: { label: 'Strong', cls: 'bg-success-soft text-on-success-soft' },
  on_target: { label: 'Near Target', cls: 'bg-warning-soft text-on-warning-soft' },
  below_target: { label: 'Focus Area', cls: 'bg-danger-soft text-on-danger-soft' },
};

export default function ResultsPage() {
  const { latestResult } = usePredictionSession();
  const [featureImportance, setFeatureImportance] = useState(null);
  const [showAllRecs, setShowAllRecs] = useState(false);

  useEffect(() => {
    let active = true;
    if (!latestResult) return () => {};
    smartPredictApi
      .getFeatureImportance()
      .then((data) => {
        if (active) setFeatureImportance(data);
      })
      .catch(() => {
        if (active) setFeatureImportance(null);
      });
    return () => {
      active = false;
    };
  }, [latestResult]);

  const probabilityData = useMemo(() => {
    if (!latestResult?.class_probabilities) return [];
    return CLASS_ORDER.map((label) => ({
      category: label,
      shortLabel: label === 'Needs Improvement' ? 'Needs Impr.' : label,
      probability: Number(((latestResult.class_probabilities[label] || 0) * 100).toFixed(1)),
    }));
  }, [latestResult]);

  const fiData = useMemo(() => {
    if (!featureImportance?.features) return [];
    return featureImportance.features.map((f) => ({
      label: f.label,
      pct: Number((f.importance * 100).toFixed(1)),
    }));
  }, [featureImportance]);

  if (!latestResult) {
    return (
      <div className="flex flex-col gap-6">
        <EmptyState
          icon={ClipboardList}
          title="No prediction result to display yet"
          description="Submit all seven parameters on the Predict Performance page—or inspect a saved session from Overview—to review probabilities and recommendations."
          action={
            <Link
              to="/predict"
              className="inline-flex items-center gap-2 rounded bg-royal-blue px-5 py-2.5 text-sm font-medium text-on-royal-blue hover:bg-info"
            >
              Predict Performance
            </Link>
          }
        />
      </div>
    );
  }

  const tierStyle = CATEGORY_STYLES[latestResult.prediction] || CATEGORY_STYLES.Good;
  const inputSummary = latestResult.input_summary || {};
  const recDetails = latestResult.recommendation_details || [];
  const topRecDetails = recDetails.slice(0, 3);
  const extraRecCount = Math.max(0, recDetails.length - 3);
  const visibleRecDetails = showAllRecs ? recDetails : topRecDetails;
  const highlights = latestResult.feature_highlights || [];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title & Action Buttons */}
      <section className="surface-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] leading-7 font-semibold text-ink-primary">
            Your Performance Prediction
          </h2>
          <p className="text-sm text-ink-secondary">
            Evaluated by{' '}
            <strong className="font-medium text-ink-primary">{latestResult.model_name}</strong>{' '}
            (<code className="font-mono text-xs">v{latestResult.model_version}</code>) ·{' '}
            {formatTimestamp(latestResult.predicted_at)}
            {latestResult.session_id ? ` · SES-${latestResult.session_id}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/predict"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 rounded bg-royal-blue text-on-royal-blue text-sm font-medium shadow-sm hover:bg-info transition-colors duration-150"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Predict Again</span>
          </Link>
          <Link
            to="/analytics"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 rounded bg-surface-card text-ink-primary border border-border-subtle text-sm font-medium hover:bg-surface-subtle transition-colors duration-150"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>View Analytics</span>
          </Link>
        </div>
      </section>

      {/* Hero Prediction Summary + Circular Confidence Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article className="lg:col-span-7 surface-card p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                {latestResult.from_history
                  ? `Saved Session Snapshot — SES-${latestResult.session_id}`
                  : `Live Prediction Estimate${latestResult.session_id ? ` — SES-${latestResult.session_id}` : ''}`}
              </span>
              <h3 className="text-[32px] leading-[38px] tracking-[-0.5px] font-bold text-ink-primary">
                {tierStyle.heading}
              </h3>
            </div>
            <CategoryBadge category={latestResult.prediction} size="lg" showIcon />
          </div>

          <p className="text-base leading-6 text-ink-secondary max-w-prose">
            Based on the seven submitted parameters, the trained classification pipeline assigns the
            highest estimated probability to{' '}
            <strong className="font-semibold text-ink-primary">{latestResult.prediction}</strong>.
          </p>

          {/* 4-Tier Performance Category Indicator */}
          <div className="flex flex-col gap-2 pt-4 border-t border-border-subtle">
            <span className="text-xs font-medium text-ink-secondary">
              Performance Category Indicator
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CLASS_ORDER_DESC.map((tier) => {
                const st = CATEGORY_STYLES[tier];
                const isActive = tier === latestResult.prediction;
                return (
                  <div
                    key={tier}
                    className={`px-3 py-2 rounded border flex items-center justify-between text-xs font-medium transition-colors duration-150 ${
                      isActive
                        ? `${st.borderClass} ${st.bgClass} ${st.textClass}`
                        : 'border-border-subtle bg-canvas-bg text-ink-secondary'
                    }`}
                  >
                    <span>{tier === 'Needs Improvement' ? 'Needs Impr.' : tier}</span>
                    <span className={`w-2 h-2 rounded-full ${st.dotClass}`} aria-hidden="true" />
                  </div>
                );
              })}
            </div>
          </div>
        </article>

        <article className="lg:col-span-5 surface-card p-6 flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-ink-primary">Prediction Confidence</h3>
              <p className="text-sm text-ink-secondary">Estimated class probability</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium">
              7 / 7 Inputs
            </span>
          </header>

          <ConfidenceMeter
            confidencePct={latestResult.confidence_pct}
            category={latestResult.prediction}
            label="Confidence"
          />
        </article>
      </section>

      {/* Submitted Parameters Snapshot + Personalized Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article className="lg:col-span-5 surface-card p-6 flex flex-col gap-4">
          <header>
            <h3 className="text-lg font-semibold text-ink-primary">Submitted Parameters</h3>
            <p className="text-sm text-ink-secondary">
              All seven inputs evaluated for this prediction
            </p>
          </header>

          {highlights.length > 0 ? (
            <dl className="divide-y divide-border-subtle">
              {highlights.map((item) => {
                const st = STATUS_BADGE[item.status] || STATUS_BADGE.on_target;
                return (
                  <div key={item.feature} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <dt className="text-sm text-ink-secondary">{item.label}</dt>
                      {item.dataset_mean !== null && item.dataset_mean !== undefined && (
                        <span className="text-[11px] font-mono text-ink-secondary">
                          Dataset mean: {item.dataset_mean}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <dd className="font-mono text-xs font-medium text-ink-primary tabular-nums">
                        {item.value} {item.unit}
                      </dd>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </dl>
          ) : (
            <dl className="divide-y divide-border-subtle">
              {FIELD_DEFINITIONS.map((field) => (
                <div key={field.name} className="py-3 flex items-center justify-between gap-3">
                  <dt className="text-sm text-ink-secondary">{field.label}</dt>
                  <dd className="font-mono text-xs font-medium text-ink-primary tabular-nums">
                    {inputSummary[field.name] ?? '—'} {field.unit}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </article>

        <article className="lg:col-span-7 surface-card p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-ink-primary">
                Personalized AI Recommendations
              </h3>
              <p className="text-sm text-ink-secondary">
                Tailored guidance generated from your actual inputs and predicted tier
              </p>
            </div>
            <span className="w-9 h-9 rounded bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0">
              <Lightbulb className="h-5 w-5" aria-hidden="true" />
            </span>
          </header>

          {recDetails.length > 0 ? (
            <div className="flex flex-col gap-3">
              {visibleRecDetails.map((item, idx) => {
                const st = PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.medium;
                const Icon = st.Icon;
                return (
                  <div
                    key={`${item.feature}-${idx}`}
                    className="p-4 rounded bg-canvas-bg border border-border-subtle flex items-start gap-3.5"
                  >
                    <span
                      className={`w-8 h-8 rounded ${st.iconWrap} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-[15px] font-semibold text-ink-primary">{item.title}</h4>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-ink-secondary">{item.message}</p>
                      <span className="font-mono text-[11px] text-ink-secondary tabular-nums pt-0.5">
                        {item.label}: {item.current_value} · {item.target_hint}
                      </span>
                    </div>
                  </div>
                );
              })}
              {extraRecCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllRecs((prev) => !prev)}
                  className="self-start text-xs font-medium text-royal-blue hover:underline pt-1"
                >
                  {showAllRecs
                    ? 'Show top 3 recommendations only'
                    : `Show ${extraRecCount} more tip${extraRecCount > 1 ? 's' : ''}`}
                </button>
              )}
            </div>
          ) : latestResult.recommendations?.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {latestResult.recommendations.map((text, idx) => (
                <li
                  key={idx}
                  className="p-4 rounded bg-canvas-bg border border-border-subtle flex items-start gap-2.5 text-sm text-ink-primary"
                >
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-royal-blue" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 rounded bg-canvas-bg border border-border-subtle text-sm text-ink-secondary">
              This is a saved session snapshot from history. To generate fresh threshold-based
              recommendations and dataset comparisons, submit the inputs on{' '}
              <Link to="/predict" className="font-medium text-royal-blue hover:underline">
                Predict Performance
              </Link>
              .
            </div>
          )}
        </article>
      </section>

      {/* Class Probabilities + Model Feature Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <article className="surface-card p-6 flex flex-col gap-4">
          <header>
            <h3 className="text-lg font-semibold text-ink-primary">Class Probability Breakdown</h3>
            <p className="text-sm text-ink-secondary">
              Estimated probabilities returned across all four categories (sum ≈ 100%).
            </p>
          </header>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={probabilityData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis type="category" dataKey="shortLabel" width={92} tick={{ fontSize: 12, fill: '#1e293b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Probability']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="probability" radius={[0, 6, 6, 0]}>
                  {probabilityData.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_STYLES[entry.category]?.color || '#2563eb'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="surface-card p-6 flex flex-col gap-4">
          <header>
            <h3 className="text-lg font-semibold text-ink-primary">Model Feature Insights</h3>
            <p className="text-sm text-ink-secondary">
              {featureImportance?.method_label || 'Relative reliance within the trained model'} (association, not causation).
            </p>
          </header>
          {fiData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={fiData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                  <YAxis type="category" dataKey="label" width={136} tick={{ fontSize: 11, fill: '#1e293b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [`${v}%`, 'Normalized weight']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="pct" fill="#7c3aed" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center rounded bg-canvas-bg text-xs text-ink-secondary">
              Feature importance data is currently unavailable.
            </div>
          )}
        </article>
      </section>

      <DisclaimerBanner
        title="Important Note"
        message={`${latestResult.confidence_note} ${latestResult.disclaimer}`}
        compact
      />
    </div>
  );
}
