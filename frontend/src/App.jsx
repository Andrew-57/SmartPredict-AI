import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PredictionSessionProvider } from './hooks/usePredictionSession';
import AppLayout from './layouts/AppLayout';
import AboutPage from './pages/AboutPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DashboardPage from './pages/DashboardPage';
import HomePage from './pages/HomePage';
import PredictPage from './pages/PredictPage';
import ResultsPage from './pages/ResultsPage';

export default function App() {
  return (
    <PredictionSessionProvider>
      <BrowserRouter>
        <Routes>
          {/* Standalone public landing page (max-w-7xl top-nav shell) */}
          <Route path="/" element={<HomePage />} />

          {/* Workspace pages (persistent sidebar + top bar shell) */}
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/predict" element={<PredictPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/about" element={<AboutPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </PredictionSessionProvider>
  );
}
