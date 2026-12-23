import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { usePredictionSession } from '../hooks/usePredictionSession';
import { smartPredictApi } from '../services/api';
import { formatPercent } from '../utils/validation';

const FEATURES = [
  {
    icon: BrainCircuit,
    iconBg: 'bg-primary-soft text-on-primary-soft',
    title: 'AI Prediction',
    description:
      'Evaluates study hours, attendance, prior scores, assignments, sleep, and participation in one unified scikit-learn pipeline.',
  },
  {
    icon: BarChart3,
    iconBg: 'bg-primary-soft text-on-primary-soft',
    title: 'Performance Analytics',
    description:
      'Visualizes feature weights, study-hour trends, attendance correlations, and holdout confusion matrices interactively.',
  },
  {
    icon: Lightbulb,
    iconBg: 'bg-secondary-soft text-on-secondary-soft',
    title: 'Personalized Recommendations',
    description:
      'Surfaces tailored study, sleep, and attendance suggestions dynamically adapted to your specific parameter values.',
  },
  {
    icon: Zap,
    iconBg: 'bg-success-soft text-on-success-soft',
    title: 'Instant Results',
    description:
      'Delivers validated four-class predictions paired with transparent predict_proba confidence percentages.',
  },
];

const HOW_IT_WORKS = [
  {
    icon: SlidersHorizontal,
    iconBg: 'bg-primary-soft text-on-primary-soft',
    title: '1. Enter 7 Parameters',
    description:
      'Input study hours, attendance, previous score, assignments, sleep, participation, and prior performance.',
  },
  {
    icon: BrainCircuit,
    iconBg: 'bg-primary-soft text-on-primary-soft',
    title: '2. AI Pattern Analysis',
    description:
      'FastAPI validates each value with Pydantic and runs the trained scikit-learn classification pipeline.',
  },
  {
    icon: CheckCircle2,
    iconBg: 'bg-secondary-soft text-on-secondary-soft',
    title: '3. Category & Confidence',
    description:
      'Receive an estimated performance tier alongside calibrated class probability percentages.',
  },
  {
    icon: TrendingUp,
    iconBg: 'bg-success-soft text-on-success-soft',
    title: '4. Actionable Next Steps',
    description:
      'Follow personalized recommendations and explore dataset analytics to guide study planning.',
  },
];

const CATEGORIES = [
  {
    label: 'Excellent',
    badgeClass: 'bg-success-soft text-on-success-soft',
    description:
      'Strong study consistency, high attendance, and balanced sleep supporting top-tier mastery.',
  },
  {
    label: 'Good',
    badgeClass: 'bg-primary-soft text-on-primary-soft',
    description:
      'Solid academic momentum with one or two habits ready for targeted optimization.',
  },
  {
    label: 'Average',
    badgeClass: 'bg-warning-soft text-on-warning-soft',
    description:
      'Moderate baseline performance; increasing assignment completion and review hours helps.',
  },
  {
    label: 'Needs Improvement',
    badgeClass: 'bg-danger-soft text-on-danger-soft',
    description:
      'Early-warning indicator recommending advisor check-ins, tutoring, and structured study blocks.',
  },
];

