import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import CategoryBadge from '../components/CategoryBadge';
import ConfusionMatrix from '../components/ConfusionMatrix';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { ErrorState, LoadingState } from '../components/StatePanels';
import { extractApiError, smartPredictApi } from '../services/api';
import { CATEGORY_STYLES, CLASS_ORDER, CLASS_ORDER_DESC } from '../utils/constants';
import { formatPercent } from '../utils/validation';

const ACADEMIC_SET = new Set([
  'study_hours',
  'attendance_pct',
  'previous_score',
  'assignment_completion',
  'previous_performance',
]);

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [featureImportance, setFeatureImportance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studyMode, setStudyMode] = useState('trend');
  const [showTechnical, setShowTechnical] = useState(false);
  const [selectedMatrixKey, setSelectedMatrixKey] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsData, fiData] = await Promise.all([
        smartPredictApi.getAnalytics(),
        smartPredictApi.getFeatureImportance().catch(() => null),
      ]);
      setAnalytics(analyticsData);
      setFeatureImportance(fiData);
      setSelectedMatrixKey(
        analyticsData?.model_evaluation?.selected_model_key || 'logistic_regression'
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const scatterByCategory = useMemo(() => {
    const sample = analytics?.scatter_sample || [];
    const grouped = Object.fromEntries(CLASS_ORDER.map((c) => [c, []]));
    for (const row of sample) {
      if (grouped[row.category]) grouped[row.category].push(row);
    }
    return grouped;
  }, [analytics]);

  const categoryAverages = useMemo(() => {
    const map = Object.fromEntries(
      (analytics?.category_averages || []).map((row) => [row.category, row])
    );
    return CLASS_ORDER_DESC.map((label) => map[label]).filter(Boolean);
  }, [analytics]);

  const modelList = useMemo(() => {
    const models = analytics?.model_evaluation?.models;
    return models ? Object.values(models) : [];
  }, [analytics]);

  const activeMatrixModel = useMemo(() => {
    const models = analytics?.model_evaluation?.models;
    if (!models) return null;
    return models[selectedMatrixKey] || analytics?.model_evaluation?.selected_metrics || null;
  }, [analytics, selectedMatrixKey]);

  const factorWeights = useMemo(() => {
    if (!featureImportance?.features) return [];
    return featureImportance.features.map((f) => ({
      ...f,
      pct: Math.round(f.importance * 1000) / 10,
      isAcademic: ACADEMIC_SET.has(f.feature),
    }));
  }, [featureImportance]);

  if (loading) {
    return <LoadingState message="Loading sample study trends…" />;
  }

  if (error) {
    return (
      <ErrorState title="Could not load analytics" message={error} onRetry={loadAnalytics} />
    );
  }

  const quality = analytics?.dataset_quality;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title */}
      <section className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] leading-7 font-semibold text-ink-primary">
            Study Patterns &amp; Sample Trends
          </h2>
          <p className="text-sm text-ink-secondary">
            Explore how study hours, attendance, and prior scores relate in our illustrative sample dataset.
          </p>
        </div>
        <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium shrink-0">
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sample Data ({analytics?.total_records?.toLocaleString()} simulated rows)</span>
        </span>
      </section>

      {/* Primary Chart 1 & 2: Study Hours vs Performance & Attendance vs Performance */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <article className="surface-card p-6 flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-ink-primary">Study Hours vs Performance</h3>
              <p className="text-sm text-ink-secondary">
                {studyMode === 'trend'
                  ? 'Average score across daily study-hour bands.'
                  : studyMode === 'bands'
                  ? 'Category counts across daily study-hour bands.'
                  : 'Sample points comparing study hours and previous scores.'}
              </p>
            </div>
            <div className="inline-flex rounded border border-border-subtle bg-canvas-bg p-0.5 text-xs font-medium">
              {[
                ['trend', 'Trend'],
                ['bands', 'Bands'],
                ['scatter', 'Scatter'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStudyMode(id)}
                  className={`rounded px-2.5 py-1 transition-colors duration-150 ${
                    studyMode === id
                      ? 'bg-surface-card text-ink-primary shadow-sm'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {studyMode === 'trend' ? (
                <AreaChart
                  data={analytics.study_hours_vs_performance}
                  margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [`${v} pts`, 'Avg. Score']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avg_previous_score"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fill="#eef0ff"
                    dot={{ r: 4.5, fill: '#ffffff', stroke: '#2563eb', strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : studyMode === 'bands' ? (
                <BarChart
                  data={analytics.study_hours_vs_performance}
                  margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {CLASS_ORDER.map((cat) => (
                    <Bar key={cat} dataKey={cat} stackId="s" fill={CATEGORY_STYLES[cat].color} />
                  ))}
                </BarChart>
              ) : (
                <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" />
                  <XAxis type="number" dataKey="study_hours" name="Study Hours" unit="h" domain={[0, 12]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis type="number" dataKey="previous_score" name="Prev. Score" unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <ZAxis range={[36, 36]} />
                  <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {CLASS_ORDER.map((cat) =>
                    scatterByCategory[cat]?.length > 0 ? (
                      <Scatter
                        key={cat}
                        name={cat}
                        data={scatterByCategory[cat]}
                        fill={CATEGORY_STYLES[cat].color}
                        fillOpacity={0.78}
                      />
                    ) : null
                  )}
                </ScatterChart>
              )}
            </ResponsiveContainer>
          </div>
        </article>

        <article className="surface-card p-6 flex flex-col justify-between gap-4">
          <header>
            <h3 className="text-lg font-semibold text-ink-primary">Attendance vs Performance</h3>
            <p className="text-sm text-ink-secondary">
              Average score across attendance brackets (0–100%).
            </p>
          </header>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.attendance_vs_performance}
                margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v} pts`, 'Avg. Score']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="avg_previous_score"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="#f7edff"
                  dot={{ r: 4.5, fill: '#ffffff', stroke: '#7c3aed', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* Primary Chart 3: Score Distribution */}
      <section className="surface-card p-6 flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-ink-primary">Score Distribution</h3>
            <p className="text-sm text-ink-secondary">
              Spread of previous exam scores in the synthetic sample dataset (0–100).
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-ink-secondary font-mono text-xs font-medium">
            Mean: {analytics.overview?.avg_previous_score} / 100
          </span>
        </header>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.previous_score_distribution}
              margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(v, _n, props) => [`${v} sample rows (${props.payload.percentage}%)`, 'Count']}
                contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
              />
              <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                {analytics.previous_score_distribution.map((_e, idx) => (
                  <Cell key={idx} fill={idx % 2 === 0 ? '#2563eb' : '#7c3aed'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Expandable Technical Model Details */}
      <section className="surface-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTechnical((prev) => !prev)}
          aria-expanded={showTechnical}
          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-canvas-bg transition-colors duration-150"
        >
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              Technical Model Metrics &amp; Feature Analysis
            </h3>
            <p className="text-xs text-ink-secondary">
              Model comparison, feature weights, confusion matrix, category averages, and data audit.
            </p>
          </div>
          {showTechnical ? (
            <ChevronUp className="h-5 w-5 text-ink-secondary shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-ink-secondary shrink-0" aria-hidden="true" />
          )}
        </button>

        {showTechnical && (
          <div className="p-6 pt-2 border-t border-border-subtle flex flex-col gap-6">
            {/* Model Comparison Table */}
            <div className="overflow-x-auto">
              <h4 className="text-sm font-semibold text-ink-primary mb-2">
                Model Evaluation Comparison (Simulated Holdout Split: {analytics.model_evaluation?.test_samples} rows)
              </h4>
              <table className="w-full min-w-[580px] text-left border-collapse text-sm">
                <thead className="bg-canvas-bg border-b border-border-subtle">
                  <tr>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">Model</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">CV Macro F1</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">Test Acc.</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">Precision</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">Recall</th>
                    <th className="px-4 py-2.5 text-xs font-medium text-ink-secondary">Test F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {modelList.map((m) => {
                    const isSelected = m.key === analytics.model_evaluation?.selected_model_key;
                    return (
                      <tr key={m.key} className={isSelected ? 'bg-primary-soft/45' : ''}>
                        <td className="px-4 py-2.5 font-medium text-ink-primary">
                          {m.name}
                          {isSelected && (
                            <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-medium text-on-primary-soft">
                              Deployed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums">
                          {formatPercent(m.cv_f1_macro_mean)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-medium tabular-nums">
                          {formatPercent(m.test_accuracy)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums">
                          {formatPercent(m.test_precision_macro)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums">
                          {formatPercent(m.test_recall_macro)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-medium tabular-nums">
                          {formatPercent(m.test_f1_macro)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Feature Weights + Category Averages */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="flex flex-col gap-3">
                <h4 className="text-sm font-semibold text-ink-primary">
                  Feature Weights (Association, Not Causation)
                </h4>
                {factorWeights.map((f) => (
                  <div key={f.feature} className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ink-primary">{f.label}</span>
                      <span className="font-mono text-ink-secondary tabular-nums">{f.pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          f.isAcademic ? 'bg-royal-blue' : 'bg-purple-accent'
                        }`}
                        style={{ width: `${Math.min(100, f.pct * 2.5)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto">
                <h4 className="text-sm font-semibold text-ink-primary mb-2">
                  Category Averages (Synthetic Sample)
                </h4>
                <table className="w-full min-w-[360px] text-left border-collapse text-xs">
                  <thead className="bg-canvas-bg border-b border-border-subtle">
                    <tr>
                      <th className="px-3 py-2 font-medium text-ink-secondary">Category</th>
                      <th className="px-3 py-2 font-medium text-ink-secondary">Study</th>
                      <th className="px-3 py-2 font-medium text-ink-secondary">Attendance</th>
                      <th className="px-3 py-2 font-medium text-ink-secondary">Sleep</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {categoryAverages.map((row) => (
                      <tr key={row.category}>
                        <td className="px-3 py-2">
                          <CategoryBadge category={row.category} size="sm" />
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums">{row.study_hours}h</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{row.attendance_pct}%</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{row.sleep_hours}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Confusion Matrix */}
            {activeMatrixModel && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-ink-primary">Confusion Matrix</h4>
                  <div className="inline-flex rounded border border-border-subtle bg-canvas-bg p-0.5 text-xs font-medium">
                    {modelList.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setSelectedMatrixKey(m.key)}
                        className={`rounded px-2.5 py-1 transition-colors duration-150 ${
                          selectedMatrixKey === m.key
                            ? 'bg-surface-card text-ink-primary shadow-sm'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
                <ConfusionMatrix
                  confusionMatrix={activeMatrixModel.confusion_matrix}
                  modelName={activeMatrixModel.name}
                />
              </div>
            )}

            {/* Dataset Validation Audit */}
            {quality && (
              <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                {[
                  ['Raw Rows', quality.raw_rows],
                  ['Clean Rows', quality.clean_rows],
                  ['Missing Dropped', quality.rows_dropped_missing],
                  ['Invalid Types', quality.rows_dropped_invalid_type],
                  ['Out of Range', quality.rows_dropped_invalid_range],
                  ['Duplicates', quality.duplicates_removed],
                ].map(([label, val]) => (
                  <div key={label} className="rounded bg-canvas-bg border border-border-subtle px-3 py-2">
                    <dt className="text-ink-secondary">{label}</dt>
                    <dd className="font-mono text-sm font-semibold text-ink-primary tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </section>

      <DisclaimerBanner compact tone="warning" title="Sample Data Notice" />
    </div>
  );
}
