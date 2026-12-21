## 3. Authentication, users, roles & access control

**What this section covers**

- Account model: account types, user statuses (incl. draft users), designations, full-access people, product team, customer vs internal vs partner users.
- Sign-in: password login, "Remember this device" (7 days), MFA (TOTP + backup codes), lockout, rate limits, progressive delay, login history, new-device flag.
- Sessions: access JWT + rotating refresh token in httpOnly cookies, CSRF double-submit, origin check, idle / absolute timeouts, keep-alive, sign out / sign out everywhere, per-device session list.
- Passwords: policy, change, forced first-login change, forgot / reset by e-mail, Admin one-time reset link.
- Permissions: the module × action catalogue (every cell), the 18 legacy codes derived from it, the simple "area" grid, the five permission sets and their full matrix, designation → set mapping, personal allow/deny rules (global / customer / project scope), field and record rules, "you cannot grant more than you hold".
- Project visibility & access level: global scope, customer and project grants, full vs view-only, Account-Manager rule, product-wise rights, "Share for viewing", internal-only routes, the route → module/action gate.
- User administration: create / edit / suspend / deactivate / activate, make / remove Admin, customer admin, reset link, MFA reset, profile photo, draft people approval, why there is no user delete.
- Every API endpoint of `api/auth.py`, `api/users.py`, `api/access.py`, `api/access_users.py`, plus the access-related endpoints of `api/drafts.py` (people), `api/project_org.py` (viewers), `/audit-logs`, `/chats`.
- Every frontend screen in scope: Login (+ MFA step), Forgot password, Reset password, Change password, Settings › Security (+ Admin tab), Administration › Users (People tab, New user dialog, row actions, product picker, customer & project access dialog, Permission sets tab with set editor and per-person exceptions), Audit log, Project chats, Customer portal, the shared "manage" components (confirm dialog, lifecycle bar, discussion/attachments, action steps, archive tab), session-timeout dialog, route guards.

Data tables are only summarised here; full column lists are in §2. Visual tokens (badge tone colours, buttons, dialogs) are defined in §9.

---

### 3.1 Glossary and core concepts

| Term | Meaning |
|---|---|
| **Account type** (`users.account_type`) | `admin` · `internal` · `customer` · `partner`. Shown as "Admin", "Internal user", "Customer user", "Partner". Stored lower-case. |
| **Status** (`users.status`) | `ACTIVE` · `SUSPENDED` · `DEACTIVATED` · `PENDING`. Only `ACTIVE` may sign in or call the API. `PENDING` is shown as **"Draft"** in the UI (a person created by an Excel/tracker import who must be approved). `users.is_active` is a legacy boolean kept in sync: `is_active = (status == "ACTIVE")`; setting `is_active=false` on an ACTIVE user sets status `DEACTIVATED`; setting it `true` sets `ACTIVE`. |
| **Designation** (`users.designation`, max 60) | Job title. Fixed list (see 3.9.3). Some designations carry **full access**; others pick a default permission set. PM, APM etc. are designations, never roles. |
| **Permission set** (`roles` table; user has exactly one via `users.role_id`) | A named template of matrix cells. Five are in use: Full access, Manager, Team, Viewer, Customer. Admins can create custom sets (`custom_<slug>`). |
| **Cell** | One permission `"<module>.<action>"`, e.g. `plan.edit`. The matrix is the single source of truth. |
| **Legacy code** | Older `"<area>:<verb>"` codes (`projects:write`, `plan:approve` …) still checked by many endpoints. They are **derived** from cells (3.8.3); never stored as the truth. |
| **Full access / "is_admin"** | Computed: `account_type == "admin"` OR (`account_type == "internal"` AND designation is a full-access designation) OR the person is a member of a **product team** (a hierarchy team with `kind = "product"`, see §8). Full-access people hold every cell and every legacy code, ignore personal rules, and see every project with full rights. |
| **Global scope / "is_global"** | Sees every project: `is_admin` OR (`account_type == "internal"` AND (permission set `is_global_scope` OR in product team)). Customer and partner users are never global. |
| **Grant** | Row in `user_project_access` (one project) or `user_customer_access` (every project of a customer, now and future), each with `access_level` `full` or `view`. |
| **Personal rule / exception** | Row in `access_rules`: allow/deny on top of the person's set, scoped global / customer / project. |
| **Product groups** (`users.product_groups`, JSON list) | Product categories (ERP, PLM, PPC…, the `category` of a product master) whose tasks the person may change. Empty = all products. |
| **Customer admin** (`users.is_customer_admin`) | A customer user who sees every project of their own customer (otherwise only the ones granted). |

---

### 3.2 Data model summary (details in §2)

| Table | Key columns (type, notes) |
|---|---|
| `users` | `id` UUID · `email` str255 unique (also unique index on `lower(email)`) · `full_name` str150 · `password_hash` str255 (argon2id) · `is_active` bool · `role_id` FK roles · `account_type` str12 default `internal` · `designation` str60 · `product_groups` JSON list · `photo` str80 (storage name) · `whatsapp_number` str32 (`+` and digits) · `customer_id` FK customers (required for customer users) · `is_customer_admin` bool · `status` str12 default `ACTIVE` · `last_login_at` · `failed_login_count` int · `last_failed_at` · `locked_until` · `password_changed_at` · `must_change_password` bool · `mfa_enabled` bool · `mfa_secret` text (Fernet-encrypted) · `email_verified_at` (unused) · `access_version` int default 1 (optimistic lock for access edits) · `created_at/updated_at`. |
| `roles` (permission sets) | `id` · `code` str50 unique · `name` str100 · `description` str255 · `is_global_scope` bool · `is_system` bool (built-in: cannot be deleted/renamed). |
| `permissions` | `id` · `code` str80 unique (cell `x.y` or legacy `x:y`) · `description`. |
| `role_permissions` | (`role_id`, `permission_id`) PK, cascade. |
| `user_project_access` | (`user_id`, `project_id`) PK · `access_level` `full`/`view`. |
| `user_customer_access` | (`user_id`, `customer_id`) PK · `access_level` `full`/`view`. |
| `access_rules` | `id` · `user_id` · `scope_type` `global`/`customer`/`project` · `scope_id` UUID nullable · `kind` `module`/`action`/`field`/`record`/`approval`/`assign` · `key` str120 · `effect` `allow`/`deny` · `value` str20 (field: `hidden`/`read`/`edit`; record: `view`/`edit`/`delete`) · `reason` str300 · `created_by` · `created_at`. |
| `auth_sessions` | `id` · `user_id` · `created_at` · `last_seen_at` · `expires_at` (absolute) · `idle_minutes` int · `remember` bool · `device`, `browser`, `os` str100 · `ip` str64 · `user_agent` str300 · `revoked_at` · `revoked_reason` str30 (`logout`, `logout_all`, `reuse`, `idle`, `expired`, `suspended`, `password`, `admin`). |
| `refresh_tokens` | `id` · `session_id` · `token_hash` str64 unique (SHA-256 hex) · `created_at` · `used_at`. |
| `login_history` | `id` · `user_id` nullable (SET NULL) · `email_attempted` str255 · `success` bool · `failure_reason` str40 · `ip` · `user_agent` · `device` · `at` · `new_device` bool · `flag` str60 (`locked`, `new_device`). |
| `password_reset_tokens` | `id` · `user_id` · `token_hash` str64 unique · `created_at` · `expires_at` · `used_at` · `created_by` (Admin who made a link). |
| `mfa_backup_codes` | `id` · `user_id` · `code_hash` str64 (HMAC-SHA256) · `used_at`. |
| `app_settings` | `key` str60 PK · `value` str255. Keys used here: `mfa_required_for_admin` (`"true"`/`"false"`), one-time migration markers `phase6_pm_masters`, `sets_v5`, `phase8_columns`, … |
| `audit_logs` | see §1 / §2; every auth and access change writes a row (actions listed in 3.14). |

---

### 3.3 Configuration (environment variable names; values never in the spec)

| Setting (env name in UPPER_CASE) | Default | Purpose |
|---|---|---|
| `ENVIRONMENT` | `development` | `development` / `test` / `production`. Production refuses an insecure or < 32-char `SECRET_KEY`. |
| `SECRET_KEY` | (dev placeholder) | Signs JWTs (HS256), CSRF tokens (HMAC), backup-code hashes, and derives the MFA key when `MFA_ENCRYPTION_KEY` is empty. |
| `ACCESS_TOKEN_MINUTES` | 15 | Access JWT lifetime. |
| `IDLE_TIMEOUT_MINUTES` | 30 | Idle limit, normal sign-in. |
| `ABSOLUTE_TIMEOUT_HOURS` | 12 | Absolute limit, normal sign-in. |
| `REMEMBER_IDLE_HOURS` | 168 (7×24) | Idle limit when "Remember this device" is ticked (effectively none within 7 days). |
| `REMEMBER_ABSOLUTE_DAYS` | 7 | Absolute limit when remembered. |
| `COOKIE_SECURE` | unset → `true` only in production | `Secure` flag on cookies. |
| `COOKIE_SAMESITE` | `lax` | SameSite on all three cookies. |
| `COOKIE_DOMAIN` | "" | Optional cookie domain. |
| `TRUST_PROXY` | false | Read client IP from first `X-Forwarded-For` value (truncate to 64 chars). |
| `FRONTEND_URL` | `http://localhost:3000` | Base of reset links; also an allowed origin. |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma list of allowed origins. |
| `LOGIN_MAX_FAILURES` | 5 | Failures that lock an e-mail. |
| `LOGIN_LOCK_MINUTES` | 15 | Lock window, failure-count window, per-IP window. |
| `LOGIN_IP_MAX_FAILURES` | 30 | Failed attempts from one IP per window before 429. |
| `LOGIN_PROGRESSIVE_DELAY` | true | Growing wait after 3+ failures. |
| `RESET_TOKEN_MINUTES` | 30 | Reset link lifetime. |
| `MFA_ENCRYPTION_KEY` | "" | Fernet key for the TOTP secret; if empty: `base64url(sha256("mfa:" + SECRET_KEY))`. |
| `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` (`WFX Flow <no-reply@localhost>`) | | Outgoing mail (STARTTLS). Without `SMTP_HOST` the mail is only logged/printed, and only outside production. A mail failure is swallowed (never reveals whether an account exists). |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | | Bootstrap Admin created by the seed if no such user (account type `admin`, set `super_admin`, name "Administrator"). If `ADMIN_PASSWORD` unset: no bootstrap admin, warning logged. |

---

### 3.4 Session, token and cookie architecture

#### 3.4.1 Cookies

| Cookie | Content | httpOnly | Path | Lifetime |
|---|---|---|---|---|
| `wfx_at` | Access JWT | yes | `/` | Session cookie (no Max-Age) when not remembered; when remembered `Max-Age = seconds until session.expires_at`. The cookie outlives the JWT inside it; the JWT still expires after 15 min and is renewed. |
| `wfx_rt` | Opaque refresh token (`secrets.token_urlsafe(48)`) | yes | `/api/v1/auth` (only sent to auth endpoints) | same rule |
| `wfx_csrf` | `HMAC_SHA256(SECRET_KEY, "csrf:" + session_id)` hex | **no** (readable by JS) | `/` | same rule |

All three use `secure = COOKIE_SECURE`, `samesite = COOKIE_SAMESITE`, `domain = COOKIE_DOMAIN or none`. Logout deletes all three with the same path/attributes.

The web app calls the API on the **same origin** (`/api/*` is proxied to the backend), so cookies are first-party. API clients and tests may instead send `Authorization: Bearer <access_token>`; an explicit Bearer header wins over the cookie, and Bearer calls are exempt from CSRF.

#### 3.4.2 Access JWT

- Algorithm HS256, key `SECRET_KEY`.
- Claims: `sub` = user id (string UUID), `sid` = session id, `iat`, `exp = now + ACCESS_TOKEN_MINUTES`. `exp` and `sub` are required.
- A token carrying a `purpose` claim is rejected as an access token (that is the MFA ticket).
- Decode results: `ok`, `expired` (signature fine, time ran out), `invalid` (anything else).

#### 3.4.3 MFA ticket

JWT `{sub, exp: now + 5 min, purpose: "mfa", remember: bool}` returned by `/auth/login` when the user has MFA on. Good only for `/auth/mfa/verify`.

#### 3.4.4 Session lifecycle (one `auth_sessions` row per sign-in per device)

1. **Create** on successful sign-in: `created_at = last_seen_at = now`; `remember` from the login form; `expires_at = now + 7 days` (remembered) or `now + 12 h`; `idle_minutes = 168*60` (remembered) or `30`; device info parsed from User-Agent (3.4.7); `ip` = client IP.
2. **Issue**: new refresh token row (hash only stored) + access JWT with `sid`.
3. **Every authenticated request** (`current_user`, 3.4.6) checks the session: revoked → 401 `revoked` "This session was signed out"; `now >= expires_at` → revoke reason `expired`, 401 `session_expired` "Your session has ended. Please sign in again."; `now - last_seen_at >= idle_minutes` → revoke reason `idle`, 401 `idle` "You were signed out after a period of inactivity."
4. **Touch**: unless the request carries header `X-Background` (polling), `last_seen_at = now` but only if it is ≥ 30 s old (avoids a write per request).
5. **Refresh / rotate** (`POST /auth/refresh`): look up the refresh token by hash →
   - not found or session missing → 401 `invalid` "Please sign in again";
   - already used: if used ≤ 10 s ago → 401 `retry` "Session is being renewed; try again" (two tabs refreshing at once); otherwise **reuse detected** → revoke whole session reason `reuse`, 401 `reuse` "This sign-in was used twice and has been ended for your safety. Please sign in again.";
   - session checks of step 3;
   - mark token used, issue a new pair, set cookies; if the user is no longer ACTIVE → revoke `suspended`, 401 `inactive`.
   - CSRF is verified **before** rotating (a forged request cannot burn the token).
