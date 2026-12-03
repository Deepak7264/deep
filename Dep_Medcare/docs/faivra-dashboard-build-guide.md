# Faivra AI Command Center — Complete Build Guide

**Stack:** React 19 · Vite 8 · TypeScript 7 · Bun · plain CSS (no Tailwind)
**Backend:** PHP REST API (JWT) · Redis (server side) · RabbitMQ (live updates over Web STOMP)
**Guide version:** 2026-12-03 · library versions checked against registry.npmjs.org on this date

This file is written for an AI coding model. It contains **every file, in full**, plus the contract the PHP backend must follow. Work through it top to bottom. Do not skip steps and do not improvise.

---

## 0. Rules for the AI model (read before writing any code)

1. **Follow the steps in order.** Create each file exactly as written, at exactly the path shown. Copy code blocks verbatim.
2. **Do not install, add, remove or upgrade any package.** The packages are already installed with exact versions (see section 2). If you think something is missing, re-read this guide; it is not.
3. **Do not edit `src/styles/faivra-dashboard.css`.** It is supplied as a separate file and already contains every class the components use. Never invent new class names; never use Tailwind; never add CSS-in-JS.
4. **TypeScript is strict.** No `any`. No `enum` (the config uses `erasableSyntaxOnly`). Use `import type { X }` for type-only imports (the config uses `verbatimModuleSyntax`). Import app files with the `@/` alias, e.g. `import { env } from '@/config/env'`.
5. **Security rules that must never be broken:**
   - Never store the access token in `localStorage`, `sessionStorage` or a non-httpOnly cookie. It lives only in memory (`src/auth/authStore.ts`).
   - Never use `dangerouslySetInnerHTML` except with the output of `sanitizeHtml()` from `src/lib/sanitize.ts`.
   - Never put secrets in `VITE_*` environment variables (they are public, bundled into the browser code).
   - Every payload from the backend goes through a zod schema (`src/api/schemas.ts`) before use.
   - Never navigate to a URL that came from the server unless it passed `safeRedirectPath()` or `InternalPathSchema`.
6. **The browser never talks to Redis.** Redis is used only by PHP (see section 3). There is no Redis package in the frontend, on purpose.
7. When a step says "run", run the command and fix any error before continuing. The final checks are in section 10.
8. If an icon import from `lucide-react` ever fails, open https://lucide.dev/icons, find the closest icon and use its PascalCase name. Do not install another icon package.

---

## 1. What you are building

A single dashboard screen called **AI Command Center** for an agency ("Northwind Studio") that uses seven AI agents. Agents answer calls, draft emails, write proposals, etc. **Nothing leaves the studio until a person approves it.** The screen shows who is working, what needs approval and a live activity feed.

### 1.1 Layout map (desktop, 1880 × 960 reference)

```
┌──────┬──────────────────────────────────────────────────────────────────────────────────────┬──┐
│ RAIL │ TOPBAR: [NS Northwind Studio ⇅] [🔍 Search contacts, deals, calls… Ctrl K]            │T │
│ 78px │                                   [✦ Ask AI(green)] [+ Create(dark)] ☾ 🔔• (avatar)   │R │
│ wide │──────────────────────────────────────────────────────────────────────────────────────│Y │
│      │ VIEW TABS: [■ AI operations | Sales pipeline | Agency delivery]                       │  │
│ logo │                                                                                      │M │
│ ◎ ←active  chip "AI Command Center"  Thursday, December 3, 2026                             │E │
│ ↗    │ H1  "Good morning, Alex. Your AI team is on it."   (≈50px, bold, tight)              │  │
│ ▢    │ lead "Seven agents answer, draft, follow up…"              [📞 Live call demo(lime)]  │ ●│
│ 🤖•  │ ┌ STATS: Agents working 6/7 │ Handled today 22 │ Hours saved 323 │ Drafts approved 92% ┐ │
│ 📥•  │ └────────────────────────────────────────────────────────────────────────────────────┘ │
│ ──   │ ┌ CARD "Your AI team"   ● working ● needs you ◌ paused ┐ ┌ CARD "Waiting for you" (6) ┐ │
│ 💬   │ │                      [Ava]                            │ │ Nothing leaves Faivra…     │ │
│ ⇄    │ │        [Atlas]   (orbit rings)          [Remy]        │ │ ┌ stacked approval card ┐  │ │
│ 📄   │ │                    (  6  )                            │ │ │ Sage        Yesterday │  │ │
│ ◔    │ │  [Sage]          waiting for you          [Nova]      │ │ │ Recovery plan for …   │  │ │
│ ──   │ │            [Iris]               [Otto]                │ │ └───────────────────────┘  │ │
│ 👥   │ │  lines + moving dots from each agent to the centre    │ │ [⚡Start review mode →] A E R│ │
│ 🏢   │ └───────────────────────────────────────────────────────┘ └────────────────────────────┘ │
│ 🤝   │                                                            ┌ CARD "Agent activity" Live ┐ │
│ ──   │                                                            │ feed items …               │ │
│ ⚙    │  (robot "Hi!")      ┌ DOCK: 🔍 Jump to…  Ctrl K │ ✦ Ask AI │ [⚡ Review (6) →] ┐          │
│ [✦]  │                     └──────────────────────────────────────────────────────┘           │
└──────┴──────────────────────────────────────────────────────────────────────────────────────┴──┘
```

### 1.2 Component → file → CSS classes

| Area in the design | Component (file) | Main CSS classes |
|---|---|---|
| Left rail | `Rail` (`src/components/layout/Rail.tsx`) | `.rail` `.rail__logo` `.rail__nav` `.rail__item` `.is-active` `.rail__badge--green/--ink` `.rail__divider` `.rail__footer` `.rail__ai` `.logo-mark` |
| Top bar | `Topbar` (`src/components/layout/Topbar.tsx`) | `.topbar` `.workspace-switcher` `.search-trigger` `.kbd-group` `.kbd` `.btn--ai` `.btn--primary` `.icon-btn` `.icon-btn__dot` `.avatar` `.menu` `.menu__item` |
| View tabs | `ViewTabs` (`src/features/dashboard/DashboardHeader.tsx`) | `.view-tabs` `.view-tab` `.is-active` `.view-tab__title` `.view-tab__sub` |
| Greeting | `Hero` (same file) | `.hero` `.chip` `.hero__date` `.hero__title` `.hero__lead` `.btn--soft` |
| 4 numbers | `StatsStrip` (same file) | `.stats` `.stat` `.stat__label` `.stat__value` |
| "Your AI team" | `TeamOrbit` (`src/features/team/TeamOrbit.tsx`) | `.team-card` `.legend` `.orbit` `.orbit__links` `.orbit__link--active/--paused` `.orbit__packet` `.orbit__rings` `.orbit__ring--*` `.orbit__core` `.orbit__count` `.agent-node` `.agent-node__tile/__count/__status/__name/__role/__chip` `.pulse-dots` |
| "Waiting for you" | `WaitingCard` (`src/features/approvals/WaitingCard.tsx`) | `.waiting-card` `.count-pill` `.approval-stack` `.approval-card` `.agent-avatar` `.review-row` `.hotkeys` |
| "Agent activity" | `ActivityCard` (`src/features/activity/ActivityCard.tsx`) | `.activity-card` `.live-pill` `.activity-list` `.activity-item` |
| Bottom bar | `Dock` (`src/components/layout/FloatingUi.tsx`) | `.dock-wrap` `.dock` `.dock__search` `.dock__ask` `.dock__review` `.dock__count` |
| "Try me" colours | `TryMe` (same file) | `.tryme` `.tryme__label` `.swatch` `[aria-pressed="true"]` |
| Robot "Hi!" | `Mascot` (same file) | `.mascot` `.mascot__bubble` |
| Ctrl K search | `CommandPalette` (`src/components/overlays/CommandPalette.tsx`) | `.palette` + cmdk `[cmdk-*]` attributes, `.overlay` |
| Review mode | `ReviewMode` (`src/components/overlays/ReviewMode.tsx`) | `.modal` `.review-bar` `.draft-body` `.draft-editor` `.btn--danger` |
| Ask AI | `AskAiDrawer` (`src/components/overlays/AskAiDrawer.tsx`) | `.drawer` `.message--user/--ai` `.ask-form` |

### 1.3 Behaviour

- **Theme:** moon/sun button toggles `data-theme="light|dark"` on `<html>`. Saved in localStorage (preference only).
- **Accent ("Try me"):** 5 swatches set `data-accent="ink|blue|coral|forest|amber"` on `<html>`. Changes the dark buttons, active tab and rail AI button.
- **Ctrl K / ⌘ K** opens the command palette from anywhere. The dock search and topbar search open it too.
- **Review mode** (Start review mode, dock Review, or clicking the approval card): one draft at a time. Keys: **A** approve, **E** edit, **R** reject, **← →** move, **Esc** close, **Ctrl/⌘ Enter** approve while editing. Cards disappear instantly (optimistic) and come back if PHP returns an error.
- **Live updates:** RabbitMQ pushes events; the React Query cache is updated directly, so counts, badges, the orbit, the approval stack and the activity feed change without reloading. The pause button freezes the activity feed.
- **Mock mode** (`VITE_USE_MOCKS=true`): the full UI works with fake data and a fake live feed, no backend needed. Use it to build and check the UI first.

---

## 2. Packages (already installed by the user — do not change)

Every version below was the `latest` tag on registry.npmjs.org on 2026-12-03. The four packages that had security advisories in 2026 are on releases newer than every fix: axios 1.21.1 (fix for CVE-2026-40175 landed in 1.15.0; the hijacked 1.14.1 was removed from npm), react-router 8.5.3 (November 2026 fixes landed in 8.5.1), vite 8.4.1 (dev-server file-access fixes landed in 8.0.16 / 8.3.3), dompurify 3.5.0 (sanitizer-bypass fixes landed through the 3.4.x line).

### Runtime dependencies

| Package | Version | What it is used for |
|---|---|---|
| react / react-dom | 19.3.1 | UI library |
| react-router | 8.5.3 | Routing. v8: import from `react-router`, and `RouterProvider` from `react-router/dom`. `react-router-dom` no longer exists. |
| @tanstack/react-query | 5.108.4 | Server state: fetching, caching, optimistic updates. Realtime events write into its cache. |
| zustand | 5.1.0 | Small client stores: auth (memory only) and UI (theme, overlays). |
| axios | 1.21.1 | HTTP client with interceptors: adds `Authorization: Bearer`, refreshes the JWT on 401 (single-flight). |
| jwt-decode | 4.0.0 | Reads `exp` from the JWT to refresh early. Does NOT verify — PHP verifies. |
| @stomp/stompjs | 7.5.0 | STOMP over WebSocket client for RabbitMQ Web STOMP (live updates). |
| zod | 4.6.7 | Validates every API and realtime payload. |
| lucide-react | 1.86.0 | Icons. |
| cmdk | 1.1.1 | Command palette (Ctrl K). |
| react-hotkeys-hook | 5.4.0 | Keyboard shortcuts (A/E/R, Ctrl K). |
| date-fns | 4.4.0 | Date formatting ("Thursday, December 3, 2026", "Yesterday", "2 minutes ago"). |
| clsx | 2.1.1 | Conditional class names. |
| sonner | 2.0.8 | Toast notifications. |
| dompurify | 3.5.0 | Sanitizes HTML drafts before rendering. Ships its own types. |
| @fontsource-variable/inter | 5.3.0 | Self-hosted Inter font (no Google Fonts request). Font family name: `Inter Variable`. |

### Dev dependencies

