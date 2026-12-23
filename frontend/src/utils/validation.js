import { FIELD_DEFINITIONS } from './constants';

/**
 * Validate raw string form inputs strictly without silently modifying values.
 * Returns { isValid, errors, payload }.
 */
export function validateStudentForm(values) {
  const errors = {};
  const payload = {};

  for (const field of FIELD_DEFINITIONS) {
    const raw = values[field.name];
    const trimmed = typeof raw === 'string' ? raw.trim() : String(raw ?? '').trim();

    if (trimmed === '') {
      errors[field.name] = `${field.label} is required.`;
      continue;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      errors[field.name] = `Enter a valid number for ${field.label}.`;
      continue;
    }

    if (field.isInteger && !Number.isInteger(parsed)) {
      errors[field.name] = `${field.label} must be a whole number between ${field.min} and ${field.max}.`;
      continue;
    }

    if (parsed < field.min || parsed > field.max) {
      errors[field.name] = `${field.label} must be between ${field.min} and ${field.max}${field.unit === '%' ? '%' : ''}.`;
      continue;
    }

    payload[field.name] = field.isInteger ? parseInt(trimmed, 10) : parsed;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload,
  };
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatPercent(ratio, digits = 1) {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) return '—';
  return `${(ratio * 100).toFixed(digits)}%`;
}
