const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let msg = `API error (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = err.detail;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: { email: string; name: string; role: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getDashboardStats: () => request<any>('/dashboard/stats'),

  getTransactions: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ total: number; items: any[] }>(`/transactions?${qs}`);
  },

  getAccounts: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ total: number; items: any[] }>(`/accounts?${qs}`);
  },

  getAccountDetail: (accountId: string) => request<any>(`/accounts/${encodeURIComponent(accountId)}`),

  getNetworkScenarios: () => request<{ scenarios: any[] }>('/network/scenarios'),

  getNetwork: (accountId: string, hops = 2, bank = 'ALL', hours = 336) =>
    request<any>(
      `/network/${encodeURIComponent(accountId)}?hops=${hops}&bank=${encodeURIComponent(bank)}&hours=${hours}`
    ),

  getAlerts: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ alerts: any[]; cases: any[] }>(`/alerts?${qs}`);
  },

  updateAlert: (alertId: string, body: { status?: string; assigned_to?: string; note?: string }) =>
    request<any>(`/alerts/${encodeURIComponent(alertId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  createCase: (body: { alert_id: string; title: string; assigned_to: string; summary: string }) =>
    request<any>('/cases', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getSimulationStatus: () => request<any>('/simulation/status'),
  startSimulation: (scenario?: string) =>
    request<any>('/simulation/start', {
      method: 'POST',
      body: JSON.stringify(scenario ? { scenario } : {}),
    }),
  pauseSimulation: () => request<any>('/simulation/pause', { method: 'POST' }),
  resumeSimulation: () => request<any>('/simulation/resume', { method: 'POST' }),
  resetSimulation: () => request<any>('/simulation/reset', { method: 'POST' }),
  setScenario: (scenario: string) => request<any>(`/simulation/scenario/${scenario}`, { method: 'POST' }),

  getAnalyticsMetrics: (bank = 'ALL', days = 14) =>
    request<any>(`/analytics/metrics?bank=${encodeURIComponent(bank)}&days=${days}`),

  getModelPerformance: (refresh = false) =>
    request<any>(`/models/performance?refresh=${refresh}`),

  getSettings: () => request<Record<string, string>>('/settings'),
  updateSettings: (body: Record<string, any>) =>
    request<Record<string, string>>('/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};