| Package | Version | Notes |
|---|---|---|
| vite | 8.4.1 | Bundler / dev server (Rolldown based). |
| @vitejs/plugin-react | 6.3.1 | React support for Vite 8. |
| typescript | 7.0.2 | The new native (Go) compiler. Command is still `tsc`. |
| @types/react | 19.3.3 | |
| @types/react-dom | 19.3.0 | |
| @tanstack/react-query-devtools | 5.102.8 | Dev-only panel; excluded from production builds automatically. |
| oxlint | 1.96.0 | Linter used by the Vite template. (ESLint's TypeScript plugin does not support TypeScript 7 yet, so do NOT add ESLint.) |
| @types/node | (from template) | Only for `vite.config.ts`. Keep the version the template installed. |

---

## 3. Architecture

### 3.1 Who talks to whom

```
                 HTTPS (same origin: https://app.example.com)
 ┌───────────┐   /api/*  ───────────────►  ┌──────────────┐  ◄──► Redis (refresh tokens, deny-list,
 │  Browser  │   Authorization: Bearer JWT  │  PHP API     │        rate limits, cache)
 │  (React)  │   Cookie: refresh (httpOnly) │              │  ───► RabbitMQ: publish events
 │           │                              └──────────────┘        exchange "faivra.events"
 │           │   wss://…/ws  (STOMP)        ┌──────────────┐
 │           │  ◄────────────────────────── │  RabbitMQ    │  plugins: rabbitmq_web_stomp,
 └───────────┘   passcode = ticket JWT      │  Web STOMP   │           rabbitmq_auth_backend_oauth2
                                            └──────────────┘
   Nginx in front: /api → PHP, /ws → RabbitMQ :15674/ws, everything else → the built React files
```

- **Redis is never reached from the browser.** Browsers cannot open Redis connections, and exposing Redis to the internet is dangerous. PHP uses Redis; the browser only sees its effects.
- **RabbitMQ is reached read-only** through the Web STOMP plugin, authenticated with a short-lived JWT "ticket" that PHP issues and that only allows reading the user's own workspace events.

### 3.2 Login and token refresh

```
1. User submits email + password  ─► POST /api/auth/login
   PHP: verify password, create refresh token (store its id in Redis), set cookie
        Set-Cookie: __Secure-faivra_rt=<opaque>; Path=/api/auth; HttpOnly; Secure; SameSite=Strict
   ◄─ 200 { accessToken (JWT, 15 min), user }
2. React keeps accessToken in memory (zustand). Every API call: Authorization: Bearer <accessToken>
3. Token close to expiry, or API answers 401
   ─► POST /api/auth/refresh (browser sends the cookie automatically)
   PHP: check refresh token in Redis, ROTATE it (delete old, issue new cookie), return new access token
   Many requests failing at once → only ONE refresh call (single-flight in src/api/http.ts)
4. Page reload: memory is empty → app calls /api/auth/refresh once on start (useBootstrapAuth)
5. Logout ─► POST /api/auth/logout: PHP deletes the refresh token in Redis, expires the cookie,
   deny-lists the access token's jti in Redis until it expires.
```

### 3.3 Live updates

```
PHP (after any change) ─► RabbitMQ exchange "faivra.events" (topic)
                          routing key  ws.<workspaceId>.<eventType>   e.g. ws.42.approval.created
                          body JSON    { id, occurredAt, type, payload }
Browser: GET /api/realtime/ticket ─► { ticket, destination: "/exchange/faivra.events/ws.42.#" }
         STOMP CONNECT  login="jwt" passcode=<ticket> host=<vhost>
         SUBSCRIBE destination ─► each MESSAGE validated by zod ─► written into React Query cache
         Disconnect → auto-reconnect every 5 s with a FRESH ticket (beforeConnect)
```

---

## 4. Project setup

The user has already run these commands (do not run them again):

```bash
bun create vite faivra-dashboard --template react-ts
cd faivra-dashboard
bun add --exact <runtime packages from section 2>
bun add --dev --exact <dev packages from section 2>
```

Now, inside the `faivra-dashboard` folder:

1. **Delete the template's `src` and `public` folders completely**, and delete `eslint.config.js` if it exists. Keep `package.json`, `bun.lock`, `node_modules`, `.gitignore`, and any `.oxlintrc.json`.
2. Create the folders:
   ```
   src/api/mock  src/auth  src/components/layout  src/components/overlays  src/components/ui
   src/config  src/features/activity  src/features/agents  src/features/approvals
   src/features/dashboard  src/features/team  src/hooks  src/lib  src/pages
   src/realtime  src/store  src/styles  public
   ```
3. Put the supplied **`faivra-dashboard.css`** at **`src/styles/faivra-dashboard.css`** (unchanged).
4. In `package.json`, set the `"scripts"` object to exactly this (leave dependencies alone):
   ```json
   "scripts": {
     "dev": "vite",
     "build": "tsc -b && vite build",
     "typecheck": "tsc -b",
     "lint": "oxlint",
     "preview": "vite preview"
   }
   ```
5. Add these lines to `.gitignore` (so real environment values are never committed):
   ```
   .env.local
   .env.*.local
   ```

### 4.1 Final folder structure

```
faivra-dashboard/
├─ bunfig.toml
├─ .env.example
├─ .env.development.local          (copy of .env.example, VITE_USE_MOCKS=true)
├─ index.html
├─ package.json
├─ tsconfig.json
├─ tsconfig.app.json
├─ tsconfig.node.json
├─ vite.config.ts
├─ public/
│  └─ favicon.svg
└─ src/
   ├─ main.tsx
   ├─ App.tsx
   ├─ env.d.ts
   ├─ styles/faivra-dashboard.css      (supplied, do not edit)
   ├─ config/env.ts
   ├─ config/navigation.ts
   ├─ api/schemas.ts
   ├─ api/parse.ts
   ├─ api/errors.ts
   ├─ api/http.ts
   ├─ api/endpoints.ts
   ├─ api/queryKeys.ts
   ├─ api/mock/data.ts
   ├─ api/mock/mockApi.ts
   ├─ api/mock/mockRealtime.ts
   ├─ auth/authStore.ts
   ├─ auth/token.ts
   ├─ auth/session.ts
   ├─ auth/RequireAuth.tsx
   ├─ store/uiStore.ts
   ├─ realtime/events.ts
   ├─ realtime/stompClient.ts
   ├─ realtime/applyEvent.ts
   ├─ realtime/useRealtime.ts
   ├─ lib/queryClient.ts
   ├─ lib/storage.ts
   ├─ lib/format.ts
   ├─ lib/sanitize.ts
   ├─ lib/misc.ts
   ├─ hooks/useDashboard.ts
   ├─ hooks/useElementSize.ts
   ├─ hooks/useDismiss.ts
   ├─ hooks/useDebouncedValue.ts
   ├─ hooks/useNow.ts
   ├─ hooks/useApplyTheme.ts
   ├─ features/agents/agentVisuals.ts
   ├─ features/team/orbitLayout.ts
   ├─ features/team/TeamOrbit.tsx
   ├─ features/dashboard/DashboardHeader.tsx
   ├─ features/approvals/WaitingCard.tsx
   ├─ features/activity/ActivityCard.tsx
   ├─ components/ui/Primitives.tsx
   ├─ components/layout/Rail.tsx
   ├─ components/layout/Topbar.tsx
   ├─ components/layout/FloatingUi.tsx
   ├─ components/layout/AppShell.tsx
   ├─ components/overlays/CommandPalette.tsx
   ├─ components/overlays/ReviewMode.tsx
   ├─ components/overlays/AskAiDrawer.tsx
   ├─ pages/CommandCenterPage.tsx
   └─ pages/OtherPages.tsx
```

---

## 5. Configuration files

### 5.1 `bunfig.toml`

```toml
[install]
# Supply-chain protection: ignore package versions published less than 3 days ago.
# Most malicious releases (e.g. the axios compromise of March 2026) are pulled within hours.
minimumReleaseAge = 259200 # seconds

# `bun add` writes exact versions (no ^ ranges) into package.json.
exact = true
```

### 5.2 `.env.example` — then copy it to `.env.development.local`

```bash
# Copy to .env.development.local (dev) or .env.production.local (build). Never commit real values.
# VITE_* values are PUBLIC: they end up in the browser bundle. Never put secrets in them.

# true = fake data, no PHP/RabbitMQ needed. Set to false once your backend is ready.
VITE_USE_MOCKS=true

# PHP API base. Keep "/api" when using the Vite proxy (dev) and an Nginx reverse proxy (prod).
VITE_API_BASE_URL=/api

# RabbitMQ Web STOMP. Leave empty to use ws(s)://<current host>/ws
VITE_STOMP_URL=
VITE_STOMP_VHOST=/

# Dev-only proxy targets (read by vite.config.ts, NOT sent to the browser)
DEV_API_PROXY_TARGET=http://localhost:8000
DEV_STOMP_PROXY_TARGET=http://localhost:15674
```

For the first run keep `VITE_USE_MOCKS=true`. Switch to `false` when the PHP endpoints in section 9 exist.

### 5.3 `index.html`

```html
<!doctype html>
<html lang="en" data-theme="light" data-accent="ink">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <meta name="color-scheme" content="light dark" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <title>Faivra · AI Command Center</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### 5.4 `public/favicon.svg`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="4" y="8" width="52" height="52" rx="14" fill="#121412"/><text x="30" y="47" font-family="Arial, sans-serif" font-size="34" font-weight="800" fill="#fff" text-anchor="middle">F</text><rect x="40" y="2" width="22" height="22" rx="7" fill="#b5e45a" stroke="#fff" stroke-width="3"/><path d="M51 8v10M46 13h10" stroke="#121412" stroke-width="3" stroke-linecap="round"/></svg>
```

### 5.5 `vite.config.ts`

```ts
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Loads .env files for THIS config only. Variables without the VITE_ prefix are never sent to the browser.
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.DEV_API_PROXY_TARGET || 'http://localhost:8000';
  const stompTarget = env.DEV_STOMP_PROXY_TARGET || 'http://localhost:15674';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: 'localhost', // do not expose the dev server to your network
      port: 5173,
      strictPort: true,
      proxy: {
        // Browser calls /api/... on :5173, Vite forwards to PHP. Same origin = no CORS in dev.
        '/api': { target: apiTarget, changeOrigin: true },
        // RabbitMQ Web STOMP (default port 15674, path /ws).
        '/ws': { target: stompTarget, ws: true, changeOrigin: true },
      },
    },
    preview: {
      host: 'localhost',
      port: 4173,
    },
    build: {
      sourcemap: false, // do not publish source maps to production
    },
  };
});
```

### 5.6 `tsconfig.json`

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

### 5.7 `tsconfig.app.json`

No `baseUrl` (removed in TypeScript 7); `paths` is resolved relative to this file.

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "ES2023",
    "lib": ["ES2023", "DOM"],
    "module": "ESNext",
    "types": ["vite/client"],
    "skipLibCheck": true,

    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",

    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,

    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"]
}
```

### 5.8 `tsconfig.node.json`

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "ESNext",
    "types": ["node"],
    "skipLibCheck": true,

    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,

    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["vite.config.ts"]
}
```

---

## 6. Source files — foundation

Create the files in this order. Each later file imports earlier ones.

### 6.1 `src/env.d.ts`

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_STOMP_URL?: string;
  readonly VITE_STOMP_VHOST?: string;
  readonly VITE_USE_MOCKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

### 6.2 `src/config/env.ts`

```ts
// Reads the VITE_* variables once and gives the rest of the app typed values.
// Never put secrets in VITE_* variables: they are bundled into the browser code.

function defaultStompUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

const e = import.meta.env;

export const env = {
  /** Base path or URL of the PHP API. "/api" works with the Vite proxy and an Nginx reverse proxy. */
  apiBaseUrl: e.VITE_API_BASE_URL || '/api',
  /** RabbitMQ Web STOMP endpoint (wss://your-domain/ws in production). */
  stompUrl: e.VITE_STOMP_URL || defaultStompUrl(),
  /** RabbitMQ virtual host, sent as the STOMP "host" header. */
  stompVhost: e.VITE_STOMP_VHOST || '/',
  /** true = the whole UI runs on fake data, no PHP or RabbitMQ needed. */
  useMocks: e.VITE_USE_MOCKS === 'true',
  isDev: e.DEV,
} as const;
```

### 6.3 `src/api/schemas.ts`

```ts
// Every payload from the PHP backend is validated here with zod before the UI touches it.
// If PHP sends something unexpected, you get a clear error instead of a broken screen.
import { z } from 'zod';

export const AgentColorSchema = z.enum(['teal', 'violet', 'blue', 'coral', 'pink', 'amber', 'green']);
export const AgentIconSchema = z.enum(['phone', 'chart', 'mail', 'heart', 'pen', 'calendar', 'receipt', 'bot']);
export const AgentStatusSchema = z.enum(['working', 'needs', 'paused']);

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  firstName: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
  role: z.string(),
});

export const AuthResponseSchema = z.object({
  accessToken: z.string().min(10),
  user: UserSchema,
});

export const LoginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  initials: z.string().min(1).max(3),
});

export const SummarySchema = z.object({
  agentsWorking: z.number().int().nonnegative(),
  agentsTotal: z.number().int().nonnegative(),
  handledToday: z.number().int().nonnegative(),
  hoursSavedMonth: z.number().nonnegative(),
  draftsApprovedUnchangedPct: z.number().min(0).max(100),
});

export const AgentSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  color: AgentColorSchema.catch('green'),
  icon: AgentIconSchema.catch('bot'),
  status: AgentStatusSchema,
  pendingCount: z.number().int().nonnegative(),
  /** Short live status shown in the chip, e.g. "Sorting 2 new emails". */
  activity: z.string(),
});

export const ApprovalSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  agentColor: AgentColorSchema.catch('green'),
  agentIcon: AgentIconSchema.catch('bot'),
  title: z.string(),
  channel: z.enum(['email', 'sms', 'call', 'document', 'task']).catch('task'),
  recipient: z.string().nullable(),
  /** Plain-text draft. This is what the user edits. */
  body: z.string(),
  /** Optional HTML version of the draft. Always passed through DOMPurify before rendering. */
  bodyHtml: z.string().nullable(),
  /** ISO 8601 with timezone, e.g. 2026-12-03T10:14:00+08:00 (PHP: DATE_ATOM). */
  createdAt: z.string(),
});

export const ActivitySchema = z.object({
  id: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  agentColor: AgentColorSchema.catch('green'),
  agentIcon: AgentIconSchema.catch('bot'),
  text: z.string(),
  createdAt: z.string(),
});

/** Internal paths only ("/contacts/42"), never "//evil.com" or "https://…" — blocks open redirects. */
const InternalPathSchema = z.string().regex(/^\/(?!\/)/, 'Must be an internal path');

export const SearchResultSchema = z.object({
  id: z.string(),
  type: z.enum(['contact', 'deal', 'call', 'page']),
  title: z.string(),
  subtitle: z.string().nullable(),
  href: InternalPathSchema,
});

export const AskResponseSchema = z.object({
  answer: z.string(),
});

export const RealtimeTicketSchema = z.object({
  /** Short-lived JWT for RabbitMQ (audience "rabbitmq"), NOT the API access token. */
  ticket: z.string().min(10),
  /** STOMP destination the user may read, chosen by PHP, e.g. /exchange/faivra.events/ws.42.# */
  destination: z.string().startsWith('/exchange/'),
});

export type AgentColor = z.infer<typeof AgentColorSchema>;
export type AgentIcon = z.infer<typeof AgentIconSchema>;
export type AgentStatus = z.infer<typeof AgentStatusSchema>;
export type User = z.infer<typeof UserSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type Workspace = z.infer<typeof WorkspaceSchema>;
export type Summary = z.infer<typeof SummarySchema>;
export type Agent = z.infer<typeof AgentSchema>;
export type Approval = z.infer<typeof ApprovalSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type SearchResult = z.infer<typeof SearchResultSchema>;
export type AskResponse = z.infer<typeof AskResponseSchema>;
export type RealtimeTicket = z.infer<typeof RealtimeTicketSchema>;
```

### 6.4 `src/api/parse.ts`

```ts
import type { z } from 'zod';

/**
 * Validates a response body. Accepts both a raw object and Laravel/Symfony-style
 * envelopes like { "data": { ... } }, so either PHP style works.
 */
export function parseResponse<T>(schema: z.ZodType<T>, payload: unknown): T {
  const direct = schema.safeParse(payload);
  if (direct.success) return direct.data;

  if (typeof payload === 'object' && payload !== null && 'data' in payload) {
    return schema.parse((payload as { data: unknown }).data);
  }

  throw direct.error;
}
```

### 6.5 `src/api/errors.ts`

```ts
import axios from 'axios';
import { ZodError } from 'zod';

/** Turns any thrown value into a short message that is safe to show to the user. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined;
    if (data && typeof data.message === 'string' && data.message.length < 200) return data.message;
    if (error.code === 'ECONNABORTED') return 'The server took too long to respond.';
    if (!error.response) return 'Cannot reach the server. Check your connection.';
    if (error.response.status === 401) return 'Your session has ended. Please sign in again.';
    if (error.response.status === 403) return 'You do not have permission to do that.';
    if (error.response.status === 429) return 'Too many requests. Please wait a moment.';
    return `Request failed (${error.response.status}).`;
  }
  if (error instanceof ZodError) return 'The server sent an unexpected response.';
  if (error instanceof Error) return error.message;
  return 'Something went wrong.';
}
```

### 6.6 `src/auth/token.ts`

```ts
import { jwtDecode, type JwtPayload } from 'jwt-decode';

// jwt-decode only READS the token. It does not check the signature.
// The PHP backend must verify every token on every request.

export function getTokenExpiry(token: string): number | null {
  try {
    const { exp } = jwtDecode<JwtPayload>(token);
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpiringSoon(token: string, withinSeconds = 20): boolean {
  const expiry = getTokenExpiry(token);
  if (expiry === null) return false; // not a JWT we can read: let the server decide
  return expiry - Date.now() <= withinSeconds * 1000;
}
```

### 6.7 `src/auth/authStore.ts`

```ts
import { create } from 'zustand';
import type { User } from '@/api/schemas';

// The access token lives ONLY in memory (this store). It is never written to
// localStorage or sessionStorage, so an XSS bug cannot read it from storage.
// After a page reload the app gets a new one from POST /auth/refresh, which uses
// the httpOnly refresh-token cookie that PHP sets.

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  user: User | null;
  setLoading: () => void;
  setSession: (accessToken: string, user: User) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'idle',
  accessToken: null,
  user: null,
  setLoading: () => set({ status: 'loading' }),
  setSession: (accessToken, user) => set({ status: 'authenticated', accessToken, user }),
  clearSession: () => set({ status: 'unauthenticated', accessToken: null, user: null }),
}));
```

### 6.8 `src/lib/storage.ts`

```ts
import type { StateStorage } from 'zustand/middleware';

// localStorage can throw (private mode, blocked cookies, full quota). This wrapper never throws.
// Only UI preferences go here (theme, accent, workspace). NEVER tokens.
export const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // storage blocked or full: preferences just will not be remembered
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};
```

### 6.9 `src/store/uiStore.ts`

```ts
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeLocalStorage } from '@/lib/storage';

export type Theme = 'light' | 'dark';
export type Accent = 'ink' | 'blue' | 'coral' | 'forest' | 'amber';
export type RealtimeStatus = 'off' | 'connecting' | 'connected' | 'reconnecting' | 'error';

interface UiState {
  theme: Theme;
  accent: Accent;
  activeWorkspaceId: string | null;
  paletteOpen: boolean;
  reviewOpen: boolean;
  askOpen: boolean;
  activityPaused: boolean;
  realtimeStatus: RealtimeStatus;
  toggleTheme: () => void;
  setAccent: (accent: Accent) => void;
  setActiveWorkspace: (id: string) => void;
  setPaletteOpen: (open: boolean) => void;
  setReviewOpen: (open: boolean) => void;
  setAskOpen: (open: boolean) => void;
  toggleActivityPaused: () => void;
  setRealtimeStatus: (status: RealtimeStatus) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'light',
      accent: 'ink',
      activeWorkspaceId: null,
      paletteOpen: false,
      reviewOpen: false,
      askOpen: false,
      activityPaused: false,
      realtimeStatus: 'off',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setAccent: (accent) => set({ accent }),
      setActiveWorkspace: (id) => set({ activeWorkspaceId: id }),
      setPaletteOpen: (open) => set({ paletteOpen: open }),
      setReviewOpen: (open) => set({ reviewOpen: open }),
      setAskOpen: (open) => set({ askOpen: open }),
      toggleActivityPaused: () => set((s) => ({ activityPaused: !s.activityPaused })),
      setRealtimeStatus: (status) => set({ realtimeStatus: status }),
    }),
    {
      name: 'faivra-ui',
      storage: createJSONStorage(() => safeLocalStorage),
      // Only these three survive a reload. Overlays and connection state always start fresh.
      partialize: (s) => ({ theme: s.theme, accent: s.accent, activeWorkspaceId: s.activeWorkspaceId }),
    },
  ),
);
```

### 6.10 `src/realtime/events.ts`

```ts
// Messages PHP publishes to RabbitMQ (exchange "faivra.events", routing key "ws.<workspaceId>.<type>").
// Body = JSON: { "id": "...", "occurredAt": "ISO date", "type": "...", "payload": { ... } }
import { z } from 'zod';
import { ActivitySchema, AgentSchema, ApprovalSchema, SummarySchema } from '@/api/schemas';

const base = {
  id: z.string(),
  occurredAt: z.string(),
};

export const RealtimeEventSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('agent.updated'), payload: AgentSchema }),
  z.object({ ...base, type: z.literal('approval.created'), payload: ApprovalSchema }),
  z.object({ ...base, type: z.literal('approval.resolved'), payload: z.object({ id: z.string() }) }),
  z.object({ ...base, type: z.literal('activity.created'), payload: ActivitySchema }),
  z.object({ ...base, type: z.literal('summary.updated'), payload: SummarySchema }),
]);

export type RealtimeEvent = z.infer<typeof RealtimeEventSchema>;
```

### 6.11 `src/api/mock/data.ts`

