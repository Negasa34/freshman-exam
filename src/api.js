
export const API_BASE_URL = "http://localhost:5000/api";

export async function apiFetch(endpoint, options = {}) {
  const token =
    localStorage.getItem("freshman_token") ||
    sessionStorage.getItem("freshman_token");

  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : options.body
        ? { "Content-Type": "application/json" }
        : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  return fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
}

export async function apiRequest(endpoint, options = {}) {
  const response = await apiFetch(endpoint, options);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed: ${response.status}`);
  }

  return data;
}

export default API_BASE_URL;
