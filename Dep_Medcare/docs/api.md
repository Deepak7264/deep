# MedCare CRM — API Gateway Guide (v1)

For **frontend (web) and mobile app developers**. It explains how to log in, how the JWT access token works, every endpoint with its exact request and response, all error codes, and the rules the server enforces.

> **How to use this document**
> - Read sections 1–5 once. They explain the rules that apply to **every** request.
> - Then use section 6 (endpoint reference) as a lookup table.
> - Section 9 has copy-paste client code, and section 10 is a checklist. If you are an AI coding assistant, follow section 10 exactly.

---

## Table of contents

1. [Quick start (5 minutes)](#1-quick-start-5-minutes)
2. [Base URL and URL rules](#2-base-url-and-url-rules)
3. [Authentication with JWT](#3-authentication-with-jwt)
4. [Request format](#4-request-format)
5. [Response format, headers and errors](#5-response-format-headers-and-errors)
6. [Endpoint reference](#6-endpoint-reference)
7. [Security, privacy and data-handling policies](#7-security-privacy-and-data-handling-policies)
8. [Caching, background events and availability (Redis, RabbitMQ, circuit breakers)](#8-caching-background-events-and-availability)
9. [Client recipes (copy-paste)](#9-client-recipes-copy-paste)
10. [Checklist for junior developers and AI assistants](#10-checklist-for-junior-developers-and-ai-assistants)
11. [What the API does not do (yet)](#11-what-the-api-does-not-do-yet)
12. [Glossary](#12-glossary)

---

## 1. Quick start (5 minutes)

In all examples, `{BASE_URL}` means the server address your backend team gives you (for example `https://crm.example-clinic.com`). It is **not** written in this document on purpose.

**Step 1: log in and get a token.**

```http
POST {BASE_URL}/api/v1/auth/login
Content-Type: application/json

{"username": "dr.tan", "password": "••••••••"}
```

Response `200 OK`:

```json
{
  "data": {
    "token_type": "Bearer",
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3Mi...<truncated>",
    "expires_in": 300,
    "expires_at": "2026-12-03T09:15:00Z",
    "user": {
      "id": 7,
      "tenant_id": 1,
      "username": "dr.tan",
      "full_name": "Dr. Tan Wei",
      "role": "doctor"
    }
  }
}
```

**Step 2: send the token on every other request.**

```http
GET {BASE_URL}/api/v1/patients?q=lim
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3Mi...<truncated>
```

**Step 3: refresh the token before it expires** (it is short-lived, often only a few minutes):

```http
POST {BASE_URL}/api/v1/auth/refresh
Authorization: Bearer <current token>
```

That is the whole flow. The rest of this document gives the details.

---

## 2. Base URL and URL rules

| Rule | Details |
|---|---|
| Prefix | Every endpoint starts with `/api/v1/`. |
| Alternative path | If the server's URL rewriting is not active, the same API answers at `/api.php/v1/...` (example: `/api.php/v1/patients`). Use `/api/v1/...` unless your backend team tells you otherwise. |
| Protocol | Always use **HTTPS** outside a local developer machine. The token is a password-equivalent. |
| Trailing slash | Ignored. `/api/v1/patients/` is the same as `/api/v1/patients`. |
| Double slashes | Collapsed. `//api//v1/patients` is the same as `/api/v1/patients`. |
| Path ids (`{id}`) | Must be a **positive whole number** with 1–10 digits (`1` to `9999999999`). Anything else (`0`, `-1`, `abc`, `01`, `1.5`) does **not** match the route and returns `404 not_found`. |
| Methods | Only `GET`, `POST` and `OPTIONS`. `HEAD` is treated like `GET`. There is no `PUT`, `PATCH` or `DELETE`. |
| Query string | Allowed on GET endpoints. Repeated or array parameters (`?status[]=x`) are treated as empty. |
| Versioning | `v1` is the only version. A breaking change would appear as `/api/v2/...`. |

---

## 3. Authentication with JWT

### 3.1 The big picture

```
┌────────────┐  1. POST /api/v1/auth/login {username,password}   ┌──────────────┐
│ Web / App  │ ─────────────────────────────────────────────────▶ │ API gateway  │
│  client    │ ◀───────────────────────────────────────────────── │              │
└────────────┘  2. 200 { access_token, expires_in, user }          │  checks the  │
      │                                                            │  password,   │
      │ 3. every other call:                                       │  signs a JWT │
      │    Authorization: Bearer <access_token>                    └──────────────┘
      ▼
  server verifies the signature, expiry, issuer, audience
  → takes YOUR clinic (tenant) and YOUR user id from the token only
  → runs the request for that clinic only
```

- The API is **stateless**. There is no session and no cookie for the API. The only proof of who you are is the `Authorization: Bearer <token>` header.
- The **login endpoint is the only endpoint that works without a token**. Every other endpoint needs a valid token. A new endpoint that does not say otherwise is protected automatically (the gateway "fails closed").
- The web pages of the CRM (the server-rendered `.php` pages) use a cookie. **The API never accepts that cookie.** Even a browser that is logged in to the web pages must send the Bearer header to the API. This protects the API against cross-site request forgery (CSRF).

### 3.2 What is inside the token

A JWT has three parts separated by dots: `header.payload.signature`. The payload is only Base64URL-encoded, **not encrypted**, so anyone holding the token can read it. Nothing secret is inside.

Header:

```json
{ "alg": "HS256", "typ": "JWT" }
```

Payload (claims):

| Claim | Type | Meaning |
|---|---|---|
| `iss` | string | Issuer. Always `"medcare-crm"`. |
| `aud` | string | Audience. Always `"medcare-crm-web"` (the same value for web and mobile clients). |
| `sub` | string | User id, as a string (example `"7"`). |
| `tid` | number | Tenant id = the clinic the user belongs to. |
| `role` | string | `"admin"`, `"doctor"` or `"receptionist"`. |
| `iat` | number | Issued at (Unix seconds). |
| `nbf` | number | Not valid before (Unix seconds). Same as `iat`. |
| `exp` | number | Expiry (Unix seconds). |
| `jti` | string | Random unique token id (32 hex characters). |

The signature is an HMAC-SHA256 computed with a server-only key. **Clients cannot and must not try to verify the signature.** Treat the token as an opaque string: store it, send it, replace it.

### 3.3 How the server checks a token (every protected request)

The server runs these checks in order. If **any** check fails, the response is `401` and the request does nothing.

1. The `Authorization` header must look exactly like `Bearer <token>`. The word `Bearer` is case-insensitive. There must be one or more spaces and then the token, with no spaces inside the token.
   - Missing or malformed header → `401 unauthenticated` ("Missing bearer token.").
2. The algorithm must be `HS256`. Tokens with `"alg": "none"` or any other algorithm are rejected. This blocks algorithm-confusion attacks.
3. The signature must match.
4. Time checks: `exp` must be in the future, and `nbf`/`iat` must not be in the future. **No clock tolerance is applied**, so the server's clock decides.
5. `iss` must be `medcare-crm` and `aud` must be `medcare-crm-web`.
6. `sub` and `tid` must be positive integers, and `exp` must be an integer.
   - Any failure in steps 2–6 → `401 invalid_token` ("The access token is invalid or expired.").

Every 401 response includes a `WWW-Authenticate` header:

```
WWW-Authenticate: Bearer realm="medcare-api"                         (no token sent)
WWW-Authenticate: Bearer realm="medcare-api", error="invalid_token"  (bad / expired token)
```

### 3.4 Tenant (clinic) isolation: the most important rule

- Your **clinic id and user id come only from the token**. The server **never** reads `tenant_id`, `clinic_id`, `user_id` or `recorded_by` from the URL, query string or body. If you send them, they are ignored.
- Every database query is limited to the token's clinic. A record belonging to another clinic behaves exactly as if it does not exist (`404 not_found`, or `422` for a referenced id). The API never says "forbidden" for another clinic's data, so ids from other clinics cannot be discovered.
- The `tenant_id` returned inside records is informational only. Never send it back to the server expecting it to change anything.

### 3.5 Token lifetime and refresh

- Tokens are **short-lived**. The server administrator sets the lifetime, and it is often only a few minutes. **Never hard-code the lifetime.** Always use `expires_in` (seconds from now) or `expires_at` (UTC, ISO-8601) from the login and refresh responses.
- `POST /api/v1/auth/refresh` exchanges a **still-valid** token for a new one with a new expiry.
  - An **expired** token cannot be refreshed. The user must log in again.
  - Recommended: refresh when about 80% of the lifetime has passed (example: lifetime 300 s → refresh after 240 s), or when fewer than 60 seconds remain.
- On refresh (and on `GET /auth/me`) the server **re-reads the user from the database**. If the account has been deactivated or moved to another clinic, the result is `401 invalid_token` ("The account for this token is not active."). Log the user out locally.
- **There is no server-side logout or revocation.** An old token stays valid until its own `exp`, even after a refresh. To "log out", the client deletes its copy of the token. Because tokens are short-lived, the exposure window is small.

### 3.6 Login rules

- `username` and `password` must be **JSON strings** (numbers, `null`, arrays or `true`/`false` are treated as missing).
- Values are **not trimmed**. `"dr.tan "` (trailing space) is a different username. Trim user input in your UI only if your product wants that.
- Usernames are unique across the whole system. You do **not** send a clinic id: the clinic is found from the user account.
- Every login failure returns the **same** answer: `401 invalid_credentials` ("Invalid clinic credentials."). This includes an unknown user, a wrong password and an inactive account. The server also takes the same time to answer in each case, so usernames cannot be guessed. Show a generic message such as "Username or password is incorrect".
- Do not retry a failed login automatically. Add a delay in your UI after repeated failures.

### 3.7 Where to store the token on the client

| Platform | Store the token in | Never store it in |
|---|---|---|
| iOS | Keychain | UserDefaults, plain files, logs |
| Android | EncryptedSharedPreferences / Android Keystore | plain SharedPreferences, logs |
| Web SPA | JavaScript memory (a variable/state store). If it must survive a reload, use `sessionStorage` and accept that the user may need to log in again. | `localStorage` (readable by any XSS), URLs, query strings, analytics |
| Any | — | crash reports, screenshots, console/network logs sent to third parties |

**The password must never be stored.** Keep it only for the duration of the login request.

### 3.8 Roles

The token and user object contain a `role` (`admin`, `doctor`, `receptionist`). **The API v1 does not currently restrict endpoints by role**: every authenticated user of a clinic can call every endpoint. You may use `role` to adapt the UI (for example to hide menus), but never treat hiding a button as security.

---

## 4. Request format

### 4.1 Headers to send

| Header | When | Value |
|---|---|---|
| `Authorization` | Every request except login and `OPTIONS` | `Bearer <access_token>` |
| `Content-Type` | Every `POST` with a body | `application/json` (recommended). `application/x-www-form-urlencoded` and `multipart/form-data` are also accepted, which matches the HTML forms. |
| `Accept` | Optional | `application/json` (the reports CSV export uses `?format=csv`, not this header) |

### 4.2 JSON body rules (POST)

| Rule | What happens if broken |
|---|---|
| Body must be a JSON **object** `{...}` | A JSON array `[...]` → `400 invalid_json` ("Request body must be a JSON object.") |
| Must be valid JSON | `400 invalid_json` ("Request body is not valid JSON.") |
| Maximum nesting depth: 32 levels | `400 invalid_json` |
| Maximum size: **65,536 bytes (64 KB)** | `413 payload_too_large` |
| Non-empty body must use `Content-Type: application/json` (or a form type) | `415 unsupported_media_type` |
| An empty body is allowed and is treated as `{}` | Required fields then fail with `422` |

### 4.3 How field values are read (validation behaviour)

These rules apply to all body fields and query parameters, unless an endpoint says otherwise:

- Strings are **trimmed** (leading/trailing spaces removed) before checking.
- A field that is missing, `null`, an array/object or a boolean (`true`/`false`) is treated as **empty** (`""`).
- Numbers may be sent as JSON numbers (`150.5`) or numeric strings (`"150.5"`). Both work.
- Ids may be sent as `12` or `"12"`. They must be whole numbers ≥ 1.
- Lengths are counted in **characters** (not bytes), so `"Zoë"` is 3 characters.
- Enum fields (status, gender, visit type) are **case-sensitive** unless noted. `"Active"` is not `"active"`.
- Unknown extra fields are ignored, **except** card-related fields on the payment endpoint (see 6.13).
- Validation stops at the **first** invalid field. The error names that field in `error.field`. Fix it and resubmit. You may receive another field error on the next attempt.

### 4.4 CORS (browser apps on a different origin)

- If your web app runs on a different origin (domain/port) from the API, the backend team must add your **exact origin** (example `https://app.example.com`) to the server's allow-list. Until they do, browsers will block the responses. Native mobile apps are not affected by CORS.
- For an allowed origin, the server returns:

  ```
  Access-Control-Allow-Origin: <your exact origin>
  Access-Control-Allow-Methods: GET, POST, OPTIONS
  Access-Control-Allow-Headers: Authorization, Content-Type
  Access-Control-Expose-Headers: X-Request-Id, Location, WWW-Authenticate
  Access-Control-Max-Age: 600
  Vary: Origin
  ```
- **Credentials (cookies) are never allowed.** Do **not** set `credentials: "include"` / `withCredentials = true`. The token goes in the `Authorization` header.
- Preflight `OPTIONS` requests to any `/api/...` path return `204 No Content` with `Allow: GET, POST, OPTIONS` and need no token.

---

## 5. Response format, headers and errors

### 5.1 Success envelope

```json
{
  "data": <object or array>,
  "meta": { ... }
}
```

- `data` is always present on success.
- `meta` appears **only** on endpoints that have extra information (counts, expiry, report range). Code your client so that `meta` may be missing.
- The only non-JSON success response is the CSV export of the revenue report (see 6.14).
- `204 No Content` (only for `OPTIONS`) has no body.

### 5.2 Error envelope

```json
{
  "error": {
    "code": "validation_failed",
    "message": "email must be at most 150 characters.",
    "field": "email"
  }
}
```

- `code`: stable machine-readable value. **Write your client logic against `code` and the HTTP status, never against `message`.**
- `message`: English text for developers. It may change. Show your own localised UI text instead.
- `field`: only present for field-specific errors (mostly `422`). Use it to highlight the input.

### 5.3 Headers on every response

| Header | Value | Why |
|---|---|---|
| `X-Request-Id` | 16 hex characters, e.g. `9f2c4e1a7b3d5c60` | **Include this in every bug report.** The backend team uses it to find the server log line. |
| `Cache-Control` | `no-store` | Responses contain patient data. Do not cache them in HTTP caches. |
| `Pragma` | `no-cache` | Same, for old proxies. |
| `X-Content-Type-Options` | `nosniff` | Browser hardening. |
| `X-Frame-Options` | `DENY` | The API must not be framed. |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | Browser hardening. |
| `Referrer-Policy` | `no-referrer` | Do not leak URLs. |
| `Content-Type` | `application/json; charset=utf-8` (or `text/csv; charset=utf-8` for CSV) | Only when there is a body. |

Extra headers on some responses: `Location` (201 on patient create), `Allow` (405 and OPTIONS), `WWW-Authenticate` (401), `Content-Disposition` (CSV).

Text is UTF-8. Characters such as `é` or `/` are not escaped in JSON.

### 5.4 Complete error code list

| HTTP | `code` | Meaning | What the client should do |
|---|---|---|---|
| 400 | `invalid_json` | Body is not a valid JSON object. | Fix the client code. |
| 401 | `unauthenticated` | No `Authorization: Bearer` header, or a token without a usable user/clinic. | Send the token. If you have none, show the login screen. |
| 401 | `invalid_token` | Token expired, tampered, wrong issuer/audience, or the account is no longer active. | Delete the stored token and show the login screen. (Do **not** call refresh: an invalid token cannot be refreshed.) |
| 401 | `invalid_credentials` | Login failed. | Show "Username or password is incorrect". |
| 404 | `not_found` | Unknown route, invalid id format, or a record that does not exist **in your clinic**. | Show "not found". Do not retry. |
| 405 | `method_not_allowed` | Route exists but not for this HTTP method. The `Allow` header lists valid methods. | Fix the client code. |
| 409 | `patient_not_created` | Patient insert failed, usually because the MRN already exists in this clinic. | Ask the user for a different MRN. |
| 413 | `payload_too_large` | Body over 64 KB. | Send less data. |
| 415 | `unsupported_media_type` | Body sent without `Content-Type: application/json`. | Set the header. |
| 422 | `validation_failed` | A field is missing or invalid. `error.field` names it. | Highlight `error.field` and let the user correct it. |
| 500 | `payment_failed` | The payment transaction failed and was **fully rolled back**. Nothing was saved. | Safe to let the user try again. |
| 500 | `internal_error` | Unexpected server bug. | Show a generic error and report the `X-Request-Id`. |
| 503 | `service_unavailable` | Database or another required back-end service is down, or the server is misconfigured. | Retry later with backoff (see 8.4). |

Order of checks: the route is matched **before** the token is checked. A wrong URL therefore returns `404`/`405` even without a token, and a correct URL without a token returns `401`.

---

## 6. Endpoint reference

### 6.0 Summary table

| # | Method | Path | Auth | Purpose |
|---|---|---|---|---|
| 6.1 | POST | `/api/v1/auth/login` | **No** | Log in, get a token |
| 6.2 | GET | `/api/v1/auth/me` | Bearer | Current user profile |
| 6.3 | POST | `/api/v1/auth/refresh` | Bearer | New token before expiry |
| 6.4 | GET | `/api/v1/routes` | Bearer | List of all API routes and web pages |
| 6.5 | GET | `/api/v1/patients` | Bearer | Search/list patients |
| 6.6 | GET | `/api/v1/patients/{id}` | Bearer | One patient |
| 6.7 | POST | `/api/v1/patients` | Bearer | Create a patient |
| 6.8 | GET | `/api/v1/appointments` | Bearer | List appointments |
| 6.9 | GET | `/api/v1/appointments/summary` | Bearer | Count and fees of scheduled appointments |
| 6.10 | POST | `/api/v1/appointments` | Bearer | Schedule an appointment |
| 6.11 | GET | `/api/v1/invoices` | Bearer | List invoices |
| 6.12 | POST | `/api/v1/invoices/preview-total` | Bearer | Calculate an invoice total (saves nothing) |
| 6.13 | POST | `/api/v1/invoices/{id}/payments` | Bearer | Record a payment |
| 6.14 | GET | `/api/v1/reports/revenue` | Bearer | Revenue per doctor (JSON or CSV) |
| — | OPTIONS | any `/api/...` | No | CORS preflight → `204` |

**Lists are not paginated.** Each list endpoint returns all matching rows for your clinic. Use the filters to keep results small.

**Money** is returned as JSON numbers rounded to 2 decimals (example `150.5` means 150.50). Format it for display yourself. For calculations, convert to integer cents to avoid floating-point errors.

**Dates and times** have no time zone and are in the clinic's local time: dates `YYYY-MM-DD`, date-times `YYYY-MM-DD HH:MM:SS`. Only the token's `expires_at` / `token_expires_at` are UTC (they end with `Z`).

---

### 6.1 POST `/api/v1/auth/login`, log in

**Auth:** none. This is the only public endpoint.

**Body**

| Field | Type | Required | Rules |
|---|---|---|---|
| `username` | string | yes | Not trimmed. Must be a JSON string. |
| `password` | string | yes | Not trimmed. Must be a JSON string. |

```json
{ "username": "dr.tan", "password": "••••••••" }
```

**Success `200`**

```json
{
  "data": {
    "token_type": "Bearer",
    "access_token": "eyJ...<truncated>",
    "expires_in": 300,
    "expires_at": "2026-12-03T09:15:00Z",
    "user": { "id": 7, "tenant_id": 1, "username": "dr.tan", "full_name": "Dr. Tan Wei", "role": "doctor" }
  }
}
```

| Field | Meaning |
|---|---|
| `token_type` | Always `"Bearer"`. |
| `access_token` | The JWT. Send it as `Authorization: Bearer <access_token>`. |
| `expires_in` | Seconds until the token expires (counted from now). |
| `expires_at` | Expiry in UTC, ISO-8601. |
| `user` | The logged-in user. Never contains the password hash. |

**Errors**

| HTTP | code | When |
|---|---|---|
| 422 | `validation_failed` (`field`: `username` or `password`) | Field missing, empty or not a string |
| 401 | `invalid_credentials` | Wrong username/password, inactive account, or the server cannot issue tokens |
| 400 / 413 / 415 | see 5.4 | Body problems |
| 503 | `service_unavailable` | Database unreachable |

---

### 6.2 GET `/api/v1/auth/me`, current user

**Auth:** Bearer. No parameters.

**Success `200`**

```json
{
  "data": { "id": 7, "tenant_id": 1, "username": "dr.tan", "full_name": "Dr. Tan Wei", "role": "doctor" },
  "meta": { "token_expires_at": "2026-12-03T09:15:00Z" }
}
```

The user is re-read from the database, so this is a good "is my session still OK?" check when the app starts.

**Errors:** `401 unauthenticated`, `401 invalid_token` (including "The account for this token is not active."), `503`.

---

### 6.3 POST `/api/v1/auth/refresh`, get a fresh token

**Auth:** Bearer (the current, **not yet expired** token). **Body:** none (send no body or `{}`).

**Success `200`:** exactly the same shape as login (6.1): a new `access_token`, `expires_in`, `expires_at` and `user`.

**Notes**
- Replace your stored token with the new one immediately.
- The old token is not revoked. It stays valid until its own expiry.
- The new token reflects the user's **current** role from the database.

**Errors:** `401 invalid_token` (expired/invalid token or inactive account → go to login), `503` (temporary server problem; retry once after a short delay, and if the token expires in the meantime, go to login).

---

### 6.4 GET `/api/v1/routes`, discover routes

**Auth:** Bearer. Useful for debugging and for generating client stubs.

**Success `200`**

```json
{
  "data": {
    "api": [
      { "method": "POST", "path": "/api/v1/auth/login", "auth": false, "page": "index.php (login form)" },
      { "method": "GET",  "path": "/api/v1/patients/{id}", "auth": true, "page": null }
    ],
    "web": [
      { "path": "/patients.php", "auth": true, "description": "Patient directory, search, inline creation" }
    ]
  }
}
```

- `api[].auth`: whether a Bearer token is required.
- `api[].page`: the existing web page whose behaviour this endpoint copies (documentation only).
- `web[]`: the server-rendered web pages (cookie-based). Clients of the API do not call these.

---

### 6.5 GET `/api/v1/patients`, search patients

**Auth:** Bearer. Same behaviour as the search on the Patients web page.

**Query parameters (all optional)**

| Param | Rules |
|---|---|
| `q` | Up to 100 characters. Matches a **partial** first name or last name (contains, case-insensitive with the default database collation) **or** an **exact** MRN. Empty = no keyword filter. |
| `status` | One of `active`, `inactive`, `pending`, `archived`. Empty or `0` = all statuses. |

Example: `GET /api/v1/patients?q=lim&status=active`

**Success `200`:** sorted by last name, then first name.

```json
{
  "data": [
    {
      "id": 12,
      "tenant_id": 1,
      "mrn": "MRN-000123",
      "first_name": "Mei",
      "last_name": "Lim",
      "dob": "1985-04-12",
      "gender": "F",
      "phone": "+6591234567",
      "email": "mei.lim@example.com",
      "insurance_provider": "AIA",
      "status": "active",
      "full_name": "Mei Lim"
    }
  ],
  "meta": { "count": 1, "active": 1, "pending": 0 }
}
```

| `meta` field | Meaning |
|---|---|
| `count` | Number of rows in `data` |
| `active` | How many rows in `data` have status `active` |
| `pending` | How many rows in `data` have status `pending` |

**Notes**
- `dob` may be `null` (unknown date of birth).
- `national_id`, `address` and `insurance_policy_no` are **not** returned by the search. Use 6.6 for the policy number.
- Results may be **up to 60 seconds old** (server cache, see section 8). A patient created through this API or the web page is visible immediately.

**Errors:** `422 validation_failed` (`q` too long, or invalid `status`), `401`, `503`.

---

### 6.6 GET `/api/v1/patients/{id}`, one patient

**Auth:** Bearer. `{id}` = patient id (positive integer).

**Success `200`**

```json
{
  "data": {
    "id": 12,
    "tenant_id": 1,
    "mrn": "MRN-000123",
    "first_name": "Mei",
    "last_name": "Lim",
    "dob": "1985-04-12",
    "gender": "F",
    "phone": "+6591234567",
    "email": "mei.lim@example.com",
    "insurance_provider": "AIA",
    "insurance_policy_no": "POL-998877",
    "status": "active",
    "created_at": "2026-11-20 10:31:02",
    "updated_at": "2026-11-20 10:31:02",
    "full_name": "Mei Lim"
  }
}
```

**Never returned:** `national_id`, `address`, clinical notes. This is on purpose (privacy policy, section 7). There is no API to read them.

This endpoint is **never cached**: you always get the current database row.

**Errors:** `404 not_found` (no such patient **or** the patient belongs to another clinic: same answer), `401`, `503`.

---

### 6.7 POST `/api/v1/patients`, create a patient

**Auth:** Bearer. Same rules as the "create patient" form on the Patients web page.

**Body**

| Field | Required | Max chars | Rules |
|---|---|---|---|
| `mrn` | **yes** | 32 | Medical record number. Must be unique **within your clinic**. |
| `first_name` | **yes** | 80 | |
| `last_name` | **yes** | 80 | |
| `dob` | no | 10 | Real calendar date `YYYY-MM-DD` (example `1985-04-12`; `2026-02-30` is rejected). Empty → stored as unknown (`null`). |
| `gender` | no | 1 | `M`, `F` or `O` (lower case is accepted and converted to upper case). Empty → `O`. |
| `phone` | no | 32 | Optional `+`, then **7–18 characters** of digits or `-` only. **No spaces, brackets or dots.** Valid: `+6591234567`, `65-9123-4567`. Invalid: `+65 9123 4567`. |
| `email` | no | 150 | Simple format: letters/digits/`.` `_` `-` before `@`, domain, and a 2–6 letter ending. `name@clinic.com` is valid. A domain ending longer than 6 letters (e.g. `.technology`) is rejected. |
| `national_id` | no | 32 | **Write-only.** Stored, but never returned by any endpoint. Send it only over HTTPS and never log it on the client. |
| `address` | no | 1000 | **Write-only**, same rules as `national_id`. |
| `insurance_provider` | no | 100 | |
| `insurance_policy_no` | no | 64 | |

The new patient's `status` is always `active`. A `status` field in the body is ignored.

Example:

```json
{
  "mrn": "MRN-000124",
  "first_name": "Arjun",
  "last_name": "Kumar",
  "dob": "1990-07-01",
  "gender": "M",
  "phone": "+6598765432",
  "email": "arjun.k@example.com",
  "insurance_provider": "Great Eastern",
  "insurance_policy_no": "GE-55555"
}
```

**Success `201 Created`**

```
Location: /api/v1/patients/57
```

```json
{ "data": { "id": 57 } }
```

**Errors**

| HTTP | code | field | When |
|---|---|---|---|
| 422 | `validation_failed` | `mrn` / `first_name` / `last_name` | Missing or too long |
| 422 | `validation_failed` | any field | Too long |
| 422 | `validation_failed` | `dob` | Not a valid `YYYY-MM-DD` date |
| 422 | `validation_failed` | `gender` | Not M/F/O |
| 422 | `validation_failed` | `email` | Message "Invalid email format" |
| 422 | `validation_failed` | `phone` | Message "Invalid phone format" |
| 409 | `patient_not_created` | — | MRN already exists in your clinic (or another database constraint failed) |
| 401 / 503 | | | see 5.4 |

**Do not auto-retry** on a network timeout. Search by MRN first (6.5 `?q=<mrn>`): if the patient exists, the first request succeeded. A retry with the same MRN returns `409`, which is harmless.

---

### 6.8 GET `/api/v1/appointments`, list appointments

**Auth:** Bearer. Same list as the Appointments web page.

**Query parameters (optional)**

| Param | Allowed values |
|---|---|
| `status` | `scheduled`, `completed`, `cancelled`, `no_show` |
| `visit_type` | `consultation`, `follow_up`, `lab_review`, `vaccination` |

Example: `GET /api/v1/appointments?status=scheduled&visit_type=follow_up`

**Success `200`:** newest `appointment_date` first.

```json
{
  "data": [
    {
      "id": 301,
      "patient_id": 12,
      "doctor_id": 7,
      "appointment_date": "2026-12-05 14:30:00",
      "duration_minutes": 30,
      "visit_type": "follow_up",
      "status": "scheduled",
      "consultation_fee": 80,
      "mrn": "MRN-000123",
      "first_name": "Mei",
      "last_name": "Lim",
      "doctor_name": "Dr. Tan Wei",
      "patient_name": "Mei Lim"
    }
  ],
  "meta": { "count": 1 }
}
```

**Never returned:** `chief_complaint` and `clinical_notes` (clinical privacy). `chief_complaint` is **write-only** (see 6.10).

**Errors:** `422 validation_failed` (`status` or `visit_type` not allowed), `401`, `503`.

---

### 6.9 GET `/api/v1/appointments/summary`, scheduled summary

**Auth:** Bearer. No parameters.

**Success `200`**

```json
{ "data": { "total_scheduled": 14, "projected_fees": 1120.0 } }
```

- `total_scheduled`: number of appointments with status `scheduled` in your clinic (all dates, past and future).
- `projected_fees`: sum of their `consultation_fee`.

---

### 6.10 POST `/api/v1/appointments`, schedule an appointment

**Auth:** Bearer.

**Body**

| Field | Required | Rules |
|---|---|---|
| `patient_id` | **yes** | Positive integer. Must be a patient of **your** clinic. |
| `doctor_id` | **yes** | Positive integer. Must be a user of **your** clinic (use the ids your clinic gives you for doctors). |
| `appointment_date` | **yes** | Clinic local time. One of: `YYYY-MM-DD HH:MM`, `YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DDTHH:MM`, `YYYY-MM-DDTHH:MM:SS`. **No time zone, no `Z`, no milliseconds.** Must be a real date/time (`2026-02-30 10:00` is rejected). |
| `visit_type` | no | `consultation` (default when empty), `follow_up`, `lab_review`, `vaccination`. |
| `chief_complaint` | no | Max 255 characters. **Write-only** (never returned). |
| `consultation_fee` | no | Number from `0` to `99999999.99`. Default `0`. Stored with 2 decimals. |

Example:

```json
{
  "patient_id": 12,
  "doctor_id": 7,
  "appointment_date": "2026-12-05 14:30",
  "visit_type": "follow_up",
  "chief_complaint": "Review blood test",
  "consultation_fee": 80
}
```

**Success `201 Created`**

```json
{ "data": { "id": 302, "status": "scheduled" } }
```

- New appointments always start as `scheduled` with a 30-minute duration.
- There is **no** `Location` header for appointments.
- The server does not check for double bookings or past dates. Do that in your UI if your product requires it.

**Errors**

| HTTP | code | field | When |
|---|---|---|---|
| 422 | `validation_failed` | `patient_id` / `doctor_id` | Not a positive integer |
| 422 | `validation_failed` | `appointment_date` | Missing or wrong format |
| 422 | `validation_failed` | `visit_type` | Not an allowed value |
| 422 | `validation_failed` | `chief_complaint` | Longer than 255 |
| 422 | `validation_failed` | `consultation_fee` | Not a number or out of range |
| 422 | `validation_failed` | `patient_id` or `doctor_id` | Message "Patient or doctor not found for this clinic." |
| 401 / 503 | | | see 5.4 |

**Do not auto-retry** after a timeout. A retry creates a second appointment. Reload the list (6.8) first.

---

### 6.11 GET `/api/v1/invoices`, list invoices

**Auth:** Bearer. Same list as the Billing web page.

**Query parameters (optional)**

| Param | Allowed values |
|---|---|
| `status` | `unpaid`, `partial`, `paid`, `void` |

**Success `200`:** sorted by `total_due`, highest first.

```json
{
  "data": [
    {
      "id": 88,
      "tenant_id": 1,
      "invoice_no": "INV-2026-0088",
      "patient_id": 12,
      "appointment_id": 301,
      "subtotal": 200.0,
      "discount_percent": 10.0,
      "insurance_coverage": 50.0,
      "tax_amount": 16.2,
      "total_due": 146.2,
      "amount_paid": 0.0,
      "payment_method": "cash",
      "status": "unpaid",
      "issued_date": "2026-12-01",
      "paid_at": null,
      "first_name": "Mei",
      "last_name": "Lim",
      "mrn": "MRN-000123",
      "patient_name": "Mei Lim"
    }
  ],
  "meta": { "count": 1 }
}
```

- `appointment_id` and `paid_at` may be `null`.
- Card data (even the last 4 digits) is never returned.
- Results may be **up to 60 seconds old**. A payment recorded through this API or the web page is visible immediately.
- Outstanding amount for an invoice = `total_due - amount_paid` (calculate it in cents).

**Errors:** `422 validation_failed` (`status` not allowed), `401`, `503`.

---

### 6.12 POST `/api/v1/invoices/preview-total`, calculate a total

**Auth:** Bearer. **Saves nothing.** Use it to show a live total while the user fills in a billing form. It uses exactly the same calculation as the Billing page.

**Body**

| Field | Required | Range | Default |
|---|---|---|---|
| `subtotal` | **yes** | 0 – 99999999.99 | — |
| `discount_percent` | no | 0 – 100 | 0 |
| `insurance_coverage` | no | 0 – 99999999.99 | 0 |

**The calculation (in this exact order):**

```
discount_amount = subtotal × discount_percent / 100
after_discount  = subtotal − discount_amount
tax_amount      = round(after_discount × 9%, 2)          ← GST 9%, on the amount BEFORE insurance
total_due       = round(after_discount − insurance_coverage + tax_amount, 2)
```

Worked example. Request:

```json
{ "subtotal": 200, "discount_percent": 10, "insurance_coverage": 50 }
```

Response `200`:

```json
{
  "data": {
    "subtotal": 200.0,
    "discount_amount": 20.0,
    "insurance_coverage": 50.0,
    "tax_amount": 16.2,
    "total_due": 146.2
  }
}
```

**Important:**
- **Do not re-implement this formula in the app.** Always call this endpoint so the numbers match the server.
- `total_due` **can be negative** when insurance is larger than the discounted amount plus tax. The server does not clamp it to 0 at present (this business rule is under review by Finance). Display the value as returned and do not "fix" it on the client.

**Errors:** `422 validation_failed` (`subtotal` missing; any field not a number or out of range), `401`.

---

### 6.13 POST `/api/v1/invoices/{id}/payments`, record a payment

**Auth:** Bearer. `{id}` = invoice id. Same behaviour as "record payment" on the Billing page.

**Body**

| Field | Required | Rules |
|---|---|---|
| `amount` | **yes** | Number from `0.01` to `99999999.99`. |
| `payment_method` | **yes** | 1–32 characters, letters and `_` only, converted to lower case. Typical values: `cash`, `card`, `insurance`, `bank_transfer`. |

```json
{ "amount": 100, "payment_method": "card" }
```

**🚫 Card data is forbidden.** If the body contains **any** of these keys, the request is rejected with `422 validation_failed` (`field` = that key) **before anything else is read**, even if the value is empty:

```
card_number, card_no, pan, cvv, cvc, card_cvv, expiry, card_expiry
```

Card payments are processed by your payment terminal or provider. Send only `payment_method: "card"` and the amount to this API.

**Success `201 Created`**

```json
{
  "data": {
    "reference_no": "PAY-20261203091502-417",
    "new_paid": 100,
    "status": "partial"
  }
}
```

| Field | Meaning |
|---|---|
| `reference_no` | Unique payment reference. Show it on the receipt. |
| `new_paid` | The invoice's total `amount_paid` after this payment. |
| `status` | `paid` if `new_paid` ≥ the invoice's `total_due`, otherwise `partial`. |

**How it works on the server (why it is safe):**
- The invoice row is **locked**, the payment is inserted, and the invoice is updated in **one database transaction**. Two people paying at the same time cannot overwrite each other.
- If anything fails, **everything is rolled back**: you get `500 payment_failed` and nothing was saved.
- The user who recorded the payment is taken from the token. You cannot set it.

**Business rules to enforce in your UI** (the server does not block these yet; the rules are under review):
- The server **accepts overpayments** (amount larger than the outstanding balance). Check `amount ≤ total_due − amount_paid` in the UI.
- The server **accepts payments on `void` invoices** and would mark them `paid`. Do not offer "pay" for `void` invoices.

**⚠ Not idempotent.** Sending the same request twice records **two** payments. On a network timeout or a lost response, **do not retry automatically**. Reload the invoice list (6.11) and compare `amount_paid` before asking the user to try again. (`500 payment_failed` is the one case where a retry is safe, because nothing was saved.)

**Errors**

| HTTP | code | field | When |
|---|---|---|---|
| 422 | `validation_failed` | a card key | Card data sent |
| 422 | `validation_failed` | `amount` | Missing, not a number, < 0.01 or too large |
| 422 | `validation_failed` | `payment_method` | Missing or contains other characters |
| 404 | `not_found` | — | Invoice does not exist in your clinic |
| 500 | `payment_failed` | — | Rolled back; nothing saved; safe to retry |
| 401 / 503 | | | see 5.4 |

---

### 6.14 GET `/api/v1/reports/revenue`, revenue per doctor

**Auth:** Bearer. Same report as the Reports web page.

**Query parameters**

| Param | Rules |
|---|---|
| `from` | `YYYY-MM-DD`. Must be sent **together with** `to`. |
| `to` | `YYYY-MM-DD`. Must be sent **together with** `from`. `from` must not be after `to`. |
| `format` | `json` (default) or `csv`. |

- Without `from`/`to`: all invoices of your clinic.
- With `from`/`to`: invoices whose `issued_date` is between them, **both days included**.
- `void` invoices are **excluded**. Invoices without an appointment or doctor are grouped under `"Unassigned"`.

**Success `200` (JSON)**: doctors sorted by `billed`, highest first.

```json
{
  "data": {
    "doctors": [
      { "doctor": "Dr. Tan Wei", "billed": 1460.5, "collected": 1200.0, "invoices": ["INV-2026-0088", "INV-2026-0091"] },
      { "doctor": "Unassigned",  "billed": 120.0,  "collected": 0.0,    "invoices": ["INV-2026-0090"] }
    ],
    "totals": { "billed": 1580.5, "collected": 1200.0, "outstanding": 380.5 }
  },
  "meta": { "from": "2026-11-01", "to": "2026-11-30" }
}
```

`meta.from` and `meta.to` are `null` when no range was given.

**Success `200` (CSV)**, `GET /api/v1/reports/revenue?from=2026-11-01&to=2026-11-30&format=csv`

```
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="clinic_report.csv"
```

```csv
Doctor,Billed,Collected,Invoices
Dr. Tan Wei,1460.50,1200.00,INV-2026-0088; INV-2026-0091
Unassigned,120.00,0.00,INV-2026-0090
```

- Columns: `Doctor`, `Billed`, `Collected`, `Invoices` (invoice numbers joined with `"; "`).
- Money always has 2 decimals with a `.` decimal point.
- **Spreadsheet-formula protection:** a cell that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'` so Excel or Sheets will not run it as a formula. Do not remove it.
- To download in a browser, fetch with the `Authorization` header and save the response blob. A plain `<a href>` link will not send the token and will fail with `401`.

**Errors:** `422 validation_failed` (`field` = `format`, `from` or `to`), `401`, `503`.

---

## 7. Security, privacy and data-handling policies

These policies are enforced by the server. **Your client must follow the matching client-side rules.**

### 7.1 What the server guarantees

| Policy | How it is enforced |
|---|---|
| Authentication required | Every route except login needs a valid Bearer JWT. New routes are protected by default. |
| Algorithm pinning | Only HS256 tokens signed by the server are accepted. `alg: none` and other algorithms are rejected. |
| Tenant isolation | Clinic and user come only from the token. Every query is limited to that clinic. Other clinics' records look like "not found". |
| No CSRF via cookies | The API ignores cookies and only accepts the `Authorization` header. CORS never allows credentials. |
| Personal data minimisation | National id, address, clinical notes, chief complaint and all card data are **never** returned. |
| Card data refused | Payment requests containing card fields are rejected before they are read. Card data is never stored or logged. |
| Input validation | Lengths, formats and allowed values are checked before anything is saved. Ids in URLs must be positive integers. |
| Safe database access | Parameterised queries only. Multi-table writes (payments) run in a transaction. |
| Password security | Passwords are checked against strong one-way hashes (bcrypt/argon2). The server never returns or logs passwords. |
| Login enumeration protection | Same error and similar response time for an unknown user and a wrong password. |
| Logging without personal data | Server logs contain the request id, route template and error type only: no bodies, tokens, query strings or field values. |
| No caching of responses | `Cache-Control: no-store` on every response. |
| Secrets stay on the server | Signing keys, database and service credentials are never sent to clients and are not needed by clients. |

### 7.2 What your client must do

1. **Use HTTPS** for every call outside local development.
2. **Store the token securely** (section 3.7). Never put it in a URL, query string, log, analytics event or crash report.
3. **Never log request or response bodies** that contain patient data. When logging, keep only method, path template, status and `X-Request-Id`.
4. **Never send card numbers, CVV or expiry dates** to this API.
5. **Do not cache patient data on disk.** Keep it in memory. Clear it on logout and when the app goes to the background for a long time (mobile).
6. **Do not send `tenant_id` / `user_id`** expecting them to be used. The server ignores them.
7. **Show generic error messages** to users. Use `error.field` to highlight inputs. Do not show stack traces or raw server text.
8. **Log out locally** on any `401 invalid_token`: delete the token and the cached data.
9. **Do not auto-retry POST requests** that create things (patients, appointments, payments). See the notes in 6.7, 6.10 and 6.13.
10. **Never share test screenshots or test logs** that contain real patient data.

---

## 8. Caching, background events and availability

The API gateway runs on top of three back-end services. You never talk to them directly and need no addresses or credentials for them, but they explain some behaviour you will see.

| Service | Role | Required? |
|---|---|---|
| Database (MariaDB) | Source of truth for all data | **Yes**. If it is down, the API returns `503`. |
| Redis | Short-lived cache for some lists | No. If it is down, the API still works (maybe a little slower). |
| RabbitMQ | Internal event messages for background workers | No. If it is down, the API still works. |

### 8.1 Redis cache: what you will notice

| Endpoint | Cached? | Max age | Cleared immediately when |
|---|---|---|---|
| `GET /patients` (search) | Yes, per clinic + per search | 60 s | A patient is created (API or web page) |
| `GET /invoices` | Yes, per clinic + per status | 60 s | A payment is recorded (API or web page) |
| `GET /patients/{id}` | **No** | — | — |
| Appointments, reports, auth | **No** | — | — |

- The cache is always **separated per clinic**. One clinic can never receive another clinic's cached rows.
- Search words are hashed before they are used as cache keys, and the cache never stores national ids or addresses.
- Data changed **outside** these flows (for example a direct database correction by an administrator) can appear up to 60 seconds later in the cached lists. If a user says "I don't see the change", wait a minute or open the detail endpoint.
- The HTTP cache is separate: your client must **not** cache responses (`Cache-Control: no-store`).

### 8.2 RabbitMQ events: what you will notice

After a successful write, the server publishes an internal event for background workers (for example notifications or accounting sync):

| Event | Published after | Contains |
|---|---|---|
| `patient.created` | 6.7 create patient | patient id and clinic id only |
| `billing.payment.recorded` | 6.13 record payment | invoice id, reference, amount, new total paid, status, method, recording user id, clinic id |

- Events **never** contain names, contact details, national ids, addresses, notes or card data. The publisher refuses such fields.
- Events are sent **after** the data is saved. If the message broker is down, your request **still succeeds** and the event is skipped (logged on the server).
- **Clients cannot subscribe to these events.** There is no WebSocket or push channel in v1. To see changes made by other users, reload the list (for example on screen focus or with pull-to-refresh). Do not poll more often than every 30 seconds.

### 8.3 Circuit breakers

Each back-end service is protected by a circuit breaker. After repeated failures, the server stops trying that service for a short cool-down (about half a minute by default) and then tests it again with a single request.

- Redis or RabbitMQ down → skipped instantly; your requests keep working.
- Database down → requests fail **quickly** with `503 service_unavailable` instead of hanging.

### 8.4 How to handle `503`

```
attempt 1 fails with 503 → wait 2 s  → retry (GET requests only)
attempt 2 fails with 503 → wait 5 s  → retry
attempt 3 fails with 503 → wait 15 s → retry
still failing             → show "Service temporarily unavailable, please try again later"
```

- Retry only **GET** requests (and `POST /auth/refresh`, `POST /invoices/preview-total`) automatically. For other POSTs see the idempotency notes in section 6.
- If the server cannot start at all, the response is still JSON `503` with `code: "service_unavailable"`, but it may not contain an `X-Request-Id` header.

---

## 9. Client recipes (copy-paste)

These are **examples for your app**. They are not part of the server.

### 9.1 curl

```bash
BASE_URL="https://your-api-host"   # ask the backend team

# Login → read the token from data.access_token
curl -s -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"dr.tan","password":"<password>"}'

TOKEN="<paste access_token here>"

curl -s "$BASE_URL/api/v1/auth/me"                         -H "Authorization: Bearer $TOKEN"
curl -s "$BASE_URL/api/v1/patients?q=lim&status=active"   -H "Authorization: Bearer $TOKEN"
curl -s "$BASE_URL/api/v1/patients/12"                    -H "Authorization: Bearer $TOKEN"

curl -s -X POST "$BASE_URL/api/v1/patients" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"mrn":"MRN-000124","first_name":"Arjun","last_name":"Kumar","gender":"M"}'

curl -s "$BASE_URL/api/v1/appointments?status=scheduled"   -H "Authorization: Bearer $TOKEN"
curl -s "$BASE_URL/api/v1/appointments/summary"            -H "Authorization: Bearer $TOKEN"

curl -s -X POST "$BASE_URL/api/v1/appointments" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"patient_id":12,"doctor_id":7,"appointment_date":"2026-12-05 14:30","visit_type":"follow_up","consultation_fee":80}'

curl -s "$BASE_URL/api/v1/invoices?status=unpaid"          -H "Authorization: Bearer $TOKEN"

curl -s -X POST "$BASE_URL/api/v1/invoices/preview-total" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"subtotal":200,"discount_percent":10,"insurance_coverage":50}'

curl -s -X POST "$BASE_URL/api/v1/invoices/88/payments" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"amount":100,"payment_method":"cash"}'

curl -s "$BASE_URL/api/v1/reports/revenue?from=2026-11-01&to=2026-11-30" -H "Authorization: Bearer $TOKEN"
curl -s -o clinic_report.csv \
  "$BASE_URL/api/v1/reports/revenue?from=2026-11-01&to=2026-11-30&format=csv" -H "Authorization: Bearer $TOKEN"

curl -s -X POST "$BASE_URL/api/v1/auth/refresh" -H "Authorization: Bearer $TOKEN"
```

> Do not paste real tokens or real patient data into shared terminals, tickets or chat.

### 9.2 TypeScript / JavaScript (web or React Native)

```ts
// api.ts: minimal MedCare API client with automatic token refresh.
const BASE_URL = "https://your-api-host"; // from your app config, not hard-coded secrets

type Session = { token: string; expiresAt: number }; // expiresAt = epoch ms
let session: Session | null = null;                    // keep in memory (see section 3.7)
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public field?: string,
    public requestId?: string | null,
  ) { super(message); }
}

function saveSession(data: { access_token: string; expires_in: number }) {
  session = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  if (refreshTimer) clearTimeout(refreshTimer);
  // Refresh at 80% of the lifetime (never hard-code the lifetime).
  refreshTimer = setTimeout(() => { refresh().catch(logoutLocal); }, data.expires_in * 800);
}

export function logoutLocal() {
  session = null;
  if (refreshTimer) clearTimeout(refreshTimer);
  // also clear any in-memory patient data and navigate to the login screen
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ data: T; meta?: any }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (session) headers.Authorization = `Bearer ${session.token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    // never: credentials: "include"
  });

  const requestId = res.headers.get("X-Request-Id");
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const err = json?.error ?? { code: "unknown", message: "Unexpected response" };
    if (res.status === 401 && err.code === "invalid_token") logoutLocal();
    throw new ApiError(res.status, err.code, err.message, err.field, requestId);
  }
  return json;
}

export async function login(username: string, password: string) {
  const { data } = await request<any>("POST", "/api/v1/auth/login", { username, password });
  saveSession(data);
  return data.user;
}

export async function refresh() {
  const { data } = await request<any>("POST", "/api/v1/auth/refresh");
  saveSession(data);
}

// Examples
export const searchPatients = (q = "", status = "") =>
  request<any[]>("GET", `/api/v1/patients?${new URLSearchParams({ q, status })}`);
export const getPatient       = (id: number) => request<any>("GET", `/api/v1/patients/${id}`);
export const createPatient    = (p: object)  => request<{ id: number }>("POST", "/api/v1/patients", p);
export const previewTotal     = (b: object)  => request<any>("POST", "/api/v1/invoices/preview-total", b);
export const recordPayment    = (invoiceId: number, amount: number, payment_method: string) =>
  request<any>("POST", `/api/v1/invoices/${invoiceId}/payments`, { amount, payment_method }); // never auto-retry

// CSV download in a browser (a plain <a href> cannot send the token)
export async function downloadRevenueCsv(from: string, to: string) {
  const res = await fetch(`${BASE_URL}/api/v1/reports/revenue?from=${from}&to=${to}&format=csv`, {
    headers: { Authorization: `Bearer ${session?.token ?? ""}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: "clinic_report.csv" });
  a.click();
  URL.revokeObjectURL(url);
}
```

### 9.3 Handling a 422 in a form (pseudo-code)

```
try:
    createPatient(form)
catch ApiError e:
    if e.status == 422 and e.field:   form.showErrorOn(e.field, localisedTextFor(e.field))
    elif e.status == 409:              form.showErrorOn("mrn", "This MRN is already used")
    elif e.status == 401:              goToLogin()
    elif e.status == 503:              showBanner("Service temporarily unavailable")
    else:                              showBanner("Something went wrong (ref: " + e.requestId + ")")
```

---

## 10. Checklist for junior developers and AI assistants

Follow every line. Each line is a rule, not a suggestion.

**Auth**
- [ ] Call `POST /api/v1/auth/login` with JSON `{"username","password"}` (strings) to get `data.access_token`.
- [ ] Send `Authorization: Bearer <access_token>` on **every** other request.
- [ ] Never send cookies; never use `credentials: "include"`.
- [ ] Read the lifetime from `expires_in`; never assume a fixed number.
- [ ] Call `POST /api/v1/auth/refresh` before expiry; replace the stored token with the new one.
- [ ] On `401 invalid_token` → delete the token, clear data, go to login. Do **not** call refresh.
- [ ] On `401 invalid_credentials` → show a generic "incorrect username or password".
- [ ] Logout = delete the token locally (there is no logout endpoint).

**Requests**
- [ ] Use `/api/v1/...` paths exactly as in section 6. Ids in paths are positive integers.
- [ ] POST bodies are JSON **objects** with `Content-Type: application/json`, under 64 KB.
- [ ] Never send `tenant_id`, `user_id` or `recorded_by`; the server ignores them.
- [ ] Dates: `YYYY-MM-DD`. Appointment date-times: `YYYY-MM-DD HH:MM` (no time zone).
- [ ] Phone: `+` and digits/hyphens only, 7–18 characters, no spaces.
- [ ] Enum values are lower case exactly as listed (gender is `M`/`F`/`O`).

**Responses**
- [ ] Success → read `data`; `meta` may be missing.
- [ ] Error → branch on HTTP status + `error.code`; highlight `error.field` when present; never show `error.message` raw to end users.
- [ ] Save `X-Request-Id` and include it in error reports.
- [ ] Lists are not paginated; use filters.
- [ ] Money values are numbers; compute in integer cents; display with 2 decimals.

**Safety**
- [ ] Never send card numbers/CVV/expiry. Payment body = `{amount, payment_method}` only.
- [ ] Never auto-retry POSTs that create data (patients, appointments, payments). Reload and check first.
- [ ] Never log tokens, passwords or patient data. Never store patient data on disk.
- [ ] Use the preview endpoint for invoice totals; do not re-implement the formula.
- [ ] Block overpayments and payments on `void` invoices in the UI.
- [ ] Retry only GETs on `503`, with backoff (2 s, 5 s, 15 s).

---

## 11. What the API does not do (yet)

Plan your app around these limits. Ask the backend team before building workarounds.

| Not available | Workaround for now |
|---|---|
| Update or delete patients, appointments or invoices (`PUT`/`PATCH`/`DELETE`) | Use the web pages |
| Create invoices | Use the Billing web page |
| Read national id, address, clinical notes, chief complaint | Not available through the API by design |
| List doctors/users | Ask the backend team for the doctor ids of your clinic |
| Pagination, sorting parameters | Use filters (`q`, `status`, `visit_type`, `from`/`to`) |
| Logout / token revocation | Delete the token locally; tokens expire quickly |
| Role-based permissions | All authenticated users of a clinic can call all endpoints |
| Push notifications / WebSocket | Reload lists (pull-to-refresh or on screen focus) |
| Idempotency keys | Do not auto-retry create/payment POSTs |
| Server-side overpayment and void-invoice checks | Enforce them in the UI (section 6.13) |
| Public health-check endpoint | Use the result of a normal call |

---

## 12. Glossary

| Term | Meaning |
|---|---|
| **API gateway** | The single entry point at `/api/v1/*` that checks the token, validates input and calls the CRM's business logic. |
| **JWT** | JSON Web Token: a signed string proving who you are. Format `header.payload.signature`. |
| **Bearer token** | A token sent as `Authorization: Bearer <token>`. Whoever holds it is treated as the user, so keep it secret. |
| **Claim** | A field inside the JWT payload (`sub`, `tid`, `exp`, ...). |
| **Tenant** | A clinic. Every user and record belongs to exactly one tenant. |
| **MRN** | Medical Record Number, the clinic's own patient identifier, unique per clinic. |
| **PII** | Personally Identifiable Information (names, contact details, ids, addresses, clinical data). |
| **PCI DSS** | Payment-card security standard. The reason this API never accepts card data. |
| **Idempotent** | Safe to repeat. GETs are idempotent; the create and payment POSTs in this API are **not**. |
| **CORS** | Browser rule that controls which websites can call the API. |
| **Circuit breaker** | Server mechanism that stops calling a failing service for a short time, so requests fail fast instead of hanging. |
| **Fail-open / fail-closed** | Fail-open: continue without an optional service (cache, queue). Fail-closed: refuse the request when security cannot be guaranteed (auth, database). |
| **GST** | Goods and Services Tax, 9%, applied by the invoice total calculation. |
