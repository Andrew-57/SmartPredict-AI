import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Database,
  Scale,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { smartPredictApi } from '../services/api';
import { FIELD_DEFINITIONS } from '../utils/constants';
import { formatPercent } from '../utils/validation';

const SIMPLE_STEPS = [
  {
    num: '01',
    title: 'Enter 7 Details',
    desc: 'Share your study time, attendance, recent score, assignments, sleep, and participation.',
    icon: Database,
    wrap: 'bg-primary-soft text-on-primary-soft',
  },
  {
    num: '02',
    title: 'Pattern Check',
    desc: 'Our backend validates your numbers and compares them with patterns learned from sample data.',
    icon: BrainCircuit,
    wrap: 'bg-secondary-soft text-on-secondary-soft',
  },
  {
    num: '03',
    title: 'See Your Estimate',
    desc: 'View one of four categories along with how strongly the model favors that result.',
    icon: ClipboardCheck,
    wrap: 'bg-primary-soft text-on-primary-soft',
  },
  {
    num: '04',
    title: 'Get Clear Tips',
    desc: 'Follow practical, encouraging suggestions tailored directly to your weakest areas.',
    icon: Sparkles,
    wrap: 'bg-success-soft text-on-success-soft',
  },
];

export default function AboutPage() {
  const [analytics, setAnalytics] = useState(null);
  const [showTechnical, setShowTechnical] = useState(false);

  useEffect(() => {
    let active = true;
    smartPredictApi
      .getAnalytics()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch(() => {
        if (active) setAnalytics(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const dtMetrics = analytics?.model_evaluation?.models?.decision_tree;
  const lrMetrics = analytics?.model_evaluation?.models?.logistic_regression;
  const selectedName = analytics?.model_evaluation?.selected_model_name || 'Logistic Regression';

  return (
    <div className="flex flex-col gap-6">
      {/* Simple Student-Friendly Overview */}
      <section className="surface-card p-6 flex flex-col gap-3">
        <span className="self-start inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>How SmartPredict AI Works</span>
        </span>
        <h2 className="text-[22px] leading-7 font-semibold text-ink-primary">
          Simple Support for Smarter Study Habits
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-ink-secondary max-w-3xl">
          SmartPredict AI helps college students reflect on seven everyday study and lifestyle
          habits. It gives you an encouraging estimate of where you might stand—and highlights
          simple steps that can help you stay on track.
        </p>
      </section>

      {/* 4 Simple Steps */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {SIMPLE_STEPS.map(({ num, title, desc, icon: Icon, wrap }) => (
          <article key={num} className="surface-card h-full p-5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className={`w-9 h-9 rounded ${wrap} flex items-center justify-center`}>
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="font-mono text-xs text-ink-secondary">{num}</span>
            </div>
            <h3 className="text-[15px] font-semibold text-ink-primary">{title}</h3>
            <p className="text-xs leading-relaxed text-ink-secondary">{desc}</p>
          </article>
        ))}
      </section>

      {/* 7 Parameters Reference Table */}
      <section className="surface-card overflow-hidden">
        <div className="p-6 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-ink-primary">The Seven Inputs Explained</h2>
          <p className="text-sm text-ink-secondary">
            Every prediction uses these exact seven values—no names, emails, or student IDs.
          </p>
        </div>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[560px] text-left border-collapse">
            <thead className="bg-canvas-bg border-b border-border-subtle">
              <tr>
                <th className="px-6 py-3 text-xs font-medium text-ink-secondary">Parameter</th>
                <th className="px-6 py-3 text-xs font-medium text-ink-secondary">Section</th>
                <th className="px-6 py-3 text-xs font-medium text-ink-secondary">Range</th>
                <th className="px-6 py-3 text-xs font-medium text-ink-secondary">What it means</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {FIELD_DEFINITIONS.map((field) => (
                <tr key={field.name}>
                  <td className="px-6 py-3 text-sm font-medium text-ink-primary">{field.label}</td>
                  <td className="px-6 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        field.group === 'Academic'
                          ? 'bg-primary-soft text-on-primary-soft'
                          : 'bg-secondary-soft text-on-secondary-soft'
                      }`}
                    >
                      {field.group}
                    </span>
                  </td>
                  <td className="px-6 py-3 font-mono text-xs text-ink-primary tabular-nums">
                    {field.min}–{field.max}
                  </td>
                  <td className="px-6 py-3 text-sm text-ink-secondary">{field.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Expandable Technical Details Section */}
      <section className="surface-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTechnical((prev) => !prev)}
          aria-expanded={showTechnical}
          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-canvas-bg transition-colors duration-150"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded bg-secondary-soft text-on-secondary-soft flex items-center justify-center shrink-0">
              <Wrench className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-ink-primary">
                Technical ML Details (For Evaluators &amp; Developers)
              </h3>
              <p className="text-xs text-ink-secondary">
                Decision Tree vs Logistic Regression, preprocessing, cross-validation, metrics &amp; limitations.
              </p>
            </div>
          </div>
          {showTechnical ? (
            <ChevronUp className="h-5 w-5 text-ink-secondary shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-ink-secondary shrink-0" aria-hidden="true" />
          )}
        </button>

        {showTechnical && (
          <div className="p-6 pt-4 border-t border-border-subtle flex flex-col gap-5 text-sm text-ink-secondary">
            <div className="p-4 rounded bg-primary-soft text-on-primary-soft flex items-start gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                <strong>Currently Selected &amp; Deployed Model: {selectedName}.</strong> It was
                selected automatically because it achieved the higher 5-fold cross-validated macro
                F1 score on the training split.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded bg-canvas-bg border border-border-subtle p-4 space-y-2">
                <h4 className="text-[15px] font-semibold text-ink-primary">
                  Logistic Regression {selectedName === 'Logistic Regression' ? '(Deployed)' : ''}
                </h4>
                <p className="text-xs leading-relaxed">
                  Paired with <code className="font-mono">StandardScaler</code> inside a scikit-learn{' '}
                  <code className="font-mono">Pipeline</code> to output smooth multi-class
                  probabilities (<code className="font-mono">predict_proba</code>) without leakage.
                </p>
                {lrMetrics && (
                  <p className="font-mono text-xs text-ink-primary">
                    CV F1: {formatPercent(lrMetrics.cv_f1_macro_mean)} · Test Acc:{' '}
                    {formatPercent(lrMetrics.test_accuracy)} · Test F1:{' '}
                    {formatPercent(lrMetrics.test_f1_macro)}
                  </p>
                )}
              </div>

              <div className="rounded bg-canvas-bg border border-border-subtle p-4 space-y-2">
                <h4 className="text-[15px] font-semibold text-ink-primary">
                  Decision Tree Classifier {selectedName === 'Decision Tree Classifier' ? '(Deployed)' : ''}
                </h4>
                <p className="text-xs leading-relaxed">
                  Splits data using entropy/Gini rules with cross-validated{' '}
                  <code className="font-mono">max_depth</code> and{' '}
                  <code className="font-mono">min_samples_leaf</code> regularization.
                </p>
                {dtMetrics && (
                  <p className="font-mono text-xs text-ink-primary">
                    CV F1: {formatPercent(dtMetrics.cv_f1_macro_mean)} · Test Acc:{' '}
                    {formatPercent(dtMetrics.test_accuracy)} · Test F1:{' '}
                    {formatPercent(dtMetrics.test_f1_macro)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded bg-canvas-bg border border-border-subtle p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-ink-primary">
                  Data Preprocessing &amp; Cross-Validation
                </h4>
                <p className="text-xs leading-relaxed">
                  Validates all columns, drops missing/invalid/out-of-range rows and duplicates,
                  splits 80/20 stratified (<code className="font-mono">seed=42</code>), and runs
                  5-fold stratified CV inside the training split only before a single holdout test
                  evaluation.
                </p>
              </div>
              <div className="rounded bg-canvas-bg border border-border-subtle p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-ink-primary">Model Limitations</h4>
                <p className="text-xs leading-relaxed">
                  Trained on 2,400 synthetic records. Evaluation metrics reflect simulated data—not
                  real-world student outcomes. Unmeasured factors (course rigor, health, teaching)
                  are outside the model scope.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Friendly Disclaimer & Action */}
      <section className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded bg-warning-soft text-on-warning-soft flex items-center justify-center shrink-0">
            <Scale className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <p className="text-sm text-ink-secondary leading-relaxed max-w-2xl">
            <strong className="font-semibold text-ink-primary">Friendly reminder:</strong>{' '}
            SmartPredict AI is an educational tool using sample data. Predictions are estimates—not
            official grades or academic evaluations.
          </p>
        </div>
        <Link
          to="/predict"
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-10 rounded bg-royal-blue text-on-royal-blue text-sm font-medium shadow-sm hover:bg-info transition-colors duration-150 shrink-0"
        >
          Try Predictor
        </Link>
      </section>
    </div>
  );
}
