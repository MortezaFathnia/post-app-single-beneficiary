/**
 * Central API configuration and authenticated request helper.
 *
 * Update API_BASE_URL, LOGIN_PATH, and ANTI_FORGERY_HEADER when the server changes.
 */
export const API_BASE_URL = 'http://172.16.14.131:8007/Dorna';
export const ANTI_FORGERY_TOKEN_PATH = '/api/Account/GetAntiForgeryTokenValue';
export const ANTI_FORGERY_HEADER = 'RequestVerificationToken';
export const LOGIN_PATH = '/api/Account/Login';

type TokenResponse = {
  token?: string;
  value?: string;
  antiForgeryToken?: string;
  requestToken?: string;
  requestVerificationToken?: string;
  antiForgeryTokenValue?: string;
  tokenValue?: string;
  data?: unknown;
};

let antiForgeryToken: string | null = null;
let tokenRequest: Promise<string> | null = null;

export function apiUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

function findToken(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;

    try {
      return findToken(JSON.parse(trimmed));
    } catch {
      return trimmed.replace(/^["']|["']$/g, '');
    }
  }

  if (!value || typeof value !== 'object') return null;

  const body = value as TokenResponse;
  const direct = [
    body.requestVerificationToken,
    body.antiForgeryToken,
    body.antiForgeryTokenValue,
    body.requestToken,
    body.tokenValue,
    body.token,
    body.value,
  ].find((item): item is string => typeof item === 'string' && item.length > 0);

  if (direct) return direct;

  // Also accept differently-cased ASP.NET response property names.
  for (const [key, nestedValue] of Object.entries(value)) {
    if (/^(antiforgerytokenvalue|antiforgerytoken|requestverificationtoken|requesttoken|tokenvalue|token)$/i.test(key)) {
      const token = findToken(nestedValue);
      if (token) return token;
    }
  }

  return findToken(body.data);
}

/** Fetch the anti-forgery token before sending protected API requests. */
export async function getAntiForgeryToken(forceRefresh = false): Promise<string> {
  if (forceRefresh) antiForgeryToken = null;
  if (antiForgeryToken) return antiForgeryToken;
  if (tokenRequest) return tokenRequest;

  tokenRequest = (async () => {
    const response = await fetch(apiUrl(ANTI_FORGERY_TOKEN_PATH), {
      method: 'GET',
      headers: { Accept: 'application/json, text/plain, */*' },
      credentials: 'include',
    });

    const responseText = await response.text();
    if (!response.ok) {
      throw new Error(`Could not obtain security token (HTTP ${response.status}).`);
    }

    const token = findToken(responseText);
    if (!token) {
      throw new Error(
        'The token endpoint returned no recognizable token. Check its Response tab and configure the token field in src/lib/api.ts.',
      );
    }

    antiForgeryToken = token;
    return token;
  })();

  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

/** Send API requests with the anti-forgery token and server cookies. */
export async function apiRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAntiForgeryToken();
  const headers = new Headers(init.headers);
  headers.set(ANTI_FORGERY_HEADER, token);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const requestUrl = /^https?:\/\//i.test(path) ? path : apiUrl(path);
  let response = await fetch(requestUrl, {
    ...init,
    headers,
    credentials: init.credentials ?? 'include',
  });

  // Refresh once if the server rejects an expired anti-forgery token.
  if (response.status === 400 || response.status === 403) {
    const refreshedToken = await getAntiForgeryToken(true);
    headers.set(ANTI_FORGERY_HEADER, refreshedToken);
    response = await fetch(requestUrl, {
      ...init,
      headers,
      credentials: init.credentials ?? 'include',
    });
  }

  return response;
}
