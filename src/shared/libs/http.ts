import { API_ENDPOINTS, getApiUrl } from "@/config/api-config";
import type { In_ApiEnvelope, In_AuthTokenPayload, In_TokenStorageAdapter } from "@/types/api-type";
import { ApiError } from "./apiError";

let tokenAdapter: In_TokenStorageAdapter | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function registerTokenAdapter(adapter: In_TokenStorageAdapter): void {
  tokenAdapter = adapter;
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (!tokenAdapter) return null;
  const refreshToken = tokenAdapter.getRefreshToken();
  if (!refreshToken) return null;

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(getApiUrl(API_ENDPOINTS.AUTH.REFRESH_TOKEN), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        tokenAdapter?.onAuthFailure();
        return null;
      }
      const json = (await response.json()) as In_ApiEnvelope<In_AuthTokenPayload>;
      if (!json.success || !json.data?.access_token) {
        tokenAdapter?.onAuthFailure();
        return null;
      }
      tokenAdapter?.onTokensRefreshed(json.data);
      return json.data.access_token;
    } catch {
      tokenAdapter?.onAuthFailure();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  skipAuth?: boolean;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

async function fetchWithAuth(
  url: string,
  options: RequestOptions = {},
): Promise<Response> {
  const { method = 'GET', body, skipAuth = false, signal, headers: extraHeaders } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const makeHeaders = (token: string | null): HeadersInit => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    if (!skipAuth && token) {
      const tokenType = tokenAdapter?.getTokenType?.() || 'Bearer';
      headers['Authorization'] = `${tokenType} ${token}`;
    }
    Object.assign(headers, extraHeaders);
    return headers;
  };

  const currentToken = tokenAdapter?.getAccessToken() ?? null;

  let response = await fetch(url, {
    method,
    headers: makeHeaders(currentToken),
    body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 401 && !skipAuth) {
    const refreshedToken = await tryRefreshAccessToken();
    if (refreshedToken) {
      response = await fetch(url, {
        method,
        headers: makeHeaders(refreshedToken),
        body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
        signal,
      });
    }
  }

  return response;
}

export async function httpRequest<T>(
  url: string,
  options: RequestOptions = {},
): Promise<In_ApiEnvelope<T>> {
  const response = await fetchWithAuth(url, options);
  let parsed:
    | In_ApiEnvelope<T>
    | { success?: boolean; message?: string; code?: string; data?: unknown }
    | null;
  try {
    parsed = (await response.json()) as In_ApiEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed?.success) {
    const message = parsed?.message ?? `Request failed with status ${response.status}`;
    const code = parsed?.code ?? 'HTTP_ERROR';
    throw new ApiError(message, response.status, code, parsed?.data);
  }

  return parsed as In_ApiEnvelope<T>;
}

export async function httpDownload(
  url: string,
  options: Omit<RequestOptions, 'body'> = {},
): Promise<Blob> {
  const response = await fetchWithAuth(url, options);
  if (!response.ok) {
    let parsed:
      | { message?: string; code?: string; data?: unknown }
      | null;
    try {
      parsed = (await response.json()) as {
        message?: string;
        code?: string;
        data?: unknown;
      };
    } catch {
      parsed = null;
    }

    throw new ApiError(
      parsed?.message ?? `Request failed with status ${response.status}`,
      response.status,
      parsed?.code ?? 'HTTP_ERROR',
      parsed?.data,
    );
  }

  return response.blob();
}