6. **Revoke**: sets `revoked_at`, `revoked_reason` (only the first reason is kept). `revoke_all(user, reason, keep=session_id?)` revokes every live session of a user except optionally one.

#### 3.4.5 CSRF and origin

- **Origin check** (`check_origin`): if an `Origin` header is present it must be one of `CORS_ORIGINS` ∪ `FRONTEND_URL` (trailing slash ignored), or have the same host as the request's `Host`, or — outside production only — be a private, non-loopback IP (LAN device). Else 403 "Request blocked: unexpected origin". Run on login, MFA verify, forgot, reset, logout, refresh.
- **CSRF** (`verify_csrf`): for cookie-authenticated non-GET/HEAD/OPTIONS requests and for refresh: header `X-CSRF-Token` must equal the `wfx_csrf` cookie and both must equal `HMAC(SECRET_KEY, "csrf:"+session_id)` (constant-time compare). Else 403 "Missing or invalid CSRF token".

#### 3.4.6 `current_user` (the authentication dependency used by every protected endpoint)

1. Token = Bearer header, else `wfx_at` cookie. None → 401 `missing` "Not authenticated".
2. Decode; failure → 401 `expired` or `invalid`.
3. Load user by `sub`, session by `sid`; missing or session not owned by user → 401 `invalid`.
4. User status not ACTIVE → revoke session (`suspended`), 401 `inactive`. (Suspending/deactivating takes effect on the very next request.)
5. Session checks (revoked / absolute / idle).
6. Cookie auth + unsafe method → CSRF check.
7. Touch (unless `X-Background`).
8. `must_change_password` and the path does not contain `/auth/` → **403** "You must choose a new password before continuing." with header `X-Auth-Code: password_change_required`.
9. Admin-MFA gate: if user `is_admin`, has no MFA, setting `mfa_required_for_admin == "true"`, and path does not contain `/auth/` → **403** "Multi-factor authentication is required for Admin accounts. Set it up under Settings > Security." with `X-Auth-Code: mfa_enrollment_required`.

Every 401 carries `WWW-Authenticate: Bearer` and `X-Auth-Code: <reason>`; reason codes: `expired`, `idle`, `session_expired`, `revoked`, `reuse`, `inactive`, `missing`, `invalid`, `retry`.

#### 3.4.7 Device detection

From User-Agent (truncate 300): kind = `Phone` (mobile) / `Tablet` / `Computer` (PC) / `Bot` / `Device`; `browser = "<family> <major version>"` (≤100); `os = "<family> <version>"` (≤100); `device = "<browser> on <os family> (<kind>)"` (≤100), e.g. "Chrome 131 on Windows (Computer)".

---

### 3.5 Sign-in flow (backend)

#### 3.5.1 `POST /auth/login` body `{email (valid e-mail), password, remember=false}`

1. `email = trim(lower(email))`.
2. **Gate** (before any password work):
   a. Origin check.
   b. **Per-IP limit**: count failed `login_history` rows from this IP in the last `LOGIN_LOCK_MINUTES`; if ≥ `LOGIN_IP_MAX_FAILURES` (30) → **429** "Too many attempts from this address. Try again later." `Retry-After: 900`.
   c. **Lock state for the typed e-mail** (works identically for unknown addresses): `last_lock` = latest history row with `flag="locked"`; `last_ok` = latest success; `floor = max(last_lock, last_ok, now − 15 min)`; `fails` = failures after `floor` (newest first); `locked = last_lock exists AND now − last_lock < 15 min AND (no success after the lock)`.
   d. **Progressive delay** (if enabled, not locked, and ≥ 3 recent failures): `wait = min(2^(fails − 2), 8)` seconds (3rd failure → 2 s, 4th → 4 s, then 8 s); if the newest failure is younger than `wait` → **429** "Too many attempts. Wait a few seconds and try again." `Retry-After: <wait>`.
3. Find user by case-insensitive e-mail; **always** run one argon2 verification (against a dummy hash when the user is unknown) so timing does not reveal existence.
4. If locked → record failure reason `locked` (no other change; the lock keeps its end time) → 401 generic.
5. Bad password or no user → failure `bad_credentials`.
6. Status not ACTIVE → failure reason = status lower-case (`suspended`, `deactivated`, `pending`).
7. Failure handling (`_fail`): `n = fails + 1`; if `n ≥ LOGIN_MAX_FAILURES` (5) the history row gets `flag="locked"`; for a known user set `failed_login_count = n`, `last_failed_at = now`, and when locking `locked_until = now + 15 min`; audit `login_failed` (entity `user`, email). Response always **401** with the generic message: **"Invalid email or password, or the account is temporarily unavailable."**
8. If the stored hash uses old argon2 parameters → rehash with the given password.
9. If `mfa_enabled` → return `{mfa_required: true, mfa_ticket}` (no session yet).
10. Otherwise **finish** (3.5.3).

#### 3.5.2 `POST /auth/mfa/verify` body `{ticket, code?, backup_code?}`

1. Decode ticket; user must exist, be ACTIVE, have MFA on and a secret; else 401 "This sign-in step has expired. Start again."
2. Same gate (IP limit, lock, delay) on the user's e-mail; locked → `_fail(locked)`.
3. If `code`: strip non-digits; must be 6 digits; TOTP verify with ±1 time-step window (30 s steps). Else if `backup_code`: normalise (lower-case, keep only letters and digits), HMAC-SHA256 with `SECRET_KEY`, find an unused matching row, mark `used_at`.
4. Wrong → `_fail(mfa_failed)` (counts toward lockout) → 401 generic.
5. Right → finish with `remember` from the ticket.

#### 3.5.3 Finish (successful sign-in)

1. Create session + token pair.
2. **New device**: `new_device = (user had ≥1 earlier successful sign-in) AND (no earlier success with the same device string)`.
3. History row success, `flag="new_device"` if new device.
4. `last_login_at = now`, `failed_login_count = 0`, `locked_until = null`.
5. Audit `login`.
6. Set cookies.
7. Response `{access_token, mfa_required: false, must_change_password, new_device}` (web app ignores `access_token`).

#### 3.5.4 Remember this device

Ticked → session lasts 7 days absolute with 7-day idle (stays signed in through nights), cookies are persistent with Max-Age = remaining seconds. Unticked → 30 min idle, 12 h absolute, cookies vanish when the browser closes. The login form shows, when ticked: "Only tick this on a device you trust. You stay signed in for up to 7 days."

---

### 3.6 Logout, sessions, keep-alive

| Behaviour | Rule |
|---|---|
| `POST /auth/logout` | No auth needed (works with an expired access token). Origin check. Finds the session from the request (or from the refresh cookie) → revoke reason `logout`, audit `logout`, clear cookies. Always `{ok: true}`. |
| `POST /auth/logout-all` | Auth. Revokes all sessions of the user (reason `logout_all`), audit `logout_all` with count, clears cookies. `{ok, revoked: n}`. |
| `GET /auth/sessions` | Live sessions (not revoked, not past `expires_at`, not idle), newest `last_seen_at` first: `{id, device, browser, os, ip, created_at, last_seen_at, expires_at, remember, current}`. |
| `DELETE /auth/sessions/{id}` | Own sessions only (else 404 "Session not found"). Revoke reason `logout`, audit `session_revoked`. If it is the current session, cookies are cleared. |
| `GET /auth/session` | Returns the session deadlines (below). Send with `X-Background: 1` so it does not count as activity. |
| `POST /auth/keepalive` | Sets `last_seen_at = now` and returns deadlines. |

Session deadline object (`SessionInfo`): `{id, idle_expires_at = last_seen_at + idle_minutes, idle_minutes, absolute_expires_at, remember, server_time}` (all ISO UTC).

---

### 3.7 Passwords

#### 3.7.1 Policy (server, `core/passwords.py`; same rules mirrored on the client)

Checked in this order; messages joined with a space:

1. Length < 10 → "Use at least 10 characters."
2. Length > 128 → "Use at most 128 characters." (request schemas also cap at 200).
3. Only if 1–2 passed: contains (case-insensitive) any personal word of length ≥ 4 → "Do not build the password from your name or e-mail address." Personal words = full e-mail, local part, each domain label (hyphens treated as dots), each word of the full name.
4. Only if 1–3 passed: zxcvbn score (first 72 chars, with the personal words as user inputs) < 2 → "This password is too easy to guess (<zxcvbn warning, lower-case, no trailing dot>). Try a longer phrase of unrelated words." (the bracket part only when zxcvbn gives a warning).

Failures return **422** with the message. Hashing: argon2id with library defaults; rehash on login when parameters change.

#### 3.7.2 Change password `POST /auth/change-password` `{current_password, new_password (≤200)}`

1. Wrong current → **400** "Your current password is not correct."
2. Policy (3.7.1) → 422.
3. `new == current` → 422 "Choose a password you have not just used."
4. Set hash, `password_changed_at = now`, `must_change_password = false`, reset failures/lock.
5. Revoke **all other** sessions (reason `password`), keep the current one. Audit `password_change` with `other_sessions_ended`.
6. Response `{ok, other_sessions_ended}`.

Allowed even when `must_change_password` is set (path contains `/auth/`).

#### 3.7.3 Forced change at first sign-in

Every account created by an Admin (`POST /users`) or approved from Draft, and every password set by an Admin through `PATCH /users/{id}`, gets `must_change_password = true`. Until changed, every non-`/auth/` API call returns 403 `password_change_required`, and the frontend redirects to `/change-password`.

#### 3.7.4 Forgot password `POST /auth/forgot` `{email}`

- Origin check. **Always** answers `{ok: true}` (never reveals accounts).
- Only if the user exists and is ACTIVE and fewer than **5** reset tokens were created for them in the last hour: create a token (3.7.6), audit `password_reset_requested`, send mail:
  - Subject: "Reset your WFX Flow password"
  - Body: "Use this link within 30 minutes to choose a new password:\n\n<FRONTEND_URL>/reset-password?token=<token>\n\nIf you did not ask for this, ignore this message." (minutes = `RESET_TOKEN_MINUTES`).

#### 3.7.5 Reset `POST /auth/reset` `{token, new_password (≤200)}`

1. Origin check.
2. Token row by SHA-256 hash; missing, used, or expired → **400** "This reset link is not valid any more. Ask for a new one." Same if the user is gone or DEACTIVATED. (SUSPENDED and PENDING users can reset, but still cannot sign in.)
3. Policy → 422.
4. Set password (as 3.7.2 step 4), mark token used, revoke **all** sessions (reason `password`), audit `password_reset`.

#### 3.7.6 Reset tokens

`make_reset_token(user, created_by?)`: marks every unused token of the user as used (only the newest link works), creates a new opaque token (`token_urlsafe(48)`), stores SHA-256 hash, `expires_at = now + 30 min`.

#### 3.7.7 Admin reset link `POST /users/{id}/reset-link` (account type `admin` only)

User must exist (404 "User not found") and not be DEACTIVATED (409 "Activate the account first."). Returns `{url, expires_at}`; audit `reset_link_created`. Works without e-mail: the Admin copies the URL and sends it privately.

---

### 3.8 Multi-factor authentication (TOTP)

| Item | Rule |
|---|---|
| Algorithm | RFC 6238 TOTP, 6 digits, 30 s, base32 secret (`pyotp.random_base32()`), verify window ±1 step. Issuer "WFX Flow", account name = user e-mail; `otpauth://` URI rendered as a QR code. |
| Secret storage | Fernet-encrypted (`MFA_ENCRYPTION_KEY` or derived). |
| Backup codes | 8 codes, each `xxxxx-xxxxx` from alphabet `abcdefghjkmnpqrstuvwxyz23456789` (no look-alikes). Stored as HMAC-SHA256(SECRET_KEY, normalised code). Each works once. Shown once. |
| `POST /auth/mfa/setup` | If already on → 409 "Multi-factor authentication is already on. Turn it off first to set it up again." Else new secret saved encrypted (pending) → `{secret, otpauth_uri}`. |
| `POST /auth/mfa/enable` `{code}` | No pending secret or already on → 409 "Start the setup first." Wrong code → 400 "That code is not right. Check the time on your phone and try the next code." OK → `mfa_enabled = true`, replace backup codes, audit `mfa_enabled`, `{ok, backup_codes[8]}`. |
| `POST /auth/mfa/disable` `{password}` | Wrong password → 400 "Your password is not correct." If `is_admin` and the Admin-MFA setting is on → 403 "Multi-factor authentication is required for Admin accounts." Else clear secret, delete backup codes, audit `mfa_disabled`. |
| `POST /auth/mfa/backup-codes` `{password}` | MFA off → 409 "Turn on multi-factor authentication first."; wrong password → 400; else new 8 codes (old ones deleted), audit `mfa_backup_codes`. |
| `POST /users/{id}/mfa/reset` (account type `admin`) | Lost phone: clear MFA and backup codes, revoke all their sessions (reason `admin`), audit `mfa_reset` `{by, sessions_ended}`. |
| `GET/PUT /auth/settings` (account type `admin`) | `{mfa_required_for_admin: bool}`; stored as `app_settings.mfa_required_for_admin = "true"/"false"`; default off; audit `settings` with before/after. |
| Enforcement | 3.4.6 step 9. `/auth/me` returns `mfa.required = is_admin AND setting on`, `mfa.must_enroll = required AND not enabled`. |

---

### 3.9 Users, account types, designations and permission sets

#### 3.9.1 Account types

| Value | Label | Badge tone | Default permission set when none chosen | Notes |
|---|---|---|---|---|
| `admin` | Admin | blue | `super_admin` (Full access) | Full access always. Only an Admin (full-access person) may create one or change an account type. Lands on `/admin/dashboard`. |
| `internal` | Internal user | slate | from designation, else `consultant` (Team) | Lands on `/dashboard`. |
| `customer` | Customer user | amber | `customer_user` (Customer) | Must have `customer_id` (422 "A customer user must be linked to a customer"). Lands on `/portal`. Never global, never full access, never product team, cannot get a global allow rule, cannot see internal comments/registers. |
| `partner` | Partner | green | `consultant` (Team) | Outside firm; sees only granted customers/projects. |

