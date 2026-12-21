## 1. Architecture, platform & cross-cutting services

**What this section covers**
- 1.1 The overall architecture: backend layers, frontend layers, and how they talk to each other
- 1.2 The HTTP contract every screen depends on: base URL, `/api/v1`, cookies, CSRF, headers, error format, pagination, file transfer, polling
- 1.3 Backend start-up (`main.py`) and every configuration setting (`config.py`)
- 1.4 The full router map: every router module and its URL prefix and gate
- 1.5 Database layer: engine/session, base classes, the archive/soft-delete filter
- 1.6 Cross-cutting backend services (`core/`): audit, cache, scheduler, mail, WhatsApp, storage, countries, working days, versions, field rules, progress roll-up, project tree, notification preferences, request gates
- 1.7 Platform APIs, described endpoint by endpoint: search, prefs, views, workspace (comments, attachments, activity, follow, action items, week plan), dashboard builder, platform (audit log, flex fields), generic CRUD, calendar feed (iCal), register, ad-hoc tasks, chat, project log
- 1.8 Running, deploying and migrating: local run, Docker, Render + Vercel + Neon, PostgreSQL move, Alembic, helper scripts
- 1.9 Tests: backend pytest suite and the frontend end-to-end (Playwright) suite
- 1.10 Every current frontend route (Next.js) and what page it is
- 1.11 Recommended Angular target architecture, mapped to those routes

---

### 1.1 Overall architecture

```
 Browser (Angular SPA, today Next.js 16 / React 19 client components)
    │  same-origin requests to /api/v1/...  (cookies: wfx_at, wfx_rt, wfx_csrf)
    ▼
 Web front (Next.js server today) ── reverse proxy /api/* ──►  FastAPI app (uvicorn)
                                                                 │
                                       ┌─────────────────────────┼───────────────────────────┐
                                       ▼                         ▼                           ▼
                                 SQLAlchemy 2 ORM          Local file storage        Background scheduler
                                 SQLite (dev) /            backend/uploads/          (asyncio loop in the
                                 PostgreSQL 16 (prod)      (uuid file names)          API process, every 60 s)
                                                                                      │
                                                                       SMTP (optional) · WhatsApp outbox (no provider yet)
```

#### 1.1.1 Backend layers (`backend/app/`)
| Layer | Folder | Role |
|---|---|---|
| Entry | `main.py` | Builds the FastAPI app, middlewares (GZip, CORS), lifespan (migrate, seed, scheduler), `/health`. |
| Settings | `config.py` | One `Settings` object read from environment variables / `backend/.env` (see 1.3.2). |
| HTTP routers | `api/*.py` | One module per feature area; all mounted under `/api/v1` by `api/router.py` (see 1.4). Routers validate input with Pydantic models, call `core/` and `modules/` helpers, write audit rows, commit. |
| Request gates | `core/deps.py`, `core/access.py`, `core/permissions.py`, `core/product_scope.py` | Who is calling (`current_user`), permission checks (`require(...)`), project-scoped module gate (`project_gate`), customer exclusion (`internal_only`), account-type gate (`require_account_type`). Details of permissions are in §3; the mechanics are in 1.6.14. |
| Cross-cutting services | `core/*.py` | Audit, cache, scheduler, mail, WhatsApp, storage, working days, escalation, KPIs, automation rules, sessions/security/MFA, progress roll-up, project tree. |
| Feature engines | `modules/<area>/` | Bigger business engines: `excel_intel` (Smart Import), `master_import`, `setup_workbook`, `project_workbook`, `planning`, `dashboards` (widgets, metrics, PPTX/XLSX/PDF export, trackers), `delivery`, `governance` (§4–§7). |
| ORM models | `models/*.py` | SQLAlchemy 2 declarative models, ~90+ tables (see §2). |
| Shared schemas | `schemas/common.py`, `schemas/master.py` | `Page[T]`, `ORMModel`, generated update/read schemas for simple masters. |
| DB plumbing | `db/` | Engine and session factory, declarative base + mixins, the global lifecycle (archive/trash) filter. |
| Seed | `seed.py`, `seed_demo.py` | Built-in roles, statuses, permission sets, default calendar, bootstrap admin (see §2). `seed_demo.phase_trio` builds the 3-person demo used by tests. |
| Migrations | `backend/alembic/` | 63 numbered revisions `0001`…`0063` (see 1.8.5). |

#### 1.1.2 Frontend layers (`frontend/src/`) — what exists today
| Layer | Folder | Role (and Angular equivalent, see 1.11) |
|---|---|---|
| Routes | `app/**/page.tsx` + `client.tsx` | Each page file is a thin wrapper around one client component (all screens are client-rendered behind sign-in). Route groups: `app/(app)/…` = inside the app shell; `app/login`, `forgot-password`, `reset-password`, `change-password` = outside the shell. |
| Shell | `components/AppShell.tsx`, `components/shell/*` | Sidebar (from `nav-config.ts`), top bar, command palette, keyboard shortcuts, theme toggle, page transitions; redirects to login / change-password / MFA enrolment; route permission check (`lib/route-access.ts`). See §9. |
| Feature components | `components/<area>/` | `projects`, `project`, `dash`, `builder`, `delivery`, `qa`, `governance`, `hierarchy`, `imports`, `insights`, `manage`, `masters`, `mywork`, `notifications`, `people`, `support`, `workspace`, `auth`, `motion`, `ui`. |
| API client | `lib/api.ts` | The only place that calls `fetch` (1.2). |
| Auth state | `lib/auth.tsx` | `useAuth()` → `me`, `can(perm)`, sign-in/out, `homeFor(account_type)`, `safeReturn(url)` (§3). |
| Domain helpers | `lib/*.ts` | `dates.ts` (format "10 Dec 2026"), `workdays.ts` (frontend mirror of `core/workdays.py`), `status-colors.ts`, `planning.ts`, `plan.ts`, `phase-state.ts`, `project-color.ts`, `masterConfig.ts` / `masters.ts` (generic master screens), `records.ts`, `imports.ts`, `support.ts`, `metric-defs.ts`, `dash.ts`, `builder.ts`, `validation.ts`, `theme.tsx`, `motion.ts`, `cn.ts`. |
| Styles | `app/globals.css`, `styles/` | Tailwind 4 with design tokens (§9). |

Key libraries: React 19, Next 16.4, Radix UI primitives (dialog, dropdown, popover, select, tabs, tooltip, switch, checkbox, radio, avatar, progress), `@xyflow/react` + `elkjs` (org/hierarchy canvas, §8), `cmdk` (command palette), `react-hook-form` + `zod` (forms), `@zxcvbn-ts` (password strength), `qrcode.react` (MFA QR), `motion` (animation), `lucide-react` (icons).

Backend libraries (`requirements.txt`): fastapi ≥0.115, uvicorn[standard], sqlalchemy ≥2.0.30, alembic ≥1.13, pydantic ≥2.9, pydantic-settings, email-validator, argon2-cffi (password hashing), pyjwt (access tokens), python-multipart (uploads), psycopg[binary] 3 (PostgreSQL), openpyxl + xlrd + defusedxml (Excel), python-pptx (PowerPoint), reportlab + pypdf (PDF), pyotp + cryptography (MFA/TOTP, Fernet), zxcvbn (password strength), user-agents (device names in session list), pytest + httpx (tests).

#### 1.1.3 How the two halves talk
1. The browser only ever talks to **its own origin**. Every API path is `/api/v1/...`. The web front forwards `/api/:path*` to the backend (`next.config.ts` rewrite to `API_PROXY_URL`, default `http://127.0.0.1:8000`). This makes the sign-in cookies first-party, so `SameSite=Lax` works everywhere.
2. `NEXT_PUBLIC_API_URL` can instead point the browser straight at the backend (then CORS with credentials applies — see 1.3.1). Default is `""` (same origin).
3. The proxy accepts request bodies up to **30 MB** (`proxyClientMaxBodySize: "30mb"`) because Excel uploads are allowed up to 25 MB.
4. **Angular rule:** keep the same model. Serve the Angular build and proxy `/api` to the backend (dev: `proxy.conf.json`; prod: nginx/Vercel rewrite/hosting rewrite). `environment.apiBase = ''` by default.

---

### 1.2 The HTTP contract (implement exactly)

#### 1.2.1 Base URL and prefix
- Every endpoint is under **`/api/v1`**, except `GET /health` → `{"status":"ok"}` (no prefix, no auth; used by Render health checks and by the e2e harness).
- OpenAPI docs are served by FastAPI at `/docs` (Swagger) and `/openapi.json` on the backend.

#### 1.2.2 Authentication cookies and headers
| Name | Kind | Set by | Purpose |
|---|---|---|---|
| `wfx_at` | httpOnly cookie, path `/` | login / refresh | Short-lived access token (JWT). Lifetime `ACCESS_TOKEN_MINUTES` (15). |
| `wfx_rt` | httpOnly cookie, path **`/api/v1/auth`** | login / refresh | Refresh token; only ever sent to the auth endpoints. |
| `wfx_csrf` | **readable** cookie, path `/` | login / refresh | CSRF token = HMAC-SHA256(secret, `"csrf:" + session_id`). The client copies it into the `X-CSRF-Token` header. |
| `Authorization: Bearer <token>` | header | API clients / tests | Alternative to the cookie. An explicit Bearer header wins over the cookie; Bearer calls do not need CSRF. |
| `X-CSRF-Token` | request header | client | **Required on every non-GET/HEAD/OPTIONS request that is authenticated by cookie.** Missing/wrong → 403. |
| `X-Background: 1` | request header | client | Marks a polling call (notifications bell, alerts bell, KPI weekly table, session check). The server does **not** extend the idle timer for it, so polling never keeps an idle session alive. |
| `X-Auth-Code` | response header (exposed) | server | Machine-readable reason on 401/403 (table below). |
| `Content-Disposition` | response header (exposed) | server | File name for downloads (`filename="..."`). |
| `Retry-After` | response header (exposed) | server | Seconds to wait after a 429 on login. |
| `X-Warning` | response header (exposed) | — | Exposed by CORS; not currently emitted by any endpoint. |

Cookie attributes: `Secure` when `COOKIE_SECURE` is true (defaults to on in production, off otherwise), `SameSite=COOKIE_SAMESITE` (default `lax`), `Domain=COOKIE_DOMAIN` (default none). With "remember this device" the cookies are persistent (max-age = remaining session life); without it they are session cookies. Full session rules (idle 30 min, absolute 12 h, remember 7 days, refresh rotation, reuse detection) are in §3.

`X-Auth-Code` values and what the client must do:
| Status | X-Auth-Code | Meaning | Client action |
|---|---|---|---|
| 401 | `expired` | Access token expired | Call `POST /auth/refresh` once (shared by all parallel requests), then repeat the request once. |
| 401 | `missing` | No access cookie (it lapsed) — refresh cookie may still be good | Same as `expired`. |
| 401 | `retry` (on refresh) | Another tab just refreshed | Wait 400 ms, treat as refreshed, repeat the request. |
| 401 | `idle`, `session_expired`, `revoked`, `inactive`, `reuse`, `invalid` | Session over | Emit "signed out" with that reason; shell redirects to `/login?reason=<code>&returnTo=<current path+query>` (no `returnTo` when the path is `/`; no `reason` on a deliberate logout). |
| 403 | `password_change_required` | Admin-created account at first sign-in | Redirect to `/change-password`. |
| 403 | `mfa_enrollment_required` | "MFA required for Admins" is on and this Admin has none | Redirect to `/settings/security?enroll=1`. |

Auth endpoints never trigger the refresh-and-retry logic: paths starting `/auth/login`, `/auth/mfa/verify`, `/auth/refresh`, `/auth/logout`, `/auth/forgot`, `/auth/reset`.

#### 1.2.3 Request rules
- JSON bodies with `Content-Type: application/json`; all calls `credentials: include` (Angular: `withCredentials: true`).
- Dates are ISO `YYYY-MM-DD`; timestamps ISO-8601 with UTC offset. Treat calendar dates as dates (never convert through local time).
- IDs are UUID strings.
- Query strings omit empty values (`qs()` drops `undefined`, `null` and `""`).
- Network failure → client error `status 0`, message **"Cannot reach the server. Is the API running?"**.

#### 1.2.4 Error format
FastAPI's standard: every error body is `{"detail": ...}` where `detail` is one of:
1. a **string** — the message to show (most endpoints), e.g. `{"detail":"Project not found"}`;
2. an **object** `{"code": "...", "message": "...", ...extra}` — structured errors, e.g. `version_conflict`, `confirm_required` (with `warnings`), `in_use` (with `blocking_projects`), `already_mapped` (with `ids`), `validation` (with `errors` list);
3. an **array** of Pydantic validation errors `[{"loc":["body","field"],"msg":"...","type":"..."}]` (status 422).

Client message extraction (implement in the Angular error interceptor/`ApiError`): string → as is; object with `message` → that; array → join `"<loc without first element joined by '.'>: <msg>"` with `"; "`; otherwise `"Request failed (<status>)"`. Keep `status`, `code` (from `X-Auth-Code`) and the raw `detail` on the error object.

Status codes in use: 200, 201 (create), 204 (delete, no body — return `undefined`), 401, 403 (`Missing permission: <key>`, `You have read-only access to this project`, `This part of the project is internal`, `This area is not available for your account type`), **404 for records/projects the user may not see** (never 403, so existence is not revealed), 409 (duplicates, stale versions, in-use, state conflicts), 413 (file / preference too large), 415 (no preview for that file type), 422 (validation and business rules), 429 (login throttling, with `Retry-After`).

