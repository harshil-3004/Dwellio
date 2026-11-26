const API_BASE = (() => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  // When accessed via local network (e.g. mobile device on 192.168.x.x), use current host's IP
  if (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost') {
    return `http://${window.location.hostname}:5000/api`;
  }
  return 'http://localhost:5000/api';
})();

/**
 * Central API client for Dwellio.
 * Automatically attaches JWT from localStorage.
 */
async function request(endpoint, options = {}) {
  const token = localStorage.getItem('dwellio_token');

  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  };

  const res = await fetch(`${API_BASE}${endpoint}`, config);
  const json = await res.json();

  if (!res.ok) {
    // If 401, clear auth and redirect
    if (res.status === 401) {
      localStorage.removeItem('dwellio_token');
      localStorage.removeItem('dwellio_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    const errorMsg = json?.error?.message || json?.error?.details?.[0] || 'Something went wrong';
    throw new Error(errorMsg);
  }

  return json.data !== undefined ? json.data : json;
}

const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};

export default api;
export { API_BASE };