For non-customer users `customer_id` is forced to null and `is_customer_admin` to false on every save.

#### 3.9.2 Statuses

| Status | Label in UI | Badge tone | Can sign in | How it is reached |
|---|---|---|---|---|
| `ACTIVE` | Active | green | yes | Create; Activate; approve a Draft. |
| `SUSPENDED` | Suspended | amber | no | Row menu "Suspend" (temporary). All sessions revoked (`suspended`). |
| `DEACTIVATED` | Deactivated | slate | no | Row menu "Deactivate" (switched off). Sessions revoked. Reset link refused. |
| `PENDING` | **Draft** | blue | no | Created by tracker/setup-workbook import (see §4) with a placeholder e-mail. Can be placed on tasks, project trees and support slots, but cannot sign in or be notified until approved. |

Any PATCH that leaves status ≠ ACTIVE revokes all the user's sessions.

**There is no user delete endpoint.** Users are deactivated instead (they remain referenced by tasks, audit, history). The only physical delete of a user is **mapping a Draft person onto an existing ACTIVE user** (3.9.8), which repoints every foreign key and then deletes the draft.

#### 3.9.3 Designations (exact list and order used in dropdowns)

Full-access designations (12): `COO`, `VP`, `AVP`, `AM`, `Dev VP`, `Dev AVP`, `Dev AM`, `QA VP`, `QA AVP`, `QA AM`, `Management / Executive`, `Product specialist`.
Others (9): `PM`, `Product manager`, `Product owner`, `SR. Consultant`, `Consultant`, `Lead Business analyst`, `Business analyst`, `Associate Business analyst`, `Customer contact`.

Designation → permission set (case-insensitive match):

| Designation | Set |
|---|---|
| Any full-access designation | `super_admin` (Full access) — and, for internal users, `is_admin` is true regardless of the set |
| `PM`, `Product manager` | `project_manager` (Manager) |
| `Product owner`, `SR. Consultant`, `Consultant`, `Lead Business analyst`, `Business analyst`, `Associate Business analyst` | `consultant` (Team) |
| `Customer contact` | `customer_user` (Customer) |
| (none / other) | no automatic set |

Rules:
- Giving (create or change to) a full-access designation to an internal user requires the actor to be `is_admin` → else 403 "This designation carries full access. Only an Admin can give it."
- On create: if no `role_code` given, internal users (and customer users whose designation is "Customer contact") get the designation's set; otherwise the account-type default.
- On edit: changing the designation of an **internal** user (not yourself) without also sending `role_code` moves them to the designation's set (except `customer_user`). Choosing a set afterwards overrides it for that person.
- Full access by designation applies only to `account_type == "internal"`.

#### 3.9.4 The permission catalogue (modules × actions)

Actions and their labels: `view` View · `create` Create · `edit` Edit · `delete` Delete / archive · `assign` Assign · `approve` Approve · `import` Import · `export` Export · `manage` Manage · `configure` Configure · `share` Share for viewing.

| Module key | Label | Actions available |
|---|---|---|
| `masters` | Master data | view, create, edit, delete, import, export |
| `projects` | Projects | view, create, edit, delete, assign, share |
| `plan` | Plan and dates | view, create, edit, delete, assign, approve, import, export |
| `delivery` | Delivery and development | view, create, edit, delete, assign, export |
| `pending` | Pending items | view, create, edit, delete, assign, export |
| `uat` | UAT scenarios and defects | view, create, edit, delete, assign, approve, export |
| `reports` | Reports, prints and integrations | view, create, edit, delete, approve, export |
| `trackers` | Trackers and sign-off dates | view, create, edit, delete, approve, export |
| `dashboards` | Dashboards | view, export, manage |
| `raci` | RACI | view, edit, assign |
| `comments` | Comments and files | view, create, delete |
| `imports` | Excel import | view, import, approve, manage |
| `users` | Users and access | view, create, edit, assign, manage |
| `audit` | Audit log | view, export |
| `settings` | Settings and flex fields | view, configure |
| `plan_columns` | Plan columns (task level): add, rename, hide, delete | configure |
| `detail_columns` | Task detail columns: add, rename, hide, delete | configure |
| `plan_details` | Task detail lines: add, edit, close, delete | edit |

Total: **76 cells**. Cell description = `"<module label>: <action label>"` (e.g. "Plan and dates: Approve").

#### 3.9.5 Legacy codes (derived) — a person holds a legacy code when they hold ALL the listed cells

| Legacy code | Description | Derived from |
|---|---|---|
| `users:read` | View users | `users.view` |
| `users:write` | Create/edit users, reset passwords, grant project access | `users.edit` |
| `master:read` | View master data | `masters.view` |
| `master:write` | Create/edit master data | `masters.edit` |
| `projects:read` | View projects (scoped by project access) | `projects.view` |
| `projects:create` | Create / delete projects | `projects.create` |
| `projects:write` | Edit projects, products, sites | `projects.edit` |
| `custom_fields:write` | Configure flex fields | `settings.configure` |
| `audit:read` | Read audit log | `audit.view` |
| `dashboards:export` | Export dashboards to PowerPoint | `dashboards.export` |
| `dashboards:manage` | Org-wide dashboard layouts | `dashboards.manage` |
| `comments:read` | Read internal comments and attachments | `comments.view` |
| `comments:write` | Add comments and attachments | `comments.create` |
| `plan:approve` | Approve or reject date revisions | `plan.approve` |
| `imports:read` | View Excel imports and templates | `imports.view` |
| `imports:upload` | Upload workbooks, edit mappings, validate, preview | `imports.import` |
| `imports:commit` | Approve and commit an import | `imports.approve` |
| `imports:rollback` | Roll back a committed import | `imports.manage` |

`/auth/me.permissions` = sorted union of the person's effective cells and the derived legacy codes. Full-access people get all 76 cells + all 18 legacy codes. The frontend `can(x)` accepts either form.

#### 3.9.6 The simple grid ("areas") shown on the Permission sets screen

Simple actions (columns): View, Create, Edit, Delete, Assign, Approve, Export (`delete` label is shortened to "Delete"). Each tick stands for the detailed cells listed; a tick that covers only part of its cells is shown **indeterminate** ("Partly on: open Detailed permissions to see which").

| Area | Hint | View | Create | Edit | Delete | Assign | Approve | Export |
|---|---|---|---|---|---|---|---|---|
| Projects | The project itself: open, create, edit its details, archive, its team and sharing | projects.view, raci.view | projects.create | projects.edit, raci.edit | projects.delete | projects.assign, raci.assign, projects.share | – | – |
| Plan and work | Plan, delivery, pending items, UAT, reports, trackers, comments and Excel import | {plan,delivery,pending,uat,reports,trackers}.view, comments.view, imports.view | {…}.create, comments.create, imports.import, plan.import | {…}.edit, plan_details.edit, detail_columns.configure, plan_columns.configure | {…}.delete, comments.delete | plan/delivery/pending/uat.assign | plan/uat/reports/trackers.approve, imports.approve | plan/delivery/pending/uat/reports/trackers.export |
| Dashboards | Full dashboard view, exports and organisation-wide layouts | dashboards.view | – | dashboards.manage | – | – | – | dashboards.export |
| Masters | Customers, products, locations and the other master data | masters.view | masters.create, masters.import | masters.edit | masters.delete | – | – | masters.export |
| Administration | Users and access, flex fields, settings, import rollback and the audit log | users.view, audit.view, settings.view | users.create | users.edit, settings.configure, imports.manage | – | users.assign, users.manage | – | audit.export |

#### 3.9.7 The five permission sets

| Code | Display name | is_global_scope | Simple-grid ticks (seed default) | Cells |
|---|---|---|---|---|
| `super_admin` | **Full access** | true | everything | 76 |
| `project_manager` | **Manager** | false | Projects: view, edit, assign · Plan and work: all 7 · Dashboards: view, export · Masters: view, create, edit, export | 62 |
| `consultant` | **Team** | false | Projects: view · Plan and work: view, create, edit, assign, export · Dashboards: view, export · Masters: view | 41 |
| `management` | **Viewer** | true | Projects: view · Plan and work: view, export · Dashboards: view, export · Masters: view, export | 20 |
| `customer_user` | **Customer** | false | Projects: view · Plan and work: view (minus `comments.view` and `imports.view`) · Dashboards: view | 9 |

All five are `is_system = true` (built-in): name and scope cannot be changed (422 "A built-in set keeps its name and scope; copy it to make a changed version"), they cannot be deleted, but their cells **can** be edited by anyone with `users.manage`. The `super_admin` set is hidden from the "Permission set" dropdowns in the Users screen (full access comes from account type/designation instead).

Retired sets (`pmo`, `assistant_pm`, `functional_consultant`, `developer`, `team_member`, `qa`, `account_manager`) exist only in old data/tests; a one-time seed step (`sets_v5`) moved every user to one of the five by designation (customer → Customer; no designation → keep current if one of the five, else admin→Full access, others→Team) and deleted unused retired/custom sets. Special rule still in code: an internal user whose set code is `account_manager` gets full rights on projects assigned to them (grant, project manager, or in the project tree) and view-only on all others (3.10.3).

#### 3.9.8 Full permission matrix (seed defaults; Y = held)

| Cell | Meaning | Full access | Manager | Team | Viewer | Customer |
|---|---|---|---|---|---|---|
| `masters.view` | Master data: View | Y | Y | Y | Y | – |
| `masters.create` | Master data: Create | Y | Y | – | – | – |
| `masters.edit` | Master data: Edit | Y | Y | – | – | – |
| `masters.delete` | Master data: Delete / archive | Y | – | – | – | – |
| `masters.import` | Master data: Import | Y | Y | – | – | – |
| `masters.export` | Master data: Export | Y | Y | – | Y | – |
| `projects.view` | Projects: View | Y | Y | Y | Y | Y |
| `projects.create` | Projects: Create | Y | – | – | – | – |
| `projects.edit` | Projects: Edit | Y | Y | – | – | – |
| `projects.delete` | Projects: Delete / archive | Y | – | – | – | – |
| `projects.assign` | Projects: Assign | Y | Y | – | – | – |
| `projects.share` | Projects: Share for viewing | Y | Y | – | – | – |
| `plan.view` | Plan and dates: View | Y | Y | Y | Y | Y |
| `plan.create` | Plan and dates: Create | Y | Y | Y | – | – |
| `plan.edit` | Plan and dates: Edit | Y | Y | Y | – | – |
| `plan.delete` | Plan and dates: Delete / archive | Y | Y | – | – | – |
| `plan.assign` | Plan and dates: Assign | Y | Y | Y | – | – |
| `plan.approve` | Plan and dates: Approve | Y | Y | – | – | – |
| `plan.import` | Plan and dates: Import | Y | Y | Y | – | – |
| `plan.export` | Plan and dates: Export | Y | Y | Y | Y | – |
| `delivery.view` | Delivery: View | Y | Y | Y | Y | Y |
| `delivery.create` | Delivery: Create | Y | Y | Y | – | – |
| `delivery.edit` | Delivery: Edit | Y | Y | Y | – | – |
| `delivery.delete` | Delivery: Delete / archive | Y | Y | – | – | – |
| `delivery.assign` | Delivery: Assign | Y | Y | Y | – | – |
| `delivery.export` | Delivery: Export | Y | Y | Y | Y | – |
| `pending.view` | Pending items: View | Y | Y | Y | Y | Y |
| `pending.create` | Pending items: Create | Y | Y | Y | – | – |
| `pending.edit` | Pending items: Edit | Y | Y | Y | – | – |
| `pending.delete` | Pending items: Delete / archive | Y | Y | – | – | – |
| `pending.assign` | Pending items: Assign | Y | Y | Y | – | – |
| `pending.export` | Pending items: Export | Y | Y | Y | Y | – |
| `uat.view` | UAT: View | Y | Y | Y | Y | Y |
| `uat.create` | UAT: Create | Y | Y | Y | – | – |
| `uat.edit` | UAT: Edit | Y | Y | Y | – | – |
| `uat.delete` | UAT: Delete / archive | Y | Y | – | – | – |
| `uat.assign` | UAT: Assign | Y | Y | Y | – | – |
| `uat.approve` | UAT: Approve | Y | Y | – | – | – |
| `uat.export` | UAT: Export | Y | Y | Y | Y | – |
| `reports.view` | Reports: View | Y | Y | Y | Y | Y |
| `reports.create` | Reports: Create | Y | Y | Y | – | – |
| `reports.edit` | Reports: Edit | Y | Y | Y | – | – |
| `reports.delete` | Reports: Delete / archive | Y | Y | – | – | – |
| `reports.approve` | Reports: Approve | Y | Y | – | – | – |
| `reports.export` | Reports: Export | Y | Y | Y | Y | – |
| `trackers.view` | Trackers: View | Y | Y | Y | Y | Y |
| `trackers.create` | Trackers: Create | Y | Y | Y | – | – |
| `trackers.edit` | Trackers: Edit | Y | Y | Y | – | – |
| `trackers.delete` | Trackers: Delete / archive | Y | Y | – | – | – |
| `trackers.approve` | Trackers: Approve | Y | Y | – | – | – |
| `trackers.export` | Trackers: Export | Y | Y | Y | Y | – |
| `dashboards.view` | Dashboards: View | Y | Y | Y | Y | Y |
| `dashboards.export` | Dashboards: Export | Y | Y | Y | Y | – |
| `dashboards.manage` | Dashboards: Manage | Y | – | – | – | – |
| `raci.view` | RACI: View | Y | Y | Y | Y | Y |
| `raci.edit` | RACI: Edit | Y | Y | – | – | – |
| `raci.assign` | RACI: Assign | Y | Y | – | – | – |
| `comments.view` | Comments and files: View | Y | Y | Y | Y | – |
| `comments.create` | Comments and files: Create | Y | Y | Y | – | – |
| `comments.delete` | Comments and files: Delete | Y | Y | – | – | – |
| `imports.view` | Excel import: View | Y | Y | Y | Y | – |
| `imports.import` | Excel import: Import | Y | Y | Y | – | – |
| `imports.approve` | Excel import: Approve | Y | Y | – | – | – |
| `imports.manage` | Excel import: Manage (rollback) | Y | – | – | – | – |
| `users.view` | Users and access: View | Y | – | – | – | – |
| `users.create` | Users and access: Create | Y | – | – | – | – |
| `users.edit` | Users and access: Edit | Y | – | – | – | – |
| `users.assign` | Users and access: Assign | Y | – | – | – | – |
| `users.manage` | Users and access: Manage | Y | – | – | – | – |
| `audit.view` | Audit log: View | Y | – | – | – | – |
| `audit.export` | Audit log: Export | Y | – | – | – | – |
| `settings.view` | Settings and flex fields: View | Y | – | – | – | – |
| `settings.configure` | Settings and flex fields: Configure | Y | – | – | – | – |
| `plan_columns.configure` | Plan columns: Configure | Y | Y | Y | – | – |
| `detail_columns.configure` | Task detail columns: Configure | Y | Y | Y | – | – |
| `plan_details.edit` | Task detail lines: Edit | Y | Y | Y | – | – |

