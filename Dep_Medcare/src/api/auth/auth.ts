import axios from 'axios';
import { jwtDecode, type JwtPayload } from 'jwt-decode';
import { z } from 'zod';

// MedCare CRM API client (see docs/api.md, architecture from docs/faivra-dashboard-build-guide.md).
// This file holds the shared HTTP client, the in-memory session, and login/logout.
// The dashboard modules (../dashboard/*.ts) import callApi/readData/ApiError from here.

// ---------------------------------------------------------------------------
// Types and schemas
// ---------------------------------------------------------------------------

export type UserRole = 'admin' | 'doctor' | 'receptionist';

export const UserSchema = z.object({
  id: z.number().int().positive(),
  tenant_id: z.number().int().positive(),
  username: z.string(),
  full_name: z.string(),
  role: z.enum(['admin', 'doctor', 'receptionist']),
});
export type User = z.infer<typeof UserSchema>;

const LoginDataSchema = z.object({
  token_type: z.literal('Bearer'),
  access_token: z.string().min(10),
  expires_in: z.number().positive(),
  expires_at: z.string(),
  user: UserSchema,
});

const ErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string().optional(),
    field: z.string().optional(),
  }),
});

export interface LoginInput {
  username: string;
  password: string;
}

export type QueryParams = Record<string, string | number | undefined>;

/** Every failure from the API (or from the client itself) is thrown as this. */
export class ApiError extends Error {
  readonly status: number; // 0 = no HTTP response (network, timeout, config, bad data)
  readonly code: string; // api.md error code, e.g. "invalid_token", "validation_failed"
  readonly field: string | null;
  readonly requestId: string | null; // X-Request-Id, for bug reports

  constructor(
    status: number,
    code: string,
    message: string,
    field: string | null = null,
    requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
    this.requestId = requestId;
  }
}

export interface CallOptions {
  method: 'GET' | 'POST';
  path: string;
  params?: QueryParams;
  body?: unknown;
  /** false only for login. Default: true (sends the Bearer token). */
  auth?: boolean;
  /** Retry 503 with backoff (2 s, 5 s, 15 s). Default: GET only. Safe POSTs opt in. */
  retry?: boolean;
  responseType?: 'json' | 'blob';
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RETRY_DELAYS_MS = [2_000, 5_000, 15_000]; // api.md 8.4
const REFRESH_BEFORE_SECONDS = 60; // api.md 3.5: refresh when fewer than 60 s remain
const REQUEST_TIMEOUT_MS = 15_000;

// ---------------------------------------------------------------------------
// In-memory session. The token is never written to localStorage/sessionStorage/cookies.
// ---------------------------------------------------------------------------

let accessToken: string | null = null;
let sessionUser: User | null = null;

function setSession(token: string, user: User): void {
  accessToken = token;
  sessionUser = user;
}

/** Local logout. The API has no logout endpoint (api.md 3.5): deleting the token is the logout. */
export function logout(): void {
  accessToken = null;
  sessionUser = null;
}

export function getSessionUser(): User | null {
  return sessionUser;
}

// ---------------------------------------------------------------------------
// HTTP client
// ---------------------------------------------------------------------------

const http = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: false, // never send cookies (api.md 4.4)
  headers: { Accept: 'application/json' },
});

function getBaseUrl(): string {
  // Vite exposes only variables that start with VITE_ to browser code, so the variable
  // is named VITE_BACKEND_URL in .env.
  const raw: unknown = import.meta.env.VITE_BACKEND_URL;
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new ApiError(0, 'config_error', 'VITE_BACKEND_URL is not set. Add it to Dep_Medcare/.env and restart the dev server.');
  }
  return raw.trim().replace(/\/+$/, '');
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Reads the JWT exp/iat (jwt-decode does NOT verify the signature; the server does). */
function tokenNeedsRefresh(token: string): boolean {
  let payload: JwtPayload;
  try {
    payload = jwtDecode<JwtPayload>(token);
  } catch {
    return false; // not readable: let the server decide (api.md 3.3)
  }
  if (typeof payload.exp !== 'number') return false;

  const remaining = payload.exp - Date.now() / 1000;
  const lifetime = typeof payload.iat === 'number' ? payload.exp - payload.iat : remaining;
  // Refresh at 80% of the lifetime, or when less than 60 s remain.
  return remaining < REFRESH_BEFORE_SECONDS || remaining < lifetime * 0.2;
}

async function sendRequest(
  opts: Pick<CallOptions, 'method' | 'path' | 'params' | 'body' | 'responseType'>,
  bearer: string | null,
): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  const response = await http.request<unknown>({
    method: opts.method,
    url: `${getBaseUrl()}${opts.path}`,
    params: opts.params,
    data: opts.body,
    headers,
    responseType: opts.responseType ?? 'json',
  });
  return response.data;
}

