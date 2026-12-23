import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Play,
  Search,
  SearchX,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import CategoryBadge from '../components/CategoryBadge';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { EmptyState, ErrorState, LoadingState } from '../components/StatePanels';
import { usePredictionSession } from '../hooks/usePredictionSession';
import { extractApiError, smartPredictApi } from '../services/api';
import { CATEGORY_STYLES } from '../utils/constants';
import { formatTimestamp } from '../utils/validation';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { latestResult, setLatestResult } = usePredictionSession();

  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [mutating, setMutating] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsData, historyData] = await Promise.all([
        smartPredictApi.getAnalytics(),
        smartPredictApi.getHistory(25),
      ]);
      setAnalytics(analyticsData);
      setHistory(historyData);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDeleteRow = async (recordId) => {
    setMutating(true);
    try {
      await smartPredictApi.deleteHistoryItem(recordId);
      const updated = await smartPredictApi.getHistory(25);
      setHistory(updated);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setMutating(false);
    }
  };

  const handleClearAll = async () => {
    setMutating(true);
    try {
      await smartPredictApi.clearHistory();
      const updated = await smartPredictApi.getHistory(25);
      setHistory(updated);
      setConfirmClear(false);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setMutating(false);
    }
  };

  const handleInspectSession = (record) => {
    setLatestResult({
      prediction: record.prediction,
      confidence: record.confidence,
      confidence_pct: record.confidence_pct,
      class_probabilities: record.class_probabilities,
      recommendations: [],
      recommendation_details: [],
      input_summary: record.inputs,
      feature_highlights: [],
      model_name: record.model_name,
      model_version: record.model_version,
      session_id: record.id,
      predicted_at: record.created_at,
      from_history: true,
      confidence_note:
        'Confidence shows how strongly the model leans toward this category for your inputs. It is not guaranteed academic accuracy.',
      disclaimer:
        analytics?.disclaimer ||
        'Predictions are estimates based on synthetic sample data, not official academic evaluations.',
    });
    navigate('/results');
  };

  // Prefer the in-session full prediction; otherwise fall back to the latest real saved record.
  const activeSnapshot = latestResult || (history?.records?.[0]
    ? {
        prediction: history.records[0].prediction,
        confidence_pct: history.records[0].confidence_pct,
        predicted_at: history.records[0].created_at,
        input_summary: history.records[0].inputs,
        recommendation_details: [],
        from_history: true,
      }
    : null);

  const topRecommendations = (latestResult?.recommendation_details || []).slice(0, 3);
  const improvementAreas = useMemo(() => {
    const highlights = latestResult?.feature_highlights || [];
    return highlights.filter((h) => h.status !== 'strong').slice(0, 3);
  }, [latestResult]);

  const filteredRecords = useMemo(() => {
    const records = history?.records || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter((rec) => rec.prediction.toLowerCase().includes(q));
  }, [history, searchQuery]);

  if (loading) {
    return <LoadingState message="Loading your dashboard…" />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <ErrorState title="Could not load dashboard" message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  const tierStyle = activeSnapshot ? CATEGORY_STYLES[activeSnapshot.prediction] : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Personal Welcome Strip */}
      <section className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] leading-7 font-semibold text-ink-primary">
            Your Study Snapshot
          </h2>
          <p className="text-sm text-ink-secondary">
            Check your latest estimate, focus areas, and personalized tips—or run a fresh check anytime.
          </p>
        </div>
        <Link
          to="/predict"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-11 rounded bg-royal-blue text-on-royal-blue text-sm font-semibold shadow-sm hover:bg-info transition-colors duration-150 shrink-0"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>New Prediction</span>
        </Link>
      </section>

      {/* Personal Latest Prediction + Improvement Focus */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article className="lg:col-span-7 surface-card p-6 flex flex-col justify-between gap-5">
          {activeSnapshot ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-ink-secondary">
                    Latest Prediction · {formatTimestamp(activeSnapshot.predicted_at)}
                  </span>
                  <h3 className="text-[28px] leading-[34px] font-bold text-ink-primary">
                    {tierStyle?.heading || activeSnapshot.prediction}
                  </h3>
                </div>
                <CategoryBadge category={activeSnapshot.prediction} size="lg" showIcon />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded bg-canvas-bg border border-border-subtle">
                  <span className="text-xs text-ink-secondary">Model Confidence</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-purple-accent tabular-nums">
                    {activeSnapshot.confidence_pct.toFixed(1)}%
                  </p>
                </div>
                <div className="p-3.5 rounded bg-canvas-bg border border-border-subtle">
                  <span className="text-xs text-ink-secondary">Study Hours</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-ink-primary tabular-nums">
                    {activeSnapshot.input_summary?.study_hours ?? '—'} hrs
                  </p>
                </div>
                <div className="p-3.5 rounded bg-canvas-bg border border-border-subtle col-span-2 sm:col-span-1">
                  <span className="text-xs text-ink-secondary">Attendance</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-ink-primary tabular-nums">
                    {activeSnapshot.input_summary?.attendance_pct ?? '—'}%
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-subtle">
                <p className="text-xs text-ink-secondary">
                  Confidence is an estimate based on your inputs, not a guaranteed grade.
                </p>
                <Link
                  to="/results"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-royal-blue hover:underline"
                >
                  <span>View full breakdown</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No predictions yet"
              description="Enter your seven study and lifestyle details to get your first performance estimate and personalized tips."
              action={
                <Link
                  to="/predict"
                  className="inline-flex items-center gap-2 rounded bg-royal-blue px-5 py-2.5 text-sm font-medium text-on-royal-blue hover:bg-info"
                >
                  Check My Performance
                </Link>
              }
            />
          )}
        </article>

        {/* Improvement Areas & Personalized Recommendations */}
        <article className="lg:col-span-5 surface-card p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-royal-blue" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-ink-primary">Top Recommendations</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium">
              Personal
            </span>
          </header>

          {topRecommendations.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {topRecommendations.map((item, idx) => (
                <div
                  key={`${item.feature}-${idx}`}
                  className="p-3.5 rounded bg-canvas-bg border border-border-subtle flex items-start gap-2.5"
                >
                  <CheckCircle2
                    className="h-4 w-4 mt-0.5 shrink-0 text-royal-blue"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-primary">{item.title}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary line-clamp-2">{item.message}</p>
                  </div>
                </div>
              ))}
              {improvementAreas.length > 0 && (
                <p className="text-xs text-ink-secondary pt-1">
                  Focus areas:{' '}
                  <strong className="font-medium text-ink-primary">
                    {improvementAreas.map((a) => a.label).join(', ')}
                  </strong>
                </p>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center rounded bg-canvas-bg border border-border-subtle p-5 text-center gap-2">
              <p className="text-sm font-medium text-ink-primary">
                Personalized tips appear after a check
              </p>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Complete the 7-parameter form to get focused study, sleep, and attendance guidance.
              </p>
            </div>
          )}
        </article>
      </section>

      {/* Recent Personal Prediction History */}
      <section className="surface-card overflow-hidden flex flex-col">
        <div className="p-6 border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink-primary">Recent Prediction History</h2>
            <p className="text-sm text-ink-secondary">
              Your recent anonymous checks saved on this device ({history?.total_sessions ?? 0} total).
            </p>
          </div>
          {history && history.total_sessions > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-52">
                <Search
                  className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by category…"
                  aria-label="Filter prediction history by category"
                  className="w-full rounded border border-border-muted bg-surface-card pl-9 pr-3 py-1.5 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-royal-blue focus:ring-2 focus:ring-primary-soft focus:outline-none"
                />
              </div>
              {confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={handleClearAll}
                    className="rounded bg-danger px-3 py-1.5 text-xs font-medium text-on-danger hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded border border-border-subtle bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-subtle"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-danger-soft hover:text-on-danger-soft"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear All
                </button>
              )}
            </div>
          )}
        </div>

        {!history || history.records.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Activity}
              title="No saved history yet"
              description="Once you run a prediction, it will show up here so you can compare your progress over time."
            />
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={SearchX}
              title="No matching entries"
              description="Try clearing the category filter to view all your saved checks."
            />
          </div>
        ) : (
          <>
            {/* Mobile-friendly cards (< sm) */}
            <div className="sm:hidden divide-y divide-border-subtle">
              {filteredRecords.map((rec) => (
                <div key={rec.id} className="p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={rec.prediction} size="sm" />
                    <span className="font-mono text-xs font-medium text-purple-accent tabular-nums">
                      {rec.confidence_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                    <span>{formatTimestamp(rec.created_at)}</span>
                    <span className="tabular-nums text-ink-primary">{rec.inputs.study_hours} hrs study</span>
                    <span className="tabular-nums text-ink-primary">{rec.inputs.attendance_pct}% att.</span>
                  </div>
                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleInspectSession(rec)}
                      className="text-xs font-medium text-royal-blue hover:underline"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => handleDeleteRow(rec.id)}
                      aria-label={`Delete prediction from ${formatTimestamp(rec.created_at)}`}
                      className="rounded p-1.5 text-ink-secondary hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & tablet table (>= sm) */}
            <div className="hidden sm:block w-full overflow-x-auto">
              <table className="w-full min-w-[600px] text-left border-collapse">
                <thead className="bg-canvas-bg border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-xs font-medium text-ink-secondary">
                      Date
                    </th>
                    <th scope="col" className="px-6 py-3 text-xs font-medium text-ink-secondary">
                      Result
                    </th>
                    <th scope="col" className="px-6 py-3 text-xs font-medium text-ink-secondary">
                      Confidence
                    </th>
                    <th scope="col" className="px-6 py-3 text-xs font-medium text-ink-secondary">
                      Study Hrs
                    </th>
                    <th scope="col" className="px-6 py-3 text-xs font-medium text-ink-secondary">
                      Attendance
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-ink-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-canvas-bg transition-colors duration-150">
                      <td className="px-6 py-3.5 text-xs text-ink-secondary">
                        {formatTimestamp(rec.created_at)}
                      </td>
                      <td className="px-6 py-3.5">
                        <CategoryBadge category={rec.prediction} size="sm" />
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-purple-accent tabular-nums">
                        {rec.confidence_pct.toFixed(1)}%
                      </td>
                      <td className="px-6 py-3.5 text-sm text-ink-primary tabular-nums">
                        {rec.inputs.study_hours} hrs
                      </td>
                      <td className="px-6 py-3.5 text-sm text-ink-primary tabular-nums">
                        {rec.inputs.attendance_pct}%
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleInspectSession(rec)}
                            className="text-xs font-medium text-royal-blue hover:underline"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => handleDeleteRow(rec.id)}
                            aria-label={`Delete prediction from ${formatTimestamp(rec.created_at)}`}
                            className="rounded p-1 text-ink-secondary hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Secondary Context: Sample Study Trend */}
      {analytics?.study_hours_vs_performance && (
        <section className="surface-card p-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink-primary">
                Sample Trend: Study Hours vs Scores
              </h2>
              <p className="text-xs text-ink-secondary">
                Illustrative pattern from our synthetic dataset ({analytics.total_records.toLocaleString()} sample records).
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-subtle text-ink-secondary text-xs font-medium">
              <FlaskConical className="h-3 w-3" aria-hidden="true" />
              Sample Data
            </span>
          </div>
          <div className="w-full h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.study_hours_vs_performance}
                margin={{ top: 6, right: 12, left: -16, bottom: 2 }}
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
                  strokeWidth={2}
                  fill="#eef0ff"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <DisclaimerBanner compact />
    </div>
  );
}