Derived legacy codes per set:

| Legacy code | Full access | Manager | Team | Viewer | Customer |
|---|---|---|---|---|---|
| `users:read`, `users:write`, `audit:read`, `custom_fields:write`, `projects:create`, `dashboards:manage`, `imports:rollback` | Y | – | – | – | – |
| `master:read`, `comments:read`, `imports:read`, `dashboards:export` | Y | Y | Y | Y | – |
| `master:write`, `projects:write`, `plan:approve`, `imports:commit` | Y | Y | – | – | – |
| `comments:write`, `imports:upload` | Y | Y | Y | – | – |
| `projects:read` | Y | Y | Y | Y | Y |

Seeding: the seed creates every catalogue cell and legacy code in `permissions`, creates the five sets if missing with these defaults, never overwrites a set that already has matrix cells (so Admin edits survive), and forces `is_system=true`, the display name and scope from code.

#### 3.9.9 What each permission gates (backend)

Project-scoped routes additionally pass the route gate (3.10.4), which checks the `<module>.<action>` cell for every request.

| Key | Gates |
|---|---|
| `projects:read` | ~164 read endpoints: project list/detail, plan, tasks, pending, UAT, dashboards, reports, lifecycle lists, setup page, viewers list, time entries, etc. Nav: My tasks, Projects, Reports. |
| `projects:write` | Edit project, products, sites; lifecycle archive / duplicate / delete / restore; automation rules; approvals config; KPIs; dashboard builder project layouts; milestone template apply; registers; setup "assign" and "customer e-mail"; task details; governance edits; flex values on projects. Frontend: edit project route, Restore buttons, lifecycle bar, delete others' comments/files, action-item steps. |
| `projects:create` | Create / delete / copy a project; create from project workbook or setup workbook; **permanently delete** from trash. Route `/projects/new`. |
| `projects.share` | `POST/DELETE /projects/{id}/viewers` (Share for viewing). |
| `projects.view` | Some master endpoints that list projects. |
| `master:read` / `masters.view` | Masters lists, drafts list and options, calendars, milestone templates, flex-field list, master-import reads, search. Routes `/masters`, `/master/*`; nav Masters, Customer Hub. |
| `master:write` / `masters.edit` | Edit masters (customers, products, locations, departments, status words), approve / map drafts, calendars and holidays edits, milestone templates edits, master import commit, project/setup workbook master changes, setup "customer e-mail", support module writes (§8). |
| `masters.create` | Create customers, products, locations, calendars, milestone templates. |
| `masters.delete` | Delete a milestone template. |
| `users:read` / `users.view` | List users and roles, read a user's project/customer access, permission-set catalogue / list / tree / set users, hierarchy reads, people search. Routes `/admin/users`, `/admin/hierarchy`; nav Administration. |
| `users:write` | Create user, PATCH user (incl. status, role, designation, password, product groups), set project / customer access, change someone else's photo. |
| `users.manage` | Create / edit / delete permission sets; every `/access/users/...` personal-access endpoint; approve or map **Draft people**; hierarchy team management (§8). |
| `custom_fields:write` | Flex field create / edit / delete. Route `/admin/flex-fields`. |
| `audit:read` | `GET /audit-logs`. Route `/admin/audit`; nav "Audit log" and "Project chats". |
| `dashboards:export` | Dashboard PowerPoint/exports, governance exports. |
| `dashboards:manage` | Organisation-wide (management) dashboard layouts. |
| `comments:read` | Read comments, attachments, activity on records (customers never). |
| `comments:write` | Post comments, upload attachments. |
| `plan:approve` | Approve / reject date revisions (plan, records, roll-up). |
| `imports:read` / `imports:upload` / `imports:commit` / `imports:rollback` | Excel intelligence: view batches & templates / upload, map, validate, preview, delete own batch / commit into a project, delete mapping template / roll back (§4). |
| `plan_columns.configure` | `PUT /projects/{id}/plan-columns`. |
| `detail_columns.configure` | `PUT /projects/{id}/work-items/{wid}/details` (detail-grid columns). |
| `plan_details.edit` | Writes to `/projects/{id}/work-items/{wid}/details/rows…` (task detail lines). |
| Account type `admin` (not a permission) | `/auth/settings`, `/auth/login-history/all`, `/users/{id}/reset-link`, `/users/{id}/mfa/reset`, `/chats*`. Route `/admin/dashboard`, `/admin/chats`. |
| `is_admin` (full access) | Access Preview (`/access/preview`), editing Admin accounts, giving full-access designations, making Admins, bypass of "grant more than you hold". |

---

### 3.10 Effective access engine

#### 3.10.1 Order of evaluation

Explicit **deny** > the most specific **allow** (project > customer > global) > the person's **permission set** > default **deny**. Admin/full-access people hold everything and rules do not apply.

Algorithm `cells_with(user, project_id?, customer_id?, rules?)`:

```
if full_access(user): return ALL_CELLS
cells = set's cells (codes containing ".")
deny = {}
for rule in user.rules (customer users: skip allow+global rules):
    if rule.kind not in (action, approval, assign, module): continue
    if not applies(rule, project_id, customer_id): continue
       # global: always; customer: scope_id == customer_id; project: scope_id == project_id
    if kind == module:
        targets = {module.a for every action a} if deny else {module.view}
    else targets = {rule.key}
    (allow → cells |= targets ; deny → deny |= targets)
return cells - deny
effective_cells = cells ∪ derive_legacy(cells)
```

- `require(*perms)` on a project route (path param `project_id`) uses the project's context (project + its customer) **only when the person has non-global rules**; otherwise the person's global `permission_codes`. Missing → 403 "Missing permission: <codes>".
- List endpoints spanning projects use the global view.

#### 3.10.2 Field and record rules (`kind=field` / `record`)

- Field catalogue (entity → fields, internal-only flag): `work_item` "Activities" (enforced), `pending_item` "Issues (pending items)" (enforced), `project` "Projects", `customer` "Customers", `brd` "BRD requirements" (not enforced). Internal-only fields (e.g. work item `dependencies_text`, `resource_allocation`, `remarks`, `grace_days`, `delay_reason`; pending `remarks`; project `owner`, `grace_days`, `calendar`, `needs_review`; customer `status`; BRD `functional_owner`, `product_owner`) are **hidden from customer users** by default.
- Field modes `hidden` / `read` / `edit`; a deny = hidden; the most specific scope wins, at equal scope the stricter mode wins. Hidden fields are removed from responses; writing a hidden or read field → 403 "You cannot change the field <key>".
- Record rules: key `work_item:<id>` or `pending_item:<id>`, value `view` (hides the record, 404) / `edit` / `delete` (blocks the action).

#### 3.10.3 Which projects a person can open — `accessible_project_ids`

```
if user.is_global: ALL
grants = project grants ∪ (non-customer users) every project of each customer grant
if customer user:
    if no customer_id: NONE
    own = projects of user.customer_id
    return own if is_customer_admin else grants ∩ own
return grants
```

A project not in the set → **404 "Project not found"** (never 403, so existence is not revealed).

**Access level** `project_access_level(user, project)` → `full` | `view`:
1. `is_admin` → full.
2. Internal user with set `account_manager`: own grant's level if any; else full if they are the project manager or appear in the project tree (§8); else **view**.
3. `is_global` → full.
4. Project grant level if any; else the customer grant's level for that project's customer; else full.

#### 3.10.4 Project route gate (`project_gate`, applied to every `/projects/{project_id}/…` router)

