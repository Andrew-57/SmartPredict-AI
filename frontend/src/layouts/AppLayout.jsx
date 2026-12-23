import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  Info,
  LayoutDashboard,
  Menu,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { usePredictionSession } from '../hooks/usePredictionSession';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/predict', label: 'Predict Performance', icon: BrainCircuit },
  { to: '/results', label: 'Prediction Results', icon: ClipboardCheck },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/about', label: 'About Project', icon: Info },
];

const PAGE_META = {
  '/dashboard': { title: 'Student Performance Overview', tag: 'Live Workspace' },
  '/predict': { title: 'Predict Performance', tag: '7-Parameter Input' },
  '/results': { title: 'Prediction Results', tag: 'ML Output' },
  '/analytics': { title: 'Performance Analytics', tag: 'Dataset & Models' },
  '/about': { title: 'About / How It Works', tag: 'Methodology' },
};

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const { health, refreshHealth, latestResult } = usePredictionSession();

  // Close drawer on Escape and lock background scroll while open
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const meta = PAGE_META[location.pathname] || {
    title: 'SmartPredict AI',
    tag: 'Workspace',
  };

  const apiPill = health.loading
    ? {
        dot: 'bg-slate-400',
        wrap: 'bg-surface-subtle text-ink-secondary border-border-subtle',
        label: 'Checking API…',
        sub: 'Connecting to backend',
      }
    : !health.online
    ? {
        dot: 'bg-danger',
        wrap: 'bg-danger-soft text-on-danger-soft border-rose-200',
        label: 'API Offline',
        sub: 'Start FastAPI server',
      }
    : health.modelLoaded
    ? {
        dot: 'bg-success',
        wrap: 'bg-success-soft text-on-success-soft border-emerald-200',
        label: 'API & Model Ready',
        sub: health.modelName || 'Model loaded',
      }
    : {
        dot: 'bg-warning',
        wrap: 'bg-warning-soft text-on-warning-soft border-amber-200',
        label: 'Model Degraded',
        sub: 'Artifacts unavailable',
      };

  const renderSidebar = (onNavigate, isMobile = false) => (
    <div className="flex h-full flex-col bg-surface-card border-r border-border-subtle">
      <div className="px-5 py-5 border-b border-border-subtle flex items-center justify-between gap-2">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-royal-blue text-on-royal-blue shadow-sm">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold leading-none text-ink-primary">
              SmartPredict AI
            </span>
            <span className="mt-1 text-xs font-medium text-ink-secondary">
              Student Predictor
            </span>
          </div>
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded text-ink-secondary hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 px-4 py-6 flex flex-col gap-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between rounded px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? 'bg-primary-soft text-on-primary-soft'
                  : 'text-ink-secondary hover:bg-canvas-bg hover:text-ink-primary'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </span>
            {to === '/results' && latestResult && (
              <span
                className="h-2 w-2 rounded-full bg-purple-accent"
                title="Prediction result available"
                aria-label="Latest result available"
              />
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-border-subtle space-y-3">
        <div className="p-3.5 rounded bg-canvas-bg border border-border-subtle flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-purple-accent">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Synthetic Dataset</span>
            </span>
            <button
              type="button"
              onClick={refreshHealth}
              className="rounded p-1 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors duration-150"
              aria-label="Refresh API status"
              title="Refresh API status"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Metrics reflect a documented synthetic dataset for educational demonstration.
          </p>
          <p className="text-[11px] font-mono text-ink-secondary truncate pt-1 border-t border-border-subtle">
            {apiPill.sub}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas-bg text-ink-primary">
      {/* Desktop persistent left sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col z-20">
        {renderSidebar(undefined)}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col shadow-sm">
            {renderSidebar(() => setDrawerOpen(false), true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 bg-surface-card border-b border-border-subtle px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-surface-card text-ink-secondary border border-border-subtle hover:bg-surface-subtle"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-ink-primary">
                {meta.title}
              </h1>
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-secondary-soft text-on-secondary-soft text-xs font-medium shrink-0">
                {meta.tag}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${apiPill.wrap}`}
            >
              <span className={`h-2 w-2 rounded-full ${apiPill.dot}`} aria-hidden="true" />
              <span>{apiPill.label}</span>
            </span>

            {location.pathname !== '/predict' && (
              <Link
                to="/predict"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-10 rounded bg-royal-blue text-on-royal-blue text-sm font-medium shadow-sm hover:bg-info transition-colors duration-150"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">New Prediction</span>
                <span className="sm:hidden">Predict</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          <Outlet />
        </main>

        <footer className="border-t border-border-subtle bg-surface-card px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ink-secondary">
            <span>
              <strong className="font-semibold text-ink-primary">SmartPredict AI</strong> — Student Performance Predictor
            </span>
            <span>Educational estimate only · Trained on documented synthetic data.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
