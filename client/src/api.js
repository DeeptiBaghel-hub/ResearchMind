const BASE = import.meta.env.VITE_API_URL || '/api';

// Called when any request comes back 401 (session expired), so the UI can show the login page.
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

const STARTING = 'The server is starting up. Please try again in a moment.';
const fail = (message, status) => Object.assign(new Error(message), { status });

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      credentials: 'include', // send the httpOnly auth cookie
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw fail('Could not reach the server. Check your connection and try again.', 0);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized();
    const fallback = res.status >= 502 && res.status <= 504 ? STARTING : `Request failed (${res.status})`;
    throw fail(body.error || fallback, res.status);
  }
  if (res.status === 204) return null;
  // A sleeping free-tier server can answer with an HTML "starting up" page instead of JSON.
  return res.json().catch(() => { throw fail(STARTING, 503); });
}

// auth
export const register = (name, email, password) =>
  request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
export const login = (email, password) =>
  request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const logout = () => request('/auth/logout', { method: 'POST' });
export const getMe = () => request('/auth/me');

// research
export const startResearch = (topic) =>
  request('/research', { method: 'POST', body: JSON.stringify({ topic }) });
export const listResearch = () => request('/research');
export const getResearch = (id) => request(`/research/${id}`);
export const cancelResearch = (id) => request(`/research/${id}/cancel`, { method: 'POST' });
export const deleteResearch = (id) => request(`/research/${id}`, { method: 'DELETE' });

/**
 * Live updates over Server-Sent Events. If the stream is cut (a proxy timeout, a network blip) before the
 * run finishes, it falls back to polling so the page still ends up showing the result.
 * Returns an unsubscribe function.
 */
export function subscribe(id, onData) {
  let stopped = false;
  let timer;
  let source;

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    source?.close();
  };

  const poll = async () => {
    if (stopped) return;
    try {
      const data = await request(`/research/${id}`);
      if (stopped) return;
      onData(data);
      if (data.status !== 'running') return stop();
    } catch (err) {
      if (err.status === 401 || err.status === 404) return stop(); // gone or signed out: give up
    }
    timer = setTimeout(poll, 2500);
  };

  source = new EventSource(`${BASE}/research/${id}/stream`, { withCredentials: true });
  source.onmessage = (e) => {
    const data = JSON.parse(e.data);
    onData(data);
    if (data.status !== 'running') stop();
  };
  source.onerror = () => {
    source.close();
    poll();
  };
  return stop;
}