#### 1.2.5 Pagination conventions
There are three styles; reproduce each where its endpoint uses it.
| Style | Shape | Used by |
|---|---|---|
| Page | Request `?page=1&size=50` (page ≥ 1; size 1–200, default 50 unless the endpoint says otherwise). Response `{"items":[...],"total":N,"page":P,"size":S}` (TS type `Page<T>`). | Generic master CRUD, audit log, users, projects, imports, plan/pending/records lists, project log (size default 40). |
| List | `{"items":[...]}` plus endpoint-specific extras (counts, facets, flags). No paging. | Most feature lists (register, ad-hoc tasks, views, chat people, search…). |
| Cursor (time) | `?before=<ISO time>` for older pages, `?after=<ISO time>` for "only newer"; response `{"items":[oldest→newest], "has_more": bool}` | Project chat. |

#### 1.2.6 File transfer
- **Upload** = `multipart/form-data` POST with `file` plus plain text fields (e.g. `entity_type`, `entity_id`, `note`), or `file` + `config` (a JSON string) for master/Excel imports. Do not set `Content-Type` manually (browser adds the boundary). CSRF header still required.
- **Download** = authenticated GET (a plain `<a href>` cannot be used for protected files); read the blob and the file name from `Content-Disposition: ...filename="..."`, falling back to a default name; then trigger a save.
- **Preview** = `GET .../attachments/{id}/preview` (inline, only for safe types; see 1.7.6).

#### 1.2.7 CORS (only relevant if the front is on another origin)
`allow_origins = CORS_ORIGINS` (comma list), `allow_credentials = true`, all methods, allowed request headers `Authorization, Content-Type, X-CSRF-Token, X-Background`, exposed headers `X-Auth-Code, Content-Disposition, X-Warning, Retry-After`.

#### 1.2.8 Compression
`GZipMiddleware(minimum_size=1024)`: responses over 1 KB are gzip-compressed (the plan JSON shrinks a lot). No client action needed.

---

### 1.3 Backend start-up and configuration

#### 1.3.1 `main.py`
1. `create_app()`:
   - outside production, sets `email_validator.TEST_ENVIRONMENT = True` so reserved test domains such as `*.test` are accepted;
   - FastAPI title **"WFX Flow Platform API"**, version `0.1.0`;
   - adds GZip and CORS middleware (1.2.7, 1.2.8);
   - mounts the `/api/v1` router; adds `GET /health`.
2. Lifespan (on start):
   1. if `AUTO_CREATE_TABLES` → `Base.metadata.create_all` (dev convenience only);
   2. else if `AUTO_MIGRATE` and environment ≠ `test` → run `alembic upgrade head` programmatically (on failure logs "Database migration failed. Back up the database, then run: alembic upgrade head" and refuses to start);
   3. if `SEED_ON_STARTUP` → `seed(db)` (idempotent; creates built-in rows and the bootstrap admin, see §2/§3);
   4. if `SCHEDULER_ENABLED` and environment ≠ `test` → start the background loop (1.6.4); cancelled on shutdown.

#### 1.3.2 Every setting (`config.py`)
Read from environment variables (case-insensitive names) or `backend/.env`; unknown keys ignored. Never commit values.

| Env name | Default | Meaning |
|---|---|---|
| `ENVIRONMENT` | `development` | `development` \| `test` \| `production`. Production enforces the guards below and secure cookies. |
| `DATABASE_URL` | `sqlite:///./dev.db` | SQLAlchemy URL. `postgres://` and `postgresql://` are rewritten to `postgresql+psycopg://` (psycopg 3). |
| `SECRET_KEY` | an insecure dev placeholder | Signs JWTs and CSRF tokens; derives the MFA key when `MFA_ENCRYPTION_KEY` is empty. **Production refuses to start** if it is the placeholder or shorter than 32 characters. |
| `ACCESS_TOKEN_MINUTES` | `15` | Access-token life; the refresh cookie renews it. |
| `MAX_PRODUCT_COLORS` | `10` | Product item master limit: colours per product (§4). |
| `MAX_PRODUCT_SIZES` | `25` | Product item master limit: sizes per product (10 × 25 = 250 variants). |
| `IDLE_TIMEOUT_MINUTES` | `30` | Session ends after this long without a (non-background) request. |
| `ABSOLUTE_TIMEOUT_HOURS` | `12` | Session ends this long after sign-in, whatever happens. |
| `REMEMBER_IDLE_HOURS` | `168` (7 × 24) | Idle limit when "remember this device" is ticked. |
| `REMEMBER_ABSOLUTE_DAYS` | `7` | Absolute limit when "remember this device" is ticked. |
| `COOKIE_SECURE` | unset (→ true in production, false otherwise) | `Secure` flag on cookies. |
| `COOKIE_SAMESITE` | `lax` | SameSite attribute. |
| `COOKIE_DOMAIN` | `""` | Cookie domain (empty = host only). |
| `TRUST_PROXY` | `false` | Read the client IP from `X-Forwarded-For` (true behind Render/Vercel); used by login limits and sign-in history. |
| `FRONTEND_URL` | `http://localhost:3000` | Base of links in e-mails (reset links, notification "Open:" links) and of the iCal feed URL. |
| `LOGIN_MAX_FAILURES` | `5` | Failed logins per account before it is locked. |
| `LOGIN_LOCK_MINUTES` | `15` | Lock length; also the `Retry-After` for IP throttling. |
| `LOGIN_IP_MAX_FAILURES` | `30` | Failed logins per IP address per lock window (any account). |
| `LOGIN_PROGRESSIVE_DELAY` | `true` | Growing wait between failed attempts (429 "Too many attempts. Wait a few seconds and try again."). |
| `RESET_TOKEN_MINUTES` | `30` | Password-reset link life. |
| `MFA_ENCRYPTION_KEY` | `""` | Fernet key that encrypts TOTP secrets; derived from `SECRET_KEY` when empty. |
| `ESCALATION_TIMEZONE` | `Asia/Kolkata` | Time zone for the scheduler's clock. |
| `ESCALATION_RUN_HOUR` | `18` | Hour (local) at/after which the daily escalation, delay notices and rule follow-ups run. |
| `ESCALATION_STEP_DAYS` | `2` | Working days between one escalation level and the next. |
| `DIGEST_HOUR` | `9` | Hour on Mondays at/after which the weekly jobs run. |
| `SCHEDULER_ENABLED` | `true` | Run the background loop at all. |
| `SMTP_HOST` | `""` | Empty = no mail is sent (messages are logged in dev and stored in the outbox as `not_configured`). |
| `SMTP_PORT` | `587` | SMTP port (STARTTLS always used). |
| `SMTP_USER` | `""` | SMTP login (login skipped when empty). |
| `SMTP_PASSWORD` | `""` | SMTP password. |
| `SMTP_FROM` | `WFX Flow <no-reply@localhost>` | From header. |
| `WHATSAPP_PROVIDER` | `""` | Empty = WhatsApp not connected; messages wait in the outbox as `not_configured`. |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins. |
| `UPLOAD_DIR` | `""` (→ `backend/uploads`) | Folder for uploaded files. |
| `MAX_UPLOAD_MB` | `25` | Maximum size of one uploaded file. |
| `AUTO_CREATE_TABLES` | `false` | Create tables from models on start (dev only). **Production refuses to start** if true. |
| `AUTO_MIGRATE` | `true` | Run `alembic upgrade head` on start (skipped in tests and when tables are auto-created). |
| `SEED_ON_STARTUP` | `true` | Run the idempotent seed on start. |
| `ADMIN_EMAIL` | `admin@example.com` | Bootstrap super-admin e-mail. |
| `ADMIN_PASSWORD` | `""` | Bootstrap admin password; **if empty no admin is created**. Minimum 10 characters. |

Other environment names used outside `Settings`: `DEMO_PASSWORD`, `DEMO_MFA_SECRET` (demo seed in `seed_demo.py`), `WFX_TEST_DATABASE_URL` (run the test suite on PostgreSQL), `E2E_PASSWORD`, `E2E_INFO` (e2e harness), `TARGET_DATABASE_URL` (copy script). `.env.example` (repo root) lists: `ENVIRONMENT, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, DATABASE_URL, SECRET_KEY, ACCESS_TOKEN_MINUTES, CORS_ORIGINS, ADMIN_EMAIL, ADMIN_PASSWORD, NEXT_PUBLIC_API_URL`.

Frontend environment names: `NEXT_PUBLIC_API_URL` (browser API base, default same-origin), `API_PROXY_URL` (where the web server forwards `/api/*`, default `http://127.0.0.1:8000`), `NEXT_PUBLIC_SHOW_DESIGN_SYSTEM=1` (shows `/design-system` in production), `NODE_ENV`.

Derived values: `secure_cookies` (above), `cors_origin_list` (split and trimmed `CORS_ORIGINS`).

---

### 1.4 Router map (`api/router.py`)

All routers below are mounted under `/api/v1`. "Gate" = extra router-level dependencies: **PG** = `project_gate` (project-scoped module/action check + read-only-grant check + product scope, see 1.6.14); **IO** = `internal_only` (customers get 403 "This part of the project is internal"). Individual endpoints add their own `require(<perm>)`.

| # | Module (`api/…`) | Router object | Prefix | Gate | Area / spec section |
|---|---|---|---|---|---|
| 1 | `auth` | router | `/auth` | — | Sign-in, refresh, logout, MFA, sessions, password (§3) |
| 2 | `users` | router | `/users` | — | Users (§3) |
| 3 | `prefs` | router | `/prefs` | — | Personal screen settings (1.7.2) |
| 4 | `kpis` | router | `/kpis` | — | KPIs, weekly logs (§7) |
| 5 | `project_org` | project_router | `/projects` | PG | Project org/tree (§8) |
| 6 | `adhoc` | router | `/my/adhoc` | — | Ad-hoc tasks (1.7.10) |
| 7 | `my_tasks` | router | `/my` | — | My tasks (§7) |
| 8 | `support` | router | `/support` | — | Support module (§8) |
| 9 | `support_import` | router | `/support` | — | Support import (§8) |
| 10 | `calendar_feed` | router | `/calendar-feed` | — | Personal iCal link (1.7.9) |
| 11 | `calendar_feed` | public | `/public` | — (no auth) | The `.ics` feed itself |
| 12 | `reports_portfolio` | router | `/reports` | — | Portfolio report (§7) |
| 13 | `search` | router | `/search` | — | Global search (1.7.1) |
| 14 | `chat` | router | `/projects` | PG | Project chat (1.7.11) |
| 15 | `chat` | admin_router | `/chats` | — | Admin chat reader (1.7.11) |
| 16 | `project_log` | router | `/projects` | PG | Project log (1.7.12) |
| 17 | `summary` | router | `/projects` | PG | Project summary (§5/§7) |
| 18 | `register` | router | `/projects` | PG + IO | Risk/issue/decision/assumption register (1.7.10a) |
| 19 | `approvals` | router | `/projects` | PG | Task approvals (§6) |
| 20 | `automation` | router | `/projects` | PG + IO | Rules (§6) |
| 21 | `effort` | router | `/projects` | PG + IO | Effort/time logging (§7) |
| 22 | `effort` | my_router | `/my` | IO | My time (§7) |
| 23 | `effort` | admin_router | `/settings` | — | Effort settings (§7) |
| 24 | `effort` | portfolio_router | `/insights` | IO | Portfolio effort (§7) |
| 25 | `effort` | report_router | `/reports` | IO | Effort report (§7) |
| 26 | `approvals` | mine | `/my` | — | My approvals (§6/§7) |
| 27 | `access` | router | `/access` | — | Permission sets/rules (§3) |
| 28 | `calendars` | router | `/calendars` | — | Calendars & holidays (§4/§6) |
| 29 | `hierarchy` | router | `/hierarchy` | — | Hierarchy master (§8) |
| 30 | `notifications` | router | `/notifications` | — | Notifications, outbox (§7) |
| 31 | `milestone_templates` | router | `/milestone-templates` | — | Templates master (§4) |
| 32 | `masters` | countries_router | `/countries` | — | Country list (§4) |
| 33 | `masters` | customers_router | `/customers` | — | Customers master (§4) |
| 34 | `masters` | products_router | `/products` | — | Products master (§4) |
| 35 | `masters` | locations_router | `/locations` | — | Locations master (§4) |
| 36 | `access_users` | router | `/access` | — | Per-user access (§3) |
| 37 | `projects` | router | `/projects` | PG | Projects (§5) |
| 38 | `project_copy` | router | `/projects` | PG | Copy a project (§5) |
| 39 | `dashboards` | router | `/projects` | PG | Project dashboards & exports (§7) |
| 40 | `uat` | router | `/projects` | PG | UAT (§5) |
| 41 | `builder` | router | *(none)* | — | Dashboard builder: `/widget-types`, `/dashboard-layouts…`, `/projects/{id}/widgets/…`, `/projects/{id}/dashboard-pref` (1.7.7) |
| 42 | `plan` | router | `/projects` | PG | Plan (§6) |
| 43 | `task_details` | router | `/projects` | PG | Task detail grids (§6) |
| 44 | `pending` | router | `/projects` | PG | Pending items (§5) |
| 45 | `records` | router | `/projects` | PG | Generic project records (§5) |
| 46 | `project_data` | router | `/projects` | PG | Trackers data (§5) |
| 47 | `lifecycle` | router | `/projects` | PG | Archive / trash / restore / purge (§5) |
| 48 | `setup_approval` | router | `/projects` | PG | Setup approval (§4/§5) |
| 49 | `project_versions` | router | `/projects` | PG | Plan versions (1.6.10, §5) |
| 50 | `workspace` | router | `/projects` | PG | Comments, attachments, activity, follow, action items, week plan (1.7.6) |
| 51 | `flex_values` | router | `/custom-field-values` | — | Flex field values (§4) |
| 52 | `imports` | router | `/imports` | — | Excel Intelligence (§4) |
| 53 | `master_import` | router | `/master-import` | — | Master import (§4) |
| 54 | `setup_workbook` | router | `/setup-workbook` | — | Full-setup workbook (§4) |
| 55 | `drafts` | router | `/drafts` | — | Drafts to review (§4) |
| 56 | `project_workbook` | router | `/project-workbook` | — | Project workbook import/export (§4) |
| 57 | `governance` | router | `/projects` | PG | RACI, stages, gates (§5) |
| 58 | `hierarchy` | project_router | `/projects` | PG | Project hierarchy (§8) |
| 59 | `notifications` | project_router | `/projects` | PG | Project escalations/notifications (§7) |
| 60 | `milestone_templates` | project_router | `/projects` | PG | Apply a template (§4/§6) |
| 61 | `governance` | customers_router | `/customers` | — | Customer governance (§3/§4) |
| 62 | `insights` | router | `/insights` | — | Home, alerts, health (§7) |
| 63 | `imports` | templates_router | `/import-templates` | — | Import templates (§4) |
| 64 | `platform` | audit_router | `/audit-logs` | — | Audit log (1.7.8) |
| 65 | `platform` | custom_fields_router | `/custom-fields` | — | Flex field definitions (1.7.8) |
| 66 | `crud.build_crud(Department)` | generated | `/departments` | — | Departments master (1.7.5, §4) |
| 67 | `crud.build_crud(StatusConfig)` | generated | `/status-configs` | — | Status words master; writes Super Admin only (1.7.5, §4) |

