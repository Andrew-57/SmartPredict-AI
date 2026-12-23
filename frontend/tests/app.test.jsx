import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PredictionSessionProvider } from '../src/hooks/usePredictionSession';
import AppLayout from '../src/layouts/AppLayout';
import HomePage from '../src/pages/HomePage';
import PredictPage from '../src/pages/PredictPage';
import ResultsPage from '../src/pages/ResultsPage';
import { smartPredictApi } from '../src/services/api';

vi.mock('../src/services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    smartPredictApi: {
      ...actual.smartPredictApi,
      getHealth: vi.fn(),
      getModelInfo: vi.fn(),
      predict: vi.fn(),
      getFeatureImportance: vi.fn(),
      getAnalytics: vi.fn(),
      getHistory: vi.fn(),
    },
  };
});

const MOCK_PREDICTION_RESPONSE = {
  prediction: 'Good',
  confidence: 0.784,
  confidence_pct: 78.4,
  class_probabilities: {
    'Needs Improvement': 0.012,
    Average: 0.144,
    Good: 0.784,
    Excellent: 0.06,
  },
  recommendations: [
    'Keep building attendance consistency: Your attendance is 80%. Moving above 85% helps.',
  ],
  recommendation_details: [
    {
      feature: 'attendance_pct',
      label: 'Attendance',
      priority: 'medium',
      title: 'Keep building attendance consistency',
      message: 'Your attendance is 80%. Moving above 85% can keep you aligned with pacing.',
      current_value: 80,
      target_hint: 'Aim for 85%+',
    },
  ],
  input_summary: {
    study_hours: 4.5,
    attendance_pct: 80,
    previous_score: 72,
    assignment_completion: 82,
    sleep_hours: 7,
    participation: 6.5,
    previous_performance: 7,
  },
  feature_highlights: [
    {
      feature: 'study_hours',
      label: 'Study Hours',
      value: 4.5,
      unit: 'hrs/day',
      dataset_mean: 5.24,
      target_hint: '>= 4 hrs/day',
      status: 'strong',
    },
  ],
  model_name: 'Logistic Regression',
  model_version: '1.0.0',
  session_id: 1,
  predicted_at: '2026-12-23T15:00:00+00:00',
  confidence_note: 'Confidence reflects predict_proba, not overall accuracy.',
  disclaimer: 'Trained on a synthetic educational dataset.',
};

