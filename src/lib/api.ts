/**
 * Central API configuration and authenticated request helper.
 *
 * API calls are sent through Electron's main process. This avoids renderer
 * browser CORS restrictions while keeping cookies in Electron's network session.
 */
import { API_BASE_URL } from '../shared/api-config';

export { API_BASE_URL };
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

type ElectronApiResponse = {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
};

declare global {
  interface Window {
    electronAPI: {
      apiRequest: (request: {
        url: string;
        method?: string;
        headers?: Record<string, string>;
        body?: string | null;
      }) => Promise<ElectronApiResponse>;
    };
  }
}

let antiForgeryToken: string | null = null;
let tokenRequest: Promise<string> | null = null;

export function apiUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

async function requestThroughElectron(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  let body: string | null = null;

  if (typeof init.body === 'string') {
    body = init.body;
  } else if (init.body !== undefined && init.body !== null) {
    throw new Error('Only text request bodies are supported by the Electron API bridge.');
  }

  const result = await window.electronAPI.apiRequest({
    url,
    method: init.method ?? 'GET',
    headers: Object.fromEntries(headers.entries()),
    body,
  });

  return new Response([204, 205, 304].includes(result.status) ? null : result.body, {
    status: result.status,
    statusText: result.statusText,
    headers: new Headers(result.headers),
  });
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
    const response = await requestThroughElectron(apiUrl(ANTI_FORGERY_TOKEN_PATH), {
      method: 'GET',
      headers: { Accept: 'application/json, text/plain, */*' },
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
  let response = await requestThroughElectron(requestUrl, { ...init, headers });

  // Refresh once if the server rejects an expired anti-forgery token.
  if (response.status === 400 || response.status === 403) {
    const refreshedToken = await getAntiForgeryToken(true);
    headers.set(ANTI_FORGERY_HEADER, refreshedToken);
    response = await requestThroughElectron(requestUrl, { ...init, headers });
  }

  return response;
}