Notes:
- Router order matters in FastAPI for overlapping paths (e.g. `/my/adhoc` is registered before `/my`); keep specific paths before generic ones if the backend is rebuilt.
- `api/views.py` (the "Views master": saved plan/detail column sets) is **imported but not mounted** in `router.py`; its endpoints are not reachable and no frontend code calls them. Its spec is kept in 1.7.3 for completeness; do **not** build a screen for it unless the team decides to re-enable it.
- The `customers` generic CRUD rule (`contact_email` trimmed/lower-cased, optional) is defined in `router.py` but customers are served by `masters.customers_router` (§4).

---

### 1.5 Database layer (`db/`)

#### 1.5.1 `session.py`
- One engine from `DATABASE_URL`, `pool_pre_ping=True`.
- SQLite: `check_same_thread=False`; every connection runs `PRAGMA foreign_keys=ON` (SQLite ignores FKs otherwise).
- PostgreSQL: every connection is opened with `options=-c timezone=UTC` (all stored times are UTC; otherwise a server in local time shifts every timestamp); pool `pool_size=10`, `max_overflow=20`, `pool_recycle=1800` s.
- `SessionLocal = sessionmaker(autoflush=False, expire_on_commit=False)`. One session per request via `get_db()` (dependency in `core/deps.py`).

#### 1.5.2 `base.py`
- `Base` with a naming convention for constraints: `ix_%(column_0_label)s`, `uq_%(table_name)s_%(column_0_name)s`, `ck_%(table_name)s_%(constraint_name)s`, `fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s`, `pk_%(table_name)s`.
- `IdMixin`: `id` UUID primary key, default `uuid4`.
- `TimestampMixin`: `created_at`, `updated_at` (timezone-aware, default now UTC; `updated_at` refreshed on update).
- `utcnow()` = timezone-aware UTC now.

#### 1.5.3 `lifecycle_filter.py` — archive and trash, applied globally
Models that carry `LifecycleMixin` (`archived_at`, `archived_by`, `deleted_at`, `deleted_by`) are filtered **automatically on every ORM SELECT** (an SQLAlchemy `do_orm_execute` event adds `with_loader_criteria`):

| Mode | Rows visible | How to select it |
|---|---|---|
| `active` (default) | `archived_at IS NULL AND deleted_at IS NULL` | default |
| `archived` | `archived_at IS NOT NULL AND deleted_at IS NULL` | `.execution_options(lifecycle="archived")` |
| `deleted` (trash) | `deleted_at IS NOT NULL` | `.execution_options(lifecycle="deleted")` |
| `all` | no filter | `.execution_options(lifecycle="all")` or `session.info["lifecycle"]="all"` (imports use this) |

Consequences the UI relies on: lists, counts, facets, the plan and every dashboard ignore archived and trashed records with no extra filter. Archived = hidden but kept; deleted = in the trash, restorable for **30 days**, then purged by the scheduler (1.6.4). Archive/trash screens are in §5. Column/relationship lazy loads are not filtered.

---

### 1.6 Cross-cutting backend services (`core/`)

#### 1.6.1 Audit (`audit.py`, `audit_project.py`)
- `write_audit(db, user, action, entity_type, entity_id, before, after, email, project_id)` adds an `AuditLog` row **in the caller's transaction** (commits atomically with the change). Stores `user_id`, `user_email` (or the given e-mail when no user, e.g. failed login), `action`, `entity_type`, `entity_id` (string), `before`/`after` JSON, `project_id`, `at` (timestamp).
- `row_to_dict(obj)` snapshots all column attributes, JSON-encoded, **redacting `password_hash` and `mfa_secret`**.
- `project_of(...)` fills `project_id` so a project's history is one indexed lookup: uses `project_id` from `after` then `before`; `entity_type == "project"` → the entity id; types in `NOT_PROJECT_DATA` (`user, customer, product, location, department, hierarchy_team, custom_field_definition, milestone_template, flex_values, dashboard, report, dashboard_layout`) → none; `task_detail_row`/`task_detail_sheet` → looked up via `work_items` (their `entity_id` is the task id); otherwise looks up the entity's table (plural forms `+s`, `y→ies`, `+es`) and reads its `project_id`.
- Action vocabulary used across the app: `create, update, delete, restore, archive, purge, duplicate, grant, comment, comment_delete, attach, detach, approve_revision, reject_revision, approval_request, approval_approved, approval_rejected, approval_cancelled, move_week, escalated, resolved, reopened, map, unmap, import, import_commit, chat_delete, restore_default, login…` (full list of auth actions in §3).

#### 1.6.2 Cache (`cache.py`)
In-memory, per process. An entry is returned only if **younger than 60 s** (`TTL`) **and** no DB commit has happened anywhere since it was stored (every `after_commit` bumps a generation counter). Max 400 entries (cleared when full). Values are deep-copied in and out. Used by:
- project summary: key `("summary", project_id, as_of date, is_customer)`;
- portfolio report: key `("portfolio", user_id, as_of date, status, health)`.
Angular needs nothing for this; it just means summaries are always fresh after a save.

#### 1.6.3 Notifications delivery helpers (in `escalation.py`, used everywhere)
- `notify(db, user, kind, title, body, link, project_id, work_item_id=None)`: creates an in-app `Notification` (title ≤ 300 chars). If the person muted that kind in the app, it is stored already read (kept in history, no badge). If they want e-mail for that kind and are ACTIVE → `queue_email` with body + `"\n\nOpen: {FRONTEND_URL}{link}"`. If they have a WhatsApp number and want WhatsApp → `queue_whatsapp` (text = title + body, ≤ 1000 chars).
- `queue_email(...)`: writes an `OutboundEmail` row (to, subject ≤ 300, body, kind, notification id, attachment count, weekly log id), tries `mail.send`, sets `status` = `sent` / `failed` (SMTP configured but failed) / `not_configured`, and `sent_at`.
- Notification `link` values are app routes such as `/projects/{id}?tab=Plan&task={taskId}`, `/projects/{id}?tab=Chat`, `/my-tasks` — the Angular router must accept them unchanged.

#### 1.6.4 Scheduler (`scheduler.py`)
A background asyncio loop in the API process: every **60 seconds** it runs `tick()` in a worker thread; an exception is logged and the loop continues. Each job "claims" its day first by writing today's date into an `app_settings` row (key below) — so with several workers a job runs at most once per day. Clock = `ESCALATION_TIMEZONE`.

| Job | Runs when | `app_settings` key | What it does |
|---|---|---|---|
| Delay escalation | daily, hour ≥ `ESCALATION_RUN_HOUR` (18) | `escalation_last_run` | `run_escalations`: every delayed task (today past due + grace working days) of an ACTIVE project moves one level up the project's hierarchy/tree; the person above becomes owner and the previous owner stays as helper; that level, the previous holder and notification users are told (app + e-mail); customer-held tasks also e-mail the customer's addresses; it moves again every `ESCALATION_STEP_DAYS` (2) working days while still late; stops at the top; cleared when done or re-dated. Reports moved / reset / at_top. (§7) |
| Delay notices | daily, hour ≥ 18 | `delay_notice_last_run` | `send_delay_notices`: a late task tells its owner and the project manager once late by the project's `notice_pm_after` (default 3 working days; kind `delay3`) and top management once late by `notice_top_after` (default 5; kind `delay5`); each once per task. (§7) |
| Rule follow-ups | same run as delay notices | (same claim) | `run_rule_followups`: automation rules that fired and still hold after the rule's wait tell the project manager and top management. (§6) |
| Trash purge | daily, any hour | `trash_purge_last_run` | `purge_expired_trash`: permanently deletes every managed record in the trash for more than **30 days** (`TRASH_DAYS`). (§5) |
| Weekly team mail | Monday, hour ≥ `DIGEST_HOUR` (9) | `weekly_team_last_run` | `send_weekly_team_mail`: each person with work gets one mail: finished in the last 7 days, overdue, due in the next 7. (§7) |
| Weekly completed notices | Monday, hour ≥ 9 | `weekly_completed_last_run` | `send_weekly_completed`: tells the level above the doers, and each task's notification users, how many tasks and detail lines were completed in the last 7 days (never about your own work; one notice per person, a block per project). (§7) |
| Weekly logs drafting | Monday, hour ≥ 9 | `weekly_logs_last_run` | `draft_logs(monday(today) − 7 days)`: drafts last week's customer update and management review for each customer with an open project. (§7) |
| Weekly digest | Monday, hour ≥ 9 | `digest_last_run` | `send_weekly_digest`: the top level of each hierarchy gets a digest of delayed work. (§7) |

Disabled when `SCHEDULER_ENABLED=false` or `ENVIRONMENT=test`. Angular: nothing to build; admin "run now"/outbox screens are in §7.

#### 1.6.5 Mail (`mail.py`)
`send(to, subject, body, attachments=[(name, bytes, mime)])` → bool. With `SMTP_HOST`: plain-text `EmailMessage`, attachments added, `SMTP(host, port, timeout=15)` + `STARTTLS` + optional login. Any failure is logged and returns false (never reveals whether an account exists). Without SMTP: outside production the message is logged and printed to the console (so reset links work in development); returns false.

#### 1.6.6 WhatsApp (`whatsapp.py`)
- Number format: `clean_number(v)` strips spaces, `( ) . -`; must match `^\+[1-9]\d{7,14}$`, else error **"Use an international WhatsApp number such as +919876543210"**. Blank → null.
- Only these kinds go to a phone: `assignment, delay3, delay5, escalation, approval, weekly, mention`.
- `queue_whatsapp` writes an `OutboundWhatsApp` row (body ≤ 1500 chars) with status `sent` / `failed` / `not_configured`. No provider is implemented (`_send` returns false) — so today every row is `not_configured`.

#### 1.6.7 File storage (`storage.py`) and upload rules
- Local disk; root = `UPLOAD_DIR` or `backend/uploads/` (created if missing). Stored name = random `uuid4().hex + extension` — **never** the user's file name. `path(name)` refuses any name that resolves outside the root (path traversal guard). Replaceable by S3/Azure behind the same `save/path/delete` interface.
- **Allowed extensions** for project attachments and ad-hoc task files (`workspace.ALLOWED_EXT`): `.pdf .doc .docx .xls .xlsx .csv .ppt .pptx .txt .png .jpg .jpeg .gif .zip .msg .eml`. Anything else → 422 **"File type '<ext or none>' is not allowed. Allowed: …"**.
- **Size**: `MAX_UPLOAD_MB` (25) → 413 **"File is larger than 25 MB"**; empty file → 422 **"File is empty"**.
- File name cleaning: last path segment only, control characters and `\ /` replaced by `_`, trimmed of spaces/dots, max 200 chars, default `file`.
- Downloads are always `application/octet-stream` attachments with `X-Content-Type-Options: nosniff`.
- Photos of people/customers (`core/photos.py`) and Excel import files have their own rules (§8, §4). Render's free disk is wiped on restart (uploaded files lost; imported data survives in the DB).

#### 1.6.8 Countries (`countries.py`)
Static ISO 3166-1 list of 250 `(alpha-2, English short name)` pairs (includes `XK Kosovo`). `find_code(name)` maps free text to a code (exact name or code, case-insensitive, plus aliases: `usa→US, uk→GB, uae→AE, korea→KR, russia→RU, vietnam→VN, turkey→TR, czech republic→CZ, ivory coast→CI, iran, islamic republic of→IR, bolivia, plurinational state of→BO`). `flag(code)` → regional-indicator emoji. Served by `GET /api/v1/countries` (§4). Angular: a country select showing flag + name, storing the alpha-2 code.