```ts
// Fake data that reproduces the design exactly. Used when VITE_USE_MOCKS=true.
import type { Activity, Agent, Approval, Summary, User, Workspace } from '@/api/schemas';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const mockUser: User = {
  id: 'u_alex',
  name: 'Alex Morgan',
  firstName: 'Alex',
  email: 'alex@northwind.studio',
  avatarUrl: null,
  role: 'owner',
};

export const mockWorkspaces: Workspace[] = [
  { id: 'ws_northwind', name: 'Northwind Studio', initials: 'NS' },
  { id: 'ws_harbor', name: 'Harbor Collective', initials: 'HC' },
];

export function createMockState() {
  // Order matters: index 0 is the top of the orbit, then clockwise.
  const agents: Agent[] = [
    { id: 'ag_ava', name: 'Ava', role: 'AI Receptionist', color: 'teal', icon: 'phone', status: 'needs', pendingCount: 2, activity: 'On the studio line' },
    { id: 'ag_remy', name: 'Remy', role: 'Inbox Agent', color: 'blue', icon: 'mail', status: 'needs', pendingCount: 1, activity: 'Sorting 2 new emails' },
    { id: 'ag_nova', name: 'Nova', role: 'Proposal Writer', color: 'pink', icon: 'pen', status: 'needs', pendingCount: 1, activity: 'Drafting Oakline proposal' },
    { id: 'ag_otto', name: 'Otto', role: 'Billing Agent', color: 'amber', icon: 'receipt', status: 'needs', pendingCount: 1, activity: 'Chasing 3 invoices' },
    { id: 'ag_iris', name: 'Iris', role: 'Meeting Prep', color: 'green', icon: 'calendar', status: 'working', pendingCount: 0, activity: 'Prepping 2 briefs' },
    { id: 'ag_sage', name: 'Sage', role: 'Client Health', color: 'coral', icon: 'heart', status: 'needs', pendingCount: 1, activity: 'Watching 4 renewals' },
    { id: 'ag_atlas', name: 'Atlas', role: 'Insights Analyst', color: 'violet', icon: 'chart', status: 'paused', pendingCount: 0, activity: 'Paused · runs Mondays' },
  ];

  const approvals: Approval[] = [
    {
      id: 'ap_1', agentId: 'ag_sage', agentName: 'Sage', agentColor: 'coral', agentIcon: 'heart',
      title: 'Recovery plan for Mira Botanics before renewal', channel: 'document', recipient: 'Mira Botanics',
      body: 'Hi Lena,\n\nAhead of your renewal on the 18th, here is a short plan to get the spring campaign back on track:\n\n1. Re-shoot the product range in natural light (we cover the studio day).\n2. Move the newsletter to Thursday mornings, when your open rate peaks.\n3. A 30-minute check-in every second Friday.\n\nHappy to walk you through it this week.\n\nAlex',
      bodyHtml: '<p>Hi Lena,</p><p>Ahead of your renewal on the 18th, here is a short plan to get the spring campaign back on track:</p><ol><li>Re-shoot the product range in natural light (we cover the studio day).</li><li>Move the newsletter to Thursday mornings, when your open rate peaks.</li><li>A 30-minute check-in every second Friday.</li></ol><p>Happy to walk you through it this week.</p><p>Alex</p>',
      createdAt: minutesAgo(60 * 26),
    },
    {
      id: 'ap_2', agentId: 'ag_ava', agentName: 'Ava', agentColor: 'teal', agentIcon: 'phone',
      title: 'Callback summary for Harbor & Pine site visit', channel: 'email', recipient: 'Jonah Reyes',
      body: 'Hi Jonah,\n\nThanks for calling the studio this morning. As discussed, we will visit the Harbor & Pine site on Tuesday at 10:00 to scope the signage project. I will bring the material samples.\n\nSee you then,\nAlex',
      bodyHtml: null,
      createdAt: minutesAgo(42),
    },
    {
      id: 'ap_3', agentId: 'ag_ava', agentName: 'Ava', agentColor: 'teal', agentIcon: 'phone',
      title: 'Book Lumen Coffee for a Friday walkthrough', channel: 'sms', recipient: 'Priya (Lumen Coffee)',
      body: 'Hi Priya, it is Alex from Northwind Studio. Would Friday at 3pm work for the menu-board walkthrough?',
      bodyHtml: null,
      createdAt: minutesAgo(35),
    },
    {
      id: 'ap_4', agentId: 'ag_remy', agentName: 'Remy', agentColor: 'blue', agentIcon: 'mail',
      title: 'Reply to Oakline Dental about the March invoice', channel: 'email', recipient: 'accounts@oaklinedental.example',
      body: 'Hello,\n\nThanks for flagging this. The March invoice includes the two extra photo days we agreed on the 4th. I have attached the signed change request for your records.\n\nBest,\nAlex',
      bodyHtml: null,
      createdAt: minutesAgo(21),
    },
    {
      id: 'ap_5', agentId: 'ag_nova', agentName: 'Nova', agentColor: 'pink', agentIcon: 'pen',
      title: 'Proposal draft: Oakline Dental rebrand, phase 2', channel: 'document', recipient: 'Dr. Hana Ito',
      body: 'Phase 2 covers the patient app screens, the clinic signage and a two-week launch campaign. Timeline: 6 weeks. Budget: as discussed on the call.',
      bodyHtml: '<p><strong>Phase 2</strong> covers the patient app screens, the clinic signage and a two-week launch campaign.</p><ul><li>Timeline: 6 weeks</li><li>Budget: as discussed on the call</li></ul>',
      createdAt: minutesAgo(14),
    },
    {
      id: 'ap_6', agentId: 'ag_otto', agentName: 'Otto', agentColor: 'amber', agentIcon: 'receipt',
      title: 'Friendly reminder for invoice #1042 (Cedar & Co)', channel: 'email', recipient: 'billing@cedarco.example',
      body: 'Hi team,\n\nA quick reminder that invoice #1042 was due last Friday. You can pay it from the link in the original email. Let me know if anything is unclear.\n\nThanks,\nAlex',
      bodyHtml: null,
      createdAt: minutesAgo(6),
    },
  ];

  const activity: Activity[] = [
    { id: 'ac_1', agentId: 'ag_ava', agentName: 'Ava', agentColor: 'teal', agentIcon: 'phone', text: 'answered a call from Harbor & Pine and booked a site visit.', createdAt: minutesAgo(2) },
    { id: 'ac_2', agentId: 'ag_remy', agentName: 'Remy', agentColor: 'blue', agentIcon: 'mail', text: 'drafted a reply to Oakline Dental about the March invoice.', createdAt: minutesAgo(9) },
    { id: 'ac_3', agentId: 'ag_nova', agentName: 'Nova', agentColor: 'pink', agentIcon: 'pen', text: 'finished the first draft of the Oakline phase 2 proposal.', createdAt: minutesAgo(14) },
    { id: 'ac_4', agentId: 'ag_iris', agentName: 'Iris', agentColor: 'green', agentIcon: 'calendar', text: 'prepared a brief for tomorrow’s 9:30 with Cedar & Co.', createdAt: minutesAgo(27) },
    { id: 'ac_5', agentId: 'ag_otto', agentName: 'Otto', agentColor: 'amber', agentIcon: 'receipt', text: 'matched 4 payments to open invoices.', createdAt: minutesAgo(48) },
  ];

  const summary: Summary = {
    agentsWorking: 6,
    agentsTotal: 7,
    handledToday: 22,
    hoursSavedMonth: 323,
    draftsApprovedUnchangedPct: 92,
  };

  return { agents, approvals, activity, summary };
}

export const liveActivityTemplates: Array<Pick<Activity, 'agentId' | 'agentName' | 'agentColor' | 'agentIcon' | 'text'>> = [
  { agentId: 'ag_ava', agentName: 'Ava', agentColor: 'teal', agentIcon: 'phone', text: 'took a message for you from Lumen Coffee.' },
  { agentId: 'ag_remy', agentName: 'Remy', agentColor: 'blue', agentIcon: 'mail', text: 'filed 3 newsletters and flagged 1 client email.' },
  { agentId: 'ag_iris', agentName: 'Iris', agentColor: 'green', agentIcon: 'calendar', text: 'moved the Oakline review to 2:00 pm at their request.' },
  { agentId: 'ag_otto', agentName: 'Otto', agentColor: 'amber', agentIcon: 'receipt', text: 'recorded a payment from Harbor & Pine.' },
  { agentId: 'ag_sage', agentName: 'Sage', agentColor: 'coral', agentIcon: 'heart', text: 'noticed Mira Botanics opened the last report twice.' },
];
```

### 6.12 `src/api/mock/mockApi.ts`

```ts
// In-memory fake backend. Behaves like the PHP API (latency, state changes) so the
// whole UI can be built and demoed before the backend is ready.
import type {
  Activity,
  Agent,
  Approval,
  AskResponse,
  AuthResponse,
  LoginInput,
  RealtimeTicket,
  SearchResult,
  Summary,
  Workspace,
} from '@/api/schemas';
import type { RealtimeEvent } from '@/realtime/events';
import { createMockState, liveActivityTemplates, mockUser, mockWorkspaces } from '@/api/mock/data';

const state = createMockState();
let loggedOut = false;
let liveCounter = 0;

const wait = (ms = 250) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const clone = <T>(value: T): T => structuredClone(value);

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Looks like a JWT so jwt-decode can read "exp". Unsigned: only ever used in mock mode. */
function makeMockToken(): string {
  const now = Math.floor(Date.now() / 1000);
  return [base64Url({ alg: 'none', typ: 'JWT' }), base64Url({ sub: mockUser.id, iat: now, exp: now + 15 * 60 }), 'mock'].join('.');
}

function session(): AuthResponse {
  return { accessToken: makeMockToken(), user: clone(mockUser) };
}

function resolveApproval(id: string, verb: 'approved' | 'rejected'): void {
  const approval = state.approvals.find((a) => a.id === id);
  if (!approval) throw new Error('This item was already handled.');
  state.approvals = state.approvals.filter((a) => a.id !== id);

  const agent = state.agents.find((a) => a.id === approval.agentId);
  if (agent) {
    agent.pendingCount = Math.max(0, agent.pendingCount - 1);
    if (agent.pendingCount === 0 && agent.status === 'needs') agent.status = 'working';
  }

  state.activity.unshift({
    id: `ac_${Date.now()}`,
    agentId: approval.agentId,
    agentName: 'You',
    agentColor: approval.agentColor,
    agentIcon: approval.agentIcon,
    text: `${verb} “${approval.title}”.`,
    createdAt: new Date().toISOString(),
  });
  if (verb === 'approved') state.summary.handledToday += 1;
}

export const mockApi = {
  async login(input: LoginInput): Promise<AuthResponse> {
    await wait(500);
    if (input.password === 'wrong-password') throw new Error('Email or password is incorrect.');
    loggedOut = false;
    return session();
  },
  async refresh(): Promise<AuthResponse> {
    await wait(200);
    if (loggedOut) throw new Error('Not signed in');
    return session();
  },
  async logout(): Promise<void> {
    await wait(150);
    loggedOut = true;
  },
  async summary(): Promise<Summary> {
    await wait();
    return clone(state.summary);
  },
  async agents(): Promise<Agent[]> {
    await wait();
    return clone(state.agents);
  },
  async pendingApprovals(): Promise<Approval[]> {
    await wait();
    return clone(state.approvals);
  },
  async activity(): Promise<Activity[]> {
    await wait();
    return clone(state.activity.slice(0, 20));
  },
  async workspaces(): Promise<Workspace[]> {
    await wait(150);
    return clone(mockWorkspaces);
  },
  async approve(id: string, _body?: string): Promise<void> {
    await wait(350);
    resolveApproval(id, 'approved');
  },
  async reject(id: string): Promise<void> {
    await wait(350);
    resolveApproval(id, 'rejected');
  },
  async search(query: string): Promise<SearchResult[]> {
    await wait(200);
    const q = query.toLowerCase();
    const all: SearchResult[] = [
      { id: 'c_1', type: 'contact', title: 'Lena Ortiz', subtitle: 'Mira Botanics', href: '/contacts' },
      { id: 'c_2', type: 'contact', title: 'Jonah Reyes', subtitle: 'Harbor & Pine', href: '/contacts' },
      { id: 'd_1', type: 'deal', title: 'Oakline Dental — rebrand phase 2', subtitle: 'Proposal', href: '/deals' },
      { id: 'd_2', type: 'deal', title: 'Lumen Coffee menu boards', subtitle: 'Qualified', href: '/deals' },
      { id: 'k_1', type: 'call', title: 'Call with Harbor & Pine', subtitle: 'Today, answered by Ava', href: '/conversations' },
    ];
    return all.filter((r) => `${r.title} ${r.subtitle ?? ''}`.toLowerCase().includes(q));
  },
  async ask(question: string): Promise<AskResponse> {
    await wait(900);
    return {
      answer: `Mock answer for: “${question}”.\n\nYou have ${state.approvals.length} drafts waiting. The oldest is “${state.approvals[0]?.title ?? 'none'}”. Connect POST /api/ai/ask on your PHP backend to get real answers.`,
    };
  },
  async realtimeTicket(): Promise<RealtimeTicket> {
    await wait(100);
    return { ticket: makeMockToken(), destination: '/exchange/faivra.events/ws.mock.#' };
  },
  async liveCallDemo(): Promise<void> {
    await wait(600);
  },

  /** Produces the next fake live event (used by mockRealtime.ts). */
  nextLiveEvent(): RealtimeEvent {
    liveCounter += 1;
    const template = liveActivityTemplates[liveCounter % liveActivityTemplates.length];
    if (!template) throw new Error('liveActivityTemplates is empty');
    const activity: Activity = {
      ...template,
      id: `ac_live_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    state.activity.unshift(activity);
    return {
      id: `ev_${Date.now()}`,
      occurredAt: activity.createdAt,
      type: 'activity.created',
      payload: clone(activity),
    };
  },
};
```

### 6.13 `src/api/http.ts` — axios + JWT handling

```ts
import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import { useAuthStore } from '@/auth/authStore';
import { isTokenExpiringSoon } from '@/auth/token';
import { useUiStore } from '@/store/uiStore';
import { parseResponse } from '@/api/parse';
import { AuthResponseSchema, type AuthResponse } from '@/api/schemas';
import { mockApi } from '@/api/mock/mockApi';

const baseConfig = {
  baseURL: env.apiBaseUrl,
  timeout: 15_000,
  // Sends the httpOnly refresh cookie. PHP must set it with Path=/api/auth so it only
  // travels to the auth endpoints, plus HttpOnly; Secure; SameSite=Strict.
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    // Custom header = browsers must do a CORS preflight for cross-site calls (CSRF defence).
    'X-Requested-With': 'XMLHttpRequest',
  },
};

/** Bare client for /auth/* — no interceptors, so a failing refresh can never loop. */
export const authHttp: AxiosInstance = axios.create(baseConfig);

/** Client for every other API call. Adds the Bearer token and retries once after a 401. */
export const http: AxiosInstance = axios.create(baseConfig);

let refreshPromise: Promise<string> | null = null;

/**
 * Gets a new access token using the refresh cookie.
 * "Single flight": if ten requests hit a 401 at the same time, only ONE refresh call is made.
 */
export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const request: Promise<AuthResponse> = env.useMocks
      ? mockApi.refresh()
      : authHttp.post<unknown>('/auth/refresh').then((res) => parseResponse(AuthResponseSchema, res.data));

    refreshPromise = request
      .then((session) => {
        useAuthStore.getState().setSession(session.accessToken, session.user);
        return session.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

http.interceptors.request.use(async (config) => {
  let token = useAuthStore.getState().accessToken;

  // Refresh a little before expiry so requests do not fail needlessly.
  if (token && isTokenExpiringSoon(token, 20)) {
    try {
      token = await refreshAccessToken();
    } catch {
      // keep the old token; the response interceptor handles the 401
    }
  }

  if (token) config.headers.set('Authorization', `Bearer ${token}`);

  const workspaceId = useUiStore.getState().activeWorkspaceId;
  if (workspaceId) config.headers.set('X-Workspace-Id', workspaceId);

  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config) throw error;

    const original = error.config as RetriableConfig;
    if (error.response?.status !== 401 || original._retry) throw error;

    original._retry = true;
    try {
      const token = await refreshAccessToken();
      original.headers.set('Authorization', `Bearer ${token}`);
      return http(original);
    } catch (refreshError) {
      // Refresh cookie missing/expired/revoked: sign the user out. RequireAuth redirects to /login.
      useAuthStore.getState().clearSession();
      throw refreshError;
    }
  },
);
```

### 6.14 `src/api/endpoints.ts` — every backend call

```ts
import type { AxiosRequestConfig } from 'axios';
import { z } from 'zod';
import { env } from '@/config/env';
import { authHttp, http } from '@/api/http';
import { parseResponse } from '@/api/parse';
import { mockApi } from '@/api/mock/mockApi';
import {
  ActivitySchema,
  AgentSchema,
  ApprovalSchema,
  AskResponseSchema,
  AuthResponseSchema,
  RealtimeTicketSchema,
  SearchResultSchema,
  SummarySchema,
  WorkspaceSchema,
  type Activity,
  type Agent,
  type Approval,
  type AskResponse,
  type AuthResponse,
  type LoginInput,
  type RealtimeTicket,
  type SearchResult,
  type Summary,
  type Workspace,
} from '@/api/schemas';

async function get<T>(url: string, schema: z.ZodType<T>, config?: AxiosRequestConfig): Promise<T> {
  const res = await http.get<unknown>(url, config);
  return parseResponse(schema, res.data);
}

async function post<T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const res = await http.post<unknown>(url, body);
  return parseResponse(schema, res.data);
}