function renderWithRoutes(initialEntry = '/predict') {
  return render(
    <PredictionSessionProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route element={<AppLayout />}>
            <Route path="/predict" element={<PredictPage />} />
            <Route path="/results" element={<ResultsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </PredictionSessionProvider>
  );
}

describe('SmartPredict AI Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    smartPredictApi.getHealth.mockResolvedValue({
      status: 'ok',
      model_loaded: true,
      model_name: 'Logistic Regression',
      model_version: '1.0.0',
      dataset_loaded: true,
    });
    smartPredictApi.getModelInfo.mockResolvedValue({
      model_name: 'Logistic Regression',
      total_clean_samples: 2400,
    });
    smartPredictApi.getAnalytics.mockResolvedValue({
      total_records: 2400,
      overview: { avg_attendance_pct: 67.5, avg_assignment_completion: 65.1 },
      model_evaluation: { selected_metrics: { test_accuracy: 0.8667 } },
    });
    smartPredictApi.getFeatureImportance.mockResolvedValue({
      supported: true,
      method_label: 'Mean Absolute Standardized Coefficient (normalized)',
      disclaimer: 'Association, not causation.',
      features: [
        { feature: 'previous_score', label: 'Previous Score', importance: 0.25 },
        { feature: 'study_hours', label: 'Study Hours', importance: 0.24 },
      ],
    });
  });

  it('renders landing page hero with live backend snapshot', async () => {
    renderWithRoutes('/');
    expect(
      screen.getByRole('heading', { name: /Understand Your Performance\. Improve Your Future\./i })
    ).toBeInTheDocument();
    expect(await screen.findByText('86.7%')).toBeInTheDocument();
    expect(screen.getByText('2,400')).toBeInTheDocument();
  });

  it('renders all seven student input fields and mobile menu trigger', async () => {
    renderWithRoutes('/predict');

    expect(screen.getByLabelText(/Study Hours \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Attendance Percentage \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Previous Score \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Assignment Completion \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Previous Performance \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Sleep Hours \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Participation \*/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open navigation menu/i })).toBeInTheDocument();
    expect(await screen.findByText(/API & Model Ready/i)).toBeInTheDocument();
  });

  it('validates empty fields, negative values, and out-of-range inputs', async () => {
    const user = userEvent.setup();
    renderWithRoutes('/predict');

    await user.click(screen.getByRole('button', { name: /Predict Performance/i }));
    expect(screen.getByText(/Study Hours is required\./i)).toBeInTheDocument();
    expect(screen.getByText(/Previous Performance is required\./i)).toBeInTheDocument();
    expect(smartPredictApi.predict).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Study Hours \*/i), '-2');
    await user.type(screen.getByLabelText(/Attendance Percentage \*/i), '120');
    await user.type(screen.getByLabelText(/Previous Performance \*/i), '7.5');
    await user.click(screen.getByRole('button', { name: /Predict Performance/i }));

    expect(screen.getByText(/Study Hours must be between 0 and 12/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Attendance Percentage must be between 0 and 100%/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Previous Performance must be a whole number/i)).toBeInTheDocument();
    expect(smartPredictApi.predict).not.toHaveBeenCalled();
  });

  it('shows loading state, posts validated payload, and renders results page', async () => {
    const user = userEvent.setup();
    let resolvePredict;
    smartPredictApi.predict.mockReturnValue(
      new Promise((resolve) => {
        resolvePredict = resolve;
      })
    );

    renderWithRoutes('/predict');

    await user.type(screen.getByLabelText(/Study Hours \*/i), '4.5');
    await user.type(screen.getByLabelText(/Attendance Percentage \*/i), '80');
    await user.type(screen.getByLabelText(/Previous Score \*/i), '72');
    await user.type(screen.getByLabelText(/Assignment Completion \*/i), '82');
    await user.type(screen.getByLabelText(/Previous Performance \*/i), '7');
    await user.type(screen.getByLabelText(/Sleep Hours \*/i), '7');
    await user.type(screen.getByLabelText(/Participation \*/i), '6.5');

    await user.click(screen.getByRole('button', { name: /Predict Performance/i }));

    expect(screen.getByRole('button', { name: /Predicting…/i })).toBeDisabled();
    expect(smartPredictApi.predict).toHaveBeenCalledWith({
      study_hours: 4.5,
      attendance_pct: 80,
      previous_score: 72,
      assignment_completion: 82,
      sleep_hours: 7,
      participation: 6.5,
      previous_performance: 7,
    });

    resolvePredict(MOCK_PREDICTION_RESPONSE);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Your Performance Prediction/i })
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /Good Performance/i })).toBeInTheDocument();
    expect(screen.getAllByText('78.4%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Keep building attendance consistency/i)).toBeInTheDocument();
    expect(screen.getByText(/4.5 hrs\/day/i)).toBeInTheDocument();
  });

  it('displays API error banner cleanly on backend failure', async () => {
    const user = userEvent.setup();
    smartPredictApi.predict.mockRejectedValue({
      response: { data: { message: 'The prediction model is currently unavailable.' } },
    });

    renderWithRoutes('/predict');
    await user.click(screen.getByRole('button', { name: /Load Balanced Sample/i }));
    await user.click(screen.getByRole('button', { name: /Predict Performance/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/The prediction model is currently unavailable\./i)
      ).toBeInTheDocument();
    });
  });

  it('shows empty state on results page when no prediction exists', async () => {
    renderWithRoutes('/results');
    expect(screen.getByText(/No prediction result to display yet/i)).toBeInTheDocument();
    expect(await screen.findByText(/API & Model Ready/i)).toBeInTheDocument();
  });
});