/** Turns any thrown value into an ApiError built from the api.md error envelope. */
export async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof ApiError) return error;
  if (!axios.isAxiosError(error)) return new ApiError(0, 'unknown_error', 'Something went wrong.');

  if (!error.response) {
    return error.code === 'ECONNABORTED'
      ? new ApiError(0, 'timeout', 'The server took too long to respond.')
      : new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.');
  }

  const { status, data, headers } = error.response;
  const rawId = headers['x-request-id'];
  const requestId = typeof rawId === 'string' ? rawId : null;

  // Blob responses (CSV endpoint) arrive as Blob; the error body is JSON inside it.
  let body: unknown = data;
  if (body instanceof Blob) {
    try {
      body = JSON.parse(await body.text());
    } catch {
      body = null;
    }
  }

  const parsed = ErrorBodySchema.safeParse(body);
  if (!parsed.success) {
    return new ApiError(status, 'unexpected_response', `Request failed (${status}).`, null, requestId);
  }
  const { code, message, field } = parsed.data.error;
  return new ApiError(status, code, message ?? `Request failed (${status}).`, field ?? null, requestId);
}

/** Validates the `data` part of a success envelope. Throws ApiError if the shape is wrong. */
export function readData<T>(schema: z.ZodType<T>, body: unknown): T {
  const envelope = z.object({ data: z.unknown() }).safeParse(body);
  if (!envelope.success) {
    throw new ApiError(0, 'unexpected_response', 'The server sent an unexpected response.');
  }
  const result = schema.safeParse(envelope.data.data);
  if (!result.success) {
    throw new ApiError(0, 'unexpected_response', 'The server sent an unexpected response.');
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Token refresh (single flight: many calls hitting the refresh at once make ONE request)
// ---------------------------------------------------------------------------

let refreshInFlight: Promise<void> | null = null;

/** POST /api/v1/auth/refresh with the current (not yet expired) token. */
export function refreshSession(): Promise<void> {
  if (refreshInFlight) return refreshInFlight;

  const current = accessToken;
  if (!current) return Promise.reject(new ApiError(401, 'unauthenticated', 'Missing bearer token.'));

  const request = sendRequest({ method: 'POST', path: '/api/v1/auth/refresh' }, current)
    .then((body) => {
      const data = readData(LoginDataSchema, body);
      setSession(data.access_token, data.user);
    })
    .catch(async (error: unknown) => {
      const apiError = await toApiError(error);
      // invalid_token (expired, revoked, deactivated account): the user must log in again.
      if (apiError.status === 401) logout();
      throw apiError;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  refreshInFlight = request;
  return request;
}

/** Returns a token that is safe to send, refreshing it first when it is close to expiry. */
async function currentAccessToken(): Promise<string> {
  if (accessToken && tokenNeedsRefresh(accessToken)) {
    try {
      await refreshSession();
    } catch (error) {
      // The refresh failed. If we are logged out now, stop. Otherwise keep the current token
      // and let the server decide (a short 503 should not log the user out).
      if (!accessToken) throw error;
    }
  }
  if (!accessToken) throw new ApiError(401, 'unauthenticated', 'Missing bearer token.');
  return accessToken;
}

// ---------------------------------------------------------------------------
// Generic call: used by every dashboard module
// ---------------------------------------------------------------------------

/**
 * Sends one API request and returns the parsed JSON body (or a Blob for CSV).
 * - Adds the Bearer token and refreshes it early when needed.
 * - Retries 503 with backoff only where `retry` allows it (GET by default).
 * - On 401 it clears the session, so the app can send the user to the login screen.
 */
export async function callApi(opts: CallOptions): Promise<unknown> {
  const authenticated = opts.auth !== false;
  const canRetry = opts.retry ?? opts.method === 'GET';

  for (let attempt = 0; ; attempt += 1) {
    try {
      const bearer = authenticated ? await currentAccessToken() : null;
      return await sendRequest(opts, bearer);
    } catch (error) {
      const apiError = await toApiError(error);
      const delay = RETRY_DELAYS_MS[attempt];
      if (canRetry && apiError.status === 503 && delay !== undefined) {
        await sleep(delay);
        continue;
      }
      if (authenticated && apiError.status === 401) logout();
      throw apiError;
    }
  }
}

// ---------------------------------------------------------------------------
// Auth endpoints (api.md 6.1 and 6.3)
// ---------------------------------------------------------------------------

/** POST /api/v1/auth/login. Stores the token in memory and returns the user. The password is not kept. */
export async function login(input: LoginInput): Promise<User> {
  const body = await callApi({
    method: 'POST',
    path: '/api/v1/auth/login',
    auth: false,
    body: { username: input.username, password: input.password },
  });
  const data = readData(LoginDataSchema, body);
  setSession(data.access_token, data.user);
  return data.user;
}