async function postNoContent(url: string, body?: unknown): Promise<void> {
  await http.post(url, body);
}

/** Path segments from data must always be encoded. */
const seg = (value: string) => encodeURIComponent(value);

export const authApi = {
  async login(input: LoginInput): Promise<AuthResponse> {
    if (env.useMocks) return mockApi.login(input);
    const res = await authHttp.post<unknown>('/auth/login', input);
    return parseResponse(AuthResponseSchema, res.data);
  },
  async logout(): Promise<void> {
    if (env.useMocks) return mockApi.logout();
    await authHttp.post('/auth/logout');
  },
};

export const dashboardApi = {
  summary: (): Promise<Summary> =>
    env.useMocks ? mockApi.summary() : get('/dashboard/summary', SummarySchema),

  agents: (): Promise<Agent[]> =>
    env.useMocks ? mockApi.agents() : get('/agents', z.array(AgentSchema)),

  pendingApprovals: (): Promise<Approval[]> =>
    env.useMocks
      ? mockApi.pendingApprovals()
      : get('/approvals', z.array(ApprovalSchema), { params: { status: 'pending' } }),

  activity: (): Promise<Activity[]> =>
    env.useMocks ? mockApi.activity() : get('/activity', z.array(ActivitySchema), { params: { limit: 20 } }),

  workspaces: (): Promise<Workspace[]> =>
    env.useMocks ? mockApi.workspaces() : get('/workspaces', z.array(WorkspaceSchema)),

  approve: (id: string, body?: string): Promise<void> =>
    env.useMocks ? mockApi.approve(id, body) : postNoContent(`/approvals/${seg(id)}/approve`, { body }),

  reject: (id: string, reason?: string): Promise<void> =>
    env.useMocks ? mockApi.reject(id) : postNoContent(`/approvals/${seg(id)}/reject`, { reason }),

  search: (query: string, signal?: AbortSignal): Promise<SearchResult[]> =>
    env.useMocks
      ? mockApi.search(query)
      : get('/search', z.array(SearchResultSchema), { params: { q: query }, signal }),

  ask: (question: string): Promise<AskResponse> =>
    env.useMocks ? mockApi.ask(question) : post('/ai/ask', { question }, AskResponseSchema),

  realtimeTicket: (): Promise<RealtimeTicket> =>
    env.useMocks ? mockApi.realtimeTicket() : get('/realtime/ticket', RealtimeTicketSchema),

  liveCallDemo: (): Promise<void> =>
    env.useMocks ? mockApi.liveCallDemo() : postNoContent('/demo/live-call'),
};
```

### 6.15 `src/api/queryKeys.ts`

```ts
// One place for every React Query key, so realtime updates and mutations hit the same cache.
export const queryKeys = {
  summary: ['summary'] as const,
  agents: ['agents'] as const,
  approvals: ['approvals', 'pending'] as const,
  activity: ['activity'] as const,
  workspaces: ['workspaces'] as const,
  search: (query: string) => ['search', query] as const,
};
```

### 6.16 `src/lib/queryClient.ts`

```ts
import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

const NO_RETRY_STATUSES = [400, 401, 403, 404, 409, 422];

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        if (axios.isAxiosError(error) && NO_RETRY_STATUSES.includes(error.response?.status ?? 0)) {
          return false;
        }
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
```

### 6.17 `src/api/mock/mockRealtime.ts`

```ts
import type { RealtimeEvent } from '@/realtime/events';
import type { RealtimeStatus } from '@/store/uiStore';
import { mockApi } from '@/api/mock/mockApi';

/** Fake "RabbitMQ": pushes a new activity event every 9 seconds. */
export function startMockRealtime(
  onEvent: (event: RealtimeEvent) => void,
  onStatus: (status: RealtimeStatus) => void,
): () => void {
  onStatus('connecting');
  const connectTimer = window.setTimeout(() => onStatus('connected'), 600);
  const interval = window.setInterval(() => onEvent(mockApi.nextLiveEvent()), 9_000);

  return () => {
    window.clearTimeout(connectTimer);
    window.clearInterval(interval);
  };
}
```

### 6.18 `src/realtime/stompClient.ts` — RabbitMQ Web STOMP

```ts
// Live updates from RabbitMQ over WebSocket (RabbitMQ "Web STOMP" plugin).
// Auth: RabbitMQ's OAuth 2.0 plugin accepts a JWT as the STOMP passcode.
// PHP issues a short-lived, read-only ticket JWT at GET /api/realtime/ticket.
import { Client, type IMessage } from '@stomp/stompjs';
import { RealtimeEventSchema, type RealtimeEvent } from '@/realtime/events';
import type { RealtimeStatus } from '@/store/uiStore';

export interface StompOptions {
  url: string;
  vhost: string;
  getTicket: () => Promise<{ ticket: string; destination: string }>;
  onEvent: (event: RealtimeEvent) => void;
  onStatus: (status: RealtimeStatus) => void;
}

/** Connects, subscribes, auto-reconnects. Returns a function that disconnects. */
export function startStomp(options: StompOptions): () => void {
  let stopped = false;
  let destination = '';

  const client = new Client({
    brokerURL: options.url,
    reconnectDelay: 5_000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    connectionTimeout: 10_000,
    debug: () => {
      // silence the library logs; use console.debug here while developing if needed
    },
  });

  // Runs before EVERY connect and reconnect, so a fresh ticket is used each time.
  client.beforeConnect = async () => {
    options.onStatus('connecting');
    try {
      const session = await options.getTicket();
      destination = session.destination;
      client.connectHeaders = { login: 'jwt', passcode: session.ticket, host: options.vhost };
    } catch {
      // No ticket (offline or signed out). RabbitMQ rejects the empty passcode,
      // the socket closes and the client retries after reconnectDelay.
      client.connectHeaders = { login: 'jwt', passcode: '', host: options.vhost };
    }
  };

  client.onConnect = () => {
    if (stopped) return;
    options.onStatus('connected');
    client.subscribe(destination, (message: IMessage) => {
      const event = parseEvent(message.body);
      if (event) options.onEvent(event);
    });
  };

  client.onWebSocketClose = () => {
    if (!stopped) options.onStatus('reconnecting');
  };

  client.onStompError = (frame) => {
    if (stopped) return;
    console.warn('[realtime] broker error:', frame.headers['message']);
    options.onStatus('error');
  };

  client.activate();

  return () => {
    stopped = true;
    void client.deactivate();
  };
}

function parseEvent(body: string): RealtimeEvent | null {
  try {
    const result = RealtimeEventSchema.safeParse(JSON.parse(body));
    if (result.success) return result.data;
    console.warn('[realtime] ignored a message with an unexpected shape', result.error.issues);
    return null;
  } catch {
    console.warn('[realtime] ignored a message that is not JSON');
    return null;
  }
}
```

### 6.19 `src/realtime/applyEvent.ts`

```ts
import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import type { Activity, Agent, Approval, Summary } from '@/api/schemas';
import type { RealtimeEvent } from '@/realtime/events';
import { useUiStore } from '@/store/uiStore';

const MAX_ACTIVITY = 30;

/** Writes a live event straight into the React Query cache, so the UI updates instantly. */
export function applyRealtimeEvent(queryClient: QueryClient, event: RealtimeEvent): void {
  switch (event.type) {
    case 'agent.updated': {
      queryClient.setQueryData<Agent[]>(queryKeys.agents, (list) => upsertById(list, event.payload, 'append'));
      break;
    }
    case 'approval.created': {
      queryClient.setQueryData<Approval[]>(queryKeys.approvals, (list) => upsertById(list, event.payload, 'append'));
      break;
    }
    case 'approval.resolved': {
      queryClient.setQueryData<Approval[]>(queryKeys.approvals, (list) =>
        list?.filter((item) => item.id !== event.payload.id),
      );
      break;
    }
    case 'activity.created': {
      if (useUiStore.getState().activityPaused) break;
      queryClient.setQueryData<Activity[]>(queryKeys.activity, (list) =>
        [event.payload, ...(list ?? []).filter((item) => item.id !== event.payload.id)].slice(0, MAX_ACTIVITY),
      );
      break;
    }
    case 'summary.updated': {
      queryClient.setQueryData<Summary>(queryKeys.summary, event.payload);
      break;
    }
  }
}

function upsertById<T extends { id: string }>(list: T[] | undefined, item: T, whenNew: 'append' | 'prepend'): T[] | undefined {
  if (!list) return list; // nothing loaded yet: the next fetch will include it
  const index = list.findIndex((existing) => existing.id === item.id);
  if (index >= 0) return list.map((existing, i) => (i === index ? item : existing));
  return whenNew === 'append' ? [...list, item] : [item, ...list];
}
```

### 6.20 `src/realtime/useRealtime.ts`

```ts
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import { dashboardApi } from '@/api/endpoints';
import { startMockRealtime } from '@/api/mock/mockRealtime';
import { useAuthStore } from '@/auth/authStore';
import { applyRealtimeEvent } from '@/realtime/applyEvent';
import { startStomp } from '@/realtime/stompClient';
import type { RealtimeEvent } from '@/realtime/events';
import { useUiStore } from '@/store/uiStore';

/** Keeps one live connection open while the user is signed in. Call once, in AppShell. */
export function useRealtime(): void {
  const authStatus = useAuthStore((s) => s.status);
  const workspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setRealtimeStatus = useUiStore((s) => s.setRealtimeStatus);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (authStatus !== 'authenticated') return;

    const apply = (event: RealtimeEvent) => applyRealtimeEvent(queryClient, event);

    const stop = env.useMocks
      ? startMockRealtime(apply, setRealtimeStatus)
      : startStomp({
          url: env.stompUrl,
          vhost: env.stompVhost,
          getTicket: () => dashboardApi.realtimeTicket(),
          onEvent: apply,
          onStatus: setRealtimeStatus,
        });

    return () => {
      stop();
      setRealtimeStatus('off');
    };
    // workspaceId is a dependency on purpose: switching workspace reconnects with a new ticket.
  }, [authStatus, workspaceId, queryClient, setRealtimeStatus]);
}
```

### 6.21 `src/lib/format.ts`

```ts
import { format, formatDistanceToNowStrict, isToday, isValid, isYesterday, parseISO } from 'date-fns';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

export function toDate(iso: string): Date | null {
  const date = parseISO(iso);
  return isValid(date) ? date : null;
}

/** 7 -> "Seven" (used in "Seven agents answer, draft…"). */
export function numberWord(value: number): string {
  return WORDS[value] ?? String(value);
}

export function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function formatLongDate(date: Date): string {
  return format(date, 'EEEE, MMMM d, yyyy'); // Thursday, December 3, 2026
}

/** "10:14 AM" today, "Yesterday", otherwise "Nov 28". */
export function formatApprovalTime(iso: string): string {
  const date = toDate(iso);
  if (!date) return '';
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMM d');
}

/** "2 minutes ago". */
export function timeAgo(iso: string): string {
  const date = toDate(iso);
  return date ? `${formatDistanceToNowStrict(date)} ago` : '';
}

const numberFormat = new Intl.NumberFormat();
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function initials(name: string | undefined): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}
```

### 6.22 `src/lib/sanitize.ts`

```ts
import DOMPurify from 'dompurify';

/**
 * Cleans HTML that came from the backend / an AI agent before it is rendered.
 * NEVER use dangerouslySetInnerHTML with anything that did not go through this function.
 */
export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  });
}

/** Only allow https:// image URLs or same-origin paths for avatars. */
export function safeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('https://') || (url.startsWith('/') && !url.startsWith('//'))) return url;
  return null;
}

/** Only allow same-origin paths for redirects after login (blocks open redirects). */
export function safeRedirectPath(path: unknown): string {
  if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) return path;
  return '/';
}
```

### 6.23 `src/lib/misc.ts`

```ts
import type { CSSProperties } from 'react';

/** Typed helper for CSS custom properties: style={cssVars({ '--x': '50%' })} */
export function cssVars(vars: Record<`--${string}`, string | number>): CSSProperties {
  return vars as unknown as CSSProperties;
}

/** true on macOS / iOS — used to show ⌘ instead of Ctrl. */
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
export const modKeyLabel = isMac ? '⌘' : 'Ctrl';

let counter = 0;
/** Small unique id (crypto.randomUUID is not available on plain http LAN addresses). */
export function uid(prefix = 'id'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}
```

### 6.24 `src/hooks/useDashboard.ts`

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { dashboardApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { Approval } from '@/api/schemas';

export function useSummary() {
  return useQuery({ queryKey: queryKeys.summary, queryFn: dashboardApi.summary });
}

export function useAgents() {
  return useQuery({ queryKey: queryKeys.agents, queryFn: dashboardApi.agents });
}

export function usePendingApprovals() {
  return useQuery({ queryKey: queryKeys.approvals, queryFn: dashboardApi.pendingApprovals });
}

export function useActivity() {
  return useQuery({ queryKey: queryKeys.activity, queryFn: dashboardApi.activity });
}

export function useWorkspaces() {
  return useQuery({ queryKey: queryKeys.workspaces, queryFn: dashboardApi.workspaces, staleTime: 5 * 60_000 });
}

export type ResolveInput =
  | { id: string; decision: 'approve'; body?: string }
  | { id: string; decision: 'reject'; reason?: string };

/** Approve or reject a draft. The card disappears immediately (optimistic) and comes back if PHP says no. */
export function useResolveApproval() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ResolveInput) =>
      input.decision === 'approve'
        ? dashboardApi.approve(input.id, input.body)
        : dashboardApi.reject(input.id, input.reason),

    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.approvals });
      const previous = queryClient.getQueryData<Approval[]>(queryKeys.approvals);
      queryClient.setQueryData<Approval[]>(queryKeys.approvals, (list) => list?.filter((a) => a.id !== input.id));
      return { previous };
    },

    onError: (error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.approvals, context.previous);
      toast.error(getErrorMessage(error));
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.approvals });
      void queryClient.invalidateQueries({ queryKey: queryKeys.agents });
      void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: queryKeys.activity });
    },
  });
}
```

### 6.25 `src/hooks/useElementSize.ts`

```ts
import { useLayoutEffect, useState, type RefObject } from 'react';

export interface Size {
  width: number;
  height: number;
}

/** Live width/height of an element (used to draw the orbit lines in real pixels). */
export function useElementSize<T extends HTMLElement>(ref: RefObject<T | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
```

### 6.26 `src/hooks/useDismiss.ts`

```ts
import { useEffect, type RefObject } from 'react';

/** Closes a menu when the user clicks outside it or presses Escape. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void): void {
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) onDismiss();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, open, onDismiss]);
}
```

### 6.27 `src/hooks/useDebouncedValue.ts`

```ts
import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
```

### 6.28 `src/hooks/useNow.ts`

```ts
import { useEffect, useState } from 'react';

/** Current time, refreshed every `intervalMs` (keeps the greeting and date correct). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
```

### 6.29 `src/hooks/useApplyTheme.ts`

```ts
import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';

/** Mirrors theme + accent onto <html data-theme data-accent>, which the CSS variables read. */
export function useApplyTheme(): void {
  const theme = useUiStore((s) => s.theme);
  const accent = useUiStore((s) => s.accent);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.accent = accent;
  }, [theme, accent]);
}
```

### 6.30 `src/auth/session.ts`

```ts
import { useEffect } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { refreshAccessToken } from '@/api/http';
import { useAuthStore } from '@/auth/authStore';

/** On first load, try to restore the session from the httpOnly refresh cookie. Call once in <App>. */
export function useBootstrapAuth(): void {
  useEffect(() => {
    const { status, setLoading, clearSession } = useAuthStore.getState();
    if (status !== 'idle') return; // React StrictMode runs effects twice in dev; this guard makes it safe
    setLoading();
    refreshAccessToken().catch(() => clearSession());
  }, []);
}

/** Server-side logout (revokes the refresh token in Redis) + local cleanup. */
export async function logout(queryClient: QueryClient): Promise<void> {
  try {
    await authApi.logout();
  } catch {
    // even if the server call fails we still clear everything locally
  }
  useAuthStore.getState().clearSession();
  queryClient.clear();
}
```

### 6.31 `src/auth/RequireAuth.tsx`

```tsx
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuthStore } from '@/auth/authStore';

export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="page-loader" role="status" aria-label="Loading">
        <span className="spinner" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
```

### 6.32 `src/config/navigation.ts`

