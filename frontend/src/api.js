/** Helper for API calls that automatically attaches the auth token if present. */
export async function apiFetch(path, options = {}, token = '') {
  const headers = { ...(options.headers || {}) }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return fetch(path, { ...options, headers })
}
