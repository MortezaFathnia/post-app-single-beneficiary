/**
 * Central API configuration.
 *
 * Change API_BASE_URL once to point the desktop application at another server.
 * Keep the value without a trailing slash.
 */
export const API_BASE_URL = 'http://localhost:3000';

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL.replace(/\/+$/, '')}${normalizedPath}`;
}

/** Login endpoint used by the sign-in screen. */
export const LOGIN_REQUEST_URL = apiUrl('/api/login');
