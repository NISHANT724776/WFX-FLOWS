# WFX Flow (WFX PMO): full project context, from zero to now

**Last updated: 21 Dec 2026.** This file replaces `docs/PROJECT_HANDOFF.md` (23 Nov) and `docs/CHAT-HISTORY.md` as the starting point. Those two older files are kept for history.

Give this file to any new assistant, developer or Claude account. With it, they should be able to understand the product, run it, know what was decided and why, and carry on. No passwords, keys or connection strings are in this file.

---

## Contents
1. [What the product is](#1-what-the-product-is)
2. [Where everything is](#2-where-everything-is)
3. [How to run it](#3-how-to-run-it)
4. [Deployment and repositories](#4-deployment-and-repositories)
5. [Build history, phase by phase](#5-build-history-phase-by-phase)
6. [Decisions the owner made (keep honouring them)](#6-decisions-the-owner-made-keep-honouring-them)
7. [How the owner likes to work](#7-how-the-owner-likes-to-work)
8. [Current state (21 Dec 2026)](#8-current-state-21-dec-2026)
9. [Open work, in priority order](#9-open-work-in-priority-order)
10. [Known defects](#10-known-defects)
11. [Gotchas for the next developer](#11-gotchas-for-the-next-developer)
12. [Document index](#12-document-index)
13. [How to start a new session](#13-how-to-start-a-new-session)

---

## 1. What the product is

**WFX Flow** (first called **WFX PMO**; renamed on 4 Dec 2026) is a project management and delivery-governance web app. WFX (World Fashion Exchange) uses it to run ERP/PLM implementations for fashion and apparel customers such as **Tegra** and **Shahi**.

- **A customer** has projects. Each project implements WFX **products** (ERP, PLM, Finance, MES… these are real WFX products, not apparel items) at one or more **locations**.
- **A project** has:
  - **a plan:** phases (milestones) → tasks → detail lines, with Planned / Revised / Actual dates. The original dates are never lost.
  - **trackers:** dev plan, specs/gaps, reports and prints, integrations.
  - **pending items:** with the customer, or with WFX.
  - **UAT:** cycles, a test runner, sign-off.
  - **Delivery records**, **RACI**, **chat**, an **activity log**, **files**, **versions** and an **archive**.
  - **A hierarchy:** an org-chart canvas for the WFX side and the customer side.
- **Across projects:** Home ("Needs you"), portfolio dashboards and KPIs, health (**On track / At risk / Off track**), a portfolio Gantt, workload, effort in man-days, management KPIs, status reports, PowerPoint/Excel/PDF exports, My work, timesheets, notifications, escalation.
- **Masters:** customers, products (with colours/sizes/variants), locations, countries, departments, calendars and holidays, milestone templates, flex fields, status words, Drafts.
- **Imports:** Excel for everything. That means a one-file setup workbook, Tegra tracker upload, master import/export, and Excel Intelligence (Smart Import).
- **Support module and Customer Hub:** customer-bound support teams, allocation from the allocation sheet, support tasks, each customer's hierarchy.
- **Access:**
  - Account types: Admin / Internal / Customer / Partner.
  - Five permission sets, with full access granted by designation (COO, VP, AVP, Product manager, Product owner…).
  - Product-wise rights, project sharing for viewing.
  - MFA, sessions, and an audit log.

**The ten business requirements** (the original acceptance lens):
1. Plan customer- and product-wise.
2. Tegra/Shahi-style tracker.
3. Pending with customer.
4. Pending with WFX.
5. UAT tracker.
6. Reports, prints and integrations tracker.
7. Delay dashboard.
8. This-week/next-week dashboard.
9. Original and revised dates kept.
10. Excel import and export for everything.

**Key word definitions:** see `lib/metric-defs.ts` and §0.3 of the Angular spec.
- **Overdue plan tasks:** the finish date has passed.
- **Late plan tasks:** the start or finish date has passed.
- **Late items:** late items from all sources. This number drives health.

---

## 2. Where everything is

Project folder: `D:\Project Management Tool`

| Path | What |
|---|---|
| `backend/` | FastAPI + SQLAlchemy 2 (sync) + Alembic, Python 3.12+ (the venv runs 3.14). `app/api` holds the routers, about 55 files registered in `router.py`; `app/models` the tables (about 100); `app/core` cross-cutting code (auth, permissions, workdays, escalation, scheduler, mail, storage); `app/modules` the larger engines (dashboards, excel_intel, planning, governance, master_import, setup_workbook, project_workbook, delivery). `alembic/versions` holds migrations 0001–0063. `tests/` has 446 pytest tests. `dev.db` is the local SQLite database. |
| `frontend/` | Next.js 16 (App Router) + React 19 + Tailwind 4. `src/app` holds the routes, `src/components` the feature components, `src/lib` the shared logic (api, auth, dates, status-colors, metric-defs, plan, planning…), and `src/styles/tokens.css` the design tokens (light and dark). Charts are hand-built SVG/CSS; there is no chart library. |
| `docs/` | Specs, changelogs, reports, user guides (see §12) |
| `render.yaml`, `docker-compose.yml` | Hosting config (§4) |
| Root `.xlsx` / `.pptx` | Real Tegra source files used to design the imports and the status report. Customer data: keep the repo **private**. |
| `scratch_*.txt` | Test-run logs. Scratch; never commit. |
| `backend/dev.db.before-*.bak` | Database backups taken before risky data operations. Never commit. |

**The complete technical specification** of every screen, field, dropdown, colour, permission, table and endpoint is in **[docs/ANGULAR_REBUILD_SPEC.md](ANGULAR_REBUILD_SPEC.md)**: 11,238 lines, sections 0–10, with per-section sources in `docs/angular-spec/`. Use it as the reference for how anything works today, whether you rebuild in Angular or keep developing the current code.

---

## 3. How to run it

**Backend** (PowerShell, from the project folder):
```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy ..\.env.example .env        # then fill in the values (see below)
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```
API docs: http://localhost:8000/docs. Health check: `/health`.

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:3000. The frontend proxies `/api` to the backend.

**Environment variables** (names only; the values are in `backend/.env` locally and in the hosting dashboards): `ENVIRONMENT`, `DATABASE_URL` (local example: `sqlite:///D:/Project Management Tool/backend/dev.db`, always an absolute path), `SECRET_KEY`, `ACCESS_TOKEN_MINUTES`, `CORS_ORIGINS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 10 characters; no admin is created if it is empty), `NEXT_PUBLIC_API_URL` / `API_PROXY_URL` (frontend), and the `POSTGRES_*` variables for Docker. The full list with defaults is in spec §1.

**Sign in** with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`. The owner signs in themselves; an assistant must not type real credentials.

**Claude preview servers:** `.claude/launch.json` has a `backend` entry (uvicorn with `--reload`) and a frontend entry on port 3000. Start them with the preview tool, not from a shell.

**Checks:**
| What | Command | Notes |
|---|---|---|
| Backend tests | `cd backend; .venv\Scripts\python -m pytest -q -p no:warnings` | The full suite takes about **2 hours** (446 passed on 11 Dec). Use `-k <name>` while developing. `--timeout` is not installed. |
| Type check | `cd frontend; npx tsc --noEmit -p .` | |
| Lint | `npx eslint <paths>` | |
| Build | `npm run build` | |
| End-to-end | `npm run e2e` | Playwright, 19 scenarios |
| Contrast | `npm run contrast` | |

**Demo data:** `python -m app.seed_demo phase7` (development only).

---

## 4. Deployment and repositories

- **Hosting (free tier):**
  - **Database:** Neon PostgreSQL.
  - **API:** a Render Docker web service (Singapore region, next to Neon). It sleeps after about 15 minutes idle, and its Dockerfile runs `alembic upgrade head` on start.
  - **Frontend:** Vercel. The `CORS_ORIGINS` on Render must equal the Vercel URL. Vercel needs `API_PROXY_URL`, not `NEXT_PUBLIC_API_URL`.
- **Live URLs (as of Nov):** https://wfx-pmo.vercel.app (API https://wfx-pmo-api.onrender.com). A push to GitHub redeploys both, and migrations run automatically.
- **Copying the local database to Neon:** there is a one-off script for this (commit cc53959). It checks first, empties the target, then copies in link order, all in one transaction.
- **GitHub:**
  - The configured remote `origin` is **https://github.com/NISHANT724776/WFX-PMO.git**. The owner also wants to use **https://github.com/NISHANT724776/WFX-Flow.git**; switching `origin` was not done (§8).
  - The working branch was `feature/pmo-platform-build`. On 11 Dec the owner ran `git branch -M main`, so the local branch is now **`main`**.
- **Who pushes:** the owner pushes. Assistants commit only when asked and never push.

---

## 5. Build history, phase by phase

Dates are 2026. The git history starts on 22 Nov (107 commits). Work before that was done in earlier sessions and committed in the "Initial commit".

### Before git (Oct – 22 Nov): the original platform
- **Core:** plan, trackers, pending, UAT, deliverables, dashboards, PPTX/Excel exports, Smart Import (Excel Intelligence, with the **Teggra template v1** frozen from `Tegra_Consolidated_ProjectPlan_V4.xlsx`), RBAC, audit, lifecycle soft delete/archive.
- **UI and hosting:** a UI/UX redesign with an animation layer, the `/guide` page, an editable Gantt, free deployment, and the Word user guide.
- **Enhancement round 1** (F1–F15 from a reference app, `docs/enhancement-proposals.md`):
  - Master Import with undo.
  - A data-quality panel.
  - The Home dashboard, with health and reasons, a risk radar, delay-days by party, an alerts bell and Present mode.
- **Round 2** (`docs/requirements-round2-analysis.md`): stage tracking, grace days (task → phase → project), RACI (the owner says "Racimetrix"), customer-product links ("warn, don't block"), master export round-trip, one-file setup.

### Platform rebuild phases (late Nov; see `docs/CHAT-HISTORY.md` and the changelogs)
The owner set a fixed rhythm for every phase:
1. Audit first, changing nothing.
2. Wait for approval.
3. Build.
4. Deliver a changelog with test results.
5. Stop.

| Phase | What | Changelog |
|---|---|---|
| 1 | Design system: tokens, light/dark/system theme, about 40 components, app shell, command palette, shortcuts, `/design-system`, contrast check | `CHANGELOG-design-system.md` |
| 2 | Auth: account types, argon2id, a 15-minute access cookie plus a rotating refresh cookie, CSRF and origin checks, lockout, idle and absolute timeouts, sessions, MFA with backup codes, forced password change, reset links | `CHANGELOG-auth.md` |
| 5 | Access UI: allow/deny rules on top of permission sets, field and record rules, staged changes, a view-as preview | `CHANGELOG-access.md` |
| 6 | Masters: customer/product/location with mappings, product colours/sizes/variants, version conflicts, in-use blocks | `CHANGELOG-masters.md`, `CHANGELOG-masters-mapping.md` |
| 7 | Calendars (weekly offs, holidays, CSV import, year heatmap), working-day utility (Python and TypeScript twins), rewritten project create/edit with a schedule preview | `CHANGELOG-projects-calendars.md`, `CHANGELOG-templates-calendar.md` |
| — | Plan grid, task details, hierarchy/teams, escalation | `CHANGELOG-plan-grid.md`, `CHANGELOG-task-details.md`, `CHANGELOG-hierarchy.md`, `CHANGELOG-escalation.md`, `CHANGELOG-teams-project-screen.md` |

### 22 Nov – 4 Dec: feature build-out (commits 7bb7f4e → f9fc7b2)
- **Plan:**
  - The plan grid and task details (free-form detail grids, done ticks, remarks and attachments on close).
  - Project-specific task columns.
  - Status roll-up, and a dependency check before a task can be marked done.
  - Date-change approvals and automation rules (with "who and why").
  - Weekly mail and delay notices.
- **Team and hierarchy:**
  - The three-person flow (Responsible / Accountable / Notification).
  - The org-chart hierarchy with escalation up the tree.
  - Later, the project tree drives access, assignment, escalation and management.
- **Collaboration and access:**
  - Project chat with @ tags, an admin chat view, and the project log.
  - Permission passes, and the designation ladder (COO … Associate Business analyst) mapped to permission sets.
- **Setup and import:**
  - A full **setup workbook**: one Excel file builds masters, people, team, calendar, project, plan, details and register.
  - Tegra tracker upload converted on the way in.
  - Smart matching to existing masters, with Drafts to review.
  - Review before import.
  - Project import (add on or overwrite) with versions.
- **Dashboards:** every tile drills through; the views are Projects, Gantt and Workload; overdue by user/project/product/customer; this week, next week and this month KPIs. KPIs tab: management KPIs, PM evaluation, weekly customer update log, management review.
- **My work:**
  - My tasks: Individual and Project tabs, ad-hoc tasks, Quick add.
  - Effort in man-days: estimates, time logging, effort KPIs.
- **Delivery:**
  - UAT to standard: cycles, runner, defects, sign-off, carry-over.
  - The pending grid with inline and bulk actions.
  - The Reports & integrations Gantt and exports.
- **Look and name:**
  - Palette iterations ended on a cool slate theme.
  - Base font size went 14px → 13px (now `html` is 87.5%).
  - Renamed to **WFX Flow** with a new logo.
- **Deployment:** Render moved to Singapore; the Neon copy script was added.
- **Documents:** the BRD/FRD/SRS Word file (`docs/WFX_Flow_BRD_FRD_SRS.docx`) and the user manual (`docs/WFX_Flow_User_Manual.docx`).

### 9 – 10 Dec: sign-in, canvas, access, support
- A remembered device stays signed in for 7 days.
- The project hierarchy became an **interactive canvas** saved on the server, with versions and recovery.
- **Access made simple:** five permission sets, full access by designation, product-wise rights.
- The **Support module and Customer Hub** were built (design decisions in §6).
- Hierarchies got **Customer** and **WFX** tabs. The Customer Hub builds each customer's hierarchy, with a user-wise table and column filters.

### 10 – 11 Dec: data, audit, UI consistency (this session; commit 86c82be)
- **Data and project features:**
  - **Allocation sheet loaded:** 99 customers, draft users, WFX hierarchy.
  - **Delete project** (type the code to confirm).
  - **Customer Hub pop-ups.**
  - **Status report redesign.**
  - **Photos and project copy** (migration 0063).
- **Design reviews:**
  - **UI/UX audit:** scored 5.5/10 (`docs/ui-ux-audit.html`).
  - **First round of fixes:** Inter font; a Home "Needs you" panel; a More menu on the project page; a branded 404; a "server unreachable" screen; one Overdue tile; Late-item wording.
  - **Re-score:** 6.8/10.
  - **Inconsistency report** (`docs/ui-inconsistency-report.html`): 16 sections, a 24-point checklist for 10/10, and an 8-step fix order.
- **Fix steps 1–3 done:**
  1. The project **Overview and Dashboard tabs merged.** There are five tiles side by side (Late plan tasks, Overdue plan tasks, Late items (all sources), Due in 14 days, Waiting approval), with a **week-on-week trend** (`/summary?trend=true`).
  2. **One date module** (`lib/dates.ts`, "10 Dec 2026") used in about 40 places. All date inputs show that format. The Projects list shows real dates or "Dates not set".
  3. **One status colour map** (`lib/status-colors.ts`); in-progress is blue everywhere. Health reads **On track / At risk / Off track** everywhere, and project status shows as words.
- **Checks:** type check and lint clean; **446 backend tests passed**.

### 21 Dec: Angular rebuild specification
The tech team plans to rewrite the app in Angular. **`docs/ANGULAR_REBUILD_SPEC.md`** was produced from the code (10 sections plus a defects/decisions list), and coverage was checked: all tables, routes and the 264 endpoint paths are in it.

---

## 6. Decisions the owner made (keep honouring them)

**Product and UX**
- **No new sidebar items** without the owner's approval. New screens go inside existing pages or project tabs.
- Plain English everywhere; no codes on screen (status words, not `ON_HOLD`).
- One date format, **"10 Dec 2026"**. One set of health words: On track / At risk / Off track. One set of task states: Not started / In progress / Done / Overdue / Blocked.
- Products are real WFX products (ERP, PLM, Finance, MES), never apparel demo items.
- Customer-product rule: **warn first, block later.**
- "Approaching delay" means open and past due but inside grace, or due within 3 days.
- The Teggra layout is frozen from the V4 file. "-" means no actual date.
- The Views master was removed (3 Dec). Plan columns are managed in the plan's Columns panel by Admin, PMO, PM and APM.
- Each project has its own steady colour, used on its card, top bar and active tab.

**Access**
- Full access by designation: COO, VP, AVP, Product manager, Product owner (and others listed in spec §3).
- AM works on assigned projects and sees the rest read-only.
- PM works on assigned projects and can share them for viewing.
- Consultants and BAs edit only the detailed view and their own tasks.
- An Admin can override the permission set per person.
- A project the user cannot see returns 404, not 403.

**Support module** (Dec):
- Customer → support teams (grouped by function) → people. **No Dev or QA functions for now.** Use industry-standard support functions.
- Work is team-based. A dedicated person is optional, comes from a team, and one person can be dedicated to several customers.
- The workload view is per user per customer, grouped by function, showing **task counts and effort separately**. Never combine them into one figure.
- The owner will explain support tasks in more detail later.

**Data safety**
- Back up `dev.db` before any bulk data operation (`dev.db.before-<what>.bak`).
- Permanent deletions need explicit confirmation.

---

## 7. How the owner likes to work

**Process**
- **Audit first, then recommend, then wait for approval** before changing existing behaviour. Big phases end with a changelog and test results.
- Wants to **see things working in the browser** (localhost:3000), and expects proof rather than "should work".

**Communication and look**
- Plain-English explanations, short and direct.
- A modern, calm UI with smooth animation, and free hosting.

**Git**
- **Commit only when asked.** The owner pushes.
- Never stage `dev.db`, `*.bak` or `scratch_*`. Leave `docs/` reports uncommitted unless asked.
- Commit messages end with the co-author line the assistant tool provides.

**Secrets and privacy**
- **Never** read, repeat or store passwords or keys:
  - don't open `backend/.env` for `ADMIN_PASSWORD`, `.env.live.txt.txt` or `.env.neon.txt`;
  - don't repeat demo passwords;
  - don't type real credentials into the app; the owner signs in.
- The owner's e-mail address is private.

---

## 8. Current state (21 Dec 2026)

- **Branch:** `main`, which is the old `feature/pmo-platform-build`, renamed.
- **Latest commit:** `86c82be`, UI consistency (11 Dec). **It is not pushed:** `origin/main` is still at `351933f`.
- **Remote:** `origin` points to **WFX-PMO**. The owner tried to add WFX-Flow but `origin` already existed. To switch:
  ```powershell
  git remote rename origin pmo
  ```
  ```powershell
  git remote add origin https://github.com/NISHANT724776/WFX-Flow.git
  ```
  ```powershell
  git push -u origin main
  ```
  Duplicate `branch.main.*` config entries were cleaned up.
- **Uncommitted (docs only):** `docs/ANGULAR_REBUILD_SPEC.md`, `docs/angular-spec/`, this file, the UI audit and inconsistency HTML reports, the support design HTML pages, and older Word guides. The app code is all committed.
- **Not verified in the browser:** the 11 Dec steps 1–3 (merged Overview, dates, colours). The preview session had signed out. Type check, lint and the full backend suite passed.
- **UI score:** last measured at 6.8/10 before steps 1–3.

---

## 9. Open work, in priority order

1. **Push and decide the repository:** WFX-PMO or WFX-Flow (§8).
2. **Browser-check steps 1–3:** the merged Overview, dates, date inputs and colours.
3. **Fix the live bugs** found while writing the spec (§10): bulk "Finish by", the customer-products dialog, and the Departments dialog wiping data.
4. **Finish the 10/10 UI plan** (steps 4–8 in `docs/ui-inconsistency-report.html`):
   - **4.** A shared ProjectCard, the Users side panel, six project tabs, and hierarchy renames.
   - **5.** Sweep the type scale and colour tokens: 247 pixel font sizes, 603 raw palette classes, 196 hex values.
   - **6.** One Button component, a confirm dialog in place of 25 `window.confirm` calls, comboboxes in place of 58 native selects, and states.
   - **7.** One Customers area and its routes.
   - **8.** Responsive, accessibility, speed and lint.
   - Also: the week-on-week trend on Home and the portfolio (only the project Overview has it).
5. **Settle the open decisions** in spec §10.2. For example:
   - support workload and roles screens;
   - escalation of late support tasks;
   - the project setup-check screen (the API exists, there is no UI);
   - user deletion.
6. **Angular rewrite:** if the tech team goes ahead, it works from `docs/ANGULAR_REBUILD_SPEC.md` (build order in §0.5).
7. **Older open items:**
   - the Word user guide is out of date;
   - a general Export centre;
   - remaining F-features not built: weekly WBS, management reports hub, board view, customer-safe view polish, insights end screen.

---

## 10. Known defects

The full list of 18 defects and 12 open decisions is in **spec §10**. The ones that affect users today:
- Bulk "Finish by" in the plan always fails (422).
- The customer-products dialog on `/master/customers` calls `PUT /customers/{id}/products`, which does not exist.
- Saving the customer Departments dialog wipes `report_priority` and `notes`.
- Users with full-access designations (not the Admin account type) see Admin-only screens and then get refused.
- Grace is counted three different ways (calendar days, project grace only, working days).
- Health footers in reports say "green ≤ 10%, amber ≤ 25%", but any late item makes a project amber.

---

## 11. Gotchas for the next developer

**Running and servers**
- **The backend preview runs with `--reload`.** If it ever runs without it, restart after backend edits. When the backend restarts, the browser session may be signed out; the owner signs in again.
- **Next.js 16 is not the Next.js most people know.** Read `frontend/AGENTS.md` and `node_modules/next/dist/docs/` before using unfamiliar APIs. Pages are server `page.tsx` files wrapping client `client.tsx` components.
- **Windows:** use PowerShell or Git Bash. Python scripts that print emoji fail on cp1252, so write the file instead of printing. Long scripts go in a scratch file passed as an argument, not inline heredocs with mixed quotes. To clear a stuck port 8000, use `Get-NetTCPConnection` / `Stop-Process`.

**Testing**
- **The full test suite takes about 2 hours.** Run single files or `-k` while developing.
- Helpers: `tests/test_insights.py::_project` builds a project with a plan; `tests/test_master_import.py::book` builds workbooks.

**Data rules**
- **SQLite vs PostgreSQL:** some migrations have two SQL variants, so test Postgres-specific SQL against Postgres. Calendar dates (YYYY-MM-DD) are handled as UTC so they never shift by a day.
- **Delays by party** match the Responsible Party text against the customer **name or code**; "Customer" alone is not a customer.
- **The Master Import classifier skips** the sheets named Project, Detailed Project Plan-A and Customer products. Keep that list in step with the project workbook.
- **Metric words:** `counts.late` in `/summary` includes start-delayed tasks; `counts.overdue` is finish-passed only; `late_items` covers all sources and drives health.

**Code and screen quirks**
- **Unused code paths:** `api/views.py` is imported but not mounted, and the legacy org components (ProjectTree, ProjectOrgBuilder…) are not used. Don't build on them.
- **Screenshots in the preview browser can lag:** scroll down and up before taking one.

---

## 12. Document index (`docs/`)

| File | What |
|---|---|
| `PROJECT_CONTEXT.md` | **This file:** start here |
| `ANGULAR_REBUILD_SPEC.md` (+ `angular-spec/`) | Complete technical spec of today's app (every field, colour, endpoint, table) |
| `PROJECT_HANDOFF.md`, `CHAT-HISTORY.md` | Older hand-overs (23 Nov, late Nov) |
| `CHANGELOG-*.md` (12 files) | Per-phase change notes and decisions |
| `architecture.md`, `data-dictionary.md`, `database-erd.md` | Earlier architecture and data docs (the spec supersedes them) |
| `planning.md`, `dashboards.md`, `delivery.md`, `trackers.md`, `excel-intelligence.md`, `master-import.md`, `source-mapping.md` | Feature design notes |
| `enhancement-proposals.md`, `requirements-round2-analysis.md`, `implementation-roadmap.md`, `phase-plan-v3.md`, `workflow-and-structure-plan.md`, `interactive-dashboard-plan.md` | Plans and requirement analyses |
| `ui-ux-audit.html`, `ui-inconsistency-report.html`, `design-system-audit.md`, `ui-redesign.md`, `ui-regression-report.md` | UI reviews and the 10/10 plan |
| `support-approaches.html`, `support-views.html` | Support-module design options |
| `POSTGRESQL.md`, `deploy-free.md` | Database and hosting notes |
| `WFX_Flow_BRD_FRD_SRS.docx`, `WFX_Flow_User_Manual.docx`, `WFX_PMO_User_Guide*.docx`, `WFX-PMO-UI-redesign-before-after.pptx` | Business documents |
| `sample-data/`, `test-data/`, `WFX_Tegra_Setup_Workbook.xlsx` | Sample and test workbooks for imports |

---

## 13. How to start a new session

Paste this as the first message to a new assistant:

> The project is WFX Flow in `D:\Project Management Tool`. Read `docs/PROJECT_CONTEXT.md` first, then the parts of `docs/ANGULAR_REBUILD_SPEC.md` you need. Run `git status` and `git log --oneline -5`. Follow the working rules in section 7: audit first and ask before changing existing behaviour, no new sidebar items without approval, never read or repeat passwords, commit only when I ask, and I push. Then continue with section 9.
