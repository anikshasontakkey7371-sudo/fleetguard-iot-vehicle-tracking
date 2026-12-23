const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('fleetguard_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('fleetguard_token', token);
  } else {
    localStorage.removeItem('fleetguard_token');
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name, email, password) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  me: () => request('/auth/me'),

  // Health
  health: () => request('/health'),

  // Vehicles
  getVehicles: () => request('/vehicles'),
  createVehicle: (payload) =>
    request('/vehicles', { method: 'POST', body: JSON.stringify(payload) }),
  updateVehicle: (id, payload) =>
    request(`/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteVehicle: (id) => request(`/vehicles/${id}`, { method: 'DELETE' }),
  getVehicleHistory: (id, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/vehicles/${id}/history${qs ? `?${qs}` : ''}`);
  },
  setSecurityState: (id, security_state) =>
    request(`/vehicles/${id}/security`, {
      method: 'POST',
      body: JSON.stringify({ security_state }),
    }),

  // Alerts
  getAlerts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/alerts${qs ? `?${qs}` : ''}`);
  },
  updateAlertStatus: (id, status) =>
    request(`/alerts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Geofences
  getGeofences: () => request('/geofences'),
  createGeofence: (payload) =>
    request('/geofences', { method: 'POST', body: JSON.stringify(payload) }),
  updateGeofence: (id, payload) =>
    request(`/geofences/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteGeofence: (id) => request(`/geofences/${id}`, { method: 'DELETE' }),

  // Analytics & Settings
  getAnalytics: () => request('/analytics'),
  getSettings: () => request('/settings'),
  updateSettings: (payload) =>
    request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Simulator
  getSimulatorStatus: () => request('/simulator/status'),
  startSimulator: () => request('/simulator/start', { method: 'POST' }),
  stopSimulator: () => request('/simulator/stop', { method: 'POST' }),
  triggerGeofenceExcursion: (deviceId) =>
    request('/simulator/trigger-geofence', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    }),
  toggleSimulatedOffline: (deviceId) =>
    request('/simulator/toggle-offline', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    }),
};
