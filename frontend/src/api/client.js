/**
 * Single entry point for talking to the OnTrack API.
 *
 * - `apiFetch` is a drop-in replacement for `fetch`: it always sends the session
 *   cookie, adds the JSON content type for JSON bodies, and announces an expired
 *   session so the app can send the user back to the sign-in page.
 * - `apiRequest` / `api.*` also parse the JSON response and throw an `ApiError`
 *   with the server's message, so pages only handle the happy path and one catch.
 */

export const SESSION_EXPIRED_EVENT = 'ontrack:session-expired';
export const OPEN_UPGRADE_EVENT = 'ontrack-open-upgrade';

export class ApiError extends Error {
  constructor(message, { status = 0, code = '', data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

function isJsonBody(body) {
  return typeof body === 'string' && body.length > 0 && (body[0] === '{' || body[0] === '[');
}

export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const hasContentType = Object.keys(headers).some(name => name.toLowerCase() === 'content-type');
  if (!hasContentType && isJsonBody(options.body)) headers['Content-Type'] = 'application/json';

  const response = await fetch(path, { credentials: 'same-origin', ...options, headers });

  // A 401 outside the sign-in endpoints means the session ended (expired, logged out elsewhere, disabled).
  if (response.status === 401 && !String(path).startsWith('/api/auth/')) {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
  return response;
}

export async function apiRequest(path, options = {}) {
  const body =
    options.body &&
    typeof options.body === 'object' &&
    !(options.body instanceof FormData) &&
    !(options.body instanceof Blob)
      ? JSON.stringify(options.body)
      : options.body;
  const response = await apiFetch(path, { ...options, body });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 403 && data?.code === 'PLAN_REQUIRED') {
      window.dispatchEvent(new CustomEvent(OPEN_UPGRADE_EVENT, { detail: { reason: data.error } }));
    }
    throw new ApiError(data?.error || 'The request failed. Please try again.', {
      status: response.status,
      code: data?.code,
      data
    });
  }
  return data;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' })
};