1. Map method + path to `(module, action)`:
   - Path segment after `/projects/{id}/` → module: `work-items`, `plan-export`, `phases`, `dependencies`, `dependency-suggestions`, `revisions`, `grace`, `apply-milestone-template`, `team`, `escalations` → plan; `stage`, `products`, `sites` → projects; `detailed`, `dashboards`, `dashboard-exports`, `dashboard-pref`, `exports`, `view-export`, `widgets` → dashboards; `pending-items`, `pending-summary` → pending; `uat` → uat; `deliverables` → reports; `approval-gates`, `gap-specifications`, `tracker-events` → trackers; `links`, `link-suggestions` → delivery; `raci`, `hierarchy`, `escalation` → raci; `comments`, `attachments` → comments.
   - `records/<kind>`: delivery-items, requirements, helpdesk-items, discussions, scope-decisions, action-items → delivery; gap-specifications, approval-gates → trackers; coverage-activities, week-plan-items → plan; uat-scenarios, uat-defects → uat; integration-items, report-items → reports.
   - Special: `PUT plan-columns` → plan_columns.configure; `PUT work-items/{id}/details` → detail_columns.configure; non-GET `work-items/{id}/details/rows…` → plan_details.edit; time logging (`work-items/{id}/time`, `time`) → not gated (route checks the person is on the task).
   - Action: GET → `view` (or `export` for exports / dashboard-exports / view-export); POST `widgets` → view; last segment `decision` → approve; raci/hierarchy/escalation PUT/POST → assign, else edit; POST on the collection or `…/bulk` → create (`…/revisions` → edit); DELETE → delete; anything else → edit. Dashboards: non-view/export → `manage` on `dashboards`, else view (a dashboard preference is the user's own). Comments `edit` → `create`.
   - Unmapped segment or bare `/projects/{id}` → no module check (endpoint's own `require` applies).
2. Missing cell → 403 "Missing permission: <module>.<action>".
3. **View-only**: for any non-GET/HEAD/OPTIONS request (except dashboard `view` POSTs) when `project_access_level == "view"` → 403 "You have read-only access to this project".
4. **Product-wise check** (3.10.5).

Routers that also carry `internal_only` (customer users get 403 "This part of the project is internal"): registers, automation rules, effort/time logging (project, `/my`, `/insights`, `/reports`).

#### 3.10.5 Product-wise rights

- Applies to non-GET requests by non-admins with a non-empty `product_groups`.
- Target = `/projects/{id}/work-items/{wid}…` (WorkItem) or `/projects/{id}/records/<kind>/{rid}…` (record model of that kind).
- If the target has a `product_id` whose product `category` (upper-case) is set and not in the person's groups → 403 "This belongs to <product name> (<GROUP>). You can change only <GROUPS comma-joined> work."
- Tasks without a product, or products without a category, stay open to everyone.
- Groups are normalised on save: trimmed, upper-cased, de-duplicated, sorted; empty list stored as null.

#### 3.10.6 Share for viewing

- `GET /projects/{id}/viewers` (`projects:read`): `{items: [{id, name, designation, level}]}` — every person with a project grant, sorted by name.
- `POST /projects/{id}/viewers` `{user_id}` (`projects.share`; view-only people are blocked by the gate): target must be ACTIVE (422 "Choose an active user"); a customer user only for their own customer's projects (422 "A customer user can only see their own customer's projects"). If they cannot already open the project, add a `view` grant; audit `create project_viewer`. Returns the list.
- `DELETE /projects/{id}/viewers/{uid}` (`projects.share`): only a `view` grant can be removed here (409 "Only a view-only share can be taken back here"); audit `delete project_viewer`.

---

### 3.11 User administration rules (`api/users.py`)

**Create `POST /users`** (`users:write`)

| Field | Type / validation | Default |
|---|---|---|
| `email` | valid e-mail; stored lower-case; unique ignoring case → 409 "Email already registered" | required |
| `full_name` | 1–150 | required |
| `password` | 10–200 + policy (3.7.1) → 422 | required (temporary) |
| `role_code` | existing set code → else 422 "Unknown role: <code>" | designation / account default |
| `account_type` | admin / internal / customer / partner | internal |
| `designation` | ≤60 | null |
| `whatsapp_number` | ≤40; cleaned (remove spaces, brackets, dots, dashes) must match `^\+[1-9]\d{7,14}$` → else 422 "Use an international WhatsApp number such as +919876543210" | null |
| `customer_id` | required for customer | null |
| `is_customer_admin` | bool | false |

Rules: creating an Admin needs an `is_admin` actor (403 "Only an Admin can create another Admin"); full-access designation rule (3.9.3); **you cannot give a set that has a cell you do not hold** (403 "You cannot assign a permission set that grants more than you hold"; Admins exempt); `must_change_password = true`, `password_changed_at = now`; audit `create user`. Response `UserOut` (201).

`UserOut`: `id, email, full_name, is_active, role{id, code, name, is_global_scope}, account_type, designation, whatsapp_number, customer_id, is_customer_admin, in_product_team, is_admin, product_groups, photo_url, status, mfa_enabled, must_change_password, last_login_at, locked_until` (datetimes UTC).

**Update `PATCH /users/{id}`** (`users:write`), all fields optional: `email, full_name, is_active, role_code, password, account_type, designation, whatsapp_number, customer_id, is_customer_admin, status, product_groups`.

1. 404 "User not found".
2. Self-protection: on your own account you cannot set `is_active=false`, a non-ACTIVE status, a different set or a different account type → 400 "You cannot deactivate your own account or change its access".
3. Account type change needs `is_admin` → 403 "Only an Admin can change an account type".
4. Editing a full-access person needs `is_admin` → 403 "Only an Admin can edit an Admin account".
5. Full-access designation rule; designation → set rule (3.9.3).
6. E-mail change: lower-case, unique → 409.
7. `role_code` → `_may_assign`.
8. `password` → policy; hash; `must_change_password = true`; revoke all sessions.
9. WhatsApp cleaned; product groups normalised.
10. Status ≠ ACTIVE → revoke all sessions (`suspended`).
11. Account rules (customer link). Audit `update user` with before/after.

**Grants**

| Endpoint | Rule |
|---|---|
| `GET /users/{id}/project-access` (`users:read`) | list of project ids. |
| `PUT /users/{id}/project-access` (`users:write`) `{project_ids[], view_only_ids[]}` | Replace all project grants. Unknown id → 422 "One or more project ids do not exist"; `view_only_ids ⊄ project_ids` → 422 "view_only_ids must be projects in project_ids". Audit `update user_project_access`. Returns sorted ids. |
| `GET /users/{id}/access` (`users:read`) | `{projects:[{id, access_level}], customers:[{id, access_level}]}`. |
| `PUT /users/{id}/customer-access` (`users:write`) `{customer_ids[], view_only_ids[]}` | Not for customer users (422 "A customer user belongs to one customer; change their customer instead"). Same validation ("One or more customers do not exist", "view_only_ids must be customers in customer_ids"). Audit `update user_customer_access`. |

**Photos**: `PUT /users/{id}/photo` (multipart `file`), `DELETE /users/{id}/photo`, `GET /users/{id}/photo`. Anyone may change their own; people with `users:write` may change others' (an Admin's only by an Admin) → else 403 "You can change only your own picture". Max 2 MB (413 "The picture is larger than 2 MB"); PNG/JPG/WEBP/GIF by magic bytes (422 "Use a PNG, JPG, WEBP or GIF picture"); 404 "No picture". `photo_url = /api/v1/users/{id}/photo?v=<first 8 chars of storage name>`.

**Draft people** (`/drafts`, UI in §4 "Drafts to review"): approving or mapping a person needs `masters.edit` **and** `users.manage` (403 "Missing permission: users.manage").
- `POST /drafts/people/{id}/approve` `{email?}`: must be PENDING (404 "This person is not waiting for approval"); e-mail must be real (not empty, valid, not containing `@replace-me.example`, `@placeholder.invalid`, `needs-email`) → 422 "Enter <name>'s real e-mail address to approve them"; unique → 409 "Another user already has this e-mail address". Sets e-mail, status ACTIVE, `must_change_password = true`; audit `approve user`. (People cannot be bulk-approved: "people are approved one by one: each needs a real e-mail".)
- `POST /drafts/people/{id}/map` `{target_id}`: draft (PENDING) onto an ACTIVE user; every FK pointing at the draft is repointed (duplicates dropped), then the draft is deleted; audit `map person`. Error 422 "Choose an approved person to map this draft onto".

---

### 3.12 Personal access API (`/access`, `api/access.py` + `api/access_users.py`)

Who: `users:read` for reading sets; `users.manage` for writes and all `/access/users…`; **Access Preview is `is_admin` only** (403 "Only an Admin can use Access Preview"). Admin accounts cannot be edited here by non-admins (403 "Only an Admin can change an Admin account"); rules never apply to full-access people (422 "Admin accounts always hold every permission; rules do not apply to them").

| Method & path | Permission | Body / query | Response / errors |
|---|---|---|---|
| GET `/access/catalogue` | users:read | – | `{actions:[{key,label}], modules:[{key,label,actions[]}], simple_actions:[{key,label}], areas:[{key,label,hint,cells:{action:[cells]}}]}` |
| GET `/access/sets` | users:read | – | `[{id, code, name, description, is_system, is_global_scope, cells[], user_count}]` ordered built-in first, then name |
| GET `/access/tree` | users:read | – | sets as above, each with `users:[{id, full_name, email, account_type, designation, status, overrides}]` (users sorted by lower name; `overrides` = number of access rules, 0 for full-access people) |
| GET `/access/sets/{id}/users` | users:read | – | the people of one set; 404 "Permission set not found" |
| POST `/access/sets` | users.manage | `{name 2–100, description ≤255, is_global_scope=false, cells[], copy_from?}` | Code `custom_<slug of name>`; duplicate code or name (case-insensitive) → 409 "A permission set with this name already exists"; unknown cell → 422 "Unknown permission: <c>"; cell not held → 403 "You cannot grant a permission you do not hold: <c>"; copy source missing → 404 "Permission set to copy not found". Audit `create permission_set`. 201 + set. |
| PUT `/access/sets/{id}` | users.manage | `{name?, description?, is_global_scope?, cells?}` | Built-in: name/scope change → 422. Replaces matrix cells. Audit `update permission_set`. |
| DELETE `/access/sets/{id}` | users.manage | – | Built-in → 422 "A built-in permission set cannot be deleted"; still used → 409 "Users still have this permission set. Move them to another set first." 204. |
| GET `/access/field-catalogue` | users.manage | – | `{entities: [...catalogue], record_actions: [view, edit, delete], modes: [hidden, read, edit]}` |
| GET `/access/records/search` | users.manage | `entity=work_item|pending_item`, `q` ≤100, `project_id?` | ≤25 `[{key:"<entity>:<id>", label (≤120), project, project_id}]` |
| GET `/access/users/{id}` | users.manage | – | Detail: `{user{id, full_name, email, account_type, designation, status, customer_id, is_customer_admin, is_global}, version, template{id, name, is_global_scope, cells}, rules[{id, scope_type, scope_id, scope_label, kind, key, label, effect, value, reason, created_at}], grants{projects[{id, level, name}], customers[...]}, effective{cells, modules{module:[actions]}}, summary[strings], fields{entity:{field:mode}}, editable}` |
| POST `/access/users/{id}/apply` | users.manage | `{expected_version, changes[≤500] of {op: set|clear|grant_project|grant_customer, rule?, project_id?, customer_id?, level?: full|view|null}, reason?, confirm_dangerous=false, dry_run=false}` | Atomic. Version mismatch → 409 `{code:"version_conflict", message:"Someone else changed this person's access while you were editing.", current_version}`. Dry run → `{dry_run, warnings, delta{gained, lost}, version}`. Warnings unconfirmed → 422 `{code:"confirm_required", message:"These changes need an explicit confirmation.", warnings}`. Allow rules for cells the actor does not hold → 403. On success `access_version += 1`, audit `access.apply`; returns detail + `delta` + `warnings`. |
| POST `/access/users/{id}/apply-template` | users.manage | `{template_id, expected_version, keep_rules=true, confirm_dangerous, dry_run, reason?}` | Moves the person to another set (optionally dropping rules). Audit `access.apply_template`. |
| POST `/access/users/{id}/copy-from` | users.manage | `{source_user_id, expected_version, confirm_dangerous, dry_run, reason?}` | Same account type only (422 "You can only copy between accounts of the same type"); not Admins (422). Copies set + rules. Audit `access.copy`. |
| DELETE `/access/users/{id}/rules/{rule_id}` | users.manage | – | 404 "Rule not found". Audit `access.revoke_rule`. |
| POST `/access/users/{id}/revoke-all` | users.manage | `{expected_version, confirm_email, end_sessions=false, reason?}` | Typed e-mail must match (422 "Type the person's e-mail to confirm"); deletes all rules and grants, optionally signs out everywhere. Audit `access.revoke_all`. |
| GET `/access/compare?a=&b=` | users.manage | – | Side-by-side cells, fields, grants, rules and the list of differences. |
| POST `/access/preview` | is_admin | `{user_id, pending[], project_id?}` | Read-only "what would this person see": cells, modules, fields, customer-facing view, projects (≤200, with level), `all_projects`. Audited `access.preview`; no session, no impersonation. |

Rule validation (`RuleIn`: `scope_type` global|customer|project, `scope_id`, `kind`, `key` 1–120, `effect` allow|deny, `value` ≤20, `reason` ≤300): customer/project scope needs an existing id ("A customer or project rule needs the customer or project", "Unknown customer", "Unknown project"); customer users: no global allow ("A customer user cannot be given global access"), stay inside their customer ("A customer user stays inside their own customer"); module key must be a module; action/approval/assign key must be a cell (approval must end `.approve`, assign `.assign`); field key `entity.field` from the catalogue; record key existing record + value view/edit/delete. Otherwise 422 "Invalid <kind> rule: <key>". Rule identity = (scope_type, scope_id, kind, key, value-for-record) — `set` replaces an existing identical rule.

Dangerous-change warnings: global allow of a whole module or of a delete/manage/configure/export cell → `grant_all_projects` "Grants <label> on all projects."; moving to a global set → `promote_global` "Promotes this person to global scope: they will see every project."; removing the last ACTIVE person holding `users.manage` → `last_admin` "Removes the last person who can manage users and access."

Plain-language `summary` lines (examples): "<Name> is an internal user (PM), using the permission set Manager." / "Admins hold every permission on every project. Rules do not apply to them." / "Can only see projects of their own customer." / "Sees every project (the permission set is global)." / "Sees N customer(s) and M project(s) they were given." / "Modules on: …" / "N personal exception(s): a allow, d deny." / "No personal exceptions: the permission set decides everything." / "View-only on: … (first 5, then '...')".

---

### 3.13 Auth API endpoints (`/api/v1/auth`)

| Method | Path | Auth | Body | Response | Main errors |
|---|---|---|---|---|---|
| POST | `/login` | none | `{email, password, remember}` | `{mfa_required:true, mfa_ticket}` or `{access_token, mfa_required:false, must_change_password, new_device}` + cookies | 401 generic, 429 IP / delay, 403 origin |
| POST | `/mfa/verify` | ticket | `{ticket, code? \| backup_code?}` | as login success | 401 "This sign-in step has expired. Start again." / generic, 429 |
| POST | `/refresh` | refresh cookie + CSRF | – | `{ok, access_token, session}` + new cookies | 401 missing/invalid/retry/reuse/idle/session_expired/inactive, 403 CSRF |
| POST | `/logout` | none | – | `{ok}` | 403 origin |
| POST | `/logout-all` | user | – | `{ok, revoked}` | |
| GET | `/me` | user | – | Me object (3.13.1) | |
| GET | `/session` | user | – (send `X-Background`) | SessionInfo | |
| POST | `/keepalive` | user | – | SessionInfo | |
| POST | `/change-password` | user | `{current_password, new_password}` | `{ok, other_sessions_ended}` | 400, 422 |
| POST | `/forgot` | none | `{email}` | `{ok}` | 403 origin, 422 invalid e-mail |
| POST | `/reset` | none | `{token, new_password}` | `{ok}` | 400 link invalid, 422 policy |
| GET | `/sessions` | user | – | `[session rows]` | |
| DELETE | `/sessions/{id}` | user | – | `{ok}` | 404 |
| GET | `/login-history` | user | `page=1, size=25 (1–100)` | `{items, total, page, size}`; rows where `user_id = me` OR `email_attempted = my e-mail`; newest first | |
| GET | `/login-history/all` | account type admin | `page, size=50 (≤200), email (contains, case-insens.), only_flagged, failures_only` | same page shape | 403 "This area is not available for your account type" |
| POST | `/mfa/setup` | user | – | `{secret, otpauth_uri}` | 409 |
| POST | `/mfa/enable` | user | `{code}` | `{ok, backup_codes}` | 409, 400 |
| POST | `/mfa/disable` | user | `{password}` | `{ok}` | 400, 403 |
| POST | `/mfa/backup-codes` | user | `{password}` | `{backup_codes}` | 409, 400 |
| GET | `/settings` | account type admin | – | `{mfa_required_for_admin}` | 403 |
| PUT | `/settings` | account type admin | `{mfa_required_for_admin}` | same | 403 |

History row: `{id, at, email, success, reason, ip, device, new_device, flag, user_id}`; `reason` values: `bad_credentials`, `locked`, `mfa_failed`, `suspended`, `deactivated`, `pending`.

#### 3.13.1 `/auth/me` response (the single source of "who am I")

```json
{ "id", "email", "full_name", "role": "<set code>", "is_global_scope": bool,
  "permissions": ["cells and legacy codes, sorted"], "account_type", "is_admin", "in_product_team",
  "photo_url", "designation", "customer_id", "customer": {"id","name"} | null, "is_customer_admin",
  "status", "must_change_password", "last_login_at", "password_changed_at",
  "mfa": {"enabled", "required", "must_enroll"}, "session": SessionInfo | null }
```

### 3.14 Users, audit and chat endpoints

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/users/roles` | users:read | `[RoleOut]` ordered by name |
| GET | `/users` | users:read | `q` (e-mail or name contains, case-insens.), `page≥1`, `size 1–200 (50)`; ordered by e-mail; `Page[UserOut]` |
| POST | `/users` | users:write | 3.11 |
| PATCH | `/users/{id}` | users:write | 3.11 |
| GET/PUT | `/users/{id}/project-access` | users:read / users:write | 3.11 |
| GET | `/users/{id}/access` | users:read | 3.11 |
| PUT | `/users/{id}/customer-access` | users:write | 3.11 |
| POST | `/users/{id}/reset-link` | account type admin | 3.7.7 |
| POST | `/users/{id}/mfa/reset` | account type admin | 3.8 |
| PUT/DELETE/GET | `/users/{id}/photo` | signed-in (rules above) | 3.11 |
| GET | `/audit-logs` | audit:read | filters `entity_type`, `entity_id`, `user_id`, `action`; `page`, `size 1–200 (50)`; newest first; items `{id, at, user_id, user_email, action, entity_type, entity_id, before, after}` |
| GET | `/chats` | account type admin | `q?` filters by project code/name; `{items:[{project{id,code,name}, messages, people, last_at, last_who, last_preview (≤120)}]}` newest first |
| GET | `/chats/search` | account type admin | `q` 2–80 chars (LIKE, escaped); ≤100 newest messages incl. removed, each with `project` |
| GET | `/chats/{project_id}` | account type admin | `before?` ISO, `size 1–200 (100)`; `{project, items[msg], has_more}`; removed messages shown with body |

Chat message shape (shared with §5): `{id, at, author{id,name}, body, mentions[{id,name}], mine, deleted, deleted_at}`.

Audit actions written by this area: `login`, `login_failed`, `logout`, `logout_all`, `session_revoked`, `password_change`, `password_reset_requested`, `password_reset`, `reset_link_created`, `mfa_enabled`, `mfa_disabled`, `mfa_backup_codes`, `mfa_reset`, `settings`, `create`/`update` user, `update user_project_access`, `update user_customer_access`, `update user_photo`, `create/update/delete permission_set`, `access.apply`, `access.apply_template`, `access.copy`, `access.revoke_rule`, `access.revoke_all`, `access.preview`, `approve`/`map` (drafts), `create/delete project_viewer`.

---

### 3.15 Frontend: auth state, API client and guards

#### 3.15.1 API client behaviour (every HTTP call)

1. Base URL = same origin (`/api/v1/...`); `credentials: include` always (cookies).
2. For non-GET/HEAD/OPTIONS: read cookie `wfx_csrf` and send header `X-CSRF-Token`.
3. Polling/background calls send `X-Background: 1` (does not extend the idle timer).
4. Network failure → error status 0 "Cannot reach the server. Is the API running?"
5. On **401** for a non-auth call (auth calls = login, mfa/verify, refresh, logout, forgot, reset) with `X-Auth-Code` `expired`, `retry` or `missing`: call `POST /auth/refresh` **once, shared by all parallel callers** (single in-flight promise); if the refresh answer is 401 with `X-Auth-Code: retry`, wait 400 ms and treat as success; then repeat the original request once. If still 401 → emit `signed_out` with the reason code (default `invalid`).
6. On **403** with `X-Auth-Code` `password_change_required` / `mfa_enrollment_required` → emit a `gate` event.
7. Error message extraction: `detail` string; or `detail.message`; or validation array joined as "`field: msg; …`"; fallback "Request failed (<status>)". The error keeps `status`, `code` (X-Auth-Code) and raw `detail` (used for `version_conflict`/`confirm_required`).

Angular notes: implement as an `HttpInterceptor` chain (credentials + CSRF header, background header, 401-refresh with a shared `ReplaySubject`, 403 gate), and an `AuthEventsService` (Subject) instead of the listener set.

#### 3.15.2 Auth state service (`AuthProvider`)

State: `me` (3.13.1 shape), `loading`, `offline` (server did not answer — not the same as signed out), `gate` (`password_change_required` | `mfa_enrollment_required` | null), `endReason` (why the last session ended).

| Function | Behaviour |
|---|---|
| `reload()` | `GET /auth/me` raced against a 20 s timeout. Success: set `me`, `offline=false`, gate from `must_change_password` / `mfa.must_enroll`. Failure: `me=null`; `offline = true` unless it was an HTTP error. Called on app start. |
| `login(email, password, remember)` | POST login; if `mfa_required` return the ticket; else clear endReason, reload, broadcast `login`. |
| `verifyMfa(ticket, {code} or {backup_code})` | POST mfa/verify, reload, broadcast `login`. |
| `logout(reason="logout")` | POST logout (errors ignored), clear me/gate, set endReason, broadcast `logout`. |
| `logoutAll()` | POST logout-all, same clearing, endReason `logout`. |
| `setSession(s)` | replace `me.session`. |
| `can(perm)` | `me.permissions.includes(perm)` — UI hint only. |

Events: `signed_out` → `me=null`, endReason = reason (except `missing`); `gate` → set gate.

**Cross-tab sync**: `BroadcastChannel("wfx-auth")` messages `{type:"login"}` (other tabs reload) and `{type:"logout"}` (other tabs clear `me`, endReason `signed_out_elsewhere`).

`homeFor(account_type)`: admin → `/admin/dashboard`; customer → `/portal`; else `/dashboard`. `/` redirects there.

`safeReturn(url)`: only a same-site path (starts with `/`, not `//` or `/\`) and not `/login`, `/forgot-password`, `/reset-password`; else null.

#### 3.15.3 App shell guard (all pages inside the signed-in layout)

1. Not loading, no `me`, not offline → go to `/login?reason=<endReason unless logout>&returnTo=<current path+query unless endReason is logout or path is "/">`.
2. Offline and no `me` → full-screen "We can't reach the server" card: caption "WFX Flow"; title "We can't reach the server"; text "It may be starting up, or your connection dropped. Your work is safe. Try again in a few seconds."; buttons **Try again** (shows "Trying…" 1.5 s, calls reload) and **Go to sign-in** (link `/login`).
3. Loading → brand loader.
4. `must_change_password` or gate `password_change_required` → redirect `/change-password` (unless already there). Else `mfa.must_enroll` or gate `mfa_enrollment_required` → `/settings/security?enroll=1`.
5. Route permission (`denied(path)`) → render the **PermissionDenied** state instead of the page:

| Path prefix | Requirement | Title when denied |
|---|---|---|
| `/projects/<id>/edit` | `projects:write` | "You cannot edit this project" — "Editing a project needs the Project Manager permission. Ask an Admin or the project manager." |
| `/admin/users` | `users:read` | "You do not have access to users and access" |
| `/admin/hierarchy` | `users:read` | "You do not have access to hierarchy" |
| `/admin/flex-fields` | `custom_fields:write` | "You do not have access to flex fields" |
| `/admin/audit` | `audit:read` | "You do not have access to the audit log" |
| `/admin/dashboard` | account type `admin` | "The admin dashboard is for admin accounts" |
| `/admin/chats` | account type `admin` | "Project chats is for admin accounts" |
| `/masters`, `/master/…` | `master:read` | "You do not have access to masters" |
| `/excel-intelligence` | `imports:read` | "You do not have access to import" |
| `/projects/new` | `projects:create` | "You do not have access to creating a project" |

Permission description: "Your permission set does not include this page. If you need it, ask an Admin to add it to your access." Account-type description: "Your account type does not include this page. If you need it, ask an Admin." A prefix matches the exact path or `prefix + "/…"` (prefixes ending in `/` match by `startsWith`).

`AccountGuard(types)` component: shows children only to listed account types; else PermissionDenied "This area is not for your account type" / "It is available to <types joined with ' and '> accounts. If you need it, ask an Admin."

Navigation visibility (sidebar/palette, `can(perm)`): My tasks, Projects, Reports → `projects:read`; Customer Hub, Masters and children → `master:read`; Import → `imports:read`; Administration, Users and access, Hierarchy → `users:read`; Flex fields → `custom_fields:write`; Project chats, Audit log → `audit:read`; Notifications, Home, Security and sessions (palette only), Guide (palette only) → everyone. (Nav is §9; the guard above is the real check on the client; the backend is the real check overall.)

Angular notes: `AuthGuard` (signed in + gates) and a `RouteAccessGuard` using a data-driven table identical to the one above; `PermissionDeniedComponent` rendered by the guard via a redirect to a denied route or a structural wrapper.

#### 3.15.4 Session-timeout dialog (`SessionGuard`, mounted in the shell)

- Takes `me.session`; computes client-clock deadlines with skew `= Date.now() − server_time`: `idleAt = idle_expires_at + skew`, `absAt = absolute_expires_at + skew`.
- Activity events (`pointerdown`, `keydown`, `wheel`, `touchstart`, `scroll`, passive) move `idleAt = now + idle_minutes`; at most once per 60 s also `POST /auth/keepalive`. While the warning is up, activity is ignored (only the buttons count).
- Tick every 1 s: `remaining = floor((min(idleAt, absAt) − now)/1000)`. ≤ 0 → `logout("session_expired")` if absolute passed else `logout("idle")`. ≤ 120 s → show dialog.
- On tab becoming visible: `GET /auth/session` with `X-Background` and adopt deadlines (unless warning showing).
- Dialog (cannot be closed by Esc/outside, no close X): title **"Still there?"**, description "For your security you are signed out after a period of inactivity."; clock icon in a warning-soft circle; "You will be signed out in"; large timer `m:ss` (role timer); screen-reader live text "<n> seconds left" every 30 s; buttons **Log out** (secondary → logout "logout") and **Stay signed in** (primary → keepalive, adopt, close).

---

### 3.16 Sign-in screens (shared layout `AuthShell`)

**Layout**: two columns on large screens (52fr / 48fr). Left "hero" (hidden below `lg`): deep navy/indigo animated background with blurred blobs `#3b3fd8` (50% opacity), `#0ea5e9` (35%), `#06b6d4` (20%); dashed flowing lines with gradient `#22d3ee → #38bdf8 → #818cf8`; constellation points `#a5f3fc`, lines `#7dd3fc` at 12%; 14 fixed floating particles; logo emblem (`/brand/wfx-flow-mark.png`) with halo, two slowly rotating arcs (`#22d3ee → #38bdf8`), light sweep and rising dots; parallax follows the pointer (±14 px), disabled with reduced motion. Texts: "WFX Flow" (cyan-200, letter-spaced caps), "Plan • Manage • Execute • Deliver", heading "Everything connected. **Every milestone moving.**" (second part gradient cyan-200 → sky-300), sub "One intelligent workspace to plan projects, manage teams, monitor execution and deliver with confidence." Four glass feature cards (2×2): "Project Planning — Phases, milestones and dependencies in one plan." · "Task Management — Owners, notices and escalation that run themselves." · "Milestone Tracking — Original, revised and actual dates side by side." · "Project Delivery — From blueprint to sign-off, nothing gets lost." Staggered entrance animations.
Right panel: theme toggle top-right; max-width 384 px column: logo (`/brand/wfx-flow-logo.png`, 32 px high) + "FLOW" caption linking to `/login`; `h1` title; optional subtitle; optional banner; content; optional footer; bottom line with a green dot "Secure access to your project workspace."

`Notice` component tones: info, warning, danger (role alert), success — soft background + matching border/text (§9 tokens).

#### 3.16.1 Login (`/login`)

Redirect: if already signed in → `/change-password` when `must_change_password`, else `safeReturn(returnTo)` or `homeFor(account_type)`. Reads query `returnTo` and `reason`.

| Element | Detail |
|---|---|
| Title / subtitle | "Welcome back" / "Sign in to continue to your WFX Flow workspace." |
| Banner (from `?reason=` or last endReason) | `idle` (warning) "You were signed out after a period of inactivity. Sign in to continue." · `session_expired`, `expired` (info) "Your session has ended. Please sign in again." · `revoked` "This session was signed out from another device." · `signed_out_elsewhere` "You signed out in another tab." · `reuse` (warning) "This sign-in was used twice and was ended for your safety. Please sign in again." · `inactive` (warning) "This account is not active. Contact your administrator." · `invalid` "Please sign in again." · `logout` "You have been signed out." · `reset` "Your password was changed. Sign in with the new one." |
| Email * | e-mail input, autofocus, autocomplete `username`, placeholder "you@company.com". Validated on blur and submit: empty → "Email is required"; invalid → "Enter a valid email". Sent lower-cased. |
| Password * | password input with show/hide eye button (aria "Show password"/"Hide password"); autocomplete `current-password`. Caps-Lock detection → warning line "Caps Lock is on". Empty on submit → "Enter your password." |
| Remember this device | checkbox, default off. When ticked, caption below the button: "Only tick this on a device you trust. You stay signed in for up to 7 days." |
| Link | "Forgot password?" → `/forgot-password` |
| Button | full-width gradient **Sign in** (label "Signing in…" while busy). |
| Errors | danger Notice with the server message (generic login message, 429 texts) or "Something went wrong. Try again."; the form shakes (400 ms). |
| Footer | "Trouble signing in? Ask your administrator, or use forgot password." (link). |

**MFA step** (same page, after a ticket is returned):

| Element | Detail |
|---|---|
| Title | "Check your authenticator" |
| Subtitle | "Enter the 6-digit code from your authenticator app." / in backup mode "Enter one of your backup codes. Each works once." |
| OTP input | 6 boxes (see 3.16.6); auto-submits on the 6th digit; **Verify** button disabled until 6 digits. |
| Backup mode | field "Backup code", placeholder `xxxxx-xxxxx`, monospace; Verify disabled until ≥ 8 characters (trimmed). |
| Links | "Use a backup code" ⇄ "Use my authenticator app"; "← Back" (clears ticket, error and password). |
| Error | danger Notice; the code is cleared; shake. |

#### 3.16.2 Forgot password (`/forgot-password`)

Title "Forgot your password?"; subtitle "Enter your email and we will send you a link to choose a new one."; field Email * (same validation); button **Send reset link**; footer "← Back to sign in". After success (always, unless network/origin error): success icon, success Notice "If there is an account for **<email>**, a reset link is on its way. It works once and expires in 30 minutes."; text "Nothing arrived? Check your spam folder, or ask your administrator for a reset link."; button **Use a different email** (back to the form).

#### 3.16.3 Reset password (`/reset-password?token=…`)

- While reading the token: title "Choose a new password" and an empty busy box.
- No token, or server answered 400: title "This link is not valid", subtitle "Reset links work once and expire after 30 minutes.", warning Notice "Ask for a new link and use it right away.", buttons **Get a new link** (`/forgot-password`) and **Back to sign in**.
- Form: title "Choose a new password", subtitle "Pick something only you would think of. A few unrelated words make a strong one."; **New password** * (autofocus), strength meter (3.16.5, no personal words available), **Type it again** * (error "The two passwords do not match." when non-empty and different); button **Change password** disabled until the strength checks pass and both match. Other errors in a danger Notice.
- Success: title "Password changed", check icon, "All your other sessions were signed out. Taking you to the sign-in page…", link "Sign in now"; auto-redirect after 2.5 s to `/login?reason=reset`.

#### 3.16.4 Change password (`/change-password`)

Not signed in → `/login?returnTo=%2Fchange-password`.

| | Forced (must_change_password) | Voluntary |
|---|---|---|
| Title | "Choose your own password" | "Change your password" |
| Subtitle | "Your account was created for you with a temporary password. Choose a new one to continue." | "Other devices signed in to your account will be signed out." |
| Banner | info "You cannot use WFX Flow until you do this." | – |
| First field label | "Temporary password" * | "Current password" * |

Then **New password** *, strength meter with the person's personal words, **Type the new password again** * (mismatch message as above). Button **Save password** disabled until current filled, strength ok, both match. On success: reload `me`, go to `homeFor`. Footer: "Sign out instead" (logout → `/login`).

#### 3.16.5 Password strength meter

- Client uses zxcvbn-ts (core + common + English dictionaries) loaded lazily the first time a password field is used; checks the first 72 chars with the personal words.
- Bar (6 px, rounded) fills `(score+1)/5`; colours: score 0–1 danger, 2 warning, 3–4 success; label right: "Too weak", "Weak", "Fair", "Good", "Strong" (danger/warning/success text).
- Checklist (ticks turn green with a check bubble): "At least 10 characters" · "Not built from your name or e-mail" (no personal word of length ≥ 4 inside) · "Not a common or easy-to-guess password" (length ≥ 10 and score ≥ 2). `ok` = all three. Personal words = e-mail, local part, domain labels, name words (same as server).

#### 3.16.6 OTP input

Six square inputs (48 px), digits only, `inputMode=numeric`, first has `autocomplete=one-time-code`; typing moves forward, Backspace on an empty box goes back and deletes the previous digit, ← / → move focus; paste or autofill of several digits fills all boxes; focus selects the box content; filled boxes have a brand border, invalid → danger border + shake; `onComplete` fires when 6 digits are present. aria: group "6-digit code", each "Digit n of 6".

---

### 3.17 Settings › Security (`/settings/security`)

Page title "Security"; description "Your password, two-step verification, the devices you are signed in on, and your sign-in history."; breadcrumbs Account › Security. Query `?enroll=1` auto-opens MFA setup when MFA is off.

For full-access people (`me.is_admin`, or account type admin) the page has tabs **My security** | **Admin**; others see only the "My security" cards.

#### 3.17.1 Password card

Title "Password"; description "Last sign-in <ago>." (ago: "just now" < 60 s, "<n> min ago" < 1 h, "<n> h ago" < 24 h, else formatted date) or "Choose a strong password you do not use anywhere else." Fields: Current password *, New password *, strength meter (with personal words), New password again * (mismatch message). Button **Change password** (disabled until current set, strength ok, match). Server error shown under Current password. Success toast "Password changed." or "Password changed. <n> other session(s) were signed out."; fields cleared.

#### 3.17.2 Two-step verification card

Header: shield icon + "Two-step verification", description "A code from your phone as well as your password, so a stolen password alone is not enough."; badge **On** (success) / **Off** (neutral). If `must_enroll`: warning box "Your organisation requires two-step verification for Admin accounts. Set it up to continue using WFX Flow."
- Off → button **Set up**.
- On → **New backup codes** (secondary, key icon), **Turn off** (ghost; disabled when `mfa.required`, with caption "Required for Admin accounts").

Setup dialog: title "Set up two-step verification", description "Use an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password." On open calls `/mfa/setup` ("Preparing…" while waiting; error box on failure, e.g. "Could not start the setup."). Shows QR (148 px, white background, black modules) of `otpauth_uri`; text "1. Scan the code with your app." / "Cannot scan? Type this key instead:" with the secret grouped in fours and a copy button (toast "Key copied"); "2. Enter the 6-digit code it shows" + OTP input (auto-submit) + **Turn on** button. Wrong code → error box with server text, code cleared.
After enabling, the same dialog switches to "Save your backup codes" (no close X, cannot be dismissed): text "Keep these somewhere safe. If you lose your phone, each code lets you in once. **They are shown only now.**"; 2-column monospace list of 8 codes; buttons **Copy** (toast "Codes copied") and **Download** (file `wfx-pmo-backup-codes.txt` containing "WFX Flow backup codes\nEach code works once.\n\n<codes one per line>"); checkbox "I have saved these codes"; **Done** enabled only when ticked → toast "Two-step verification is on.", reload me.

Password prompts (dialog with "Your password" * field, Cancel + confirm, confirm disabled while empty, server error under the field):
- Turn off: title "Turn off two-step verification?", description "Confirm with your password. Signing in will need only your password again.", button **Turn off** → toast info "Two-step verification is off."
- New codes: title "Make new backup codes?", description "The old codes stop working. Confirm with your password.", button **Make new codes** → dialog "Your new backup codes" with the backup-codes panel.

#### 3.17.3 Sessions card

Title "Where you are signed in", description "Sign out any device you do not recognise.", header button **Sign out everywhere** (secondary, log-out icon) → confirm dialog (destructive) "Sign out everywhere?" / "Every device, including this one, is signed out. You will need to sign in again." / **Sign out everywhere** → logoutAll.
List (loading "Loading…"; empty state "No other sessions"): each row = phone icon if device contains phone/tablet else laptop icon; device text (or "Unknown device"); badges "This device" (brand) and "Remembered"; sub-line "<ip or 'unknown address'> · active <ago> · signed in <date-time>"; button **Sign out** (current) / **Revoke** (others) → toast "That device was signed out." (error "Could not sign it out.").

#### 3.17.4 Sign-in history card

Title "Sign-in history"; description "Every sign-in and failed attempt on your account." + " <n> need a look." when flagged rows exist. Loads `/auth/login-history?size=50`; table paged 10 per page, max height 24 rem, empty "No sign-ins yet".

| Column | Content |
|---|---|
| When | date-time (sortable) |
| Result | success → badge "Signed in" (success); failure → red text by reason: `bad_credentials` "Wrong email or password", `locked` "Blocked: too many attempts", `mfa_failed` "Wrong authenticator code", `suspended` "Account suspended", `deactivated` "Account deactivated", `pending` "Account pending", other "Failed" |
| Device | device or "–" |
| Address | IP or "–" |
| Notice | `flag == locked` → danger badge "Locked after repeated failures"; `new_device` → warning badge "New device"; else "–" |

#### 3.17.5 Admin tab

1. **Admin controls** card ("Applies to every Admin account."): switch "Require two-step verification for Admin accounts" (disabled until loaded); caption "An Admin without it can only reach this page until they set it up. Default is off." Toggle saves immediately; success toast "Admins must now use two-step verification." / "Two-step verification is optional for Admins again."; failure reverts + error toast ("Could not save.").
2. **Effort and time logging** card (app-wide effort settings; API owned by §6/§7: `GET/PUT /settings/effort` `{hours_per_day, require_logging, log_back_days}`): fields "Hours in a man-day" * (number 1–24, step 0.5; error "Between 1 and 24 hours, in half-hours."), switch "Require everyone to log their time", "How many days back people can log time" * (integer 0–365, helper "0 means today only.", error "A whole number of days from 0 to 365."); **Save** enabled only when changed and valid; toast "Effort settings saved."; description "How effort is counted in man-days across every project. A project can use its own man-day length in Edit project."
3. **All sign-in activity** card ("Everyone, newest first. Failed attempts on unknown addresses are included."): filter input "Filter by email" (debounced 250 ms), checkboxes "Only flagged", "Only failures"; table = Email column + the five history columns; 10 per page; empty "Nothing matches". Calls `/auth/login-history/all?size=50&email=&only_flagged=&failures_only=`.

Note: the tab is shown to every full-access person, but its endpoints require account type `admin`; for full-access designations who are not admin accounts the switch stays disabled and the table empty (requests 403). Rebuild may keep or tighten this (show the tab only for `account_type == "admin"`).

---

### 3.18 Administration › Users (`/admin/users`)

Header: title "Users", subtitle "Admin, internal, customer and partner accounts. PM, APM and the like are designations; access comes from the permission set."; action **New user** (user-plus icon) when `can("users:write")`. Opening the page with `?new=customer&customer=<id>` (from Masters) opens New user pre-set to Customer user and that customer.

Segmented tabs: **People** | **Permission sets** (switching to People clears the person focus).

#### 3.18.1 People tab — table

Loads `GET /users?page=&size=20` (sorted by e-mail), `GET /users/roles`, product groups from `GET /products?size=200` (distinct upper-cased `category`, sorted; fallback `["ERP","PLM","PPC"]`), and customers `GET /customers?size=200` when `master:read`. Loading spinner; empty "No users."; error box. Min width 900 px, horizontal scroll. A newly created row is highlighted green for 4 s. Right-click on a row opens its action menu. Footer tip: "Tip: right-click a row, or use the ⋯ button, for Make admin, Activate, Suspend, Deactivate and the other tools." Pager 20 per page.

`editable(row) = can("users:write") AND row is not me AND (I am full access OR row.account_type != "admin")`.

| Column | Content / behaviour |
|---|---|
| User | Avatar with photo edit (editable or self: upload/remove via `/users/{id}/photo`), full name (bold), e-mail (small). |
| Account type | Badge: Admin (blue), Internal user (slate), Customer user (amber), Partner (green). Customer rows add "<customer name>" and " · Customer admin". Product-team members add badge "Product team" (blue). |
| Designation | If editable: dropdown "—" + the 21 designations, change → PATCH `{designation}` (empty → null). Else text or "—". |
| Permission set | If full access: grey text "Full access" + "" (admin) / " (product team)" / " (designation)". Else if editable: dropdown of sets **excluding `super_admin`** → PATCH `{role_code}`. Else set name. |
| Products (header tooltip "Product-wise: they see every task, and change only the tasks of these products") | Full access → "All products"; customer → "All"; else Product picker (3.18.4). |
| Status | Badge: Active (green), Suspended (amber), Deactivated (slate), **Draft** for PENDING (blue). Sub-line: "2-step on"/"2-step off" + " · must change password" + " · locked" (when `locked_until` in the future). |
| Choose customer and projects | Full access → "All customers and projects"; else ghost button **Choose** → access dialog (3.18.5). |
| ⋯ | Row action menu (3.18.2). |

Every PATCH: success toast where given, reload list; error in the page error box ("Update failed").

#### 3.18.2 Row action menu (header = person's name; separators collapse when empty)

| Item (icon) | Shown when | Action |
|---|---|---|
| Choose customer and projects (folder-key) | row is not account type admin | access dialog |
| Permissions (key) | `can("users.manage")` | switch to Permission sets tab focused on this person |
| Make admin (shield) | I am full access, row ≠ me, row not admin | confirm "Make <name> an Admin?" / "Admins have full access to every customer, project and setting." / **Make admin** → PATCH `{account_type:"admin"}` → toast "<name> is now an Admin." |
| Remove admin (shield-off) | I am full access, row ≠ me, row is admin | destructive confirm "Remove Admin from <name>?" / "They become an internal user and keep only what their permission set and project grants allow." / **Remove admin** → PATCH `{account_type:"internal"}` → "<name> is no longer an Admin." |
| Set / Unset customer admin (user-check / user-x) | customer row, editable | PATCH `{is_customer_admin: !current}` |
| — | | |
| Activate (play) | editable, status ≠ ACTIVE | PATCH `{status:"ACTIVE"}` → "<name> is active." |
| Suspend (pause) | editable, ACTIVE | destructive confirm "Suspend <name>?" / "They are signed out at once and cannot sign in until you activate them again." → `{status:"SUSPENDED"}` → "<name> is suspended." |
| Deactivate (ban, destructive) | editable, ACTIVE | destructive confirm "Deactivate <name>?" / "They are signed out and the account is switched off. You can activate it again later." → `{status:"DEACTIVATED"}` → "<name> is deactivated." |
| — | | |
| Copy password reset link (link) | I am full access, row ≠ me, not DEACTIVATED | POST reset-link, copy URL to clipboard, toast "Reset link for <name> copied. It works once and expires in 30 minutes. Send it to them privately." |
| Reset 2-step verification (smartphone) | I am full access, row ≠ me, row has MFA on | destructive confirm "Reset 2-step for <name>?" / "Use this when they have lost their phone. They are signed out and can set it up again." / **Reset 2-step** → toast "Two-step verification reset for <name>." |

If no items remain, no ⋯ button is rendered. (Draft people are approved in Masters › Drafts to review, §4; the Activate item would also activate a draft, but without the real-e-mail check — rebuild should hide Activate for PENDING rows or route it to the draft approval.)

#### 3.18.3 New user dialog

Title "New user"; description "Email is required for every account. The person sets their own password at first sign-in."; width ~576 px; 2-column grid; validation on blur.

| Field | Control | Validation / notes |
|---|---|---|
| Account type * | select: Admin (only offered to full-access actors), Internal user, Customer user, Partner | default Internal user (Customer user when prefilled) |
| Email * | e-mail | "Email is required" / "Enter a valid email" |
| Full name * | text | "Name is required", max 150 |
| Temporary password * (min 10) | password, autocomplete new-password | "At least 10 characters" (server also applies the policy) |
| WhatsApp number (optional) | tel, placeholder "+91…" | ≤ 40; server format rule |
| Designation | select "—" + 21 designations | |
| Permission set | select "From the designation" (empty) + sets except `super_admin` | hidden when account type is Admin |
| Customer * | select "Select…" + customers | only for Customer user; "Choose the customer this user belongs to" |
| Customer admin (sees every project of this customer) | checkbox | only for Customer user |
| Info line | Admin: amber "An Admin has full access to every customer, project and setting." · Partner: "A partner sees only the customers and projects you choose for them after creating the account." | |

Buttons: Cancel (ghost) and **Create user** ("Creating…"). Body sends empty optional values as undefined; `customer_id` only for customer; `is_customer_admin` false for non-customers. Success: close, toast "<name> was created. They choose a new password at first sign-in.", highlight row. Errors in the dialog error box ("Create failed").

#### 3.18.4 Product picker (per row)

Button showing "A, B" or "All products" (disabled/plain when not editable). Opens a floating panel (closes on outside click, Esc, scroll or resize) titled "Products <name> may change": one checkbox per product group; each change immediately PATCHes `{product_groups: sorted list}`; footnote "Sees every task; changes only these products' tasks. None ticked = all."

#### 3.18.5 Customer & project access dialog ("Access for <name>")

Intro: "Permission set: <set>. It decides what the user can do; these grants decide where. Without a grant a non-Admin sees no project. "View only" lets them open it but not change it."
Loads `/projects?size=200`, `/users/{id}/access`, `/customers?size=200`.
- **Customers (all their projects, including future ones)** — hidden for customer users: searchable multi-select (placeholder "Choose customers", search "Search customers"); below, a list of the chosen customers with a checkbox (untick removes) and an access-level select **Full** / **View only** (enabled only when chosen). Empty: "No customers."
- **Single projects**: multi-select "Choose projects" (labels "<code> <name>"), chosen list with checkbox, bold code, name, a hint "via customer" (tooltip "Open through the customer <name>") when the project is also covered by a chosen customer, and the level select.
- Footer: "<n> customer(s), <m> project(s)"; **Cancel** (or **Close** when read-only) and **Save access** ("Saving…") → `PUT project-access` then (non-customer users) `PUT customer-access`; errors inline. New selections default to Full. All controls disabled without `users:write`.

#### 3.18.6 Permission sets tab

Two-column layout (left 17 rem tree, right editor).

**Left tree**: search "Find a set or person" (matches set names, or person name/e-mail — then only matching people shown and the set auto-expanded). Each set row: expand chevron (disabled when no users), shield icon, name, "<n> user(s)", sub-line "<n> permissions" + " · all projects" (global) + " · built-in". Selected row brand-tinted. Children: people with name, e-mail (+ " · <status>" if not active) and a badge: "<n> override(s)" (warning) if they have rules, else account type (admin brand, internal neutral, customer warning, partner success). Empty search: "Nothing matches." Loading: 6 skeleton bars. With `users.manage`: **+ New permission set** → inline form: name input (≥ 2 chars to enable **Create**), "Start from" select ("Start empty (nothing allowed)" or "Copy of <set>"), Cancel. Success toast "<name> created." Switching selection with unsaved changes asks "You have unsaved changes. Switch and discard them?". Initial selection: the focused person (from the Users row menu) or the first set.

**Set editor** (right, when a set is selected): heading set name + "Built-in" badge; line "Permission set · <n> user(s) · <n> permissions · sees all projects. Open a person under it on the left to give them their own exceptions." Buttons: **Delete set** (custom sets, `users.manage`; confirm "Delete the permission set “<name>”?" / "Only a set nobody holds can be deleted. This cannot be undone."), **Discard** (when dirty), **Save changes** (`users.manage`, enabled when dirty) → toast "<name> saved. It applies to its <n> user(s) on their next request." Built-in note: "Built-in: you can change its permissions, not its name. Make a copy for a different version."
- **Simple view** (default): table Area × the 7 simple actions; "·" where an area has no cells for that action; tri-state checkbox (checked = all cells on, indeterminate = some); clicking sets all its cells on/off; per-row **All / None** link. A cell the editor does not hold is disabled when off (tooltip in the detailed view: "You cannot grant a permission you do not hold"); Admins can grant anything.
- **Detailed view** (link "Detailed permissions (module by module)" / "Back to the simple view"): table Module × 11 actions with a checkbox per existing cell, "·" otherwise, per-row All/None.
- Footnote: "Default is no access. Admin accounts, the product team and the full-access designations (COO, VP, AVP, AM, Dev and QA VP/AVP/AM, Management / Executive, Product specialist) always hold everything. Which projects a person sees also needs a customer or project grant (Users → Choose customer and projects)."

**Person permissions** (right, when a person is selected): loads `GET /access/users/{id}` (403 → warning box "Viewing one person's permissions needs the “Users and access: Manage” permission."). Heading name; line "<email> · inherits <set>" + " · <n> personal exception(s)". Legend: brand box "From <set>"; green box "Allowed for this person only"; red × box "Removed for this person only"; "Click a box to add or undo an exception." Detailed Module × action grid; each cell is a button: click cycles *no rule → (deny if the set has it, else allow) → no rule*; pending changes get a brand ring; **Discard**, **Save changes (n)**. Save sends `POST /access/users/{id}/apply` with `expected_version`, global `set`/`clear` ops (kind `approval` for `.approve`, `assign` for `.assign`, else `action`), reason "Permission sets: personal exceptions". `confirm_required` → browser confirm listing "• <warning>" then retry with `confirm_dangerous=true`; 409 → toast "Someone else changed this person's permissions. Reloaded the latest; please redo your changes." and reload. Success toast "Saved <n> change(s) for <name>. It applies on their next request." Admin persons: read-only, all ticked, note "Admins always hold every permission; personal exceptions do not apply to them." If the person has non-global/field/record rules: "This person also has <n> older exception(s) for a particular customer, project, field or record. They still apply and are not shown in this grid."

Angular notes: `UsersPageComponent` (tabs), `UserTableComponent`, `NewUserDialogComponent` (reactive form with conditional validators), `ProjectAccessDialogComponent`, `ProductPickerComponent` (CDK overlay), `PermissionSetsComponent` (tree), `SetEditorComponent`, `UserPermissionsComponent`; `AccessService` for `/access/*`, `UsersService` for `/users/*`.

---

### 3.19 Share for viewing dialog (project header, §5)

Button **Share** (share icon). Dialog "Share for viewing" — "The people you add here can open this project and see everything on it, but cannot change anything." Select "Choose a person…" (people from `GET /my/adhoc/people`, excluding anyone already listed; label "<name> · <designation>") + **Share** (eye icon) → POST viewers, toast "Shared for viewing.". List (max 18 rem, scroll): name · designation, pill "View only" (grey) or "Works on it" (green); view rows have an × "Stop sharing with <name>" → DELETE, toast "No longer shared.". Empty: "Nobody has been given this project yet." Shown to people holding `projects.share`.

---

### 3.20 Audit log (`/admin/audit`, `audit:read`)

Header "Audit Log" / "Every create, update, delete and login event". Filter input "Filter by entity type (e.g. customer)" (exact match, resets to page 1). Table (25 per page, newest first): **When** (date-time), **User** (e-mail or "—"), **Action**, **Entity** (entity type), **Change** ("view" disclosure showing pretty JSON `{before, after}`, max width ~36 rem). Empty "No audit events."; error box; pager.

### 3.21 Project chats (`/admin/chats`, account type admin)

Page "Project chats" — "Every project's team chat. Read-only here: the team writes in each project's Chat tab. Removed messages are shown, marked as removed." Empty: "No chats yet" / "When people on a project start talking in its Chat tab, the conversation appears here." Error state with retry; skeleton while loading.
Left (20 rem): search "Search every chat" (≥ 2 chars, debounced 300 ms → `/chats/search`); list of project cards (selected: primary border + lavender background): code (bold) + last time (short date-time), name, "<last author>: <preview>", "<n> message(s) · <n> person/people". First project auto-selected.
Right: either search results "<n> match(es) for “q”" (each: project code link to `/projects/<id>?tab=Chat` · author · time · " · removed", body with highlighted mentions) or the thread: icon + "<code> · <name>", link "Open the project chat"; messages with initials avatar, author, time, red pill "removed" and strike-through for removed messages; "Showing the latest <n> messages." when more exist.

### 3.22 Customer portal (`/portal`)

Landing page for customer accounts. Title "Welcome, <customer name>" (or "Customer portal"), description "Your projects with WFX. A fuller view for customers is coming soon.", breadcrumb Portal. Loads `/projects?size=50` (already limited to the customer's accessible projects). Loading "Loading…"; empty card "No projects yet" / "When WFX shares a project with you it appears here."; else a responsive grid (1/2/3 columns) of clickable cards: title = project code, description = name, body "<status> · <current stage>" → `/projects/<id>`.

What customers can and cannot do overall: only `projects:read` + view cells of their set; never internal comments/attachments/activity (`comments.view` absent: the discussion panel is not rendered), never internal-only routes (registers, automation, effort), internal-only fields hidden, never another customer's project, no Masters/Admin/Import pages.

---

### 3.23 Shared "manage" components (`components/manage`) and their permission rules

| Component | Behaviour |
|---|---|
| **ConfirmDialog** (`title, body, confirmLabel, danger, reasonLabel?, minReason=3, initial`) | Modal (Esc / backdrop cancel). Optional reason input "<reasonLabel> *" (confirm disabled until ≥ `minReason` trimmed chars; Enter confirms). Buttons Cancel / confirm ("Working…"); danger variant for destructive. Errors shown inside. |
| **LifecycleBar** (record footer) | Hidden without `projects:write`. Active: **Archive**, **Duplicate**, **Delete** (danger → confirm "Move to the trash?" / "It disappears from lists, the plan and every dashboard. Links and history are kept, and it can be restored from the project's Archive tab or the Trash list." / **Move to trash**). Not active: **Restore**; archived: **Move to trash**; deleted + `projects:create`: **Delete permanently** (confirm "Delete permanently?" / "This removes the record, its links and its revision history for good. It cannot be undone. The audit log keeps a copy of what was deleted."; POST `purge {confirm:true}`). Badge "in the trash" (red) / "archived" (amber). Endpoints `POST /projects/{id}/lifecycle/{type}/{rid}/{archive|duplicate|delete|restore|purge}` (`projects:write`). |
| **Discussion** (comments + attachments + activity on a record) | Rendered only with `comments:read`. Tabs "Comments (<n>)" / "Activity". Follow toggle on work items ("✓ Following" / "Follow" + count; tooltip "Following: …" or "Nobody is following yet"). Comment input (`comments:write`, not read-only) placeholder "Add a comment. Type @ to tag someone", max 4000; @-mention picker (people of the project team, up to 6 matches) — tagged people are sent as `mentions`. Comment rows: author e-mail · date time, "remove" for own comments or with `projects:write`. Empty: "No comments yet." Activity timeline: who, summary, ago, optional text, field changes "label: from → to"; empty "Nothing has happened here yet." Attachments list ("Attachments (<n>)"): file name (download), size · uploader · date · note; ✕ remove for own or `projects:write`; empty "No files attached."; upload file input + "Note (optional)" (≤300) — "Uploading…"; caption "Documents, spreadsheets, decks, images, text and zip files up to 25 MB." |
| **ActionSteps** (action items) | Status badge (resolved green, escalated red, in_progress amber, else slate), escalation level/target, resolution note, latest action. With `projects:write`: Escalate / Resolve (when not resolved), Reopen (resolved) → ConfirmDialog with required reason ("Why is it being escalated?" + optional "Escalate to", "What resolved it?", "Why is it being reopened?"). |
| **ArchiveTab** (project workspace tab) | Explains: "Archived records are hidden from lists and dashboards but kept. Records in the trash can be restored for 30 days after they were deleted; after that they are removed for good (someone with permission can also delete them earlier)." Groups by type (labels: Plan tasks and milestones, Pending items, Sign-off dates, Delivery items, Requirements (BRD), Helpdesk & operations, Gaps & specifications, Open discussions, Out of scope, Actions) with "(n)"; each row badge "trash"/"archived", title, date, and for trash "removed for good on <deleted + 30 days>"; **Restore** (`projects:write`), **Delete permanently** (`projects:create`, confirm "“<title>” will be removed with its links and revision history. This cannot be undone. The audit log keeps a copy."). Empty "Nothing is archived or in the trash." |

---

### 3.24 Angular implementation checklist for this section

1. `AuthService` (signals or BehaviorSubject) holding `me`, `loading`, `offline`, `gate`, `endReason`; methods exactly as 3.15.2; BroadcastChannel sync.
2. Interceptors: credentials+CSRF, background header, 401 refresh-once (shared), 403 gate events, error normalisation.
3. Guards: `authGuard` (redirect to login with reason/returnTo), `gateGuard` (change-password / MFA enrolment), `routeAccessGuard` (table 3.15.3), `accountTypeGuard`.
4. `SessionTimeoutComponent` (3.15.4) mounted in the shell.
5. Auth pages (standalone components, reactive forms): Login (+ MFA step), Forgot, Reset, Change password; shared `AuthShellComponent`, `NoticeComponent`, `OtpInputComponent` (ControlValueAccessor), `PasswordStrengthComponent` (lazy-load zxcvbn-ts).
6. Security settings page with the five cards and the Admin tab.
7. Users admin (3.18) and Permission sets (3.18.6); Audit log; Project chats; Portal; Share dialog; manage components.
8. Use `me.permissions` for UI decisions only; never rely on it for security — the backend contract above is authoritative.

### 3.25 Known quirks to keep or fix deliberately

- `users.locked_until` is written but the lock decision is computed from `login_history` (by e-mail, so unknown addresses lock too). The Users table's " · locked" hint reads `locked_until`.
- Account-type checks (`require_account_type("admin")`) are narrower than "full access": full-access designations/product-team members see the Security › Admin tab and "Project chats" nav item (nav uses `audit:read`) but the endpoints refuse them.
- `GET /users/{id}/photo` requires only a signed-in user.
- Activating a PENDING (draft) user from the Users row menu bypasses the real-e-mail check that Masters › Drafts enforces.
- Field rules are enforced on work items and pending items; project/customer fields are listed as enforced in the catalogue but only partially wired; BRD not enforced.
