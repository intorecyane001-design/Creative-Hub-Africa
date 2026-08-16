// ------------------------------------------------------------------
// API client for the CreativeHub Africa backend.
// Base URL comes from VITE_API_URL (default: http://localhost:4000/api).
// The backend enables CORS (src/app.js -> app.use(cors())), so the
// client talks to it directly — no proxy needed in dev.
// ------------------------------------------------------------------

export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
).replace(/\/+$/, '');

let authToken = null;

export function setToken(token) {
  authToken = token || null;
}

export function getToken() {
  return authToken;
}

/**
 * Thin fetch wrapper matching the backend's response envelope:
 *   success -> { data: ... }
 *   error   -> { error: { message, code } }  (HTTP 4xx/5xx)
 * Resolves with the *data* payload, throws an Error with `.status` and
 * `.code` on failure.
 */
export async function api(
  path,
  { method = 'GET', body, params, auth = true } = {}
) {
  let url = API_URL + path;
  if (params) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const s = qs.toString();
    if (s) url += `?${s}`;
  }

  const headers = { 'Content-Type': 'application/json' };
  if (auth && authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    const err = new Error(
      payload?.error?.message || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.code = payload?.error?.code || 'REQUEST_FAILED';
    throw err;
  }
  return payload?.data ?? payload;
}