```ts
import {
  Bot,
  Building2,
  FileText,
  Gauge,
  Handshake,
  Inbox,
  MessagesSquare,
  Package,
  Radar,
  Settings2,
  TrendingUp,
  Users,
  Waypoints,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: 'green' | 'ink' | 'red';
}

export interface ViewTab {
  to: string;
  title: string;
  sub: string;
  icon: LucideIcon;
  end?: boolean;
}

/** Left rail, split into groups. A divider is drawn between groups. */
export const RAIL_SECTIONS: NavItem[][] = [
  [
    { to: '/', label: 'Command center', icon: Radar, end: true },
    { to: '/analytics', label: 'Analytics', icon: TrendingUp },
    { to: '/services', label: 'Services', icon: Package },
    { to: '/agents', label: 'Agents', icon: Bot, badge: 'green' },
    { to: '/inbox', label: 'Inbox', icon: Inbox, badge: 'ink' },
  ],
  [
    { to: '/conversations', label: 'Conversations', icon: MessagesSquare },
    { to: '/workflows', label: 'Workflows', icon: Workflow },
    { to: '/documents', label: 'Documents', icon: FileText },
    { to: '/performance', label: 'Performance', icon: Gauge },
  ],
  [
    { to: '/contacts', label: 'Contacts', icon: Users },
    { to: '/companies', label: 'Companies', icon: Building2 },
    { to: '/deals', label: 'Deals', icon: Handshake },
    { to: '/automations', label: 'Automations', icon: Waypoints, badge: 'ink' },
  ],
];

export const SETTINGS_ITEM: NavItem = { to: '/settings', label: 'Settings', icon: Settings2 };

/** The three big tabs above the greeting. */
export const VIEW_TABS: ViewTab[] = [
  { to: '/', title: 'AI operations', sub: 'Agents & approvals', icon: Radar, end: true },
  { to: '/sales', title: 'Sales pipeline', sub: 'Leads to won deals', icon: Handshake },
  { to: '/delivery', title: 'Agency delivery', sub: 'Clients & projects', icon: Package },
];

/** Every navigable page, for the command palette. */
export const ALL_PAGES: NavItem[] = [
  ...RAIL_SECTIONS.flat(),
  SETTINGS_ITEM,
  ...VIEW_TABS.filter((tab) => tab.to !== '/').map((tab) => ({ to: tab.to, label: tab.title, icon: tab.icon })),
];

/** "/deals" -> "Deals". Used by the placeholder page. */
export const SECTION_LABELS: Record<string, string> = Object.fromEntries(
  ALL_PAGES.filter((item) => item.to !== '/').map((item) => [item.to.slice(1), item.label]),
);
```

### 6.33 `src/features/agents/agentVisuals.ts`

```ts
import type { CSSProperties } from 'react';
import {
  Bot,
  CalendarClock,
  ChartColumn,
  HeartPulse,
  Mail,
  PenLine,
  PhoneCall,
  Receipt,
  type LucideIcon,
} from 'lucide-react';
import type { AgentColor, AgentIcon, AgentStatus } from '@/api/schemas';
import { cssVars } from '@/lib/misc';

// PHP sends a short icon key ("phone"), never an icon component or SVG markup.
const ICONS: Record<AgentIcon, LucideIcon> = {
  phone: PhoneCall,
  chart: ChartColumn,
  mail: Mail,
  heart: HeartPulse,
  pen: PenLine,
  calendar: CalendarClock,
  receipt: Receipt,
  bot: Bot,
};

export function agentIcon(key: AgentIcon): LucideIcon {
  return ICONS[key] ?? Bot;
}

/** Sets --agent-from / --agent-to, which the CSS uses for the gradient tiles. */
export function agentColorVars(color: AgentColor): CSSProperties {
  return cssVars({
    '--agent-from': `var(--agent-${color}-from)`,
    '--agent-to': `var(--agent-${color}-to)`,
  });
}

export const STATUS_LABEL: Record<AgentStatus, string> = {
  working: 'Working',
  needs: 'Needs you',
  paused: 'Paused',
};
```

### 6.34 `src/features/team/orbitLayout.ts`

```ts
// Positions are in PERCENT of the .orbit box. Keep ORBIT_CENTER in sync with
// --core-x / --core-y in faivra-dashboard.css (50% / 52%).

export interface Point {
  x: number;
  y: number;
}

export const ORBIT_CENTER: Point = { x: 50, y: 52 };

/** Hand-placed slots that match the design for up to 7 agents (top, then clockwise). */
const SLOTS: Point[] = [
  { x: 50, y: 8 },  // top          (Ava)
  { x: 80, y: 26 }, // upper right  (Remy)
  { x: 87, y: 64 }, // right        (Nova)
  { x: 68, y: 81 }, // lower right  (Otto)
  { x: 32, y: 81 }, // lower left   (Iris)
  { x: 13, y: 64 }, // left         (Sage)
  { x: 20, y: 26 }, // upper left   (Atlas)
];

/** Slot for agent number `index` out of `total`. More than 7 agents: spread on an ellipse. */
export function orbitSlot(index: number, total: number): Point {
  const slot = SLOTS[index];
  if (total <= SLOTS.length && slot) return slot;

  const angle = -Math.PI / 2 + (index / total) * Math.PI * 2;
  return {
    x: ORBIT_CENTER.x + 38 * Math.cos(angle),
    y: ORBIT_CENTER.y + 40 * Math.sin(angle),
  };
}

/** Percent point -> pixel point inside a box of the given size. */
export function toPixels(point: Point, size: { width: number; height: number }): Point {
  return { x: (point.x / 100) * size.width, y: (point.y / 100) * size.height };
}
```

---

## 7. Source files — UI components

### 7.1 `src/components/ui/Primitives.tsx`

```tsx
import clsx from 'clsx';
import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react';
import type { AgentColor, AgentIcon } from '@/api/schemas';
import { agentColorVars, agentIcon } from '@/features/agents/agentVisuals';

/** Original Faivra mark: dark tile with "F" and a lime plus. */
export function LogoMark() {
  return (
    <span className="logo-mark" aria-hidden="true">
      F<span className="logo-mark__plus">+</span>
    </span>
  );
}

/** <Kbd keys={['Ctrl', 'K']} /> */
export function Kbd({ keys }: { keys: string[] }) {
  return (
    <span className="kbd-group">
      {keys.map((key) => (
        <kbd key={key} className="kbd">
          {key}
        </kbd>
      ))}
    </span>
  );
}

/** Three animated dots ("the agent is busy"). Colour comes from --agent-to of the parent. */
export function PulseDots() {
  return (
    <span className="pulse-dots" aria-hidden="true">
      <i />
    </span>
  );
}

export function AgentAvatar({ color, icon, size = 'md' }: { color: AgentColor; icon: AgentIcon; size?: 'sm' | 'md' }) {
  const Icon = agentIcon(icon);
  return (
    <span className={clsx('agent-avatar', size === 'sm' && 'agent-avatar--sm')} style={agentColorVars(color)} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function EmptyState({ message, icon: Icon = Inbox }: { message: string; icon?: LucideIcon }) {
  return (
    <div className="empty-state">
      <Icon aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <CircleAlert aria-hidden="true" />
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}
```

### 7.2 `src/components/layout/Rail.tsx`

```tsx
import { Fragment } from 'react';
import { NavLink } from 'react-router';
import clsx from 'clsx';
import { Sparkles } from 'lucide-react';
import { RAIL_SECTIONS, SETTINGS_ITEM, type NavItem } from '@/config/navigation';
import { LogoMark } from '@/components/ui/Primitives';
import { useUiStore } from '@/store/uiStore';

function RailLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => clsx('rail__item', isActive && 'is-active')}
      data-tooltip={item.label}
      aria-label={item.label}
    >
      <Icon aria-hidden="true" />
      {item.badge && <span className={clsx('rail__badge', `rail__badge--${item.badge}`)} aria-hidden="true" />}
    </NavLink>
  );
}

export function Rail() {
  const setAskOpen = useUiStore((s) => s.setAskOpen);

  return (
    <aside className="rail" aria-label="Main navigation">
      <NavLink to="/" className="rail__logo" aria-label="Faivra home">
        <LogoMark />
      </NavLink>

      <nav className="rail__nav">
        {RAIL_SECTIONS.map((section, index) => (
          <Fragment key={section[0]?.to ?? index}>
            {index > 0 && <div className="rail__divider" role="separator" />}
            {section.map((item) => (
              <RailLink key={item.to} item={item} />
            ))}
          </Fragment>
        ))}
      </nav>

      <div className="rail__footer">
        <div className="rail__divider" role="separator" />
        <RailLink item={SETTINGS_ITEM} />
        <button type="button" className="rail__ai" onClick={() => setAskOpen(true)} aria-label="Ask AI">
          <Sparkles aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
```

### 7.3 `src/components/layout/Topbar.tsx`

```tsx
import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import {
  Bell,
  Bot,
  ChevronsUpDown,
  Handshake,
  LogOut,
  Moon,
  Plus,
  Search,
  Sparkles,
  SquareCheckBig,
  Sun,
  UserPlus,
} from 'lucide-react';
import { Kbd } from '@/components/ui/Primitives';
import { useAuthStore } from '@/auth/authStore';
import { logout } from '@/auth/session';
import { useDismiss } from '@/hooks/useDismiss';
import { useWorkspaces } from '@/hooks/useDashboard';
import { initials } from '@/lib/format';
import { modKeyLabel } from '@/lib/misc';
import { safeImageUrl } from '@/lib/sanitize';
import { useUiStore } from '@/store/uiStore';

/** Small hook shared by the three dropdowns below. */
function useMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  return { open, setOpen, ref, close };
}

function WorkspaceSwitcher() {
  const { open, setOpen, ref, close } = useMenu();
  const { data: workspaces = [] } = useWorkspaces();
  const activeId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useUiStore((s) => s.setActiveWorkspace);
  const queryClient = useQueryClient();
  const active = workspaces.find((w) => w.id === activeId) ?? workspaces[0];

  const choose = (id: string) => {
    close();
    if (id === active?.id) return;
    setActiveWorkspace(id);
    void queryClient.invalidateQueries(); // every list is per workspace
  };

  return (
    <div className="menu-anchor" ref={ref}>
      <button
        type="button"
        className="workspace-switcher"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="workspace-switcher__badge">{active?.initials ?? '··'}</span>
        <span className="workspace-switcher__name">{active?.name ?? 'Loading…'}</span>
        <ChevronsUpDown aria-hidden="true" />
      </button>
      {open && (
        <div className="menu menu--left" role="menu">
          <p className="menu__label">Workspaces</p>
          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              role="menuitemradio"
              aria-checked={workspace.id === active?.id}
              className={clsx('menu__item', workspace.id === active?.id && 'is-selected')}
              onClick={() => choose(workspace.id)}
            >
              <span className="workspace-switcher__badge">{workspace.initials}</span>
              {workspace.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const CREATE_ITEMS = [
  { label: 'New contact', icon: UserPlus },
  { label: 'New deal', icon: Handshake },
  { label: 'New task', icon: SquareCheckBig },
  { label: 'New agent', icon: Bot },
];

function CreateMenu() {
  const { open, setOpen, ref, close } = useMenu();

  return (
    <div className="menu-anchor" ref={ref}>
      <button
        type="button"
        className="btn btn--primary btn--create"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Plus aria-hidden="true" />
        <span>Create</span>
      </button>
      {open && (
        <div className="menu" role="menu">
          {CREATE_ITEMS.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              className="menu__item"
              onClick={() => {
                close();
                toast(`${label}: connect this to your PHP endpoint.`);
              }}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { open, setOpen, ref, close } = useMenu();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const avatarUrl = safeImageUrl(user?.avatarUrl);

  const onSignOut = async () => {
    close();
    await logout(queryClient);
    void navigate('/login', { replace: true });
  };

  return (
    <div className="menu-anchor" ref={ref}>
      <button
        type="button"
        className="avatar"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
      >
        {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : initials(user?.name)}
      </button>
      {open && (
        <div className="menu" role="menu">
          <p className="menu__label">{user?.email}</p>
          <button type="button" role="menuitem" className="menu__item" onClick={() => void onSignOut()}>
            <LogOut aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const setAskOpen = useUiStore((s) => s.setAskOpen);

  return (
    <header className="topbar">
      <WorkspaceSwitcher />

      <button
        type="button"
        className="search-trigger"
        onClick={() => setPaletteOpen(true)}
        aria-label={`Search (${modKeyLabel} K)`}
      >
        <Search aria-hidden="true" />
        <span className="search-trigger__text">Search contacts, deals, calls…</span>
        <Kbd keys={[modKeyLabel, 'K']} />
      </button>

      <div className="topbar__spacer" />

      <div className="topbar__actions">
        <button type="button" className="btn btn--ai" onClick={() => setAskOpen(true)}>
          <Sparkles aria-hidden="true" />
          <span>Ask AI</span>
        </button>
        <CreateMenu />
        <button
          type="button"
          className="icon-btn icon-btn--theme"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
        <button type="button" className="icon-btn" aria-label="Notifications (new)">
          <Bell aria-hidden="true" />
          <span className="icon-btn__dot" />
        </button>
        <UserMenu />
      </div>
    </header>
  );
}
```

### 7.4 `src/components/layout/FloatingUi.tsx`

```tsx
// Things that float above the page: bottom dock, "Try me" accent switcher, mascot, connection banner.
import { ArrowRight, Palette, Search, Sparkles, Zap } from 'lucide-react';
import { Kbd } from '@/components/ui/Primitives';
import { usePendingApprovals } from '@/hooks/useDashboard';
import { cssVars, modKeyLabel } from '@/lib/misc';
import { useUiStore, type Accent } from '@/store/uiStore';

export function Dock() {
  const { data: approvals } = usePendingApprovals();
  const count = approvals?.length ?? 0;
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const setAskOpen = useUiStore((s) => s.setAskOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);

  return (
    <div className="dock-wrap">
      <div className="dock" role="toolbar" aria-label="Quick actions">
        <button type="button" className="dock__search" onClick={() => setPaletteOpen(true)}>
          <Search aria-hidden="true" />
          <span>Jump to a contact, deal, page…</span>
          <Kbd keys={[modKeyLabel, 'K']} />
        </button>
        <span className="dock__divider" aria-hidden="true" />
        <button type="button" className="dock__ask" onClick={() => setAskOpen(true)}>
          <Sparkles aria-hidden="true" />
          <span>Ask AI</span>
        </button>
        <button
          type="button"
          className="dock__review"
          onClick={() => setReviewOpen(true)}
          disabled={count === 0}
          aria-label={`Review ${count} waiting items`}
        >
          <Zap aria-hidden="true" />
          <span>Review</span>
          <span className="dock__count">{count}</span>
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const SWATCHES: Array<{ accent: Accent; color: string; label: string }> = [
  { accent: 'ink', color: '#121412', label: 'Ink' },
  { accent: 'blue', color: '#2563eb', label: 'Blue' },
  { accent: 'coral', color: '#e4483b', label: 'Coral' },
  { accent: 'forest', color: '#1f5136', label: 'Forest' },
  { accent: 'amber', color: '#e8742c', label: 'Amber' },
];

export function TryMe() {
  const accent = useUiStore((s) => s.accent);
  const setAccent = useUiStore((s) => s.setAccent);

  return (
    <aside className="tryme" aria-label="Accent colour">
      <Palette className="tryme__icon" aria-hidden="true" />
      <span className="tryme__label">Try me</span>
      <div className="tryme__swatches" role="group" aria-label="Choose an accent colour">
        {SWATCHES.map((swatch) => (
          <button
            key={swatch.accent}
            type="button"
            className="swatch"
            style={cssVars({ '--swatch': swatch.color })}
            aria-pressed={accent === swatch.accent}
            aria-label={`${swatch.label} accent`}
            onClick={() => setAccent(swatch.accent)}
          />
        ))}
      </div>
      <span className="tryme__count" aria-hidden="true">
        {SWATCHES.length}
      </span>
    </aside>
  );
}

/** Original robot mascot drawn in SVG. Opens Ask AI. */
export function Mascot() {
  const setAskOpen = useUiStore((s) => s.setAskOpen);

  return (
    <button type="button" className="mascot" onClick={() => setAskOpen(true)} aria-label="Ask the Faivra assistant">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <line x1="40" y1="10" x2="40" y2="18" stroke="#121412" strokeWidth="3" strokeLinecap="round" />
        <circle cx="40" cy="8" r="4" fill="#b5e45a" />
        <rect x="10" y="30" width="6" height="16" rx="3" fill="#121412" />
        <rect x="64" y="30" width="6" height="16" rx="3" fill="#121412" />
        <rect x="14" y="18" width="52" height="42" rx="18" fill="#121412" />
        <rect x="20" y="25" width="40" height="27" rx="12" fill="#1f2a3a" />
        <circle cx="32" cy="38" r="5" fill="#7dd3fc" />
        <circle cx="48" cy="38" r="5" fill="#7dd3fc" />
        <path d="M34 46 Q40 50 46 46" stroke="#7dd3fc" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <ellipse cx="40" cy="70" rx="18" ry="3" fill="rgba(0,0,0,0.12)" />
      </svg>
      <span className="mascot__bubble" aria-hidden="true">
        Hi!
      </span>
    </button>
  );
}

export function ConnectionBanner() {
  const status = useUiStore((s) => s.realtimeStatus);
  if (status !== 'reconnecting' && status !== 'error') return null;

  return (
    <div className="connection-banner" role="status">
      <span className="connection-banner__dot" aria-hidden="true" />
      {status === 'error' ? 'Live updates unavailable. Retrying…' : 'Reconnecting to live updates…'}
    </div>
  );
}
```