#### 1.6.9 Working days (`workdays.py`) — pure functions, mirrored in `frontend/src/lib/workdays.ts`
- Day types: `WORKING, WEEKLY_OFF, PUBLIC, CUSTOMER, LOCATION, PROJECT`. Holiday precedence when two apply to one date: `PUBLIC` > `CUSTOMER` > `LOCATION` > `PROJECT`. A holiday wins over a weekly off.
- `WorkCal(weekly_offs = {5,6} by default (Sat, Sun; 0 = Monday), holidays = {date: (type, name)})`; a calendar with all 7 days off is invalid ("A calendar cannot have every weekday off").
- `merge(weekly_offs, holiday_rows, customer_id, location_ids, project_id)`: public holidays always; CUSTOMER only if the row's customer is the project's; LOCATION only for the project's locations; PROJECT only for this project.
- Formulas (implement identically in Angular for previews):
```
is_working_day(d)            = weekday(d) ∉ weekly_offs AND d ∉ holidays
add_working_days(d, n)       = step 1 day at a time (backwards if n<0) counting only working days; n=0 → d; d itself need not be working
next_working_day(d)          = add_working_days(d, 1)
working_days_between(a, b)   = number of working days in (a, b]   (negative if b<a, 0 if equal)
count_working_days(a, b)     = working days in [a, b]  = between(a,b) + (1 if a is working) ; 0 if b<a
calculate_delay(actual, target, grace):
    threshold = add_working_days(target, max(0, grace))
    working_day_delay  = max(0, working_days_between(threshold, actual))
    calendar_day_delay = max(0, (actual − threshold).days)
```
Calendar masters and the project calendar screens are in §4/§6.

#### 1.6.10 Plan versions (`versions.py`)
Before an **overwrite import** replaces a project's plan (setup workbook import, §4): `save_and_clear_plan(db, project_id, user, filename)`:
1. Walks the FK graph from `work_items` and `project_phases` of the project to every dependent table (skipping `audit_logs` and `project_versions`), children before parents.
2. Copies all those rows (JSON) into a new `ProjectVersion` with `version` = 0 for the first overwrite, then 1, 2, …; `created_by`, `created_by_name`, `source_filename` (≤ 300), `summary` = `{table: row count}`, `snapshot` = `{table: [rows]}`.
3. Deletes them so a fresh plan can be built.
Read endpoints: `GET /projects/{id}/versions` and `GET /projects/{id}/versions/{version}` (screen "Versions" in the project's More menu, §5).

#### 1.6.11 Field and record rules (`fields.py`)
Field catalogue used by the access-rules screen (§3) and enforced on reads/writes:
| Entity key | Label | Module | Enforced |
|---|---|---|---|
| `work_item` | Activities | plan | yes |
| `pending_item` | Issues (pending items) | pending | yes |
| `project` | Projects | projects | yes |
| `customer` | Customers | masters | yes |
| `brd` | BRD requirements | delivery | no ("not enforced yet") |

Fields (key — label — internal-only?):
- **work_item**: title — Title; responsible_party — Owner party; owner_name — Owner; responsible_user_id — Responsible user; notification_user_id — Notification user; location_label — Location; delivery_mode — Delivery mode; planned_start — Planned start; planned_finish — Planned finish; revised_start — Revised start; revised_finish — Revised finish; actual_start — Actual start; actual_finish — Actual finish; status_raw — Status text; percent_complete — Percent complete; duration_days — Duration (days); dependencies_text — Dependencies (text) **internal**; resource_allocation — Resource allocation **internal**; remarks — Remarks **internal**; grace_days — Grace days **internal**; delay_reason — Delay reason **internal**.
- **pending_item**: category — Category; pending_with — Pending with; description — Description; owner_name — Owner; original_target_date — Original target; revised_target_date — Revised target; actual_closure_date — Closure date; status_raw — Status text; remarks — Remarks **internal**.
- **project**: name — Name; owner — Owner **internal**; start_date — Start date; go_live_date — Go-live date; grace_days — Grace days **internal**; calendar — Calendar **internal**; status — Status; needs_review — Data review flag **internal**.
- **customer**: name — Name; country — Country; contact_name — Contact name; contact_email — Contact e-mail; phone — Phone; status — Status **internal**.
- **brd**: description — Description; priority — Priority; functional_owner — Functional owner **internal**; product_owner — Product owner **internal**.

Algorithm `field_modes(user, entity, project_id, customer_id)` → `{field: hidden|read|edit}`:
1. Full-access users → every field `edit`.
2. Start: internal-only fields are `hidden` for customer accounts; everything else `edit`.
3. For each live **field** rule of the user (key `entity.field`) that applies to this project/customer: mode = rule value if in `hidden|read|edit` else `read`; a **deny** rule means `hidden`. The most specific scope wins (`global` 0 < `customer` 1 < `project` 2); at equal scope the stricter mode wins (`edit` 0 < `read` 1 < `hidden` 2).
- `mask(out, modes)` drops hidden fields from responses; `check_writable(data, modes)` → 403 **"You cannot change the field <key>"** for a hidden/read field in a write.
- Record rules: deny rules keyed `entity:<record id>` with value `view` hide the record (lists omit it; direct access → 404 "Not found"); value `edit`/other → 403 **"You are not allowed to <action> this record"**.
Angular: drive form fields from the modes the API returns (hide / read-only / editable); never assume a field is present.

#### 1.6.12 Progress roll-up and completion order (`progress.py`)
- Done words (a detail-grid status starting with any of these counts as done): `done, complete, completed, closed, approved, passed, deployed, signed`. In-progress words: starts with `in `, `partial`, `review`, `under`, `pending`, `open`. A ticked line (`_done = true`) is done.
- Detail lines → task: the task's status category follows its lines (status column = the first `select` column whose key/label contains "status").
- Children → parent (task → milestone → …), walking up:
  - all non-cancelled children done → parent **done**;
  - any child done / in_progress / blocked and parent is not-started/none/done → parent **in_progress**;
  - parent done/in_progress but all live children not started → parent **not_started**.
  Moving to a category sets the first status of that category; done fills actual dates, reopening clears the finish (§6).
- `check_predecessors`: completing a task while any predecessor (dependency) is not done/cancelled → 422 **"It waits for 'A', 'B', 'C' and more. Finish that first."** (first 3 names).

#### 1.6.13 Project tree (`project_tree.py`)
The project's own org tree (Project → Hierarchy, §8) decides, once it has people: who works on the project, who may give work to whom (people below you), where late work escalates (nearest active person above, box by box), who is management (the top person of each branch), and which side each box is on (`customer` if on the project's Customer tab or under a box linked to a customer-kind hierarchy team; else `wfx`). Functions: `has_tree, people, depth_map, above, below, sides, side_people, heads`. Projects without a tree use the older team/designation rules. Used by escalation, KPIs, hierarchy, access level (§3, §7, §8).

#### 1.6.14 Request gates (`deps.py`) — how every call is authorised
1. `current_user`: token from Bearer header or `wfx_at` cookie → decode → user + auth session must exist and match → user must be `ACTIVE` (else session revoked, 401 `inactive`) → session checks (revoked/absolute/idle) → for cookie writes verify CSRF → unless `X-Background`, touch the session (at most every 30 s) → if `must_change_password` and path is not under `/auth/` → 403 `password_change_required` "You must choose a new password before continuing." → admin MFA enforcement (app setting `mfa_required_for_admin = "true"`) → 403 `mfa_enrollment_required` "Multi-factor authentication is required for Admin accounts. Set it up under Settings > Security.".
2. `require(*perms)`: 403 "Missing permission: a, b" unless the user holds every permission (project/customer-scoped rules applied on project routes).
3. `internal_only`: customers → 403 "This part of the project is internal".
4. `require_account_type(*types)`: types `admin | internal | customer | partner`; else 403 "This area is not available for your account type".
5. `accessible_project_ids(user)`: `None` (= all) for global users; else explicit project grants ∪ projects of granted customers (non-customer accounts); customer accounts only ever see their own customer's projects (customer admins: all of them; others: grants ∩ own).
6. `ensure_project_access` → 404 "Project not found" when not accessible.
7. `project_gate` (every PG route): computes `(module, action)` from method + path (table below) and requires the permission cell `<module>.<action>`; for writes (non-GET) refuses a **view-only** project grant with 403 "You have read-only access to this project" (except dashboard "view" POSTs); then applies product-wise scope (§3).
8. `project_access_level` → `full | view`: admins full; Account Manager role: explicit grant level, else full if they are the project manager or in the project tree, else view; global users full; else explicit grant, else customer-grant level, else full.

Path → module map (first segment after `/projects/{id}/`):
| Segment(s) | Module |
|---|---|
| `work-items, plan-export, phases, dependencies, dependency-suggestions, revisions, grace, apply-milestone-template, team, escalations` | plan |
| `stage, products, sites` | projects |
| `detailed, dashboards, dashboard-exports, dashboard-pref, exports, view-export, widgets` | dashboards |
| `pending-items, pending-summary` | pending |
| `uat` | uat |
| `deliverables` | reports |
| `approval-gates, gap-specifications, tracker-events` | trackers |
| `links, link-suggestions` | delivery |
| `raci, hierarchy, escalation` | raci |
| `comments, attachments` | comments |
| `records/<kind>`: `delivery-items, requirements, helpdesk-items, discussions, scope-decisions, action-items` → delivery; `gap-specifications, approval-gates` → trackers; `coverage-activities, week-plan-items` → plan; `uat-scenarios, uat-defects` → uat; `integration-items, report-items` → reports | per kind |
| Special: `PUT plan-columns` → `plan_columns.configure`; `PUT work-items/{id}/details` → `detail_columns.configure`; non-GET `work-items/{id}/details/rows…` → `plan_details.edit`; `work-items/{id}/time` and `time` → not gated (route checks who) | — |
| Any other segment (`chat`, `log`, `summary`, `register`, `activity`, `follow`, `versions`, …) | not module-gated (still read-only-grant checked on writes) |

Action rule: GET → `view` (or `export` for `exports, dashboard-exports, view-export`); POST to `widgets` → `view`; path ending `decision` → `approve`; `raci/hierarchy/escalation` PUT/POST → `assign`, else `edit`; POST to collection (≤ 2 segments) or ending `bulk` → `create` (ending `revisions` → `edit`); DELETE → `delete`; else `edit`. Dashboards: non-view/export → `manage` on `dashboards` segment else `view`. Comments: `edit` → `create`. The permission catalogue itself is §3.

#### 1.6.15 Notification preferences (`notify_prefs.py`)
Stored per user in `user_prefs` under key **`notify.settings`** as `{"groups": {group: {app, email, whatsapp}}, "pause_until": "YYYY-MM-DD"|null}`.
| Group key | Label | Hint | Kinds | Defaults (app, e-mail, WhatsApp) | App locked on |
|---|---|---|---|---|---|
| `assignment` | Work given to me | Assigned or taken off a task or detail line, a date moved, or a reminder about pending work | assignment, date_moved, reminder | on, on, on | yes |
| `approvals` | Approvals | Someone asks for my approval, or decides on my request | approval | on, on, on | yes |
| `delays` | Delays and escalations | Late tasks, late notices to the project manager and top management, escalations | delay3, delay5, escalation, digest | on, on, on | yes |
| `progress` | Progress on work I follow | Someone finishes or updates a task or line I follow | progress | on, on, off | no |
| `mentions` | Mentions and comments | Someone tags me, or comments on a task I follow | mention, comment | on, on, off | no |
| `weekly` | My weekly summary | Every Monday: overdue, due next week, done last week | weekly | on, on, on | no |
| `other` | Everything else | Register items and other updates | (any other kind) | on, on, off | no |

Rules: channels `app, email, whatsapp`; a locked group's app channel is always on; `pause_until` holds back e-mail and WhatsApp (not in-app) until **after** that date; an invalid date is a 422. The settings screen is in §7.

---

### 1.7 Platform APIs (endpoint by endpoint)

All paths below are relative to `/api/v1`. "Auth" = signed-in user required (all endpoints except the public iCal feed and `/health`).

#### 1.7.1 Global search — `api/search.py`
| Method | Path | Permission | Query | Response |
|---|---|---|---|---|
| GET | `/search` | `projects:read` | `q` (required, 2–80 chars), `project_id` (accepted, currently unused) | `{q, projects:[{id, code, name, status}], tasks:[{id, title, project_id, project (code), kind, status (status text or category), done (bool)}], people:[{id, name, email, designation}], customers:[{id, code, name}]}` |

