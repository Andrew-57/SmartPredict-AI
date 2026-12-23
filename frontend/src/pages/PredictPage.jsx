import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { usePredictionSession } from '../hooks/usePredictionSession';
import { extractApiError, smartPredictApi } from '../services/api';
import { EMPTY_FORM_VALUES, FIELD_DEFINITIONS, SAMPLE_PROFILES } from '../utils/constants';
import { validateStudentForm } from '../utils/validation';

const ACADEMIC_FIELDS = FIELD_DEFINITIONS.filter((f) => f.group === 'Academic');
const LIFESTYLE_FIELDS = FIELD_DEFINITIONS.filter((f) => f.group === 'Lifestyle');

export default function PredictPage() {
  const navigate = useNavigate();
  const { setLatestResult, health, latestResult } = usePredictionSession();

  const [values, setValues] = useState(EMPTY_FORM_VALUES);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleChange = (name, rawValue) => {
    setValues((prev) => ({ ...prev, [name]: rawValue }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (apiError) setApiError('');
  };

  const applySampleProfile = (profile) => {
    setValues({ ...profile.values });
    setErrors({});
    setApiError('');
  };

  const handleReset = () => {
    setValues({ ...EMPTY_FORM_VALUES });
    setErrors({});
    setApiError('');
  };

  const readiness = useMemo(() => {
    let validCount = 0;
    const itemStatus = FIELD_DEFINITIONS.map((field) => {
      const raw = values[field.name];
      const trimmed = typeof raw === 'string' ? raw.trim() : String(raw ?? '').trim();
      const num = Number(trimmed);
      const valid =
        trimmed !== '' &&
        Number.isFinite(num) &&
        (!field.isInteger || Number.isInteger(num)) &&
        num >= field.min &&
        num <= field.max;
      if (valid) validCount += 1;
      return { name: field.name, label: field.label, value: trimmed, valid, unit: field.unit };
    });
    return { validCount, total: FIELD_DEFINITIONS.length, itemStatus };
  }, [values]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    const { isValid, errors: fieldErrors, payload } = validateStudentForm(values);
    if (!isValid) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const result = await smartPredictApi.predict(payload);
      setLatestResult(result);
      navigate('/results');
    } catch (err) {
      setApiError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field, wide = false) => {
    const errorMsg = errors[field.name];
    const inputId = `field-${field.name}`;
    const helpId = `help-${field.name}`;
    const errId = `err-${field.name}`;
    const currentVal = values[field.name];
    const sliderVal =
      currentVal !== '' && Number.isFinite(Number(currentVal))
        ? Math.max(field.min, Math.min(field.max, Number(currentVal)))
        : field.min;

    return (
      <div key={field.name} className={`flex flex-col gap-1.5 ${wide ? 'md:col-span-2' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="text-sm font-medium text-ink-primary">
            {field.label}{' '}
            <span className="text-danger" aria-hidden="true">
              *
            </span>
          </label>
          <span className="font-mono text-xs font-medium text-ink-secondary tabular-nums">
            {field.rangeLabel}
          </span>
        </div>

        <input
          id={inputId}
          name={field.name}
          type="number"
          inputMode={field.isInteger ? 'numeric' : 'decimal'}
          min={field.min}
          max={field.max}
          step={field.step}
          required
          placeholder={field.placeholder}
          value={currentVal}
          onChange={(e) => handleChange(field.name, e.target.value)}
          aria-invalid={Boolean(errorMsg)}
          aria-describedby={errorMsg ? `${helpId} ${errId}` : helpId}
          className={`w-full rounded border bg-surface-card px-3.5 py-2 text-sm text-ink-primary placeholder:text-ink-secondary tabular-nums transition-colors duration-150 focus:outline-none focus:ring-2 ${
            errorMsg
              ? 'border-danger focus:border-danger focus:ring-danger-soft'
              : 'border-border-muted focus:border-royal-blue focus:ring-primary-soft'
          }`}
        />

        {field.hasSlider && (
          <input
            type="range"
            aria-label={`${field.label} slider`}
            min={field.min}
            max={field.max}
            step={field.step}
            value={sliderVal}
            onChange={(e) => handleChange(field.name, e.target.value)}
            className={`w-full h-1.5 cursor-pointer ${
              field.group === 'Lifestyle' ? 'accent-purple-accent' : 'accent-royal-blue'
            }`}
          />
        )}

        <p id={helpId} className="text-xs text-ink-secondary">
          {field.helper}
        </p>

        {errorMsg && (
          <p
            id={errId}
            role="alert"
            className="flex items-center gap-1 text-xs font-medium text-danger"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title & Sample Presets */}
      <section className="surface-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] leading-7 font-semibold text-ink-primary">
            Predict Your Academic Performance
          </h2>
          <p className="text-sm text-ink-secondary">
            Enter all seven academic and lifestyle parameters for real-time backend classification. Values are never silently altered.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {SAMPLE_PROFILES.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => applySampleProfile(profile)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-opacity duration-150 ${profile.tone}`}
            >
              {profile.label}
            </button>
          ))}
        </div>
      </section>

      {!health.loading && (!health.online || !health.modelLoaded) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            {!health.online
              ? `The FastAPI backend (${smartPredictApi.baseUrl}) is currently unreachable. Start the backend server before submitting.`
              : 'The backend is running, but the trained ML model is not loaded. Run the training pipeline first.'}
          </p>
        </div>
      )}

      {/* Split Form + Readiness Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 surface-card p-6 flex flex-col gap-8"
        >
          {/* Section 1: Academic Information (5 Parameters) */}
          <fieldset className="flex flex-col gap-5">
            <legend className="w-full pb-3 border-b border-border-subtle flex items-center justify-between">
              <span className="flex items-center gap-2 text-lg font-semibold text-ink-primary">
                <BookOpen className="h-5 w-5 text-royal-blue" aria-hidden="true" />
                <span>Academic Information</span>
              </span>
              <span className="text-xs font-medium text-ink-secondary">5 Parameters</span>
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              {ACADEMIC_FIELDS.map((field) =>
                renderField(field, field.name === 'previous_performance')
              )}
            </div>
          </fieldset>

          {/* Section 2: Lifestyle and Participation (2 Parameters) */}
          <fieldset className="flex flex-col gap-5">
            <legend className="w-full pb-3 border-b border-border-subtle flex items-center justify-between">
              <span className="flex items-center gap-2 text-lg font-semibold text-ink-primary">
                <Sparkles className="h-5 w-5 text-purple-accent" aria-hidden="true" />
                <span>Lifestyle and Participation</span>
              </span>
              <span className="text-xs font-medium text-ink-secondary">2 Parameters</span>
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              {LIFESTYLE_FIELDS.map((field) => renderField(field, false))}
            </div>
          </fieldset>

          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded border border-rose-200 bg-danger-soft px-4 py-3 text-sm text-on-danger-soft"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{apiError}</span>
            </div>
          )}

          <footer className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-ink-secondary">
              All 7 parameters are strictly validated on client and server.
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-11 rounded bg-surface-card text-ink-primary border border-border-subtle text-sm font-medium hover:bg-surface-subtle transition-colors duration-150 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-11 rounded bg-royal-blue text-on-royal-blue text-sm font-medium shadow-sm hover:bg-info transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Predicting…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Predict Performance</span>
                  </>
                )}
              </button>
            </div>
          </footer>
        </form>

        {/* Right Column: Live Input Checklist & Backend Info (no mock client-side prediction) */}
        <aside className="lg:col-span-4 flex flex-col gap-4 lg:sticky lg:top-20">
          <article className="surface-card p-6 flex flex-col gap-4">
            <header className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink-primary">Input Readiness</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft font-mono text-xs font-medium tabular-nums">
                {readiness.validCount} / {readiness.total} Valid
              </span>
            </header>

            {submitting ? (
              <div className="py-10 flex flex-col items-center text-center gap-2">
                <Loader2 className="h-7 w-7 animate-spin text-royal-blue" aria-hidden="true" />
                <p className="text-[15px] font-semibold text-ink-primary">
                  Evaluating 7 parameters…
                </p>
                <p className="text-sm text-ink-secondary">
                  Waiting for FastAPI ML pipeline response.
                </p>
              </div>
            ) : (
              <>
                <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className="h-full rounded-full bg-royal-blue transition-all duration-150"
                    style={{ width: `${(readiness.validCount / readiness.total) * 100}%` }}
                  />
                </div>
                <dl className="divide-y divide-border-subtle text-xs">
                  {readiness.itemStatus.map((item) => (
                    <div key={item.name} className="py-2 flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-2 text-ink-secondary">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            item.valid ? 'text-success' : 'text-border-muted'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={item.valid ? 'text-ink-primary font-medium' : ''}>
                          {item.label}
                        </span>
                      </dt>
                      <dd className="font-mono text-ink-primary tabular-nums">
                        {item.value !== '' ? item.value : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs leading-relaxed text-ink-secondary">
                  Predictions are computed solely on the backend by the trained{' '}
                  <strong className="font-medium text-ink-primary">
                    {health.modelName || 'scikit-learn'}
                  </strong>{' '}
                  model—never simulated in the browser.
                </p>

                {latestResult && (
                  <Link
                    to="/results"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 rounded bg-surface-card text-royal-blue border border-royal-blue text-sm font-medium hover:bg-primary-soft transition-colors duration-150"
                  >
                    <span>Open Latest Result</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </>
            )}
          </article>

          <article className="surface-card p-5 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
              <span>Privacy &amp; No PII</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              No student names, emails, or identifiers are collected. Only the seven numeric inputs,
              prediction output, probabilities, and timestamp are saved in local SQLite history.
            </p>
          </article>

          <DisclaimerBanner compact />
        </aside>
      </div>
    </div>
  );
}
