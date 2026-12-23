import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { smartPredictApi } from '../services/api';

const STORAGE_KEY = 'smartpredict_latest_result_v1';

const PredictionSessionContext = createContext(null);

function loadStoredResult() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.prediction === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function PredictionSessionProvider({ children }) {
  const [latestResult, setLatestResultState] = useState(() => loadStoredResult());
  const [health, setHealth] = useState({
    loading: true,
    online: false,
    status: 'checking',
    modelLoaded: false,
    modelName: null,
    modelVersion: null,
    datasetLoaded: false,
  });

  const setLatestResult = useCallback((result) => {
    setLatestResultState(result);
    try {
      if (result) {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // sessionStorage may be unavailable in restricted contexts
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await smartPredictApi.getHealth();
      setHealth({
        loading: false,
        online: true,
        status: data.status,
        modelLoaded: Boolean(data.model_loaded),
        modelName: data.model_name || null,
        modelVersion: data.model_version || null,
        datasetLoaded: Boolean(data.dataset_loaded),
      });
    } catch {
      setHealth({
        loading: false,
        online: false,
        status: 'offline',
        modelLoaded: false,
        modelName: null,
        modelVersion: null,
        datasetLoaded: false,
      });
    }
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  return (
    <PredictionSessionContext.Provider
      value={{
        latestResult,
        setLatestResult,
        health,
        refreshHealth,
      }}
    >
      {children}
    </PredictionSessionContext.Provider>
  );
}

export function usePredictionSession() {
  const context = useContext(PredictionSessionContext);
  if (!context) {
    throw new Error('usePredictionSession must be used inside PredictionSessionProvider');
  }
  return context;
}