Rules: case-insensitive "contains" match with `%`/`_`/`\` escaped. Max 6 projects (match name or code, ordered by code), 10 tasks (title match, not archived/deleted, only accessible projects; open tasks first, then project code, then plan order), 6 people (only if the caller has `users:read`; name or e-mail; ACTIVE only), 6 customers (only if `master:read` and not a customer account; name or code). Used by the top-bar search and command palette (§9); task results link to `/projects/{project_id}?tab=Plan&task={id}`.

#### 1.7.2 Personal preferences — `api/prefs.py`
| Method | Path | Permission | Body | Response / errors |
|---|---|---|---|---|
| GET | `/prefs/{key}` | signed in | — | `{key, value}` (`value` null if never saved) |
| PUT | `/prefs/{key}` | signed in | `{value: any JSON}` | `{key, value}`. 413 "That setting is too large" if `str(value)` > 8000 chars. |

Key validation: 1–120 chars of letters, digits and `. _ : -`; else 422 "Use letters, numbers and . _ : - in a preference name". Used for per-user screen state (plan column order/widths, table column choices, last tab, etc.). The `notify.settings` key is managed by the notifications endpoints (§7). Angular: a `PrefsService.get<T>(key)/set(key, value)` with debounce.

#### 1.7.3 Views master — `api/views.py` (NOT MOUNTED; reference only)
Would provide `GET/POST /views`, `PUT/DELETE /views/{id}`, `GET/PUT /projects/{id}/plan-view`. A view = `{kind: plan|detail, name 2–120 unique per kind (case-insensitive, 409 "A view with this name already exists"), description ≤ 300, columns 1–40 [{key ≤ 40 `[A-Za-z0-9_ ]`, label ≤ 80, type text|longtext|date|number|select|person, options ≤ 40 (select), visible, required, done_date (date only)}], is_default (one per kind)}`. Plan columns allowed: `Product, Owner, Responsible, Notification user, Location, Mode, Planned, Revised, Actual, Status, Remarks, Attachments, Assigned`. Plan views configurable only by Admin / PMO / Project Manager. Today the plan's columns are configured through `PUT /projects/{id}/plan-columns` instead (§6). Do not build unless re-enabled.

#### 1.7.5 Generic master CRUD — `api/crud.py` (`build_crud`)
Mounted for **departments** (`/departments`, entity `department`, search `code, name`) and **status configs** (`/status-configs`, entity `status_config`, search `code, label, entity_type`, writes Super Admin only). Read permission `master:read`, write `master:write`.
| Method | Path | Notes |
|---|---|---|
| GET | `/{entity}` | `q` (ilike on search fields), `is_active` (if model has it), `page` ≥1, `size` 1–200 (default 50). Order by `created_at`, `id`. Response `Page<Read>`. |
| GET | `/{entity}/{id}` | 404 "<entity> not found". |
| POST | `/{entity}` | Body = create schema (fields in §4). 201 + record. Duplicate / bad reference → 409 "<entity>: duplicate value or invalid reference". |
| PATCH | `/{entity}/{id}` | Partial update (every create field optional). Same 409. |
| DELETE | `/{entity}/{id}` | 204. If still referenced → 409 (UI should suggest deactivating instead). |
Status configs: non-Super-Admin writers → 403 "Only the Super Admin can change these". Every create/update/delete writes an audit row with before/after. The generic master screen (`/master/[entity]`, 20 rows per page) is in §4.

#### 1.7.6 Project workspace — `api/workspace.py` (prefix `/projects`, PG)
Comments, attachments, activity and follow work on "any managed record": `entity_type` is a lifecycle-managed type (e.g. `work_item`, `dependency_item`, `delivery_item`, `action_item`, …, see §5), plus `project` (entity_id must equal project id — a whole-project file, Files tab) and `detail_row` (a line of a task detail grid). Unknown/foreign record → 404.

**Comments**
| Method | Path | Permission | Body / query | Response / rules |
|---|---|---|---|---|
| GET | `/projects/{pid}/comments` | `comments:read` | `entity_type`, `entity_id` | `[{id, entity_type, entity_id, body, author_email, created_at}]` oldest first |
| POST | `/projects/{pid}/comments` | `comments:write` | `{entity_type, entity_id, body 1–4000, mentions: [user ids] ≤ 20}` | 201 comment. Blank after trim → 422 "Comment is empty". Audit `comment` (body ≤ 200). Mentioned people (ACTIVE, with access to the project, not the author) get a `mention` notification "<who> mentioned you on “<task title>”" (or "a record") with link `/projects/{pid}?tab=Plan&task={id}` for tasks; followers of a task (notification users) get a `comment` notification "<who> commented on …" (stored read if muted). |
| DELETE | `/projects/{pid}/comments/{cid}` | `comments:write` | — | 204. Only the author or someone with `projects:write`, else 403 "Only the author or a project editor can remove a comment". Audit `comment_delete`. |

**Attachments**
| Method | Path | Permission | Body / query | Response / rules |
|---|---|---|---|---|
| GET | `/projects/{pid}/attachments` | `comments:read` | `entity_type`, `entity_id` | `[{id, entity_type, entity_id, filename, content_type, size_bytes, note, uploaded_by_email, created_at}]` oldest first |
| POST | `/projects/{pid}/attachments` | `comments:write` | multipart: `entity_type`, `entity_id`, `note` (optional, trimmed, ≤ 300), `file` | 201 attachment. Rules in 1.6.7. Audit `attach`. |
| GET | `/projects/{pid}/attachments/{aid}/download` | `comments:read` | — | File as attachment (`application/octet-stream`, nosniff). 404 "Attachment not found" / "The stored file is missing". |
| GET | `/projects/{pid}/attachments/{aid}/preview` | `comments:read` | — | Inline only for `.png .jpg .jpeg .gif` (image types), `.pdf` (application/pdf), `.txt .csv` (text/plain). Headers: nosniff, `Content-Disposition: inline`, `Cache-Control: private, no-store`; non-PDF also `Content-Security-Policy: sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'`. Other types → 415 "There is no preview for this type of file. Download it instead." |
| DELETE | `/projects/{pid}/attachments/{aid}` | `comments:write` | — | 204; file removed from storage. Only uploader or `projects:write`, else 403 "Only the uploader or a project editor can remove an attachment". Audit `detach`. |

**Action items (Needs-Attention actions)** — all `projects:write`, body `{reason 3–2000, to ≤ 150 (escalate only)}`, response = the action record (§5 shape):
| Method | Path | Rule |
|---|---|---|
| POST | `/projects/{pid}/records/action-items/{rid}/escalate` | Resolved → 409 "A resolved action cannot be escalated; reopen it first". Sets status `escalated`, `escalation_level += 1`, `escalated_to` (if given), `escalated_at`, `escalation_reason`; last action "Escalated (level N): <reason>". |
| POST | `…/{rid}/resolve` | Already resolved → 409 "Already resolved". Sets `resolved`, `resolved_at`, `resolved_by_email`, `resolution_note`; last action "Resolved: <reason>". |
| POST | `…/{rid}/reopen` | Not resolved → 409 "Only a resolved action can be reopened". Status `open`, `reopen_count += 1`, clears resolution fields; last action "Reopened: <reason>". |
Each sets `last_action` (≤ 300), `last_action_by`, `last_action_at` and writes an audit row (`escalated`/`resolved`/`reopened`). 404 "Action not found".

**Week plan move**
| Method | Path | Permission | Body | Rule |
|---|---|---|---|---|
| POST | `/projects/{pid}/records/week-plan-items/{rid}/move` | `projects:write` | `{week_start: Monday date}` **or** `{weeks: -52..52}` | Exactly one, else 422 "Send either week_start or weeks"; not a Monday → 422 "Weeks run Monday to Sunday: pick a Monday"; same week → 422 "It is already in that week". `target_date` shifts by the same number of days (keeps its weekday). Audit `move_week`. |

**Activity feed** — `GET /projects/{pid}/activity?entity_type=&entity_id=&size=50 (1–200)`, `comments:read` → `{items:[{id, at, who (full name or e-mail or "System"), action, summary, changes:[{label, from, to}], text?}]}` newest first.
- Update rows list changed fields except quiet ones (`updated_at, created_at, sort_order, match_key, raw_values, version, id, escalated_at, escalation_step, imported_at, source_file, import_batch_id, deleted_at, archived_at, state, lifecycle_state, kind`); hidden: `status_category`, `location_id`. Labels: title→name, status_raw→status, planned_start→planned start, planned_finish→planned finish, revised_start→revised start, revised_finish→revised finish, actual_start→actual start, actual_finish→actual finish, responsible_user_id→responsible person, notification_user_id→notification user, phase_id→milestone, product_id→product, parent_id→parent task, delivery_mode→mode, owner_name→owner, responsible_party→owner party, percent_complete→percent complete, location_label→location, delay_reason→delay reason, duration_days→duration (days); others = key with `_`→space. Values: empty → "empty"; user ids → names ("someone" if unknown); phase id → milestone name ("a milestone"); product id → product code ("a product"). Summary "changed a, b, c and more". Updates with no visible change are skipped.
- Other actions: comment → "commented" + `text` (≤ 200); attach → "attached <file>"; detach → "removed <file>"; create "created this"; delete "deleted this"; restore "restored this"; archive "archived this"; duplicate "duplicated this"; comment_delete "removed a comment"; approval_request "asked <approver> to approve this"; approval_approved "approved this"; approval_rejected "rejected this"; approval_cancelled "withdrew an approval request"; others = action with `_`→space.