### 7.5 `src/features/dashboard/DashboardHeader.tsx`

```tsx
import { NavLink } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { PhoneCall, Radar } from 'lucide-react';
import { dashboardApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/errors';
import { useAuthStore } from '@/auth/authStore';
import { Spinner } from '@/components/ui/Primitives';
import { VIEW_TABS } from '@/config/navigation';
import { useSummary } from '@/hooks/useDashboard';
import { useNow } from '@/hooks/useNow';
import { formatLongDate, formatNumber, greeting, numberWord } from '@/lib/format';
import { format } from 'date-fns';

export function ViewTabs() {
  return (
    <nav className="view-tabs" aria-label="Dashboard views">
      {VIEW_TABS.map(({ to, title, sub, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('view-tab', isActive && 'is-active')}>
          <Icon className="view-tab__icon" aria-hidden="true" />
          <span className="view-tab__text">
            <span className="view-tab__title">{title}</span>
            <span className="view-tab__sub">{sub}</span>
          </span>
        </NavLink>
      ))}
    </nav>
  );
}

export function Hero() {
  const user = useAuthStore((s) => s.user);
  const { data: summary } = useSummary();
  const now = useNow();

  const liveDemo = useMutation({
    mutationFn: dashboardApi.liveCallDemo,
    onSuccess: () => toast.success('Calling your phone now. Answer to hear Ava.'),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const agentsWord = summary ? numberWord(summary.agentsTotal) : 'Your';

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__meta">
        <span className="chip">
          <Radar aria-hidden="true" />
          AI Command Center
        </span>
        <time className="hero__date" dateTime={format(now, 'yyyy-MM-dd')}>
          {formatLongDate(now)}
        </time>
      </div>

      <div className="hero__row">
        <div className="hero__copy">
          <h1 id="hero-title" className="hero__title">
            {greeting(now)}, {user?.firstName ?? 'there'}. Your AI team is on it.
          </h1>
          <p className="hero__lead">
            {agentsWord} agents answer, draft, follow up and prepare. Anything that leaves the studio waits for you
            in the middle.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--soft hero__cta"
          onClick={() => liveDemo.mutate()}
          disabled={liveDemo.isPending}
        >
          {liveDemo.isPending ? <Spinner /> : <PhoneCall aria-hidden="true" />}
          Live call demo
        </button>
      </div>
    </section>
  );
}

export function StatsStrip() {
  const { data, isPending, isError } = useSummary();

  const items: Array<{ label: string; value: string | null }> = [
    { label: 'Agents working', value: data ? `${data.agentsWorking}/${data.agentsTotal}` : null },
    { label: 'Handled today', value: data ? formatNumber(data.handledToday) : null },
    { label: 'Hours saved this month', value: data ? formatNumber(Math.round(data.hoursSavedMonth)) : null },
    { label: 'Drafts approved unchanged', value: data ? `${Math.round(data.draftsApprovedUnchangedPct)}%` : null },
  ];

  return (
    <dl className="stats" aria-busy={isPending}>
      {items.map((item) => (
        <div className="stat" key={item.label}>
          <dt className="stat__label">{item.label}</dt>
          <dd className="stat__value">
            {item.value ?? (isError ? '—' : <span className="skeleton skeleton--title" aria-hidden="true" />)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
```

### 7.6 `src/features/team/TeamOrbit.tsx`

```tsx
import { useMemo, useRef } from 'react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import type { Agent } from '@/api/schemas';
import { ErrorState, PulseDots } from '@/components/ui/Primitives';
import { STATUS_LABEL, agentColorVars, agentIcon } from '@/features/agents/agentVisuals';
import { ORBIT_CENTER, orbitSlot, toPixels, type Point } from '@/features/team/orbitLayout';
import { useAgents, usePendingApprovals } from '@/hooks/useDashboard';
import { useElementSize } from '@/hooks/useElementSize';
import { cssVars } from '@/lib/misc';

function AgentNode({ agent, position, onSelect }: { agent: Agent; position: Point; onSelect: (agent: Agent) => void }) {
  const Icon = agentIcon(agent.icon);
  const waiting = agent.pendingCount > 0 ? `, ${agent.pendingCount} waiting for you` : '';

  return (
    <button
      type="button"
      className="agent-node"
      data-status={agent.status}
      style={{ ...cssVars({ '--x': `${position.x}%`, '--y': `${position.y}%` }), ...agentColorVars(agent.color) }}
      onClick={() => onSelect(agent)}
      aria-label={`${agent.name}, ${agent.role}. ${STATUS_LABEL[agent.status]}${waiting}. ${agent.activity}`}
    >
      <span className="agent-node__tile">
        <Icon aria-hidden="true" />
        {agent.pendingCount > 0 && <span className="agent-node__count">{agent.pendingCount}</span>}
        <span className="agent-node__status" />
      </span>
      <span className="agent-node__name">{agent.name}</span>
      <span className="agent-node__role">{agent.role}</span>
      <span className="agent-node__chip">
        <PulseDots />
        {agent.activity}
      </span>
    </button>
  );
}

function OrbitLink({ agent, from, to }: { agent: Agent; from: Point; to: Point }) {
  const paused = agent.status === 'paused';
  const dot = { x: from.x + (to.x - from.x) * 0.78, y: from.y + (to.y - from.y) * 0.78 };
  // Different speed per agent so the packets do not move in lockstep.
  const duration = 2.4 + (agent.name.length % 4) * 0.35;

  return (
    <g style={cssVars({ '--agent-color': `var(--agent-${agent.color}-to)` })}>
      <line
        className={clsx('orbit__link', paused ? 'orbit__link--paused' : 'orbit__link--active')}
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
      />
      {!paused && (
        <>
          <circle className="orbit__node-dot" r={4} cx={dot.x} cy={dot.y} />
          {/* Work flows from the agent to you, in the middle. */}
          <circle className="orbit__packet" r={3.5}>
            <animateMotion
              dur={`${duration}s`}
              repeatCount="indefinite"
              path={`M ${to.x} ${to.y} L ${from.x} ${from.y}`}
            />
          </circle>
        </>
      )}
    </g>
  );
}

export function TeamOrbit() {
  const navigate = useNavigate();
  const { data: agents, isPending, isError, refetch } = useAgents();
  const { data: approvals } = usePendingApprovals();
  const orbitRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(orbitRef);

  const placed = useMemo(
    () => (agents ?? []).map((agent, index, all) => ({ agent, position: orbitSlot(index, all.length) })),
    [agents],
  );
  const waiting = approvals?.length ?? 0;
  const center = toPixels(ORBIT_CENTER, size);

  return (
    <section className="card team-card" aria-labelledby="team-title">
      <div className="card__header">
        <h2 id="team-title" className="card__title">
          Your AI team
        </h2>
        <div className="legend" aria-hidden="true">
          <span className="legend__item">
            <span className="legend__dot legend__dot--working" />
            working
          </span>
          <span className="legend__item">
            <span className="legend__dot legend__dot--needs" />
            needs you
          </span>
          <span className="legend__item">
            <span className="legend__dot legend__dot--paused" />
            paused
          </span>
        </div>
      </div>

      {isError && <ErrorState message="Could not load your agents." onRetry={() => void refetch()} />}

      {/* Always rendered (only hidden on error) so the size observer stays attached. */}
      <div className="orbit" ref={orbitRef} hidden={isError} aria-busy={isPending}>
        {size.width > 0 && (
          <svg className="orbit__links" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
            {placed.map(({ agent, position }) => (
              <OrbitLink key={agent.id} agent={agent} from={center} to={toPixels(position, size)} />
            ))}
          </svg>
        )}

        <div className="orbit__rings" aria-hidden="true">
          <span className="orbit__ring orbit__ring--glow" />
          <span className="orbit__ring orbit__ring--outer" />
          <span className="orbit__ring orbit__ring--dotted" />
          <span className="orbit__ring orbit__ring--inner" />
        </div>

        <div className="orbit__core" role="status" aria-live="polite">
          <span className="orbit__count">{waiting}</span>
          <span className="orbit__caption">waiting for you</span>
        </div>

        {placed.map(({ agent, position }) => (
          <AgentNode key={agent.id} agent={agent} position={position} onSelect={() => void navigate('/agents')} />
        ))}
      </div>
    </section>
  );
}
```

### 7.7 `src/features/approvals/WaitingCard.tsx`

```tsx
import clsx from 'clsx';
import { ArrowRight, CheckCheck, Zap } from 'lucide-react';
import { AgentAvatar, EmptyState, ErrorState } from '@/components/ui/Primitives';
import { usePendingApprovals } from '@/hooks/useDashboard';
import { formatApprovalTime } from '@/lib/format';
import { useUiStore } from '@/store/uiStore';

export function WaitingCard() {
  const { data: approvals, isPending, isError, refetch } = usePendingApprovals();
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);
  const count = approvals?.length ?? 0;
  const first = approvals?.[0];

  let content;
  if (isPending) {
    content = <span className="skeleton skeleton--block" aria-hidden="true" />;
  } else if (isError) {
    content = <ErrorState message="Could not load approvals." onRetry={() => void refetch()} />;
  } else if (first) {
    content = (
      <button type="button" className="approval-card" onClick={() => setReviewOpen(true)}>
        <span className="approval-card__head">
          <AgentAvatar color={first.agentColor} icon={first.agentIcon} />
          <span className="approval-card__agent">{first.agentName}</span>
          <time className="approval-card__time" dateTime={first.createdAt}>
            {formatApprovalTime(first.createdAt)}
          </time>
        </span>
        <span className="approval-card__title">{first.title}</span>
      </button>
    );
  } else {
    content = <EmptyState icon={CheckCheck} message="All caught up. Nothing is waiting for you." />;
  }

  return (
    <section className="card waiting-card" aria-labelledby="waiting-title">
      <div className="card__header">
        <h2 id="waiting-title" className="card__title">
          Waiting for you
        </h2>
        {count > 0 && (
          <span className="count-pill" aria-label={`${count} items`}>
            {count}
          </span>
        )}
      </div>
      <p className="card__subtitle">Nothing leaves Faivra until a person approves it.</p>

      <div className={clsx('approval-stack', count <= 1 && 'approval-stack--single', count === 0 && 'approval-stack--empty')}>
        {content}
      </div>

      <div className="review-row">
        <button
          type="button"
          className="btn btn--primary btn--lg"
          onClick={() => setReviewOpen(true)}
          disabled={count === 0}
        >
          <Zap aria-hidden="true" />
          Start review mode
          <ArrowRight aria-hidden="true" />
        </button>
        <div className="hotkeys" aria-label="Keyboard shortcuts in review mode">
          <span className="hotkey">
            <kbd className="kbd">A</kbd>approve
          </span>
          <span className="hotkey">
            <kbd className="kbd">E</kbd>edit
          </span>
          <span className="hotkey">
            <kbd className="kbd">R</kbd>reject
          </span>
        </div>
      </div>
    </section>
  );
}
```

### 7.8 `src/features/activity/ActivityCard.tsx`

```tsx
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Pause, Play } from 'lucide-react';
import { queryKeys } from '@/api/queryKeys';
import { AgentAvatar, EmptyState, ErrorState, PulseDots } from '@/components/ui/Primitives';
import { useActivity } from '@/hooks/useDashboard';
import { timeAgo } from '@/lib/format';
import { useUiStore, type RealtimeStatus } from '@/store/uiStore';

const STATUS_TEXT: Record<RealtimeStatus, string> = {
  off: 'Offline',
  connecting: 'Connecting',
  connected: 'Live',
  reconnecting: 'Reconnecting',
  error: 'Offline',
};

export function ActivityCard() {
  const { data, isPending, isError, refetch } = useActivity();
  const paused = useUiStore((s) => s.activityPaused);
  const togglePaused = useUiStore((s) => s.toggleActivityPaused);
  const realtimeStatus = useUiStore((s) => s.realtimeStatus);
  const queryClient = useQueryClient();
  const items = (data ?? []).slice(0, 8);

  const onToggle = () => {
    // When resuming, fetch what we skipped while paused.
    if (paused) void queryClient.invalidateQueries({ queryKey: queryKeys.activity });
    togglePaused();
  };

  const isLive = !paused && realtimeStatus === 'connected';

  return (
    <section className="card activity-card" aria-labelledby="activity-title">
      <div className="card__header">
        <h2 id="activity-title" className="card__title">
          Agent activity
        </h2>
        <span className={clsx('live-pill', !isLive && 'live-pill--paused')}>
          <PulseDots />
          {paused ? 'Paused' : STATUS_TEXT[realtimeStatus]}
        </span>
        <div className="card__actions">
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={onToggle}
            aria-pressed={paused}
            aria-label={paused ? 'Resume live activity' : 'Pause live activity'}
          >
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        </div>
      </div>

      {isPending ? (
        <div className="activity-list" aria-hidden="true">
          <span className="skeleton skeleton--text" />
          <span className="skeleton skeleton--text" style={{ marginTop: 12 }} />
        </div>
      ) : isError ? (
        <ErrorState message="Could not load activity." onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState message="No agent activity yet today." />
      ) : (
        <ul className="activity-list" aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className="activity-item">
              <AgentAvatar color={item.agentColor} icon={item.agentIcon} size="sm" />
              <div className="activity-item__body">
                <p className="activity-item__text">
                  <strong>{item.agentName}</strong> {item.text}
                </p>
                <time className="activity-item__time" dateTime={item.createdAt}>
                  {timeAgo(item.createdAt)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

### 7.9 `src/components/overlays/CommandPalette.tsx`

```tsx
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Command } from 'cmdk';
import { Briefcase, Moon, PhoneCall, Sparkles, User, Zap, type LucideIcon } from 'lucide-react';
import { dashboardApi } from '@/api/endpoints';
import { queryKeys } from '@/api/queryKeys';
import type { SearchResult } from '@/api/schemas';
import { Kbd } from '@/components/ui/Primitives';
import { ALL_PAGES } from '@/config/navigation';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUiStore } from '@/store/uiStore';

const RESULT_ICONS: Record<SearchResult['type'], LucideIcon> = {
  contact: User,
  deal: Briefcase,
  call: PhoneCall,
  page: Zap,
};

