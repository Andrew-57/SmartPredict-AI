import axios from 'axios';

const DEFAULT_API_BASE_URL = import.meta.env.PROD ? '/api' : 'http://localhost:8000';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(
  /\/+$/,
  ''
);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export function extractApiError(error) {
  if (error?.response?.data) {
    const data = error.response.data;
    if (data.error === 'validation_error' && Array.isArray(data.details) && data.details.length > 0) {
      const first = data.details[0];
      return `${data.message} (${first.field}: ${first.message})`;
    }
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail;
    }
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The request timed out while contacting the prediction API. Please try again.';
  }
  if (error?.request && !error?.response) {
    return `Unable to reach the SmartPredict AI backend at ${API_BASE_URL}. Confirm the FastAPI server is running.`;
  }
  return 'An unexpected error occurred while communicating with the server.';
}

export const smartPredictApi = {
  baseUrl: API_BASE_URL,

  async getStatus() {
    const { data } = await apiClient.get('/');
    return data;
  },

  async getHealth() {
    const { data } = await apiClient.get('/health');
    return data;
  },

  async getModelInfo() {
    const { data } = await apiClient.get('/model-info');
    return data;
  },

  async predict(payload) {
    const { data } = await apiClient.post('/predict', payload);
    return data;
  },

  async batchPredict(records) {
    const { data } = await apiClient.post('/batch-predict', { records });
    return data;
  },

  async getAnalytics() {
    const { data } = await apiClient.get('/analytics');
    return data;
  },

  async getFeatureImportance() {
    const { data } = await apiClient.get('/feature-importance');
    return data;
  },

  async getHistory(limit = 20) {
    const { data } = await apiClient.get('/predictions/history', { params: { limit } });
    return data;
  },

  async deleteHistoryItem(id) {
    const { data } = await apiClient.delete(`/predictions/history/${id}`);
    return data;
  },

  async clearHistory() {
    const { data } = await apiClient.delete('/predictions/history');
    return data;
  },
};