**Follow a task**
| Method | Path | Permission | Body | Response |
|---|---|---|---|---|
| GET | `/projects/{pid}/follow/{wid}` | `projects:read` | — | `{following: bool, count, people: [names, max 8]}` |
| PUT | `/projects/{pid}/follow/{wid}` | `projects:read` | `{follow: bool}` | same. Following = being a "notification" person on the task (same list as the Plan's "Notification user" column). Following adds you at the end and fills `notification_user_id` if empty; unfollowing removes you and, if you were the primary, makes the next one primary. |

#### 1.7.7 Dashboard builder — `api/builder.py` (no prefix; not PG)
Layout scopes: **personal** (only the owner sees/edits), **project** (everyone with project access sees; edit needs `projects:write`), **management** (everyone sees; create/edit/delete needs `dashboards:manage`). Built-in **templates** have ids `template:<key>` (default `template:status`), are read-only and can be duplicated. Grid is **12 columns** (`GRID_COLS`). Every save carries the version it started from (optimistic locking).
| Method | Path | Permission | Body / query | Response / errors |
|---|---|---|---|---|
| GET | `/widget-types` | `projects:read` | — | `{grid_columns: 12, types:[widget descriptors with settings]}` — the editor builds its forms from this (widget catalogue in §7). |
| POST | `/projects/{pid}/widgets/{wtype}/data` | `projects:read` | `{config:{}, filters:{}, as_of?: date}` | Widget data (shape per widget type, §7). |
| GET | `/dashboard-layouts?project_id=` | `projects:read` | `project_id` required | `{items:[templates…, layouts visible here (management; project of this project; my personal) sorted by name], active_id}`; `active_id` = my saved pref if still visible else `template:status`. Item = `{id, scope, name, description?, project_id, version, widgets (count), updated_at, updated_by, can_edit}`. |
| GET | `/dashboard-layouts/{id}` | `projects:read` | — | Summary + `config` (`{version:1, filters:{}, widgets:[{…x,y,w,h…}]}`). Not visible → 404 "Layout not found"; unknown template → 404 "Unknown template". |
| POST | `/dashboard-layouts` | `projects:read` (+ scope rule) | `{name 1–120 (spaces collapsed), scope personal|project|management, project_id?, config?, from_id? (duplicate a layout or template)}` | 201 layout+config. project scope without project → 422 "A project dashboard needs a project"; project scope without `projects:write` → 403 "Missing permission: projects:write (project dashboards)"; management without `dashboards:manage` → 403 "Missing permission: dashboards:manage (organisation-wide dashboards)"; duplicate name in same scope/owner/project → 409 "You already have a <scope> dashboard called '<name>'". Config is validated (widgets inside grid, min sizes). |
| PUT | `/dashboard-layouts/{id}` | `projects:read` + can edit | `{version, name?, config?}` | Template → 403 "The default template cannot be changed. Duplicate it to make your own"; no edit right → 403 "You cannot change this <scope> dashboard (needs <perm or ownership>)"; stale version → 409 "Someone saved this dashboard after you opened it (now version N). Reload it, then apply your changes again". On success `version += 1`. |
| POST | `/dashboard-layouts/{id}/restore-default` | same | `{version}` | Replaces config with the `status` template; 409 on stale version "…Reload it first". |
| DELETE | `/dashboard-layouts/{id}` | same | — | 204; also clears users' prefs pointing at it. |
| PUT | `/projects/{pid}/dashboard-pref` | `projects:read` | `{layout_id?: string}` (null → `template:status`) | `{layout_id}`; layout of another project → 404. |

#### 1.7.8 Platform — `api/platform.py`
**Audit log**
| Method | Path | Permission | Query | Response |
|---|---|---|---|---|
| GET | `/audit-logs` | `audit:read` | `entity_type, entity_id, user_id, action, page, size (1–200, default 50)` | `Page<{id, at, user_id, user_email, action, entity_type, entity_id, before, after}>` newest first. Screen: Admin › Audit log (§3). |

**Flex field definitions** (5 dropdown + 5 date + 5 text slots per entity type, optionally per customer)
| Method | Path | Permission | Body / query | Response / errors |
|---|---|---|---|---|
| GET | `/custom-fields/entities` | `master:read` | — | `[{value, label}]` — the record types that can carry flex fields: `work_item` Plan tasks and milestones; `dependency_item` Pending items; `delivery_item` Delivery items; `brd_requirement` Requirements (BRD); `helpdesk_item` Helpdesk and operations; `gap_specification` Gaps and specifications; `discussion_item` Open discussions; `scope_decision` Out of scope; `action_item` Actions; `approval_gate` Sign-off dates; `coverage_activity` Coverage activities; `week_plan_item` Week plan activities; `uat_scenario` UAT scenarios; `uat_defect` UAT defects; `integration_item` Integrations; `report_item` Reports + prints. |
| GET | `/custom-fields` | `master:read` | `entity_type?, customer_id?` | `[{id, customer_id, entity_type, field_type, slot, label, options, is_required}]` ordered by type then slot |
| POST | `/custom-fields` | `custom_fields:write` | `{customer_id?, entity_type 1–50, field_type dropdown|date|text, slot 1–5, label 1–100, options? (dropdown only, non-empty, no blank option), is_required=false}` | 201. Unknown entity → 422 "Flex fields are not available for '<x>'. Choose one of: …"; options on non-dropdown → 422 "options are only valid for dropdown fields"; dropdown without options → 422 "dropdown fields need a non-empty list of options"; slot taken / unknown customer → 409 "That slot is already used, or customer is unknown". |
| PATCH | `/custom-fields/{id}` | `custom_fields:write` | only `label`, `options`, `is_required` | Other keys → 422 "Only ['is_required', 'label', 'options'] can be changed"; merged result re-validated. 404 "Flex field not found". |
| DELETE | `/custom-fields/{id}` | `custom_fields:write` | — | 204; values cascade. |
Values are read/written via `/custom-field-values` (§4). Screen: Admin › Flex fields (§4).

#### 1.7.9 Personal calendar feed (iCal) — `api/calendar_feed.py`
| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/calendar-feed` | signed in | `{url}` — creates the person's feed token (32-byte URL-safe random) on first call. URL = `{FRONTEND_URL}/api/v1/public/calendar/{token}.ics`. |
| POST | `/calendar-feed/reset` | signed in | `{url}` with a new token; the old link stops working at once. |
| GET | `/public/calendar/{token}.ics` | **none** (the token is the key) | `text/calendar; charset=utf-8`, `Cache-Control: private, max-age=300`, `Content-Disposition: inline; filename="wfx-pmo-my-tasks.ics"`. Unknown token or inactive user → 404 "Not found". |

Feed content: the person's open tasks from My tasks (up to 1000; same rules as `/my/tasks`, §7), only those with a finish date. Calendar header: `VERSION:2.0`, `PRODID:-//WFX Flow//My tasks//EN`, `CALSCALE:GREGORIAN`, `METHOD:PUBLISH`, `X-WR-CALNAME:WFX Flow: my tasks`, `REFRESH-INTERVAL;VALUE=DURATION:PT6H`. One all-day `VEVENT` per task: `UID:<task id>@wfx-pmo`, `DTSTART;VALUE=DATE` = start (or finish if no start; clamped to finish), `DTEND;VALUE=DATE` = finish + 1 day, `SUMMARY` = `"LATE: "` if overdue + `"[<project code>] <title>"`, `DESCRIPTION` = `"<code> <project name> / <milestone> / <status>\n{FRONTEND_URL}/projects/<pid>?tab=Plan&task=<id>"`, `TRANSP:TRANSPARENT`. Text escaped (`\ ; ,` and newlines), lines folded at 75 bytes (RFC 5545), CRLF line ends. Screen: a "Calendar link" control on My tasks with Copy and Reset (§7).

#### 1.7.10 Ad-hoc tasks — `api/adhoc.py` (prefix `/my/adhoc`, any signed-in user)
Tasks outside any project, created from My tasks. Roles on a task: **assigned** (does it), **responsible** (answers for it), **notification** (kept informed). Visibility: admins, the maker, and anyone on the task. Edit: admins, the maker, assigned or responsible people. Delete: admins or the maker.
| Method | Path | Body / query | Response / rules |
|---|---|---|---|
| GET | `/my/adhoc/people` | — | `{items:[{id, name, designation, account_type}]}` all ACTIVE users by name (anyone can be put on a task) |
| GET | `/my/adhoc` | `include_done=false` | `{items:[Task]}` newest first (scan limit 1000), only visible ones; done hidden unless asked |
| POST | `/my/adhoc` | `{title 1–300, assignee_ids ≤50, responsible_ids ≤50, notification_ids ≤50, planned_date?, revised_date?, actual_date?, remarks ≤4000}` | 201 Task. Users must be ACTIVE else 422 "Only active users can be put on a task". Status = `done` if `actual_date` given else `open`. Everyone on it except the maker gets an `assignment` notification "<maker> gave you a task: <title>" linking `/my-tasks`. |
| PATCH | `/my/adhoc/{tid}` | any create field + `status` (`open`\|`done`) + `closing_remarks` ≤ 2000 | 403 "Only the maker, the assigned or the responsible people can change this task". Closing (→ done): `actual_date` defaults to today; `closing_remarks` appended on a new line under remarks; everyone on it + maker told "<actor> closed: <title>". Reopening clears `actual_date` (unless one is sent). Newly added people get "gave you a task". |
| DELETE | `/my/adhoc/{tid}` | — | 204; 403 "Only the maker can delete this task" |
| GET | `/my/adhoc/{tid}/files` | — | `{items:[{id, filename, size_bytes, created_at}]}` |
| POST | `/my/adhoc/{tid}/files` | multipart `file` | 201 `{id, filename, size_bytes}`; same type/size rules as 1.6.7 |
| GET | `/my/adhoc/{tid}/files/{fid}` | — | file download |
| DELETE | `/my/adhoc/{tid}/files/{fid}` | — | 204; needs edit right ("You cannot change this task") |
Task shape: `{id, title, assignees:[{id,name}], responsible:[…], notification:[…], planned_date, revised_date, actual_date, remarks, status, is_late (not done and (revised or planned) < today), created_by:{id,name}, created_at, files (count), can_edit, mine (I am assigned or responsible)}`. Not visible → 404 "Task not found".

#### 1.7.10a Project register — `api/register.py` (prefix `/projects`, PG + internal only)
Risks, issues, decisions and assumptions. (The project page no longer has a Register tab — old `?tab=Register` links open Overview — but the API is live and used by Overview/notifications; see §5.)
Statuses per kind (first = default): risk `open, mitigating, closed`; issue `open, in_progress, resolved`; decision `proposed, decided, superseded`; assumption `open, confirmed, invalid`. "Open" statuses: `open, mitigating, in_progress, proposed`. Levels `low=1, medium=2, high=3`.
```
score = impact_level × (likelihood_level or (2 if kind = risk else 1))   when impact set; else 0
overdue = due_date < today AND status is open
```
| Method | Path | Permission | Body / query | Response / rules |
|---|---|---|---|---|
| GET | `/projects/{pid}/register` | `projects:read` | `kind?, status?, mine=false` | `{items, open_counts:{risk,issue,decision,assumption}, statuses}`; sorted open first, then score desc, then due date (none last), then title |
| POST | `/projects/{pid}/register` | `projects:write` | `{kind, title 2–300, description ≤4000, status?, impact?, likelihood?, owner_user_id?, due_date?, response ≤4000, work_item_id?}` | 201 item. Errors (422): "kind must be risk, issue, decision or assumption"; "A <kind> can be: …"; "<impact|likelihood> must be low, medium or high"; "The owner must be an active user"; "The linked task is not on this project". New owner (≠ actor) notified (kind `register`) "You now own a <kind>: <title>" → `/projects/{pid}?tab=Register`. |
| PATCH | `/projects/{pid}/register/{rid}` | `projects:write` | any field except kind | item; owner change notifies the new owner |
| DELETE | `/projects/{pid}/register/{rid}` | `projects:write` | — | 204 |
Item: `{id, kind, title, description, status, impact, likelihood, score, owner_user_id, owner_name, due_date, overdue, response, work_item_id, task_title, created_at, updated_at}`.

#### 1.7.11 Project chat — `api/chat.py`
Rules: one thread per project. Participants = ACTIVE, non-customer users who can open the project. Customers never see chat (internal only; tab hidden). Removing a message hides it from the team; Admins still see the text (marked removed). Screen polls for new messages every few seconds. Body max **2000** chars. Note: sending/removing is a write, so a **view-only** project grant gets 403 from `project_gate`.
| Method | Path | Permission | Body / query | Response / rules |
|---|---|---|---|---|
| GET | `/projects/{pid}/chat` | `projects:read`, internal | `before?` (ISO), `after?` (ISO), `size` 1–100 (default 50) | `{items:[Msg] oldest→newest, has_more}`; `after` returns up to 200 newer messages (polling), `before` pages back. Bad time → 422 "Not a valid time". |
| GET | `/projects/{pid}/chat/people` | same | — | `{items:[{id, name, designation}]}` taggable people (project team who can open it) |
| POST | `/projects/{pid}/chat` | same | `{body 1–2000, mentions ≤ 20 user ids}` | 201 Msg. Blank → 422 "Write a message first"; tagging someone not eligible → 422 "You can only tag people who are on this project". Each tagged person (not me) gets a `mention` notification "<me> mentioned you in the <code> chat" → `/projects/{pid}?tab=Chat`. Sending marks the chat read for me. |
| POST | `/projects/{pid}/chat/read` | same | — | `{ok:true}`; sets my `last_read_at` = now |
| GET | `/projects/{pid}/chat/unread` | same | — | `{unread, mentions}` — messages by others (not removed) after my last read (max 100 counted), and how many tag me. Drives the Chat tab badge. |
| DELETE | `/projects/{pid}/chat/{mid}` | same | — | 204; only own messages unless Admin ("You can remove your own messages"); 404 "Message not found" if already removed. Audit `chat_delete` (body ≤ 200). |
| GET | `/chats` | account type `admin` | `q?` (matches code/name) | `{items:[{project:{id,code,name}, messages, people (distinct authors), last_at, last_who, last_preview (≤120)}]}` newest activity first |
| GET | `/chats/search` | `admin` | `q` 2–80 | `{items:[Msg + project:{id,code,name}]}` up to 100, newest first, removed included |
| GET | `/chats/{pid}` | `admin` | `before?`, `size` 1–200 (100) | `{project, items, has_more}` whole thread incl. removed (read-only) |
Msg: `{id, at, author:{id, name ("Someone" if unknown)}, body ("" when removed and not admin view), mentions:[{id, name}], mine, deleted, deleted_at}`. Screens: project Chat tab (§5) and Admin › Project chats (§3/§5).

#### 1.7.12 Project log — `api/project_log.py`
`GET /projects/{pid}/log` — `projects:read`, internal only. Newest first. A readable record of every change in the project (built from the audit log; read-only).

Query: `area` (comma list of area keys), `action` (comma list), `who` (user e-mail), `entity_type` (comma list), `entity_id` (UUID), `q` (free text), `date_from`, `date_to` (inclusive, UTC days), `page` ≥1, `size` 1–200 (default 40), `format` = `json` | `csv`.

Areas (key — label): `plan` Plan; `details` Detail grids; `approvals` Approvals; `delivery` Delivery; `pending` Pending; `register` Register; `rules` Rules; `uat` UAT; `reports` Reports & integrations; `trackers` Trackers; `files` Files; `comments` Comments; `project` Project and access.

Entity type → area: work_item, project_phase, work_item_dependency, date_revision, work_item_assignees, week_plan_item, coverage_activity → plan; task_detail_row, task_detail_sheet → details; task_approval → approvals; delivery_item, brd_requirement, helpdesk_item, scope_decision, discussion, requirement_link, link → delivery; dependency_item, action_item → pending; register_item → register; automation_rule → rules; uat_scenario, uat_defect → uat; integration_item, report_item → reports; gap_specification, approval_gate, tracker_event → trackers; actions attach/detach → files; comment/comment_delete → comments; anything else (project, project_escalation, project_product, project_site, user_project_access, raci, import_batch …) → project.

Entity labels: work_item "task" (or "milestone" when kind is milestone), project_phase "milestone", task_detail_row "detail line", task_detail_sheet "detail grid", register_item = its kind, automation_rule "rule", work_item_dependency "dependency", date_revision "date change", task_approval "approval request", delivery_item "delivery item", brd_requirement "requirement", helpdesk_item "helpdesk item", dependency_item "pending item", uat_scenario "UAT scenario", uat_defect "UAT defect", integration_item "integration", report_item "report", project "project", project_escalation "escalation matrix", project_product "product", project_site "site", user_project_access "access", week_plan_item "week plan item", requirement_link "link", action_item "action", gap_specification "gap", approval_gate "approval gate", coverage_activity "coverage activity"; else type with `_`→space.

Verbs: grant "gave access to", create "created", delete "deleted", restore "restored", archive "archived", duplicate "duplicated", approve_revision "approved", reject_revision "rejected", approval_request "asked for approval of", approval_approved "approved", approval_rejected "rejected", approval_cancelled "withdrew the approval request for", move_week "moved", escalated "escalated", resolved "resolved", reopened "reopened", purge "permanently deleted", map "linked", unmap "unlinked", import "imported", import_commit "imported into".

Summary text rules:
- update: "changed <label1>, <label2>, <label3>[ and more] on the <entity label>" (field labels and value rendering as in 1.7.6, also `approver_user_id` and `owner_user_id` → names; meta keys hidden: project_id, work_item_id, task, grid, row_id, line, title_, customer_id, created_by, requested_by, decided_by, *_email, uploaded_by, storage_name, sha256, needs_review, review_notes, stage_changed_at, last_login_at). Updates with no visible change are dropped. Detail-sheet update → "changed the columns of the detail grid".
- grant: "gave <person> access to the project (<reason or 'added to the project'>)"; comment: "commented" + text (≤ 240); attach "attached <file>"; detach "removed <file>"; comment_delete "removed a comment"; detail-row create "added a detail line" (+ up to 8 values); detail-row delete "deleted a detail line"; else "<verb> the <entity label>".
- Link per row: `/projects/{pid}?tab=<Plan|Delivery|Pending|Register|Rules|UAT|Reports & integrations|Dashboard|Summary>` (+ `&task=<id>` for task-related rows).

Response (json): `{items:[{id, at, who (name or e-mail or "System"), email, area, area_label, entity_type, entity_label, entity_id, title, line, grid, action, summary, changes:[{label, from, to}], text, link}], total, page, size, areas:[{key, label, count}] (counts ignore the area filter), people:[{email, name}] (everyone who changed this project, by name)}`. With `q`, up to 2000 newest rows are scanned and filtered in memory (`who, title, summary, line, changes, text`). `format=csv` → `text/csv` UTF-8 with BOM, file `project-log-<pid>.csv`, columns: When (UTC), Who, Area, What, Item, Detail line, Changes (`label: from -> to; …`), up to 5000 rows.

Uses: the floating Activity log on the project page (Overview = whole project; each tab filtered by its areas: Plan = plan, details, approvals, comments; Dashboard = trackers; Delivery = delivery; Pending = pending; UAT = uat; Reports = reports; Files = files; Archive = actions archive, restore, delete, purge) and a task's history (`entity_id` + `area=plan` or `area=details`). See §5.

---

### 1.8 Running, deploying and migrating

#### 1.8.1 Local run (no Docker) — from `README.md`
Backend (Python 3.12+): create a venv in `backend/`, `pip install -r requirements.txt`, copy `.env.example` to `backend/.env` and set `SECRET_KEY`, `ADMIN_PASSWORD` (≥ 10 chars), `DATABASE_URL` (for SQLite use an absolute path `sqlite:///C:/abs/path/dev.db`), run `alembic upgrade head`, then `uvicorn app.main:app --port 8000`. API docs at `http://localhost:8000/docs`.
Frontend (Node 22): `npm install`, `npm run dev` → `http://localhost:3000`, sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Scripts: `npm run lint`, `npm run build`, `npm run start`, `npm run contrast` (colour-contrast check, §9), `npm run e2e`.

#### 1.8.2 Docker
- `backend/Dockerfile`: `python:3.12-slim`, installs requirements, runs as non-root `app`, exposes 8000, command `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`.
- `frontend/Dockerfile`: `node:22-alpine` two-stage build, build arg `NEXT_PUBLIC_API_URL`, runs `npm run start` as non-root on 3000.
- `docker-compose.yml` (marked "written but not yet run"): `db` postgres:16-alpine (env `POSTGRES_USER/PASSWORD/DB`, volume `pgdata`, `pg_isready` healthcheck), `redis` redis:7-alpine (reserved; no worker uses it yet), `backend` (env file `.env`, waits for db healthy, port 8000), `frontend` (port 3000).

#### 1.8.3 Free hosting (`render.yaml`, `docs/deploy-free.md`)
| Part | Service | Notes |
|---|---|---|
| Frontend | Vercel | Root directory `frontend`; env `NEXT_PUBLIC_API_URL` = backend address (no trailing slash). |
| Backend | Render free Docker web service `wfx-pmo-api`, region singapore | `healthCheckPath: /health`; env `ENVIRONMENT=production`, `DATABASE_URL` (secret), `SECRET_KEY` (generated), `CORS_ORIGINS` (= Vercel address), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (secret), `TRUST_PROXY=true`, `FRONTEND_URL`; optional ACCESS_TOKEN_MINUTES, IDLE_TIMEOUT_MINUTES, ABSOLUTE_TIMEOUT_HOURS, SMTP_*. Sleeps after ~15 min idle (cold start up to a minute); disk wiped on restart. |
| Database | Neon free PostgreSQL | Connection string `postgresql://…?sslmode=require`. |
Troubleshooting from the doc: a network error at sign-in = backend waking up or `CORS_ORIGINS` mismatch.

#### 1.8.4 SQLite → PostgreSQL (`docs/POSTGRESQL.md`)
1. Back up `backend/dev.db`. 2. Create an empty PostgreSQL DB. 3. `alembic upgrade head` against it (creates tables, speed indexes and, on PostgreSQL only, `pg_trgm` trigram search indexes — migration 0034). 4. `python -m scripts.sqlite_to_postgres --source sqlite:///./dev.db --target <pg url> --truncate` (copies parents before children; ends `OK: N rows in M tables match.`; `--check-only` compares counts). 5. Point `DATABASE_URL` at it. 6. Copy `backend/uploads`. Verified on PostgreSQL 16.4; whole test suite runs on PostgreSQL via `WFX_TEST_DATABASE_URL`.

#### 1.8.5 Alembic migrations (`backend/alembic/`)
- `env.py` uses the app's `DATABASE_URL` and `Base.metadata`; `render_as_batch=True` on SQLite (so ALTER TABLE works).
- 63 sequential revisions, ids `"0001"`…`"0063"` (file names `0001_phase_1_foundation.py` … `0063_photos_and_project_copy.py`), each with `down_revision` = previous. Later migrations are defensive (inspect existing columns before adding) so they can run on databases created by `create_all`.
- Migrations seed some built-in rows (roles, statuses, default calendar); the app seed (`seed.py`) is idempotent on top.
- The app applies pending migrations at start (`AUTO_MIGRATE`), the Docker image runs `alembic upgrade head` before uvicorn.
- If the backend is rebuilt, keep schema changes as forward-only numbered migrations. The full schema is §2.

#### 1.8.6 Helper scripts (`backend/scripts/`)
| Script | Purpose |
|---|---|
| `sqlite_to_postgres.py` | Copy all rows between two databases with the same schema (`--truncate`, `--check-only`). |
| `copy_to_neon.py` | One-time copy of local `dev.db` into Neon (`TARGET_DATABASE_URL`; `--dry-run`). |
| `make_test_data.py` | Builds three made-up workbooks to try Smart Import: A tracker style, B full-setup layout, C Teggra plan layout. |
| `tegra_to_setup.py` | Converts a tracker-style workbook into a Setup workbook (same engine as "Convert a tracker workbook", §4). |

---

### 1.9 Tests

#### 1.9.1 Backend (`backend/tests/`, pytest)
- `pytest.ini`: `testpaths = tests`, `pythonpath = .`, deprecation warnings ignored. Run `python -m pytest -q` in `backend/`.
- `conftest.py`: sets `ENVIRONMENT=test`, a temp SQLite DB (or `WFX_TEST_DATABASE_URL`), a test secret, bootstrap admin, `AUTO_CREATE_TABLES=false`, `SEED_ON_STARTUP=false`. An autouse fixture **drops and recreates all tables and seeds before every test** (`seed(db, legacy_sets=True)`). Fixtures: `client` (FastAPI TestClient), `admin` (Bearer headers for the admin), `make_user(role_code)` (creates a user of a role and logs in), helper `settle(*emails)` (skip first-login password change).
- 66 test modules, **~446 test functions**. Real customer workbooks used as fixtures are in `tests/data/` (`shahi_tracker.xlsx`, `tegra_plan_v4.xlsx`, `tegra_tracker_v1.xlsx`, `tegra_tracker_v3.xlsx`).
- Coverage by area (module names): auth & sessions (`test_auth` 40 tests, `test_accounts`), access & permission sets (`test_access`, `test_access_ui`, `test_permission_sets`, `test_five_sets`), phases 1–5 foundations (`test_phase1`…`test_phase5`: masters CRUD, Excel intelligence, planning, dashboards, delivery), dashboard stages 1–7 (`test_stage1`…`test_stage7`), acceptance (`test_acceptance`), masters & mappings (`test_masters`, `test_masters_mapping`, `test_master_import`, `test_milestone_templates`, `test_location_calendar`, `test_workdays`), imports (`test_setup_workbook`, `test_tegra_conversion`, `test_import_quality`, `test_test_data`, `test_setup_approval`), plan & tasks (`test_task_grid`, `test_task_details`, `test_detail_rollup`, `test_quick_add`, `test_speed_and_move`, `test_project_versions`, `test_photos_and_copy`, `test_approvals`, `test_automation`, `test_effort`), hierarchy & org (`test_hierarchy*`, `test_project_org`, `test_hierarchy_sides`), escalation & notices (`test_escalation`, `test_notice_waits`, `test_weekly_and_notices`, `test_pending_dept_notify`, `test_whatsapp_and_partner`), my work & register & feed (`test_my_tasks`, `test_adhoc`, `test_register_and_feed`), KPIs & insights & summary (`test_kpis`, `test_insights`, `test_summary`), trackers/UAT (`test_trackers`, `test_uat_cycles`, `test_pending_grid`), lifecycle (`test_trash_expiry`), collaboration (`test_collab`), support (`test_support`), projects (`test_projects_p7`, `test_governance`), demo data (`test_seed_trio`, `test_three_people`).
- Angular rewrite: if the backend is kept, this suite stays the contract test. Add Angular unit tests (Jest/Karma) for services, guards, interceptors and the date/workday helpers.

#### 1.9.2 Frontend end-to-end (`frontend/e2e/`, Playwright)
- `playwright.config.ts`: a throw-away stack — its own SQLite DB in the OS temp folder, backend on **8100** (started via `prepare.py` then uvicorn, `SCHEDULER_ENABLED=false`, `AUTO_MIGRATE=false`), frontend dev server on **3100** with `API_PROXY_URL=http://127.0.0.1:8100`; drives installed Microsoft Edge headless; 1 worker; 60 s per test; traces kept on failure.
- `prepare.py`: migrates, seeds, builds the 3-person demo (two internal users and a third team member; one acts as manager), a customer "E2E Customer", project `E2E-1` "E2E Project" on team "Trio team", three tasks ("Prepare the sign-off pack" with two sub-tasks "Collect the figures", "Review the totals"), and a customer-admin user; writes the project id for the tests.
- `three-people.spec.ts` — 19 scenarios: all three can sign in; a person sees a task given to them and its notification; marking own work done notifies the manager; project summary opens for a team member; notification settings save and persist; an admin page shows a clear no-access page to a team member; "blocked" with a reason notifies the manager; the portfolio report lists the project and opens a status report; search finds a task from anywhere; a customer sees progress but not the internal tabs; pop-ups fit a short screen and scroll inside; Smart Import › Full setup creates everything and opens the project; Smart Import converts a tracker workbook then uploads it; the floating Activity log shows changes per project/tab; every page has back/forward buttons; the project hierarchy shows one chart (no separate escalation matrix); project chat @-tag with unread badge and admin reading; ticking a plan task marks done and fills actual date (unticking clears); every detail line has a tick that counts as done and can be reopened.
- **Angular rewrite:** port these 19 scenarios to Playwright against the Angular app (selectors by role/label, not by React structure) — they are the behavioural acceptance tests.

---

### 1.10 Current frontend routes (Next.js `frontend/src/app`)

Outside the shell (no sidebar):
| Route | Page | Access |
|---|---|---|
| `/login` | Sign-in (e-mail, password, remember device, MFA step). Reads `?reason=<X-Auth-Code>` (shows why you were signed out) and `?returnTo=<path>` (only same-site paths, never the auth pages). | public |
| `/forgot-password` | Ask for a reset link | public |
| `/reset-password` | Choose a new password from the e-mailed token | public |
| `/change-password` | Forced first-login password change (also voluntary) | signed in |
| *(any unknown path)* | 404 page "This page doesn't exist" | — |

Inside the app shell (`app/(app)/layout.tsx` → `AppShell`):
| Route | Page / component | Access rule (frontend; backend enforces again) | Spec |
|---|---|---|---|
| `/` | Home redirect by account type: admin → `/admin/dashboard`, customer → `/portal`, everyone else → `/dashboard` | signed in | §7 |
| `/dashboard` | Home dashboard ("what needs you", KPIs, counts) for internal users | account `admin`, `internal` | §7 |
| `/admin/dashboard` | Same home dashboard, across every customer and project | account `admin` | §7 |
| `/portal` | Customer portal (placeholder listing the customer's projects) | account `customer`, `admin` | §3 |
| `/my-tasks` | My tasks (project tasks, ad-hoc tasks, timesheet, approvals, calendar link) | nav needs `projects:read` | §7 |
| `/projects` | Projects list (cards/table, filters) | `projects:read` (nav) | §5 |
| `/projects/new` | Create project form | `projects:create` | §5 |
| `/projects/:id` | Project workspace. Query: `?tab=` one of `Summary` (label "Overview"), `Plan`, `Delivery` (label "Delivered"), `Pending`, `UAT`, `Reports & integrations` (label "Reports"), `Files`, `Chat`, `Archive` (More menu), `Dashboard` (lower half of Overview), `Hierarchy` (project team screen); aliases `Log, Rules, Register → Summary`, `Dashboards, Overview, Trackers, RACI → Dashboard`. Also `?task=<id>` (open a task), `?kind=<record kind>` (dashboard/record sub-view). | project access (404 if none); tab rules §5 | §5, §6 |
| `/projects/:id/edit` | Edit project form | `projects:write` ("You cannot edit this project") | §5 |
| `/customers` | Customer Hub home | `master:read` (nav) | §8 |
| `/customers/:id` | One customer's workspace (support, hierarchy, people, projects) | `master:read` | §8 |
| `/masters` | Masters › Customers (with mapping) | `master:read` | §4 |
| `/masters/products` | Products (item master) | `master:read` | §4 |
| `/masters/locations` | Locations & calendars (locations view) | `master:read` | §4 |
| `/masters/calendars` | Locations & calendars (calendars view) | `master:read` | §4 |
| `/masters/drafts` | Drafts to review | `master:read` | §4 |
| `/masters/templates` | Milestone templates | `master:read` | §4 |
| `/master/:entity` | Generic master screen; used for `departments` ("Departments") and `status-configs` ("Status words", writes Super Admin only). Redirects: `/master/customers → /masters`, `/master/products → /masters/products`, `/master/locations → /masters/locations` | `master:read` | §4 |
| `/excel-intelligence` | Import from Excel (template download, upload, full setup, convert tracker) | `imports:read` | §4 |
| `/excel-intelligence/:id` | One import batch: mapping, validation, import | `imports:read` | §4 |
| `/reports` | Report centre. Query `?view=portfolio|project|effort`, `?project=<id>` | nav needs `projects:read` | §7 |
| `/reports/:id` | One project's status report (ring, timeline, summary) | project access | §7 |
| `/notifications` | Notifications list and notification settings | signed in | §7 |
| `/admin/users` | Users and access (permission sets, product-wise access). Query `?new=customer&customer=<id>` opens "new customer user" prefilled | `users:read` | §3 |
| `/admin/hierarchy` | Hierarchy master (teams, levels, canvas) | `users:read` | §8 |
| `/admin/flex-fields` | Flex field definitions | `custom_fields:write` | §4 |
| `/admin/audit` | Audit log | `audit:read` | §3 |
| `/admin/chats` | Every project's chat (read-only) | account `admin` | §5 |
| `/settings/security` | Password, two-step verification, sessions/devices, sign-in history. `?enroll=1` forces MFA set-up | signed in | §3 |
| `/guide` | "How WFX Flow works": static read-only guide in nine stages | signed in | §9 |
| `/design-system` | Developer component gallery; 404 in production unless `NEXT_PUBLIC_SHOW_DESIGN_SYSTEM=1` | dev | §9 |

Route-access messages (shown in place of the page, `lib/route-access.ts`): permission missing → title "You do not have access to <what>", text "Your permission set does not include this page. If you need it, ask an Admin to add it to your access."; wrong account type → "<What> is for <types> accounts" / "Your account type does not include this page. If you need it, ask an Admin."; `AccountGuard` → "This area is not for your account type" / "It is available to <types> accounts. If you need it, ask an Admin.". The `<what>` names are: Users and access, Hierarchy, Flex fields, The audit log, The admin dashboard, Project chats, Masters, Import, Creating a project.

Sidebar groups and items (full design in §9): Overview › Home (`/`); Work › My tasks, Projects, Customer Hub; Masters (Customers, Products, Locations & calendars, Drafts to review, Milestone templates, Departments, Status words), Import; Reports, Notifications; Administration (Users and access, Hierarchy, Flex fields, Project chats, Audit log); palette-only: Security and sessions, How it works. Keyboard shortcuts: `G D` Home, `G T` My tasks, `G P` Projects, `G C` Customer Hub, `G M` Masters, `G I` Import, `G R` Reports.

---

### 1.11 Recommended Angular target architecture

#### 1.11.1 Stack
- Angular 18+ (standalone components, signals, new control flow `@if/@for`), TypeScript strict, Angular Router with lazy `loadComponent`/`loadChildren`, Reactive Forms (typed), `HttpClient` with functional interceptors.
- UI: Angular CDK (overlay, dialog, a11y, drag-drop, virtual scroll) + your own component library built on the §9 tokens (no Material theme overriding the design). Org canvas: `@xyflow`-equivalent — use `ngx-graph`/`foblex/flow` or a thin wrapper around `elkjs` + SVG (§8). Charts per §7. Icons: `lucide-angular`.
- State: **signals-based services per feature** (a store service holding `signal()` state + `computed()` selectors, loaded via `ApiService`). NgRx is not required; if the team prefers it, use NgRx SignalStore with the same per-feature split. Server is the source of truth; re-fetch after writes (the backend cache is already commit-aware).
- Testing: Jest (or Karma) unit tests; Playwright e2e porting 1.9.2.

#### 1.11.2 Workspace layout
```
src/
  environments/environment.ts, environment.prod.ts   { apiBase: '', showDesignSystem: false, pollMs: {...} }
  app/
    app.config.ts            provideRouter(routes, withComponentInputBinding()), provideHttpClient(withInterceptors([...]))
    app.routes.ts
    core/
      api/api.service.ts               get/post/put/patch/delete<T>, upload, uploadWithConfig, download, qs()
      api/api-error.ts                 ApiError {status, message, code, detail}
      interceptors/credentials.interceptor.ts   withCredentials + X-CSRF-Token from cookie on writes + X-Background via HttpContext
      interceptors/refresh.interceptor.ts       401 expired|missing|retry → single shared refresh → retry once; else AuthService.signedOut(reason)
      interceptors/error.interceptor.ts         maps body to ApiError (rules in 1.2.4); status 0 → "Cannot reach the server. Is the API running?"; 403 gate codes → AuthService.gate()
      auth/auth.service.ts             me signal, can(perm), accountType, login/logout/mfa, homeFor(), safeReturn()
      auth/guards.ts                   authGuard, permissionGuard(perm), accountGuard(types), gateGuard (change-password / MFA enrol), unsavedChangesGuard (CanDeactivate)
      auth/route-access.ts             the same RULES table as lib/route-access.ts
      prefs/prefs.service.ts           /prefs/{key}
      polling/poll.service.ts          interval + visibility-aware polling with X-Background
      format/                          date pipes ("10 Dec 2026", "10 Dec 2026, 14:05"), workdays.ts (port of 1.6.9), status colours (§9)
    shell/                   AppShellComponent, sidebar (nav-config), topbar, search box/command palette (/search), notifications bell, alerts bell, theme toggle, shortcuts, page transitions, not-found, offline screen
    shared/ui/               button, badge, input, select, combobox, date picker, dialog, drawer, tabs, table (sort/filter/columns), pager, toast, empty/loading/error states, permission-denied, inline cell, file upload, attachments list, comments thread, activity feed
    features/
      auth/        (§3) login, forgot, reset, change-password, settings/security
      home/        (§7) home dashboard, admin dashboard
      portal/      (§3) customer portal
      my-work/     (§7) my tasks, ad-hoc tasks, timesheet, calendar link
      projects/    (§5) list, form, workspace shell + tabs (overview, delivered, pending, uat, reports, files, chat, archive, hierarchy), log panel, versions, share, import
      planning/    (§6) plan grid, task drawer, details grid, gantt, dependencies, approvals, rules, calendars
      dashboards/  (§7) project dashboards, builder, widgets, exports
      reports/     (§7) report centre, status report
      notifications/ (§7) list + settings
      masters/     (§4) customers, products, locations & calendars, drafts, templates, generic master, flex fields
      imports/     (§4) excel intelligence, batch review, setup workbook, master import
      customers/   (§8) customer hub, customer workspace, support
      hierarchy/   (§8) hierarchy admin, org canvas
      admin/       (§3) users & access, audit log, project chats
      guide/       (§9) static guide
      design-system/ (§9) dev gallery
```
Each `features/<area>` exposes a `routes.ts` (lazy-loaded) and a `data-access/` folder with its API service(s) and signal store(s), plus `ui/` presentational components.

#### 1.11.3 Core services — behaviour to copy from `lib/api.ts`
1. `ApiService.request(method, path, body?, {background?})`: URL = `environment.apiBase + '/api/v1' + path`; JSON body; `withCredentials: true`; returns `undefined` for 204.
2. CSRF: read cookie `wfx_csrf` (URL-decoded) and send `X-CSRF-Token` on POST/PUT/PATCH/DELETE (skip if cookie missing).
3. Background polls send `X-Background: 1` (bells every ~30–60 s, chat every few seconds while the tab is open, session check on window visibility). Use an `HttpContextToken<boolean>` `BACKGROUND`.
4. Refresh: a single shared `POST /auth/refresh` (with CSRF header) for all parallel 401s with `X-Auth-Code` in `expired|missing|retry`; if the refresh answers 401 `retry`, wait 400 ms and treat as success; then retry the original request once. If still 401 → `AuthService.signedOut(reason)`. Never apply to auth endpoints (list in 1.2.2).
5. 403 with `password_change_required` / `mfa_enrollment_required` → `AuthService.gate(code)`; the shell/guard routes to `/change-password` or `/settings/security?enroll=1`.
6. On signed-out: navigate to `/login?reason=<reason>&returnTo=<url>` (rules in 1.2.2). After sign-in, go to `safeReturn(returnTo)` or `homeFor(accountType)` (`admin → /admin/dashboard`, `customer → /portal`, else `/dashboard`).
7. `download(path, fallbackName)`: `responseType: 'blob'`, `observe: 'response'`, file name from `Content-Disposition`, save via an object URL; on error parse JSON `detail` → "Download failed (<status>)" fallback.
8. `upload(path, file, fields)` and `uploadWithConfig(path, file, config)` (`config` = `JSON.stringify(config ?? {})`) as multipart; fallback messages "Upload failed (<status>)" / "Request failed (<status>)".
9. `qs(params)` drops undefined/null/"".

#### 1.11.4 Routing with guards (map 1:1 to 1.10)
```ts
export const routes: Routes = [
  { path: 'login', loadComponent: …LoginPage },
  { path: 'forgot-password', loadComponent: … },
  { path: 'reset-password', loadComponent: … },
  { path: 'change-password', canActivate: [authGuard], loadComponent: … },
  { path: '', component: AppShellComponent, canActivate: [authGuard], canActivateChild: [gateGuard, routeAccessGuard], children: [
      { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },
      { path: 'dashboard', canActivate: [accountGuard(['admin','internal'])], loadComponent: …HomeDashboard },
      { path: 'admin/dashboard', canActivate: [accountGuard(['admin'])], loadComponent: …HomeDashboard, data: { scope: 'all' } },
      { path: 'portal', canActivate: [accountGuard(['customer','admin'])], loadComponent: …Portal },
      { path: 'my-tasks', loadChildren: …my-work },
      { path: 'projects', loadChildren: …projects },          // '', 'new' (projects:create), ':id' (+ ?tab, ?task, ?kind), ':id/edit' (projects:write, CanDeactivate unsaved)
      { path: 'customers', loadChildren: …customers },        // '', ':id'
      { path: 'masters', loadChildren: …masters },            // '', products, locations, calendars, drafts, templates
      { path: 'master/customers', redirectTo: 'masters' },
      { path: 'master/products', redirectTo: 'masters/products' },
      { path: 'master/locations', redirectTo: 'masters/locations' },
      { path: 'master/:entity', loadComponent: …GenericMaster },
      { path: 'excel-intelligence', loadChildren: …imports }, // '', ':id'
      { path: 'reports', loadChildren: …reports },            // '' (+ ?view, ?project), ':id'
      { path: 'notifications', loadComponent: … },
      { path: 'admin', loadChildren: …admin },                // users, hierarchy, flex-fields, audit, chats
      { path: 'settings/security', loadComponent: … },        // ?enroll=1
      { path: 'guide', loadComponent: … },
      { path: 'design-system', canMatch: [devOnly], loadComponent: … },
  ]},
  { path: '**', loadComponent: …NotFound },
];
```
- `routeAccessGuard` uses the RULES table (1.10) and, instead of redirecting, renders the Permission-denied component with the exact texts (so the URL stays). Guards only hide screens; the backend refuses data regardless.
- Project workspace: one routed component `/projects/:id`; tabs are driven by the `tab` query param (with aliases) so notification links and old bookmarks keep working. Use `withComponentInputBinding()` to bind `id`, `tab`, `task`, `kind`. Update the query param with `replaceUrl: true` when switching tabs.
- Unsaved changes: a `CanDeactivate` guard + `beforeunload`, equivalent to the current `useUnsaved().confirmLeave()` used before tab switches and navigation.
- Permission directive: `*appCan="'projects:write'"` (and an account-type variant) for buttons; read `me.permissions` from `AuthService`. Permission keys come in two forms — colon (`projects:read`) and module cells (`plan.view`) — see §3.

#### 1.11.5 Environment configuration
| Key | Dev | Prod | Notes |
|---|---|---|---|
| `apiBase` | `''` (with `proxy.conf.json` → `http://127.0.0.1:8000` for `/api`) | `''` (host rewrites `/api/*` to the backend) or the backend URL | Equivalent of `NEXT_PUBLIC_API_URL` / `API_PROXY_URL`. Keep same-origin to keep cookies first-party. |
| `showDesignSystem` | `true` | `false` | `NEXT_PUBLIC_SHOW_DESIGN_SYSTEM`. |
| `maxUploadMb` | 25 | 25 | Display only; server enforces `MAX_UPLOAD_MB`. Proxy body limit must allow ≥ 30 MB. |
| `sessionCheckTimeoutMs` | 20000 | 20000 | After 20 s without an answer to the start-up session check, show the "server unreachable" screen (§0.6, §9). |

#### 1.11.6 Mapping of current frontend libraries to Angular
| Today | Angular |
|---|---|
| `lib/api.ts` | `core/api` + interceptors (1.11.3) |
| `lib/auth.tsx` (`useAuth`, `homeFor`, `safeReturn`) | `AuthService` + guards |
| `lib/route-access.ts` | `routeAccessGuard` + same table |
| `components/auth/AccountGuard.tsx`, `SessionGuard.tsx` | `accountGuard`, session-visibility check in `AuthService` |
| `components/Unsaved.tsx` | `unsavedChangesGuard` + `UnsavedService` |
| `components/Toast.tsx` | `ToastService` + outlet |
| `components/QuickAdd.tsx` | `QuickAddService` + dialog (§5/§6) |
| `components/shell/*` | `shell/` |
| `lib/theme.tsx` | `ThemeService` (light/dark/system, §9) |
| `lib/dates.ts`, `lib/workdays.ts`, `lib/status-colors.ts`, `lib/project-color.ts`, `lib/phase-state.ts` | pure TS in `core/format` + pipes |
| `lib/masterConfig.ts`, `lib/masters.ts` | `features/masters` config-driven generic master |
| `react-hook-form` + `zod` | typed Reactive Forms + validators (`lib/validation.ts` rules, §4/§5) |
| Radix primitives | Angular CDK overlay/dialog/menu + own components |
| `@xyflow/react` + `elkjs` | Angular flow library or custom SVG + `elkjs` (§8) |
| `cmdk` | CDK overlay + listbox command palette |