export function CommandPalette() {
  const open = useUiStore((s) => s.paletteOpen);
  const setOpen = useUiStore((s) => s.setPaletteOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);
  const setAskOpen = useUiStore((s) => s.setAskOpen);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim(), 200);
  const lower = query.trim().toLowerCase();

  const search = useQuery({
    queryKey: queryKeys.search(term),
    queryFn: ({ signal }) => dashboardApi.search(term, signal),
    enabled: open && term.length >= 2,
    staleTime: 60_000,
  });
  const results = term.length >= 2 ? (search.data ?? []) : [];

  const actions = useMemo(
    () =>
      [
        { id: 'review', label: 'Start review mode', icon: Zap, run: () => setReviewOpen(true) },
        { id: 'ask', label: 'Ask AI', icon: Sparkles, run: () => setAskOpen(true) },
        { id: 'theme', label: 'Toggle dark mode', icon: Moon, run: toggleTheme },
      ].filter((action) => action.label.toLowerCase().includes(lower)),
    [lower, setReviewOpen, setAskOpen, toggleTheme],
  );
  const pages = useMemo(() => ALL_PAGES.filter((page) => page.label.toLowerCase().includes(lower)), [lower]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const go = (to: string) => {
    close();
    void navigate(to);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
      label="Search and jump"
      shouldFilter={false}
      overlayClassName="overlay"
      contentClassName="palette"
    >
      <Command.Input value={query} onValueChange={setQuery} placeholder="Search contacts, deals, calls, pages…" />
      <Command.List>
        {search.isFetching && <Command.Loading>Searching…</Command.Loading>}
        <Command.Empty>No results for “{query}”.</Command.Empty>

        {results.length > 0 && (
          <Command.Group heading="Results">
            {results.map((result) => {
              const Icon = RESULT_ICONS[result.type];
              return (
                <Command.Item key={result.id} value={`result-${result.id}`} onSelect={() => go(result.href)}>
                  <Icon aria-hidden="true" />
                  {result.title}
                  {result.subtitle && <span className="palette__hint">{result.subtitle}</span>}
                </Command.Item>
              );
            })}
          </Command.Group>
        )}

        {actions.length > 0 && (
          <Command.Group heading="Actions">
            {actions.map(({ id, label, icon: Icon, run }) => (
              <Command.Item
                key={id}
                value={`action-${id}`}
                onSelect={() => {
                  close();
                  run();
                }}
              >
                <Icon aria-hidden="true" />
                {label}
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {pages.length > 0 && (
          <Command.Group heading="Go to">
            {pages.map(({ to, label, icon: Icon }) => (
              <Command.Item key={to} value={`page-${to}`} onSelect={() => go(to)}>
                <Icon aria-hidden="true" />
                {label}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>

      <div className="palette__footer">
        <Kbd keys={['↑', '↓']} /> move
        <Kbd keys={['Enter']} /> open
        <Kbd keys={['Esc']} /> close
      </div>
    </Command.Dialog>
  );
}
```

### 7.10 `src/components/overlays/ReviewMode.tsx`

```tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { toast } from 'sonner';
import { Check, CheckCheck, Pencil, X } from 'lucide-react';
import type { Approval } from '@/api/schemas';
import { AgentAvatar, EmptyState } from '@/components/ui/Primitives';
import { usePendingApprovals, useResolveApproval } from '@/hooks/useDashboard';
import { formatApprovalTime } from '@/lib/format';
import { sanitizeHtml } from '@/lib/sanitize';
import { useUiStore } from '@/store/uiStore';

const CHANNEL_LABEL: Record<Approval['channel'], string> = {
  email: 'Email',
  sms: 'Text message',
  call: 'Call',
  document: 'Document',
  task: 'Task',
};

export function ReviewMode() {
  const open = useUiStore((s) => s.reviewOpen);
  const setReviewOpen = useUiStore((s) => s.setReviewOpen);
  const close = useCallback(() => setReviewOpen(false), [setReviewOpen]);

  // Mount the dialog only while open, so its state resets every time.
  return open ? <ReviewDialog onClose={close} /> : null;
}

function ReviewDialog({ onClose }: { onClose: () => void }) {
  const { data: approvals = [], isPending } = usePendingApprovals();
  const resolve = useResolveApproval();
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [startCount] = useState(() => approvals.length);
  const dialogRef = useRef<HTMLDivElement>(null);

  const safeIndex = approvals.length === 0 ? 0 : Math.min(index, approvals.length - 1);
  const current: Approval | undefined = approvals[safeIndex];
  const done = Math.max(0, startCount - approvals.length);
  const progress = startCount > 0 ? Math.min(100, (done / startCount) * 100) : 0;

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  // Everything handled: close with a friendly message.
  useEffect(() => {
    if (!isPending && approvals.length === 0 && !resolve.isPending) {
      toast.success('All caught up. Nothing is waiting for you.');
      onClose();
    }
  }, [isPending, approvals.length, resolve.isPending, onClose]);

  const approve = () => {
    if (!current || resolve.isPending) return;
    const title = current.title;
    resolve.mutate(
      { id: current.id, decision: 'approve', body: editing ? draft : undefined },
      { onSuccess: () => toast.success(`Approved: ${title}`) },
    );
    setEditing(false);
  };

  const reject = () => {
    if (!current || resolve.isPending) return;
    resolve.mutate(
      { id: current.id, decision: 'reject' },
      { onSuccess: () => toast('Rejected. The agent will not send it.') },
    );
    setEditing(false);
  };

  const startEditing = () => {
    if (!current) return;
    setDraft(current.body);
    setEditing(true);
  };

  const move = (step: number) => {
    if (approvals.length === 0) return;
    setIndex((safeIndex + step + approvals.length) % approvals.length);
  };

  // Keyboard shortcuts. Letters are disabled while typing in the editor.
  useHotkeys('a', approve, { enabled: !editing, preventDefault: true }, [approve, editing]);
  useHotkeys('e', startEditing, { enabled: !editing, preventDefault: true }, [startEditing, editing]);
  useHotkeys('r', reject, { enabled: !editing, preventDefault: true }, [reject, editing]);
  useHotkeys('arrowright', () => move(1), { enabled: !editing }, [move, editing]);
  useHotkeys('arrowleft', () => move(-1), { enabled: !editing }, [move, editing]);
  useHotkeys('ctrl+enter, meta+enter', approve, { enabled: editing, enableOnFormTags: true, preventDefault: true }, [approve, editing]);
  useHotkeys('escape', () => (editing ? setEditing(false) : onClose()), { enableOnFormTags: true }, [editing, onClose]);

  return (
    <>
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        tabIndex={-1}
      >
        <div className="modal__header">
          {current && <AgentAvatar color={current.agentColor} icon={current.agentIcon} />}
          <h2 id="review-title" className="modal__title">
            Review mode
          </h2>
          <span className="review-progress">
            {approvals.length > 0 ? `${safeIndex + 1} of ${approvals.length}` : 'Done'}
          </span>
          <button type="button" className="icon-btn icon-btn--sm" onClick={onClose} aria-label="Close review mode">
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="review-bar" aria-hidden="true">
          <div className="review-bar__fill" style={{ width: `${progress}%` }} />
        </div>

        <div className="modal__body">
          {current ? (
            <>
              <p className="approval-card__meta">
                {current.agentName} · {CHANNEL_LABEL[current.channel]}
                {current.recipient ? ` to ${current.recipient}` : ''} · {formatApprovalTime(current.createdAt)}
              </p>
              <h3 className="approval-card__title">{current.title}</h3>

              {editing ? (
                <textarea
                  className="draft-editor"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  aria-label="Edit the draft"
                  autoFocus
                />
              ) : current.bodyHtml ? (
                <div className="draft-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(current.bodyHtml) }} />
              ) : (
                <div className="draft-body" style={{ whiteSpace: 'pre-wrap' }}>
                  {current.body}
                </div>
              )}
            </>
          ) : (
            <EmptyState icon={CheckCheck} message="Nothing left to review." />
          )}
        </div>

        <div className="modal__footer">
          {editing ? (
            <>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn--ai btn--sm" onClick={approve} disabled={resolve.isPending || !draft.trim()}>
                <Check aria-hidden="true" />
                Approve with edits
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--danger btn--sm" onClick={reject} disabled={!current || resolve.isPending}>
                <X aria-hidden="true" />
                Reject <kbd className="kbd">R</kbd>
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={startEditing} disabled={!current}>
                <Pencil aria-hidden="true" />
                Edit <kbd className="kbd">E</kbd>
              </button>
              <button type="button" className="btn btn--ai btn--sm" onClick={approve} disabled={!current || resolve.isPending}>
                <Check aria-hidden="true" />
                Approve <kbd className="kbd">A</kbd>
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
```

### 7.11 `src/components/overlays/AskAiDrawer.tsx`

```tsx
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useHotkeys } from 'react-hotkeys-hook';
import clsx from 'clsx';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { dashboardApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/errors';
import { useAuthStore } from '@/auth/authStore';
import { Spinner } from '@/components/ui/Primitives';
import { uid } from '@/lib/misc';
import { useUiStore } from '@/store/uiStore';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

export function AskAiDrawer() {
  const open = useUiStore((s) => s.askOpen);
  const setAskOpen = useUiStore((s) => s.setAskOpen);
  const close = useCallback(() => setAskOpen(false), [setAskOpen]);
  return open ? <AskAiPanel onClose={close} /> : null;
}

function AskAiPanel({ onClose }: { onClose: () => void }) {
  const firstName = useAuthStore((s) => s.user?.firstName);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: uid('msg'), role: 'ai', text: `Hi ${firstName ?? 'there'}. Ask me anything about your agents, approvals or clients.` },
  ]);
  const bodyRef = useRef<HTMLDivElement>(null);

  const ask = useMutation({
    mutationFn: dashboardApi.ask,
    onSuccess: (response) => setMessages((list) => [...list, { id: uid('msg'), role: 'ai', text: response.answer }]),
    onError: (error) => setMessages((list) => [...list, { id: uid('msg'), role: 'ai', text: getErrorMessage(error) }]),
  });

  useHotkeys('escape', onClose, { enableOnFormTags: true }, [onClose]);

  // Keep the newest message in view.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, ask.isPending]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || ask.isPending) return;
    setMessages((list) => [...list, { id: uid('msg'), role: 'user', text }]);
    setQuestion('');
    ask.mutate(text);
  };

  return (
    <>
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <div className="drawer__header">
          <Sparkles aria-hidden="true" />
          <h2 id="ask-title" className="modal__title">
            Ask AI
          </h2>
          <div className="card__actions">
            <button type="button" className="icon-btn icon-btn--sm" onClick={onClose} aria-label="Close Ask AI">
              <X aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="drawer__body" ref={bodyRef} aria-live="polite">
          {messages.map((message) => (
            // Rendered as plain text on purpose: AI output is never injected as HTML.
            <p key={message.id} className={clsx('message', message.role === 'user' ? 'message--user' : 'message--ai')}>
              {message.text}
            </p>
          ))}
          {ask.isPending && (
            <p className="message message--ai">
              <Spinner />
            </p>
          )}
        </div>

        <form className="drawer__footer ask-form" onSubmit={submit}>
          <textarea
            className="textarea"
            rows={2}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Ask about clients, deals or your agents…"
            aria-label="Your question"
            maxLength={2000}
            autoFocus
          />
          <button type="submit" className="btn btn--ai" disabled={!question.trim() || ask.isPending} aria-label="Send">
            <ArrowUp aria-hidden="true" />
          </button>
        </form>
      </aside>
    </>
  );
}
```

### 7.12 `src/components/layout/AppShell.tsx`

```tsx
import { Outlet } from 'react-router';
import { useHotkeys } from 'react-hotkeys-hook';
import { Rail } from '@/components/layout/Rail';
import { Topbar } from '@/components/layout/Topbar';
import { ConnectionBanner, Dock, Mascot, TryMe } from '@/components/layout/FloatingUi';
import { AskAiDrawer } from '@/components/overlays/AskAiDrawer';
import { CommandPalette } from '@/components/overlays/CommandPalette';
import { ReviewMode } from '@/components/overlays/ReviewMode';
import { useRealtime } from '@/realtime/useRealtime';
import { useUiStore } from '@/store/uiStore';

export function AppShell() {
  useRealtime();

  // Ctrl+K (Windows/Linux) or Cmd+K (macOS) opens/closes the command palette from anywhere.
  useHotkeys(
    'ctrl+k, meta+k',
    () => {
      const { paletteOpen, setPaletteOpen } = useUiStore.getState();
      setPaletteOpen(!paletteOpen);
    },
    { preventDefault: true, enableOnFormTags: true },
  );

  return (
    <div className="app-shell">
      <Rail />
      <div className="main">
        <Topbar />
        <main className="page" id="main-content">
          <Outlet />
        </main>
      </div>
      <Dock />
      <TryMe />
      <Mascot />
      <ConnectionBanner />
      <CommandPalette />
      <ReviewMode />
      <AskAiDrawer />
    </div>
  );
}
```

### 7.13 `src/pages/CommandCenterPage.tsx`

```tsx
import { ActivityCard } from '@/features/activity/ActivityCard';
import { WaitingCard } from '@/features/approvals/WaitingCard';
import { Hero, StatsStrip, ViewTabs } from '@/features/dashboard/DashboardHeader';
import { TeamOrbit } from '@/features/team/TeamOrbit';

/** The screen from the design: tabs, greeting, stats, AI team orbit, approvals, activity. */
export function CommandCenterPage() {
  return (
    <>
      <ViewTabs />
      <Hero />
      <StatsStrip />
      <div className="dashboard-grid">
        <TeamOrbit />
        <aside className="side-column">
          <WaitingCard />
          <ActivityCard />
        </aside>
      </div>
    </>
  );
}
```

### 7.14 `src/pages/OtherPages.tsx`

```tsx
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useRouteError } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/errors';
import { LoginSchema } from '@/api/schemas';
import { useAuthStore } from '@/auth/authStore';
import { LogoMark, Spinner } from '@/components/ui/Primitives';
import { env } from '@/config/env';
import { SECTION_LABELS } from '@/config/navigation';
import { ViewTabs } from '@/features/dashboard/DashboardHeader';
import { safeRedirectPath } from '@/lib/sanitize';

/** Any rail link that is not built yet ("/deals", "/inbox", …) lands here. */
export function PlaceholderPage() {
  const { section = '' } = useParams();
  const label = SECTION_LABELS[section];
  if (!label) return <NotFoundPage />;

  const isDashboardView = section === 'sales' || section === 'delivery';
  return (
    <>
      {isDashboardView && <ViewTabs />}
      <div className="placeholder-page">
        <h2>{label}</h2>
        <p>This page is not built yet. Start from the Command Center layout and reuse the same CSS classes.</p>
      </div>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="placeholder-page">
      <h2>Page not found</h2>
      <p>
        <Link to="/">Back to the Command Center</Link>
      </p>
    </div>
  );
}

/** Shown by React Router when a page crashes while rendering. */
export function RouteErrorPage() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="login-page">
      <div className="login-card">
        <h1 className="login-card__title">Something went wrong</h1>
        <p className="login-card__sub">The page hit an unexpected error. Reloading usually fixes it.</p>
        <button type="button" className="btn btn--primary btn--block" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    </div>
  );
}

export function LoginPage() {
  const status = useAuthStore((s) => s.status);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = safeRedirectPath((location.state as { from?: unknown } | null)?.from);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (session) => {
      setSession(session.accessToken, session.user);
      void navigate(redirectTo, { replace: true });
    },
  });

  if (status === 'authenticated') return <Navigate to={redirectTo} replace />;
  if (status === 'idle' || status === 'loading') {
    return (
      <div className="page-loader" role="status" aria-label="Loading">
        <Spinner />
      </div>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = LoginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      const errors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === 'email' || field === 'password') && !errors[field]) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    login.mutate(parsed.data);
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="login-card__brand">
          <LogoMark />
          <strong>Faivra</strong>
        </div>
        <h1 className="login-card__title">Sign in</h1>
        <p className="login-card__sub">Welcome back. Your AI team is waiting.</p>

        <div className="field">
          <label className="field__label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            required
          />
          {fieldErrors.email && (
            <span id="email-error" className="field__error">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'password-error' : undefined}
            required
          />
          {fieldErrors.password && (
            <span id="password-error" className="field__error">
              {fieldErrors.password}
            </span>
          )}
        </div>

        {login.isError && (
          <p className="form-error" role="alert">
            {getErrorMessage(login.error)}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={login.isPending}>
          {login.isPending && <Spinner />}
          Sign in
        </button>

        {env.useMocks && (
          <p className="login-card__hint">Mock mode: any email and a password of 8+ characters works.</p>
        )}
      </form>
    </div>
  );
}
```

### 7.15 `src/App.tsx`

```tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from 'sonner';
import { RequireAuth } from '@/auth/RequireAuth';
import { useBootstrapAuth } from '@/auth/session';
import { AppShell } from '@/components/layout/AppShell';
import { useApplyTheme } from '@/hooks/useApplyTheme';
import { queryClient } from '@/lib/queryClient';
import { CommandCenterPage } from '@/pages/CommandCenterPage';
import { LoginPage, NotFoundPage, PlaceholderPage, RouteErrorPage } from '@/pages/OtherPages';
import { useUiStore } from '@/store/uiStore';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <CommandCenterPage /> },
      { path: ':section', element: <PlaceholderPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  useApplyTheme();
  useBootstrapAuth();
  const theme = useUiStore((s) => s.theme);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" theme={theme} closeButton richColors />
      {/* Automatically left out of production builds. */}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="top-right" />
    </QueryClientProvider>
  );
}
```

### 7.16 `src/main.tsx`

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@/styles/faivra-dashboard.css';
import { App } from '@/App';

const container = document.getElementById('root');
if (!container) throw new Error('Missing <div id="root"> in index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

---

## 8. Styling reference (for later changes)

The CSS is driven by variables on `:root`. To restyle, change variables, not components.

| Variable | Light value | Used for |
|---|---|---|
| `--font-sans` | `"Inter Variable"`, system fallbacks | all text |
| `--bg` | `#f4f5f1` + soft green glow top-right | page background |
| `--surface` | `#ffffff` | cards, menus |
| `--border` | `#e5e7e1` | card borders, dividers |
| `--text` / `--text-2` / `--text-3` | `#111311` / `#464b45` / `#868b84` | primary / secondary / muted text |
| `--brand` | `#4b7c1d` | green Ask AI button, "needs you", counts |
| `--brand-soft` | `#f1f7e4` | Live call demo, Live pill |
| `--accent` | `#121412` (changes with `data-accent`) | Create, Start review mode, Review dock, active tab |
| `--agent-<color>-from/-to` | teal, violet, blue, coral, pink, amber, green | agent tile gradients |
| `--rail-width` | `78px` | left rail |
| `--side-column` | `clamp(360px, 30vw, 556px)` | right column width |

Orbit geometry lives in two places that must match: `ORBIT_CENTER` in `src/features/team/orbitLayout.ts` (50, 52) and `--core-x` / `--core-y` in the CSS (50%, 52%). Agent positions are the `SLOTS` array (percent of the orbit box); agent order from the API decides the slot (index 0 = top, then clockwise).

Responsive behaviour (already in the CSS): under 1180 px the right column moves below the orbit; under 1024 px stats become 2×2 and button labels hide; under 760 px card width the orbit becomes a grid (container query); under 720 px the rail becomes a bottom tab bar.

---

## 9. PHP backend contract

The frontend works with any PHP framework as long as it follows this contract. All bodies are JSON (`Content-Type: application/json`). Dates are ISO 8601 with timezone (`$date->format(DATE_ATOM)` → `2026-12-03T10:14:00+08:00`). Responses may be the raw object **or** wrapped as `{ "data": … }` — both are accepted. Errors return `{ "message": "Human readable text" }` with a proper status code.

### 9.1 Endpoints

| Method | Path | Auth | Request | Success response |
|---|---|---|---|---|
| POST | `/api/auth/login` | none | `{ "email", "password" }` | `200 { accessToken, user }` + refresh cookie |
| POST | `/api/auth/refresh` | refresh cookie | — | `200 { accessToken, user }` + **rotated** refresh cookie |
| POST | `/api/auth/logout` | refresh cookie | — | `204`, cookie expired, token revoked in Redis |
| GET | `/api/workspaces` | Bearer | — | `200 Workspace[]` |
| GET | `/api/dashboard/summary` | Bearer + `X-Workspace-Id` | — | `200 Summary` |
| GET | `/api/agents` | Bearer + `X-Workspace-Id` | — | `200 Agent[]` (order = position in the orbit) |
| GET | `/api/approvals?status=pending` | Bearer + `X-Workspace-Id` | — | `200 Approval[]` (oldest first) |
| POST | `/api/approvals/{id}/approve` | Bearer + `X-Workspace-Id` | `{ "body"?: string }` (edited text) | `204` |
| POST | `/api/approvals/{id}/reject` | Bearer + `X-Workspace-Id` | `{ "reason"?: string }` | `204` |
| GET | `/api/activity?limit=20` | Bearer + `X-Workspace-Id` | — | `200 Activity[]` (newest first) |
| GET | `/api/search?q=…` | Bearer + `X-Workspace-Id` | — | `200 SearchResult[]` |
| POST | `/api/ai/ask` | Bearer + `X-Workspace-Id` | `{ "question": string }` (≤ 2000 chars) | `200 { "answer": string }` (plain text) |
| GET | `/api/realtime/ticket` | Bearer + `X-Workspace-Id` | — | `200 { ticket, destination }` |
| POST | `/api/demo/live-call` | Bearer | — | `204` |

Status codes the frontend understands: `401` (token expired → it refreshes once and retries), `403`, `404`, `409`, `422`, `429`, `5xx`.

**`X-Workspace-Id` is a hint, not permission:** PHP must check that the user is a member of that workspace on every request.

### 9.2 JSON shapes (examples)

```json
// user (inside login/refresh responses)
{ "id": "u_42", "name": "Alex Morgan", "firstName": "Alex", "email": "alex@northwind.studio",
  "avatarUrl": null, "role": "owner" }

// Workspace
{ "id": "ws_42", "name": "Northwind Studio", "initials": "NS" }

// Summary
{ "agentsWorking": 6, "agentsTotal": 7, "handledToday": 22, "hoursSavedMonth": 323,
  "draftsApprovedUnchangedPct": 92 }

// Agent   color: teal|violet|blue|coral|pink|amber|green   icon: phone|chart|mail|heart|pen|calendar|receipt|bot
//         status: working|needs|paused   (needs = has drafts waiting for a person)
{ "id": "ag_ava", "name": "Ava", "role": "AI Receptionist", "color": "teal", "icon": "phone",
  "status": "needs", "pendingCount": 2, "activity": "On the studio line" }

// Approval   channel: email|sms|call|document|task
{ "id": "ap_1", "agentId": "ag_sage", "agentName": "Sage", "agentColor": "coral", "agentIcon": "heart",
  "title": "Recovery plan for Mira Botanics before renewal", "channel": "document",
  "recipient": "Mira Botanics", "body": "Plain text draft…", "bodyHtml": "<p>Optional HTML…</p>",
  "createdAt": "2026-12-02T08:10:00+08:00" }

// Activity
{ "id": "ac_1", "agentId": "ag_ava", "agentName": "Ava", "agentColor": "teal", "agentIcon": "phone",
  "text": "answered a call from Harbor & Pine and booked a site visit.",
  "createdAt": "2026-12-03T10:12:00+08:00" }

// SearchResult   type: contact|deal|call|page   href MUST be an internal path starting with "/"
{ "id": "c_1", "type": "contact", "title": "Lena Ortiz", "subtitle": "Mira Botanics", "href": "/contacts/c_1" }

// Realtime ticket
{ "ticket": "<JWT for RabbitMQ>", "destination": "/exchange/faivra.events/ws.42.#" }
```

### 9.3 JWT access token (issued by PHP)

- Algorithm: **RS256 or EdDSA** (asymmetric). Never accept `alg: none`. Pin the algorithm when verifying.
- Lifetime: **15 minutes**.
- Claims: `iss` (your API URL), `aud` = `"faivra-api"`, `sub` (user id), `iat`, `nbf`, `exp`, `jti` (random id).
- On every request PHP verifies: signature, `alg`, `exp`/`nbf` (allow ≤ 30 s clock skew), `iss`, `aud`, and that `jti` is not in the Redis deny-list.
- The frontend only reads `exp` to refresh early. It never trusts the token's contents for permissions.

### 9.4 Refresh token cookie (native PHP, no library needed)

```php
<?php
// After a successful login or refresh:
$refreshToken = bin2hex(random_bytes(32));                 // opaque, NOT a JWT
$redis->setex('rt:' . hash('sha256', $refreshToken), 60 * 60 * 24 * 14, json_encode([
    'userId' => $userId,
    'family' => $familyId,                                  // same for every rotation of this login
]));

setcookie('__Secure-faivra_rt', $refreshToken, [
    'expires'  => time() + 60 * 60 * 24 * 14,
    'path'     => '/api/auth',     // cookie is only sent to /api/auth/*
    'secure'   => true,            // works on http://localhost in Chrome/Firefox, HTTPS everywhere else
    'httponly' => true,            // JavaScript can never read it
    'samesite' => 'Strict',
]);
```

On `/api/auth/refresh`: look up `rt:<sha256(cookie)>` in Redis. If found: delete it, issue a new refresh token in the same family (rotation) and a new access token. If **not** found but the family is known (token reuse), delete the whole family — someone stole an old token.

### 9.5 Redis responsibilities (all server side)

| Key | TTL | Purpose |
|---|---|---|
| `rt:<sha256(refreshToken)>` | 14 days | Valid refresh tokens (rotation + reuse detection) |
| `rtfam:<familyId>` (set) | 14 days | All refresh tokens of one login, for "log out everywhere" |
| `deny:<jti>` | until the access token's `exp` | Access tokens revoked by logout |
| `rl:login:<ip>` / `rl:login:<email>` | 15 minutes | Login rate limit (e.g. 10 attempts) → `429` |
| `cache:summary:<workspaceId>` | 15 seconds | Optional cache for the stats strip |

### 9.6 CSRF and CORS

- Recommended: serve the React build and the API on the **same origin** (Nginx below). Then no CORS is needed.
- The refresh cookie is `SameSite=Strict` and `Path=/api/auth`. PHP must also check the `Origin` header on `/api/auth/*` equals your app origin, and require the `X-Requested-With: XMLHttpRequest` header the frontend always sends.
- If the API must live on another origin, return `Access-Control-Allow-Origin: <exact app origin>` (never `*`), `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, X-Workspace-Id`, and set `VITE_API_BASE_URL` to the full API URL.

### 9.7 RabbitMQ setup

1. Enable plugins: `rabbitmq-plugins enable rabbitmq_web_stomp rabbitmq_auth_backend_oauth2`
2. `rabbitmq.conf` (RS256 public key; the private key stays on the PHP server):
   ```ini
   # try JWT first (browsers), then normal users (the PHP publisher account)
   auth_backends.1 = oauth2
   auth_backends.2 = internal

   auth_oauth2.resource_server_id = rabbitmq
   auth_oauth2.preferred_username_claims.1 = sub
   auth_oauth2.default_key = faivra-realtime-1
   auth_oauth2.signing_keys.faivra-realtime-1 = /etc/rabbitmq/keys/realtime-ticket.pub.pem

   web_stomp.tcp.port = 15674
   ```
3. Declare a durable **topic** exchange named `faivra.events`.
4. PHP publishes with its own internal RabbitMQ user (write permission on `faivra.events` only). Routing key `ws.<workspaceId>.<eventType>`, `content_type: application/json`, body:
   ```json
   { "id": "ev_01J…", "occurredAt": "2026-12-03T10:14:00+08:00", "type": "approval.created", "payload": { /* Approval */ } }
   ```
   Event types and payloads: `agent.updated` (Agent), `approval.created` (Approval), `approval.resolved` (`{ "id": "ap_1" }`), `activity.created` (Activity), `summary.updated` (Summary). Unknown or malformed messages are ignored by the browser.
5. **Realtime ticket** (`GET /api/realtime/ticket`): a JWT signed with the realtime private key, **5 minutes** lifetime:
   ```json
   {
     "sub": "u_42",
     "aud": ["rabbitmq"],
     "iat": 1796263694, "exp": 1796263994,
     "scope": [
       "rabbitmq.read:*/faivra.events/ws.42.*",
       "rabbitmq.configure:*/stomp-subscription-*",
       "rabbitmq.write:*/stomp-subscription-*",
       "rabbitmq.read:*/stomp-subscription-*"
     ]
   }
   ```
   Return it with `destination: "/exchange/faivra.events/ws.42.#"`. The browser subscribes to that destination; RabbitMQ creates a temporary queue (`stomp-subscription-…`) bound with `ws.42.#`, so the user only receives their workspace's events. Check the scope format against the RabbitMQ OAuth 2.0 documentation for your RabbitMQ version.

### 9.8 Nginx (production)

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name app.example.com;
    root /var/www/faivra-dashboard/dist;

    # Security headers
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' wss://app.example.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;          # PHP-FPM via your app server
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }

    location /ws {
        proxy_pass http://127.0.0.1:15674/ws;      # RabbitMQ Web STOMP
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 1h;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    location / {
        add_header Cache-Control "no-cache";
        try_files $uri /index.html;                # client-side routing
    }
}
```

`style-src 'unsafe-inline'` is needed because the toast library injects a small `<style>` tag; scripts stay strictly `'self'`.

---

## 10. Run and verify

### 10.1 Commands

```bash
bun run dev          # http://localhost:5173  (mock mode if VITE_USE_MOCKS=true)
bun run typecheck    # must print nothing and exit 0
bun run lint         # oxlint, must report 0 errors
bun run build        # production build into dist/
bun run preview      # serve dist/ on http://localhost:4173
bun audit            # check installed packages against known vulnerabilities
```

### 10.2 Visual checklist (mock mode, browser at 1880 px wide)

- [ ] Floating white rail on the left with rounded corners; the radar icon is active (white tile with shadow); green dot on the robot icon, black dot on the inbox icon.
- [ ] Topbar: dark "NS" square + "Northwind Studio" + ⇅, search box with `Ctrl` `K` keys, green **Ask AI**, black **Create**, moon, bell with red dot, round avatar "AM".
- [ ] Tabs: "AI operations" is a black pill with white text; the other two are plain.
- [ ] Grey chip "AI Command Center" + today's date; huge bold greeting; lime "Live call demo" button on the right.
- [ ] Stats row: 6/7, 22, 323, 92% separated by thin vertical lines.
- [ ] Orbit: Ava top (teal, badge 2), Remy right (blue, 1), Nova (pink, 1), Otto (amber, 1), Iris (green), Sage left (coral, 1), Atlas upper-left (lavender, faded, "Paused · runs Mondays"). Centre circle shows **6** "waiting for you". Coloured lines with dots moving toward the centre; Atlas has a dashed grey line.
- [ ] "Waiting for you" with green pill 6, a white card for Sage "Recovery plan for Mira Botanics before renewal" (Yesterday) with two cards peeking behind it, black "Start review mode" button, A / E / R hints.
- [ ] "Agent activity" with a green "Live" pill; a new item appears about every 9 seconds; pause button stops it.
- [ ] Floating dock at the bottom centre; dark "Try me" tab on the right edge with 5 colour dots; robot with green "Hi!" bottom-left.
- [ ] Ctrl K opens the palette; typing "lena" shows a contact; Enter navigates.
- [ ] Start review mode → A approves (card count drops to 5, toast), E opens a text editor, R rejects, Esc closes.
- [ ] Moon icon → dark theme; swatches → accent colour changes for Create / Review / active tab.
- [ ] Account menu → Sign out → login page; any email + 8-character password signs back in.
- [ ] At 400 px wide: rail becomes a bottom bar, stats are 2×2, orbit becomes a grid.

### 10.3 Switching to the real backend

1. Set `VITE_USE_MOCKS=false` in `.env.development.local`.
2. Set `DEV_API_PROXY_TARGET` to your PHP server and `DEV_STOMP_PROXY_TARGET` to RabbitMQ (`http://localhost:15674`).
3. Restart `bun run dev`. Open DevTools → Network: `POST /api/auth/refresh` (401 until logged in), then login, then the five GET requests. In the WS tab you should see the STOMP `CONNECT`, `CONNECTED` and `SUBSCRIBE` frames.

---

## 11. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Cannot find module '@/…'` in the editor | `paths` missing in `tsconfig.app.json`, or the alias missing in `vite.config.ts`. Copy both files again. |
| Error mentions `react-router-dom` | Wrong package. v8 uses `react-router` and `react-router/dom` only. |
| Blank page, console says "Missing `<div id="root">`" | `index.html` was not replaced. |
| Font looks like Arial | `import '@fontsource-variable/inter';` missing at the top of `src/main.tsx`. |
| Everything unstyled | The CSS is not at `src/styles/faivra-dashboard.css`, or the import in `main.tsx` is missing. |
| Login loops back to /login | PHP did not set the refresh cookie (check `Set-Cookie`, `Path=/api/auth`, `Secure`) or `/api/auth/refresh` returns 401. |
| Every API call is 401 even after login | PHP does not read `Authorization: Bearer`. With Apache add `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1`. |
| "The server sent an unexpected response." | A JSON field does not match `src/api/schemas.ts`. Open DevTools console: the zod error lists the field. Fix PHP, not the schema, unless the contract changed. |
| Live pill stays "Reconnecting" | RabbitMQ not reachable at `/ws`, Web STOMP plugin off, or the ticket JWT is rejected (check RabbitMQ logs for `oauth2`). |
| `bun add` fails with a minimum release age message | A package version is younger than 3 days (`bunfig.toml`). Wait, or pin the previous version. |
| oxlint warnings about unused variables | Remove the unused import. Do not disable the rule. |

---

## 12. Security checklist (frontend + backend)

- [ ] Access token in memory only; refresh token in an `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` cookie.
- [ ] Refresh tokens rotated on every use and stored hashed in Redis; reuse revokes the whole family.
- [ ] Logout deletes the refresh token and deny-lists the access token `jti` in Redis.
- [ ] JWT verified with a pinned asymmetric algorithm, `iss`, `aud`, `exp`, `nbf`.
- [ ] Workspace membership checked server side on every request (`X-Workspace-Id` is untrusted).
- [ ] RabbitMQ: browsers only get a 5-minute read-only ticket scoped to their workspace; the PHP publisher uses a separate internal user.
- [ ] All HTML from agents rendered only through `sanitizeHtml()` (DOMPurify); AI answers rendered as plain text.
- [ ] Every response validated with zod; search result links restricted to internal paths; login redirect restricted to internal paths.
- [ ] Login rate-limited in Redis; generic error message for wrong email or password.
- [ ] CSP and security headers set in Nginx; no source maps in production; Vite dev server bound to `localhost`.
- [ ] Dependencies pinned (`exact = true`), lockfile committed, `bun install --frozen-lockfile` in CI, `minimumReleaseAge` set, `bun audit` before every release.

---

## 13. Extending the dashboard

- **New page:** add an item to `RAIL_SECTIONS` in `src/config/navigation.ts`. It renders `PlaceholderPage` automatically. When you build the real page, add a route before `':section'` in `src/App.tsx`, e.g. `{ path: 'deals', element: <DealsPage /> }`.
- **New agent:** nothing to change in the frontend. PHP returns it in `GET /api/agents`; up to 7 use the hand-placed slots, more are spread on an ellipse.
- **New agent icon:** add the key to `AgentIconSchema` in `schemas.ts` and to `ICONS` in `agentVisuals.ts`.
- **New realtime event:** add a branch to `RealtimeEventSchema` in `src/realtime/events.ts` and a `case` in `src/realtime/applyEvent.ts`.
- **New API call:** add the zod schema in `schemas.ts`, the function in `dashboardApi` (with a mock in `mockApi.ts`), a key in `queryKeys.ts`, and a hook in `useDashboard.ts`.

