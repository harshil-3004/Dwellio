const API_BASE = (() => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  // When accessed via local network (e.g. mobile device on 192.168.x.x), use current host's IP
  if (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost') {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  // Use 127.0.0.1 directly for localhost so Windows IPv6 ::1 does not collide with IPv4 0.0.0.0 bindings
  return 'http://127.0.0.1:5000/api';
})();

/**
 * Central API client for Dwellio.
 * Automatically attaches JWT from localStorage and safely parses JSON responses.
 */
async function request(endpoint, options = {}) {
  const token = localStorage.getItem('dwellio_token');

  const config = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, config);
  } catch {
    throw new Error('Unable to reach server. Please check your connection.');
  }

  let json = {};
  try {
    const text = await res.text();
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    const isAuthAttempt = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/register');
    if (res.status === 401 && !isAuthAttempt) {
      localStorage.removeItem('dwellio_token');
      localStorage.removeItem('dwellio_user');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('dwellio:unauthorized'));
      }
    }
    const errorMsg = json?.error?.message || json?.error?.details?.[0] || `Request failed (${res.status})`;
    throw new Error(errorMsg);
  }

  return json.data !== undefined ? json.data : json;
}

const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: (endpoint, body) => request(endpoint, { method: 'DELETE', ...(body ? { body: JSON.stringify(body) } : {}) }),
};

export default api;
export { API_BASE };