export default function HomePage() {
  const { health } = usePredictionSession();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      smartPredictApi.getModelInfo().catch(() => null),
      smartPredictApi.getAnalytics().catch(() => null),
    ]).then(([modelInfo, analytics]) => {
      if (active) setSummary({ modelInfo, analytics });
    });
    return () => {
      active = false;
    };
  }, []);

  const modelInfo = summary?.modelInfo;
  const analytics = summary?.analytics;
  const selectedMetrics = analytics?.model_evaluation?.selected_metrics;
  const avgAttendance = analytics?.overview?.avg_attendance_pct;
  const avgAssignment = analytics?.overview?.avg_assignment_completion;

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-ink-primary">
      {/* Public Top Site Navigation */}
      <header id="top" className="sticky top-0 z-30 bg-surface-card border-b border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue"
          >
            <div className="w-9 h-9 rounded bg-royal-blue text-on-royal-blue flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold leading-none text-ink-primary">
                SmartPredict AI
              </span>
              <span className="mt-1 text-xs font-medium text-ink-secondary">
                Performance Predictor
              </span>
            </div>
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6">
            <a
              href="#top"
              className="text-sm font-medium text-ink-primary hover:text-royal-blue transition-colors duration-150"
            >
              Home
            </a>
            <a
              href="#features"
              className="text-sm font-medium text-ink-secondary hover:text-royal-blue transition-colors duration-150"
            >
              Features
            </a>
            <Link
              to="/dashboard"
              className="text-sm font-medium text-ink-secondary hover:text-royal-blue transition-colors duration-150"
            >
              Overview
            </Link>
            <Link
              to="/about"
              className="text-sm font-medium text-ink-secondary hover:text-royal-blue transition-colors duration-150"
            >
              About
            </Link>
          </nav>

          <Link
            to="/predict"
            className="inline-flex items-center justify-center px-4 py-2 min-h-10 rounded bg-royal-blue text-on-royal-blue text-sm font-medium shadow-sm hover:bg-info transition-colors duration-150"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft text-xs font-medium">
                <BrainCircuit className="h-3.5 w-3.5" aria-hidden="true" />
                <span>AI-Powered Student Performance Predictor</span>
              </div>

              <h1 className="text-[32px] leading-[38px] tracking-[-0.5px] lg:text-[44px] lg:leading-[52px] lg:tracking-[-0.75px] font-bold text-ink-primary">
                Understand Your Performance. Improve Your Future.
              </h1>

              <p className="text-base leading-6 text-ink-secondary max-w-prose">
                Enter seven simple details about your study routine, attendance, sleep, and recent
                scores to see an estimated performance category and practical tips to improve.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/predict"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-12 rounded bg-royal-blue text-on-royal-blue text-base font-semibold shadow-sm hover:bg-info transition-colors duration-150"
                >
                  <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
                  <span>Check My Performance</span>
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-12 rounded bg-surface-card text-ink-primary border border-border-subtle text-sm font-medium shadow-sm hover:bg-surface-subtle transition-colors duration-150"
                >
                  <span>See How It Works</span>
                </a>
              </div>

              <div className="flex items-start gap-2 pt-1 text-sm text-ink-secondary">
                <ShieldCheck className="h-4.5 w-4.5 mt-0.5 shrink-0 text-ink-secondary" aria-hidden="true" />
                <span>
                  Trained on a documented synthetic dataset. Predictions are estimates only, not
                  official academic evaluations.
                </span>
              </div>
            </div>

            {/* Live Model Snapshot Card (real backend data only) */}
            <div className="lg:col-span-6">
              <article className="surface-card p-6 flex flex-col gap-6">
                <header className="flex items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-ink-secondary">
                      Live Backend Snapshot
                    </span>
                    <h2 className="text-lg font-semibold text-ink-primary">
                      {modelInfo?.model_name || (health.online ? 'Model Ready' : 'SmartPredict Pipeline')}
                    </h2>
                  </div>
                  <span
                    role="status"
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium shrink-0 ${
                      health.online && health.modelLoaded
                        ? 'bg-success-soft text-on-success-soft'
                        : 'bg-surface-subtle text-ink-secondary'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {health.loading
                        ? 'Checking'
                        : health.online && health.modelLoaded
                        ? 'API Online'
                        : 'Connect API'}
                    </span>
                  </span>
                </header>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded bg-canvas-bg border border-border-subtle flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink-secondary">
                      Holdout Accuracy (Sim.)
                    </span>
                    <span className="font-mono text-[22px] font-semibold text-purple-accent tabular-nums">
                      {selectedMetrics ? formatPercent(selectedMetrics.test_accuracy) : '—'}
                    </span>
                  </div>
                  <div className="p-4 rounded bg-canvas-bg border border-border-subtle flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink-secondary">
                      Dataset Records
                    </span>
                    <span className="font-mono text-[22px] font-semibold text-royal-blue tabular-nums">
                      {analytics?.total_records ? analytics.total_records.toLocaleString() : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-ink-secondary">Dataset Avg. Attendance</span>
                      <span className="font-mono text-xs font-medium text-ink-primary tabular-nums">
                        {avgAttendance !== undefined ? `${avgAttendance}%` : '—'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className="h-full bg-royal-blue rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, avgAttendance ?? 0)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-ink-secondary">Dataset Avg. Assignment Completion</span>
                      <span className="font-mono text-xs font-medium text-ink-primary tabular-nums">
                        {avgAssignment !== undefined ? `${avgAssignment}%` : '—'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className="h-full bg-purple-accent rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, avgAssignment ?? 0)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <footer className="p-4 rounded bg-primary-soft text-on-primary-soft flex items-start gap-2.5">
                  <Lightbulb className="h-4.5 w-4.5 mt-0.5 shrink-0" aria-hidden="true" />
                  <p className="text-sm leading-relaxed">
                    Get an instant performance estimate and clear next steps tailored to your
                    study habits—private, simple, and free of student names or IDs.
                  </p>
                </footer>
              </article>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="bg-surface-card border-y border-border-subtle py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="text-[28px] leading-[34px] tracking-[-0.35px] font-bold text-ink-primary">
                Built for Clarity and Academic Growth
              </h2>
              <p className="text-base leading-6 text-ink-secondary">
                Four core capabilities turn seven everyday study and lifestyle inputs into clear,
                actionable academic guidance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {FEATURES.map(({ icon: Icon, iconBg, title, description }) => (
                <article
                  key={title}
                  className="h-full p-6 rounded-md bg-canvas-bg border border-border-subtle flex flex-col gap-3"
                >
                  <span className={`w-10 h-10 rounded ${iconBg} flex items-center justify-center`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-[15px] font-semibold text-ink-primary">{title}</h3>
                  <p className="text-sm leading-5 text-ink-secondary">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col gap-8">
          <div className="flex flex-col gap-2 max-w-2xl">
            <h2 className="text-[28px] leading-[34px] tracking-[-0.35px] font-bold text-ink-primary">
              How It Works
            </h2>
            <p className="text-base leading-6 text-ink-secondary">
              From entering your seven academic habits to reviewing tailored next steps in four
              straightforward stages.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {HOW_IT_WORKS.map(({ icon: Icon, iconBg, title, description }) => (
              <article key={title} className="surface-card h-full p-6 flex flex-col gap-3">
                <span className={`w-10 h-10 rounded ${iconBg} flex items-center justify-center`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-[15px] font-semibold text-ink-primary">{title}</h3>
                <p className="text-sm leading-5 text-ink-secondary">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Prediction Category Preview */}
        <section id="categories" className="bg-surface-card border-t border-border-subtle py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="text-[28px] leading-[34px] tracking-[-0.35px] font-bold text-ink-primary">
                Prediction Category Preview
              </h2>
              <p className="text-base leading-6 text-ink-secondary">
                Every student evaluation maps to one of four clear, constructive performance tiers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {CATEGORIES.map(({ label, badgeClass, description }) => (
                <article
                  key={label}
                  className="h-full bg-canvas-bg rounded-md border border-border-subtle p-6 flex flex-col gap-4"
                >
                  <span
                    className={`self-start inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${badgeClass}`}
                  >
                    {label}
                  </span>
                  <p className="text-sm leading-5 text-ink-secondary">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-surface-card border-t border-border-subtle py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[15px] font-semibold text-ink-primary">
              SmartPredict AI — Student Performance Predictor
            </span>
            <span className="text-sm text-ink-secondary">
              Educational ML web app built with React, FastAPI, and scikit-learn on synthetic data.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-ink-secondary">
            <Link to="/dashboard" className="hover:text-royal-blue">
              Overview
            </Link>
            <Link to="/predict" className="hover:text-royal-blue">
              Predict Performance
            </Link>
            <Link to="/analytics" className="hover:text-royal-blue">
              Analytics
            </Link>
            <Link to="/about" className="hover:text-royal-blue">
              About Project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
