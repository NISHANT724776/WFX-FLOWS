## 7. Home, dashboards, KPIs, reports, exports, My work, notifications, escalation

**What this section covers**

- 7.1 Landing pages: the redirect at `/`, Home with and without `projects:read`
- 7.2 The single **project health rule**, the "radar" signals and the project insight payload (`modules/dashboards/insight.py`)
- 7.3 Metric formulas used by every tile, chart and report (`modules/dashboards/metrics.py`, `trackers.py`)
- 7.4 Insights, dashboard, drill-down and export endpoints
- 7.5 The Home dashboard (portfolio): filter bar, KPI tiles, project cards, Gantt, workload, effort, Needs-you strip, milestone ticker, alerts bell, present mode
- 7.6 The project **Dashboard** tab (My Dashboard, weekly plan, delays, product, coverage, gates, drill-down, custom dashboards / widget builder, reports & exports)
- 7.7 The report catalogue (10 reports) and the Excel / PDF / PowerPoint renderers, every sheet, column and slide
- 7.8 The Reports centre (`/reports`) and the printable status report (`/reports/[id]`)
- 7.9 Management KPIs, weekly customer-update logs and management reviews (`core/kpis.py`, `api/kpis.py`)
- 7.10 My work (`/my-tasks`): Individual tasks, Project tasks, Support tasks, Timesheet
- 7.11 Notifications: bell, page, per-user channel settings, outboxes
- 7.12 Escalation, delay notices, weekly mails, digest and the background scheduler
- 7.13 Data models owned by this section
- 7.14 Discrepancies and open points

Everything here is read from the code. Where a doc disagrees, the code wins.
Cross references: §1 Architecture, §2 Data model, §3 Auth/roles, §4 Masters/imports, §5 Projects/workspace tabs, §6 Planning engine, §8 Support/Customer Hub/hierarchies, §9 Design system.

> **Angular note (global).** All endpoints are under `/api/v1`. Model each page as a routed standalone component; put each API group in its own `@Injectable` service (`InsightsService`, `DashboardService`, `ReportsService`, `KpiService`, `MyWorkService`, `NotificationsService`). Remembered UI choices use `localStorage` keys listed below; keep the same keys so a user's choices survive the migration. Dates in API payloads are ISO `YYYY-MM-DD`; display formats are in §9.

---

### 7.1 Landing pages

#### 7.1.1 Routes

| Route | Guard (account types) | Renders |
|---|---|---|
| `/` | signed in | `HomeRedirect` → `homeFor(user)`: admin → `/admin/dashboard`; customer → `/portal` (§8); everyone else → `/dashboard` |
| `/dashboard` | AccountGuard `admin`, `internal` | `Home` |
| `/admin/dashboard` | AccountGuard `admin` | `Home` (same component) |

#### 7.1.2 Home page header

- Title: **"Home"**.
- Subtitle: `Good to see you, {first name}. {dayLong(today)}` (dayLong = long weekday + date, see §9).
- If the user has `projects:read` → render **HomeDashboard** (7.5).
- Otherwise render the **welcome** layout below.

#### 7.1.3 Welcome layout (no `projects:read`)

1. **Gradient hero card**
   - Eyebrow: "ERP implementation tracker"
   - Heading: "From the first Excel import to go-live, in one place"
   - Body: "Plan, deliver, test and sign off each customer project. Dates are never lost: original, revised and actual stay side by side."
2. **"At a glance"** count tiles. Each tile appears only if its permission is held.

| Tile | Permission | Click-through |
|---|---|---|
| Customers | `master:read` | `/master/customers` |
| Projects | `projects:read` | `/projects` |
| Products | `master:read` | product master (§4) |
| Locations | `master:read` | location master (§4) |

3. **Project cards** from `GET /projects?size=12` (only if they can read them).
   - Each card shows the % of time elapsed from start to go-live.
   - The bar is red when today is past go-live, otherwise blue-700.
   - A badge shows the project status.
   - Missing dates read "no dates set".
4. **Guide link** to `/guide`: "How WFX Flow works — A nine-stage visual guide with the ten business requirements".

---

### 7.2 Health, radar and project insight (`modules/dashboards/insight.py`)

This is **the only health rule in the app**. Home cards, the alerts bell, reports, the PPTX/PDF badge, the KPI "Projects on track" and the portfolio Excel all use it.

#### 7.2.1 Constants

| Name | Value | Meaning |
|---|---|---|
| `LATE_SHARE_RED` | `0.25` | above 25% of open items late → red |
| `OVERLOAD` | `12` | open items due in 7 days that flag a person as overloaded |
| `SEV_ORDER` | high 0, medium 1, low 2 | radar sort order |
| `OPEN` project statuses | `DRAFT`, `ACTIVE`, `ON_HOLD` | the portfolio scope |

`PARTY_LABEL`: `customer` "Customer", `wfx` "WFX", `joint` "Joint", `other` "Other / third party", `unassigned` "Unassigned".

#### 7.2.2 Counting open and delayed items

`open_total` (`_open_count`) is the sum of:

| Source | Counted as open when |
|---|---|
| Activity items (plan tasks + tracker events, 7.3) | not closed |
| Pending items | status not done/cancelled **and** no `actual_closure_date` |
| Gap specifications | no `signoff_date` **and** `approval_status` does not start with "approved" |
| Delivery items | not closed |
| Approval gates | not closed |
| UAT scenarios | result in `UAT_NOT_DONE` = (`not_run`, `in_progress`, `blocked`, `retest`) |
| UAT defects | status in `DEFECT_OPEN` = (`open`, `in_fix`, `retest`) |
| Integrations, reports/prints | not closed |

- `delayed` = `delays().total` (7.3.9, all sources).
- `share = delayed / open_total`.

#### 7.2.3 Health algorithm

```
if no dated data at all:
    light = "none"; reasons = ["Nothing dated has been loaded yet."]
elif share > 0.25 or (go_live < as_of and open_total > 0):
    light = "red"
    reasons: "{delayed} of {open} open items (plan, trackers, specs, integrations) are late ({pct}%, red above 25%)."
             and/or "The go-live date passed {n} day(s) ago and {open} items are still open."
elif delayed > 0 or proposed_date_revisions > 0:
    light = "amber"
    reasons: "{d} of {o} open items (plan, trackers, specs, integrations) are late ({pct}%)."
             and/or "{n} date change(s) are waiting for approval."
else:
    light = "green"; reasons = ["No late items."]

# applied afterwards when there is data
if last plan phase end > project.target_go_live:
    if light == "green": reasons = []
    light = "red"; reasons += ["The plan ends {n} day(s) after the target go-live."]
if open critical/high UAT defects (status open | in_fix | retest) > 0 and light == "green":
    reasons = []; light = "amber"
    reasons += ["{n} critical or high UAT defect(s) are open."]
```

Output: `health = {light, reasons[], delayed, open, delayed_pct}`.

#### 7.2.4 Health labels and colours

| light | UI label (`HEALTH_LABEL`) | Portfolio Excel | PDF / PPTX badge | Colour `HEALTH_COLOR` | Soft background `HEALTH_SOFT` |
|---|---|---|---|---|---|
| green | On track | On track | ON TRACK | `#3e7a5c` | `rgba(62,122,92,.12)` |
| amber | At risk | At risk | AT RISK | `#b0843a` | `rgba(176,132,58,.14)` |
| red | Off track | Late | LATE | `#a8403c` | `rgba(168,64,60,.12)` |
| none | No data yet | — | — | neutral | neutral |

- `project_summary` (§5) maps `none` → `green` for `/reports`.
- The status report cover uses lighter text colours on the dark gradient: green `#4ade80`, amber `#fbbf24`, red `#f87171`.

#### 7.2.5 Radar (`_radar`)

Each signal: `{id, severity, title, detail, count, project_id, project, target: {tab, kind}}`.

| id | Severity | Title | Detail | Target tab / kind |
|---|---|---|---|---|
| `customer_late` | high | "{n} late item(s) held by the customer" | "{days} delay-days in total. Reportable separately from WFX delays." | Dashboards / delays |
| `wfx_late` | high | "{n} late item(s) held by WFX" | "Average {n} days late." | Dashboards / delays |
| `gates_overdue` | high | "{n} sign-off date(s) overdue" | first 3 gate names, then "…" | Dashboards / gates |
| `spec_backlog` | high | "Spec backlog: {n} gap specification(s) past target and not signed off" | "Specifications that block development and UAT." | Trackers / gaps |
| `revised_twice` | medium | "{n} item(s) had their date moved two or more times" (≥ 2 approved DateRevisions per entity) | "Repeated slippage usually points to a cause that has not been fixed." | Plan / table |
| `overload_{name}` | medium | "{name} has {n} open items due in the next 7 days" (top 3 owners with ≥ 12 open activity/pending items due in [as_of, as_of+7]) | "Consider rebalancing or moving dates with a recorded reason." | Pending / all |
| `pending_no_date` | medium | "{n} open pending item(s) have no target date" | "They cannot be monitored or reported late." | Pending / all |
| `awaiting_approval` | medium | "{n} date change(s) are waiting for approval" | "Dates only move when a revision is approved." | Plan / table |
| `next_milestone` | low | "Next milestone in {d} day(s): {title}" | the date | Dashboards / overall |

- Sort: severity (high → low), then `count` descending.
- Front-end link `radarHref(item)` = `/projects/{project_id}?tab={tab}&kind={kind}`.

#### 7.2.6 `project_insight(project, as_of)` payload

| Key | Content |
|---|---|
| `project` | `{id, code, name, customer, customer_id, status, current_stage, grace_days, start, go_live, days_to_go_live}` |
| `as_of` | report date |
| `progress` | `{pct (= overall pct_display), done, in_progress, total}` |
| `health` | 7.2.3 |
| `phases` | counts `{done, in_progress, overdue, upcoming}` |
| `milestones` | `{total, done, overdue, upcoming, next: {id, type, title, date, days}}`; a milestone = activity with kind `milestone` **or** a gate-text title (`GATE_RE`) |
| `delay` | `{total, by_party: [{party, label, count, days, avg}], by_source, ageing, by_product}` |
| `radar` | 7.2.5 |
| `timeline` | `{start, end (max of phase ends and go-live), phases (first 14; events get " (area)" appended to the label), stars (first 30)}` |

`weighted_progress = round( Σ(done + 0.5 × in_progress) / Σ total × 100 )`.

#### 7.2.7 `portfolio(as_of, customer_id, product_id)`

- Projects: status in OPEN, at most 300.
- Each project row = `project_insight` + `products` + `people` (team users excluding customer accounts).

| Key | Content |
|---|---|
| `totals` | `{projects, green, amber, red, none, open, delayed, progress_pct, milestones_done, milestones_total, milestones_overdue}` |
| `charts.phase_states` | done / in_progress / overdue / upcoming counts |
| `charts.delay_by_source` | per source label |
| `charts.ageing` | buckets `1-7`, `8-14`, `15-30`, `31-60`, `60+` |
| `charts.delay_days_by_party` | per party |
| `charts.by_product` | top 8 |
| `radar` | all projects' signals, top 40 |
| `filters.customers` | all customers (for the customer select) |

#### 7.2.8 `detailed()` — grace view

Belongs to governance (§6) but lives in insight.py. Per task: `grace_allowed`, `grace_used`, `grace_remaining`, `grace_over_by`, state `on_track | approaching | delayed | no_date`; plus a stages summary and the latest approved revision reason. Used by the Dashboard kind "Detailed (grace days)".

---

### 7.3 Metric formulas (`modules/dashboards/metrics.py`, `trackers.py`)

#### 7.3.1 Constants and texts

| Name | Value |
|---|---|
| `FORMULA_COMPLETION` | "(Done + ½ In Progress) ÷ (plan tasks + tracker events)" |
| `GATE_RULE` | "Sign-off dates = tracker events whose name contains Sign-off, Approval or Acceptance, plus Go-Live" |
| `GATE_RE` | `sign[\s-]?off|approval|acceptance|go[\s-]?live` (case-insensitive) |
| `DUE_SOON_DAYS` | 14 |
| `rnd(x)` | `int(x + 0.5)` (half up) |
| Phase-state formula text | "Done = all items closed · Overdue = any open item is past its date (+grace) or has not started although its start has passed · In progress = some work started · Planned = not started" |

#### 7.3.2 Grace days

`item_grace = task.grace_days ?? phase.grace_days ?? project.delay_grace_days`.

#### 7.3.3 Activity items

**Plan task (`task_item`)** — uses `assess()` from §6 for effective start/finish, closed, overdue, start_delayed, days_late, slippage.
- `in_progress` = status_category is `in_progress` and not closed.
- `started` = has actual_start, or status in (`in_progress`, `done`), or closed.

**Tracker event (`event_item`)**
- `closed` = `actual_date` is set.
- `overdue` = not closed and `planned + grace < as_of`.
- `days_late` = `(as_of − planned) − grace`.
- `status` text: "Done" / "Overdue" / "Open".

**Product filter:** tasks where `product_id IN (NULL, pid)` plus events of that product.

#### 7.3.4 `completion(items)`

Returns `total, done, in_progress, pct (1 decimal), pct_display (rounded), overdue, start_delayed`.
`pct = (done + 0.5 × in_progress) / total × 100`.

#### 7.3.5 `ACTIVITY_METRICS` (tiles and drill-down keys)

| key | Label | Rule (shown under the drill-down) |
|---|---|---|
| `all` | All activities | Every plan task and tracker event in scope |
| `completed` | Completed activities | Closed: status done, or an actual finish date |
| `in_progress` | In-progress activities | Work has started and the activity is not closed |
| `overdue` | Overdue activities | Not closed and the current finish date (+ grace days) has passed |
| `start_delayed` | Start delayed | Not closed, not yet overdue, not started although the current start date (+ grace) has passed |
| `not_started` | Upcoming activities | Not closed, not in progress, not overdue |
| `upcoming_milestones` | Upcoming milestones | Open milestones and sign-offs whose current date is on or after the report date |
| `phases` (drill-down only) | phase rows | — |

#### 7.3.6 Phase rows (`row_state`, `row_out`)

| State | Rule |
|---|---|
| `done` | all items closed |
| `overdue` | any item overdue or start_delayed |
| `in_progress` | any item started |
| `upcoming` | otherwise |

Row also carries `pct`, `start = min`, `end = max`, `late_items`, `stars` (items that are milestones or gate text, max 12), `refs` (max 300).
`status_text`: "100% Done" / "Planned" / "{pct}% · Overdue" / "{pct}% · In-Progress".

Every dashboard payload carries `_meta`: `kind`, `project {id, code, name, customer, go_live}`, `as_of`, `grace_days`, `generated_at`, `formulas {completion, gates, phase_state}`, `sources` (counts).

#### 7.3.7 `overall()` (My Dashboard / overall report)

- Rows: one per plan phase; `area` = "Project-wide", a single product code, or "Mixed". A "(no phase)" row if tasks have no phase. One "Tracker milestones" row per product.
- Sort: Project-wide, then Mixed, then by area.
- KPIs: `overall {pct, formula, numerator, denominator}`, `completed` "Completed phases", `in_progress` "In progress", `overdue` "Overdue phases", `upcoming` "Upcoming", `activities` {all ACTIVITY_METRICS + phases}.
- Note: "Phases come from the imported plan; tracker milestones are grouped per product. 'Area' is the product a phase was tagged with, or Project-wide."

#### 7.3.8 Gates, product view, needs attention, coverage

**`gate_state`**: `done` if actual set → `overdue` if planned + grace < as_of → `due` if planned ≤ as_of + 14 → `planned`.

**`product_view(pid)`**
- rows; `gates` (gate events + a GO-LIVE row using the product go-live, else the project go-live); `next_gate`; `approvals` from ApprovalGate (product null or pid); `approval_summary` per set; `needs_attention`.
- KPI labels: "Plan tasks + tracker events done", late "Items overdue / start delayed".
- Notes: department × location coverage note ("Department × location coverage is on its own tab…") or "No blueprint sign-off data imported."

**`needs_attention` items** — `{severity, kind, text, refs, days, action?}`

| kind | Severity | Text |
|---|---|---|
| gate | high | "{name} overdue since {dd-Mon-yy} ({d} d) · {owner}" |
| task (top 5 late) | high | "{title} — {d} d late ({responsible})" |
| task (rest) | medium | "{n} more plan items are overdue" |
| pending | high if with Customer, else medium | "{n} item(s) pending with Customer / WFX / an external partner / an internal team are overdue; oldest: …" |
| approval | medium | "{n} date revision(s) await approval (oldest requested …)" |
| delivery | medium | "{n} development delivery item(s) are past their release date; longest: …" |
| spec | medium | "{n} gap specification(s) are past their target date without sign-off" |
| uat | medium | "{n} UAT scenario(s) have not been run and are past their planned date" |
| defect | high | "{n} open critical / high UAT defect(s); oldest open {d} d" |
| deliverable | medium | "{n} integration(s)/report / print(s) are past their target date; longest {d} d" |
| dependency (top 3) | high | "{title} is overdue and blocks {n} dependent task(s)" |
| approval_gate | high | "{n} sign-off approval(s) overdue; oldest: …" |
| action | high if escalated or priority high/critical, else medium | "Action escalated/overdue: …" |

- Open ActionItems (§5) are attached by source as `action = {id, title, owner, priority, status, due, overdue, last_action, last_action_by, last_action_at}`.
- Sort: high first, then `days` descending.

**`coverage()`** — department × location matrix (§5 defines the activities).
- Coverage % = completed ÷ planned; "n/a" when nothing is planned.
- Locations sorted by pct descending. Payload includes the formula text.

#### 7.3.9 `delays()`

Rows per source; each row has party, due, baseline, days_late, `slippage = due − baseline`.

| Source key | Label |
|---|---|
| `plan_task` | Project plan |
| `tracker_event` | Tracker events |
| `pending_item` | Pending activities |
| `gap_specification` | Gap specifications |
| `approval_gate` | Sign-off dates |
| `delivery_item` | Development delivery |
| `uat_scenario` | UAT scenarios |
| `uat_defect` | UAT defects |
| `integration_item` | Integrations |
| `report_item` | Reports + prints |

- `party(text)`: "wfx" → wfx; "joint" → joint; matches customer name/code or contains the name → customer; empty → unassigned; else other.
- Returns `total`, `by_source`, ageing buckets (1-7, 8-14, 15-30, 31-60, 60+), `by_product`, `by_party`, `by_party_days`, `by_owner` (top 10), `slippage` (top 25), `rows` (max 500, flag `truncated`).
- Notes: "Slippage = current date minus original (baseline) date, so revised dates never hide a delay." and "Development delivery appears once a delivery tracker has been imported or entered."

#### 7.3.10 Weeks and the weekly plan (`week_bounds`, `next_week`)

| Period key | Range | Label |
|---|---|---|
| `this_week` | Monday → Sunday of as_of | This week |
| `next_week` | Monday + 7 → + 13 | Next week |
| `this_month` | calendar month | This month |
| `next_month` | next calendar month | Next month |

Card tags:

| Tag | Rule |
|---|---|
| `due` | finish inside the period |
| `starts` | start inside the period, not started |
| `ongoing` | spans the period, not overdue |
| `carry_over` | overdue; at most 5 shown per group, the rest counted in `carry_over_hidden` |
| `planned` | a manual WeekPlanItem |

- Sources and groups: plan tasks (group = phase/area); tracker events (carry-over only for gate text); pending items (groups "Customer inputs", "WFX commitments", "Pending with {x}"); gap specs by team ("Gap specs due — {team} ({n})"); deliveries by stream ("Deliveries due — …", "Overdue deliveries — …"); UAT by module; defects; "Integrations"; "Reports + prints"; week plan items. A manual item that duplicates a derived card is merged into it.
- Group order: Project-wide, then others alphabetically, then Gap specifications, Development delivery, Customer inputs, WFX commitments.
- Cards: carry_over last, then by due date; numbered `seq`.
- `done` list (max 80), `counts {due, starts, ongoing, planned, carry_over, done}`, `owners`.
- Note: "Cards are sorted by due date; overdue carry-overs are labelled and capped at 5 per group."
- `planned_task_ids` uses the same logic without overdue cards (feeds the "This/Next week's plan" tiles).

#### 7.3.11 UAT and deliverables (`trackers.py`)

| Result | Label | Colour |
|---|---|---|
| passed | Passed | `#16a34a` |
| failed | Failed | `#dc2626` |
| blocked | Blocked | `#7c3aed` |
| retest | Retest | `#d97706` |
| in_progress | In progress | `#2563eb` |
| not_run | Not run | `#94a3b8` |

- `UAT_FORMULA`: pass rate = passed ÷ all; executed = (passed + failed) ÷ all.
- `uat_summary(product_id, cycle)`: totals, pass rate, executed, by module, by cycle, by result, defects by severity/status, overdue-to-run.
- `deliverables_summary`: integrations and reports with `due_in_14_days`, `done_pct`, `by_status`.

---

### 7.4 Endpoints

All need a signed-in user. Record-level denied rows (`denied_records`, §3) are hidden from lists.

#### 7.4.1 Insights (`/insights`, all `projects:read`)

| Method & path | Params | Response / notes |
|---|---|---|
| GET `/insights/portfolio` | `as_of`, `customer_id`, `product_id` | 7.2.7 |
| GET `/insights/tiles` | `project_ids` (csv, ≤ 300), `as_of`, `customer_id` | Bad csv → 422 "project_ids must be ids separated by commas". Default scope: OPEN projects not `copy_pending`. Returns `{as_of, projects, rows, counts {total, open (non-milestone), overdue, this_week, next_week, this_month}, periods {key: {start, end, label, ids}}}` |
| GET `/insights/projects/{id}` | `as_of` | 7.2.6; `ensure_project_access` |
| GET `/insights/alerts` | — | `{count (high), items (high + medium radar, first 15), red, amber}` |
| GET `/insights/effort` | `project_ids`, `customer_id`, `as_of` | internal only; rows only where estimates, a budget or logged time exist; totals `planned_md, actual_md, forecast_md, earned_md, budget_md, over_budget (health red), epi = earned/actual`; `utilisation` = last 28 days per user; excludes CANCELLED and ARCHIVED. Effort maths: §5/§6 |

`/insights/tiles` row (from `metrics.task_tiles`, open tasks only): `id, project_id, title, kind, parent_id, phase_name, product_id, owner_name, status_raw, planned_start, planned_finish, effective_start, effective_finish, is_overdue, days_late, is_closed:false, responsible_users`.

#### 7.4.2 Project dashboards (prefix `/projects`, `projects:read`, project gate)

| Method & path | Params | Notes |
|---|---|---|
| GET `/{pid}/dashboards/overall` | `as_of`, `product_id` | 7.3.7 |
| GET `/{pid}/dashboards/product/{product_id}` | `as_of` | 404 "Product not found" |
| GET `/{pid}/dashboards/next-week` | `period` = this_week \| next_week \| this_month \| next_month, `as_of` | 7.3.10 |
| GET `/{pid}/dashboards/delays` | `as_of` | 7.3.9 |
| GET `/{pid}/dashboards/drilldown/{metric}` | see below | 404 "Unknown KPI" |
| GET `/{pid}/dashboards/coverage` | `location_id` | 7.3.8 |
| GET `/{pid}/uat/summary` | `product_id`, `cycle` | 7.3.11 |
| GET `/{pid}/deliverables/summary` | — | 7.3.11 |
| GET `/{pid}/dashboard-exports/{kind}` | `format` pptx \| xlsx, `as_of`, `product_id`, `period` | needs also `dashboards:export`; xlsx only for `next_week`, else 422 "Excel export is available for the week plan"; audit entry; file `{code}-{kind}-{as_of}.pptx|.xlsx` |
| GET `/{pid}/exports` | — | report catalogue with `formats: [xlsx, pdf, pptx]` |
| GET `/{pid}/exports/{report}` | `format` (default pdf), `as_of`, `product_id`, `period` | audit "export report"; file `{code}-{key}-{as_of}.{fmt}` |
| GET `/projects/{pid}/escalations` | — | `{items: escalated_tasks}` (7.12.6) |

**Drill-down params:** `product_id`, `phase_id`, `owner`, `q`, `sort` ∈ current \| original \| days_late \| title \| owner \| phase \| product (default `days_late`), `direction` asc \| desc (default desc), `page` ≥ 1, `size` 1–100 (default 25). Rows with a null sort key always go last.
Response: `{metric, label, rule, total, unfiltered_total, page, size, as_of, grace_days, items}`.

#### 7.4.3 Dashboard builder (no prefix)

| Method & path | Body / params | Permission / errors |
|---|---|---|
| GET `/widget-types` | — | `{grid_columns: 12, types}` |
| POST `/projects/{pid}/widgets/{type}/data` | `{config, filters, as_of}` | project access |
| GET `/dashboard-layouts?project_id=` | — | `items` (template first) + `active_id` (default `template:status`) |
| GET `/dashboard-layouts/{id}` | — | visibility by scope |
| POST `/dashboard-layouts` | `{name 1–120, scope, project_id, config, from_id}` → 201 | 422 "A project dashboard needs a project"; 403 "Missing permission: projects:write (project dashboards)" / "Missing permission: dashboards:manage (organisation-wide dashboards)"; 409 "You already have a {scope} dashboard called '{name}'" |
| PUT `/dashboard-layouts/{id}` | `{version, name, config}` | 409 "Someone saved this dashboard after you opened it (now version {v}). Reload it, then apply your changes again"; template → 403 "The default template cannot be changed. Duplicate it to make your own" |
| POST `/dashboard-layouts/{id}/restore-default` | `{version}` | — |
| DELETE `/dashboard-layouts/{id}` | — | 204 |
| PUT `/projects/{pid}/dashboard-pref` | `{layout_id}` | remembers the chosen layout per user/project |

Scopes: `personal` (owner only), `project` (seen with project access; edit needs `projects:write`), `management` (everyone sees; edit needs `dashboards:manage`). Create, update, restore and delete are audited.

#### 7.4.4 Other groups (detailed later)

- Reports portfolio and effort: 7.8.3.
- KPIs and weekly logs: 7.9.5.
- My work: 7.10.6.
- Notifications and admin runs: 7.11.4.

---

### 7.5 Home dashboard (portfolio) — `HomeDashboard`

#### 7.5.1 Layout (top to bottom)

1. **NeedsYou** strip (7.5.7)
2. **MilestoneTicker** (7.5.8)
3. Tabs **KPIs | Projects | Effort**. Selected tab: URL `?tab=` first, else `localStorage["wfx.dash.tab"]`.

#### 7.5.2 Filter bar

| Control | Values | Remembered | Shown on |
|---|---|---|---|
| Customer select | "All customers" + `filters.customers` | — | all tabs |
| "Group by" radio tabs | Customer / project (level 1), Product (2), User (3) | `wfx.dash.group` | KPIs, Projects (hidden on Effort) |
| View | Projects / Gantt / Workload | `wfx.dash.view` | Projects |
| Health chips | "All {n}", On track {n}, At risk {n}, Off track {n} | — | Projects |

Data: `GET /insights/portfolio?customer_id=` then `GET /insights/tiles?project_ids=<shown>&as_of=`.

States: error → alert box with the message; loading → 6 skeleton cards; no projects → "No projects yet. Create a project or import one: the dashboard fills itself."; filters match nothing → "No project matches."

#### 7.5.3 KPIs tab — `KpiBoard` + `PortfolioKpis`

**Week navigator:** ‹ / › around the week; text "{n} active projects · mails and reviews are for the week of …". Warning banner when DRAFT / ON_HOLD projects are in scope.

**PortfolioKpis** (heading "KPIs", sub "Click a card to see what is behind it."). Six tiles; each shows the count, % of open plan tasks and "of {open} open plan tasks":

| Tile | Colour | Data | Click opens |
|---|---|---|---|
| Overdue plan tasks (with (i) MetricInfo) | `#a8403c` | tiles rows `is_overdue` | detail panel |
| This week's plan | `#3e6b5c` | `periods.this_week.ids` | detail panel |
| Next week's plan | `#2f5a7a` | `periods.next_week.ids` | detail panel |
| This month's plan | `#4a6488` | `periods.this_month.ids` | detail panel |
| Weekly customer updates sent | `#2f6f73` | % of customers (7.9) | WeeklyLogTable |
| Management reviews done | `#6a4f7d` | % of reviews | WeeklyLogTable |

- Week labels "{Mon} – {Sun}"; month label = long month name.
- Detail panel: breakdown radio group **Person / Project / Product / Customer**, bars (top 12), then the task list (click → `/projects/{pid}?tab=Plan&task={id}`).

**WeeklyLogTable** (`GET /kpis/weekly-table`, week navigation ‹ ›):
- Columns: Customer | Tasks | Team | Management.
- Status chips: Reviewed / Sent / "Sent, waiting for review" / "Draft, not sent" / "Not made".
- Attachments: CSV download and the files. Side chips: WFX = brand, Client = warning.

**Project manager evaluation** table (from `GET /kpis` `pm_evaluation`):

| Column | Values |
|---|---|
| Project manager | name (inactive marked) |
| Project | code · name |
| 1. Weekly customer update log | Sent on time / Sent late / Draft, not sent / Not made |
| 2. Management project review | Reviewed in time / Reviewed late / Waiting for management / Draft, not sent / Not made |
| Score | 0–2; 2 green, 1 amber, 0 red |

**Weekly logs** cards: per log, Send dialog (note) and "Mark reviewed" dialog (comment + checkbox "A decision is still open"); button "Draft now". Empty: "No logs for that week yet. They are drafted every Monday at 09:00…".

> The `groups` KPIs returned by `GET /kpis` (7.9.4) are **not rendered** in the current UI. Build them as a hidden/optional panel or confirm with the product owner.

#### 7.5.4 Projects tab

**Project card** (grouped by the Group-by choice; group header "{n} projects · {late} late"):
- Name; "code · customer"; HealthPill (tooltip = `reasons`).
- Three stats: **Progress** (pct or "–"); **Late items** (red when > 0; tooltip "Everything late: plan, trackers, gap specs, integrations, registers"); **Tasks done** "{done}/{total}".
- Progress bar coloured by health.
- "Next milestone" with relative days (red when late) or "none ahead".
- Mini timeline: phases coloured by `STATE_COLOR`, ◆ for stars (max 10), Today marker; caption "{done}/{n} phases done · {d} d to go-live" or "{d} d past go-live". No dates → "No start or go-live date yet, so there is no timeline."
- Legend under the grid: "As of … Timeline: ■ done, ■ in progress, ■ overdue, ■ not started, ◆ milestone".

`STATE_COLOR` (status-colors): done `#3e7a5c`, in_progress `#2f5a7a`, overdue `#a8403c`, upcoming `#94a3b8`, blocked `#5d5683`; track `#e2e8f0`; `STATE_LABEL.upcoming` = "Not started".

**Gantt view (`PortfolioGantt`)**: month axis with year, Today line, group headers, expandable phases, health pills.

**Workload view**: the project Workload component (§5) over the shown projects, intro "Open work of every person across the {n} project(s) shown, week by week. Click a cell…". Task click → `/projects/{pid}?tab=Plan&task={id}`.

#### 7.5.5 Effort tab — `PortfolioEffort` (`GET /insights/effort`)

| Tile | Rule / colour |
|---|---|
| Budget | man-days |
| Planned | man-days |
| Spent | man-days |
| Forecast | red when > budget |
| Effort performance index | ≥ 0.95 green, ≥ 0.85 amber, else red |
| Projects over budget | count |

Table: Project, Budget, Planned, Spent, Forecast, Used, Variance, EPI, SPI, Health (pill On track / Watch / Off track / No reference). Utilisation bars: > 100% red, ≥ 80% green, < 50% muted, else primary. Empty title: "No effort recorded yet".

#### 7.5.6 Metric help (`lib/metric-defs.ts`, `ui/metric-info.tsx`)

| Key | Label | Definition |
|---|---|---|
| overdue | Overdue plan tasks | Plan tasks not done whose finish date (plus the project's grace days) has passed. |
| latePlan | Late plan tasks | Plan tasks that are overdue, or have not started although their start date has passed. |
| lateItems | Late items | Everything late across the plan, tracker sign-offs, gap specifications, integrations and registers. This drives project health. |
| openTasks | open plan tasks | Plan tasks not done yet (milestones not counted). |

`MetricInfo` = small (i) icon whose `title` tooltip is the definition.

#### 7.5.7 NeedsYou strip

Calls `GET /my/tasks` and `GET /my/approvals`. Chips (only when > 0):

| Chip | Click |
|---|---|
| "{n} of your tasks overdue" | `/my-tasks?tab=project` |
| "{n} due today" | `/my-tasks?tab=project` |
| "{n} sign-off(s) waiting for you" | `/my-tasks?tab=project` |
| "{n} project(s) off track" | Projects tab filtered to red |
| "{n} milestone(s) in the next 7 days" | Projects tab |

Loading "Checking…"; nothing → "Nothing waiting on you. All clear."

#### 7.5.8 MilestoneTicker ("Coming up · next 45 days")

- Items: each project's next milestone with days in −30…45, plus go-lives in 0…45.
- Sorted by days. Marquee scroll when ≥ 4 items; duration `max(30, n × 6)` s.
- Labels: "{n} late" / "Today" / "Tomorrow" / "In {n} d". Tones: late, soon (≤ 7), later.
- Milestone link: `/projects/{id}?tab=Dashboard&kind=upcoming_milestones&q={title}`; go-live link: the project.

#### 7.5.9 AlertsBell (header)

- `GET /insights/alerts` every 5 minutes.
- Seen keys in `localStorage["wfx_alerts_seen"]`; key = `{project}:{id}:{count}`; keep the last 400.
- Header text "{red} off track · {amber} at risk"; button "Mark all read"; empty "All clear. No alerts."
- Item click → `radarHref`.

#### 7.5.10 PresentMode (full-screen slides)

Slides: "Portfolio at a glance", "Phases and ageing", "Delay-days: Customer vs WFX", "Project health", "Needs attention". Auto-advance every 9 s; ← / → keys move; Esc closes.

#### 7.5.11 Shared chart parts (`components/insights/parts.tsx`)

- Donut keys done / in_progress / overdue / upcoming (upcoming labelled "Planned").
- Ageing columns, empty "Nothing late". Bars, empty "Nothing to show yet". Severity chips high/medium/low.
- `PARTY_COLOR`: customer `#4a6488`, wfx `#1f2a44`, joint `#5d5683`, other `#6b7280`, unassigned `#a3a8b2`.
- ProjectHealth (the project Overview, §5) uses delay-days by party and the radar limited to 4 items.

---

### 7.6 Project Dashboard tab (`components/dash/*`)

Opened via `/projects/{id}?tab=Dashboard[&kind=…][&q=…]`.

#### 7.6.1 Kinds (View select)

| key | Label |
|---|---|
| overall | My Dashboard |
| detailed | Detailed (grace days) |
| devplan | Dev plan timeline |
| product | Product coverage |
| next-week | Weekly plan |
| delays | Delays |
| coverage | Dept × location |
| gates | Sign-off dates |
| custom | My dashboards |
| reports | Reports & exports |

- `DASHBOARD_KINDS` default list = only `overall`; `REPORT_KINDS` = overall, product, next-week, delays.
- `initialKind` from the URL can map to a drill-down (e.g. `delays` → overdue list; `upcoming_milestones` with `q`).

#### 7.6.2 Toolbar

View select · Product select · Period select (weekly plan) · "Report date" (date input = `as_of`) · "Print / save as PDF" (browser print) · "Export PowerPoint" (needs `dashboards:export`) · "Export Excel" (Weekly plan only).

Empty state: "Not enough data for this dashboard yet. Import a plan or tracker under Smart Import, or add items to the project. Nothing is shown as zero when there is nothing to measure." Plus a link to the Dev plan timeline and, for writers, an embedded Plan Gantt (§5).

#### 7.6.3 My Dashboard (`overall`)

- Heading "{customer or project name} · Project dashboard"; sub "{open} open of {total} tasks · {n} overdue".
- Four tiles: Overdue plan tasks `#a8403c`; Planned this week `#3e6b5c`; Planned next week `#2f5a7a`; Planned this month `#3e6b5c`.
- Breakdown radio group Person / Product / Project / Customer; GroupBars top 8 then "and {n} more".
- Card toggle "Phase status" / "Gantt" (default Phase status).
- **PhaseTimeline**: label column 290 px; quarter labels when a quarter is wider than 7%; status text colours overdue `#a8403c` bold, done `#3e7a5c`, else `#475569`; Today line. Clicking a row opens **RowDrawer** (`GET /work-items?phase_id=` or `GET /tracker-events?product_id=`).
- **DashFooter**: legend plus the formula texts from `_meta.formulas`.

#### 7.6.4 Weekly plan (`next-week`)

`WEEK_TILES`: Due `#1e3a8a`, Starting `#0e7490`, In progress `#7c3aed`, Planned by hand `#2f5a7a`, Overdue carry-over (red), Done (green).
Controls: owner filter, search, "‹ Week" / "Month", "Today", "Week ›" (±7 or ±30 days), "＋ Add activity" (creates a WeekPlanItem, §5), and the "Done in this period" list. Each group links to its source tab (`GROUP_TAB` map: plan → Plan, pending → Pending, gap specs → Trackers, etc.).

#### 7.6.5 Delays, Product, Coverage, Gates

- **Delays**: KPIs per source, ageing columns, by party, by product, by owner, most slipped list (7.3.9).
- **Product coverage**: product KPIs, phases timeline, sign-off tracker (`GateRow` coloured by `lib/dash.ts` `GATE_COLOR`: done `#3e7a5c`, overdue `#a8403c`, due `#b0843a`, planned `#94a3b8`), approvals, needs attention with action owner/status.
- **Dept × location**: matrix cells "pct% (c/p)"; ≥ 80 green, ≥ 40 amber, else red.
- **Sign-off dates**: all gates across products plus blueprint approvals.
- `SOURCE_LABEL` in `lib/dash.ts` mirrors 7.3.9.

#### 7.6.6 Drill-down

- Sort select: Delay, Current date, Original date, Activity, Owner, Phase. Order select: "Highest / latest first" / "Lowest / earliest first". Page size 25. A `?q=` link sorts by current date ascending.
- Columns: Activity, Phase, Product, Owner, Original, Revised, Current, Delay, Status.
- Rule line: "Counted as: {rule}. The number on the tile and this list use the same rule."

#### 7.6.7 My dashboards (widget builder, `modules/dashboards/widgets.py`)

Grid 12 columns, max 40 widgets, max 24 rows. Colours: GREEN `#16a34a`, AMBER `#d97706`, RED `#dc2626`, SLATE `#94a3b8`, NAVY `#0b1f4b`, BLUE `#2563eb`. Chart types: bar "Bars", donut "Donut", table "Table". Common settings: `title` "Heading (optional)"; `product` "Product (empty = dashboard filter / all)". Data shapes: kpis, series, table, timeline, attention, gates, week, matrix, text, empty.

| Type | Title | Default w×h (min) | Settings |
|---|---|---|---|
| kpi_strip | KPI strip | 12×2 (3×2) | multiselect "Numbers to show" default overall_pct, phases, completed, in_progress, overdue, upcoming_milestones. Colours: overall NAVY, phases NAVY (drill only without product), completed GREEN with "of {all}", in_progress AMBER, overdue RED if > 0 else GREEN, start_delayed AMBER, not_started SLATE, upcoming_milestones `#b45309` |
| breakdown | Status breakdown | 4×5 (3×3) | source: activities, pending, delivery, gates, actions, uat, defects, integrations, reports; chart type |
| delays | Delays | 4×5 (3×3) | dimension source / product / party / ageing / owner; limit 8 (1–25) |
| phase_timeline | Phase timeline | 8×8 (4×4) | state All / Overdue / In progress / Done / Upcoming; limit 25 (1–60) |
| gate_tracker | Sign-off date tracker | 4×6 | limit 12 (1–200) |
| needs_attention | Needs attention | 4×5 | severity All / "High severity only"; limit 8 |
| week_plan | Week plan | 8×6 (4×3) | period; workstream text; "Cards per workstream" 6 |
| coverage | Department and location coverage | 6×6 | view matrix "Department × location table" / locations "Compare locations" / departments "Compare departments"; location. Empty "No coverage activities yet. Add them under Dashboards → Dept × location." |
| product_completion | Product-wise completion | 4×5 | — |
| upcoming_milestones | Upcoming milestones | — | days 90 (1–730); limit 8 (1–30); columns Milestone, Product, Owner, Date |
| uat_status | UAT status | — | view result / module / cycle / defects; severity colours critical RED, high `#ea580c`, medium AMBER, low SLATE. Empty "No UAT scenarios yet. Add them under the UAT tab or import the UAT sheet." |
| text_note | Text | 4×2 (2×1) | text (≤ 2000), size heading / body |

**Default template `status` — "Project status (default)"** (x, y, w, h): kpi_strip (0,0,12,2); phase_timeline (0,2,8,8); breakdown donut (8,2,4,5); gate_tracker (8,7,4,6); needs_attention (0,10,8,5); week_plan (0,15,8,6); coverage locations bar (8,13,4,8).

Validation (422 with these meanings): unknown setting; select not one of the options; multiselect not a list of distinct allowed values; number not an integer within min–max; text > 120 / longtext > 2000; product/location does not exist; layout keys only `version, filters, widgets`; filters only `product_id, location_id`; widget id `[A-Za-z0-9_-]{1,40}` and unique; positions inside the grid and ≥ the min size; no overlaps ("{A} overlaps {B}").

> Angular note: use a 12-column CSS grid (or angular-gridster2) with drag/resize; save with the `version` for optimistic concurrency and show the 409 text verbatim.

#### 7.6.8 Reports & exports (inside the Dashboard tab)

- Lists the 10 reports (7.7) with PDF / Excel / PowerPoint buttons.
- `PRODUCT_OPTIONAL` = coverage, attention, overdue → checkbox "only the product chosen above".
- Period options for next_week: this_week, next_week, next_month (no this_month).
- Without `dashboards:export`: "Your role can read the dashboards but not export them."

---

### 7.7 Report catalogue and renderers

#### 7.7.1 Catalogue (`modules/dashboards/reports.py`) — 10 reports

Every report: subtitle `"{customer · }{project} · status as of {dd-Mon-YYYY}{extra}"`; extra note "Grace days: {g}. Generated from the project database on {dd-Mon-YYYY}; nothing in this report is typed in."

| key | Label | KPIs | Tables (columns) |
|---|---|---|---|
| overall | Overall project status | Overall completion, Total phases, Completed activities, In-progress activities, Overdue activities, Upcoming milestones | Phases [Area, Phase, State, % done, Start, End, Items, Done, Late items]; "Overdue activities", "Upcoming milestones", "Due in the next 14 days" [Activity, Phase, Product, Owner, Original, Current, Days late, Status]. Payload adds health; pptx_kind overall |
| product | Product-wise status (needs product; else 422 "Choose a product for this report") | Overall completion, Items done, Overdue / start delayed, Next gate, Go-live | Phases; Sign-off date tracker [Gate, Planned, Actual, State, Owner, Responsibility]; Blueprint approvals [Set, Gate, Approver, Planned, Submitted, Approved, Status, State]; Needs attention [Severity, Item, Action owner, Action status, Latest action] |
| timeline | Project timeline | Phases, Tasks and milestones, Tracker events | Phases; Tasks and milestones [Phase, Task, Type, Owner, Product, Baseline start, Baseline finish, Current start, Current finish, Actual start, Actual finish, Status, Days late, Slipped (days)]; Tracker milestones [Product, Event, Planned, Actual, Responsibility, SPOC]. Note "Baseline dates are never overwritten; current dates follow the latest approved revision." |
| gates | Sign-off date tracker | Tracker sign-off dates, Sign-off dates done, Sign-off dates overdue, Blueprint approvals, Approved, Approvals overdue | Sign-off dates and go-live [Product, Gate, Planned, Actual, State, Owner, Responsibility]; Blueprint approvals [Set, Gate, Product, Approver, Planned, Submitted, Approved, Status, State, Days late] |
| coverage | Department and location coverage | Coverage, Planned, Completed, Activities | Dept x location coverage (cells "pct% (c/p)", row "All departments", column "All locations"); Locations compared [Location, Planned, Completed, Coverage %]; Activities [Activity, Department, Location, Responsible, Planned, Completed, %] |
| attention | Needs attention | Items, High severity, With an action, Without an action | [Severity, Kind, Item, Action owner, Action status, Action due, Latest step, By] |
| next_week | Next week plan (takes period) | Activities, Workstreams, Overdue carry-overs | [Workstream, Activity, Detail, Owner, Type, Due / target, Days late, Status, % complete] |
| overdue | Overdue activity list | — | Overdue activities; Start delayed [Activity, Phase, Product, Owner, Original, Revised, Current, Days late, Status]; without product also "Delayed items, all sources" [Source, Item, Product, Owner, Party, Due, Baseline, Days late, Slipped (days)] |
| uat | UAT status | Scenarios, Pass rate, Executed, Failed, Blocked, Overdue to run, Open defects | Results by module / by cycle [Name, Total, Passed, Failed, Blocked, Retest, In progress, Not run, Pass rate %]; Scenarios [ID, Scenario, Module, Cycle, Tester, Planned, Executed, Result, Defect ref]; Defects [Ref, Defect, Scenario, Severity, Status, Raised, Owner, Target, Closed, Resolution] |
| deliverables | Reports, prints and integrations | Integrations, Integrations overdue, Integrations done, Reports + prints, Reports overdue, Reports done | Integrations [Integration, Partner, Direction, Technology, Product, Owner, Status, Target, Revised, Actual, UAT status, Days late]; Reports + prints [Name, Type, Module, Folder, Product, Owner, Status, Target, Revised, Actual, UAT status, Days late] |

#### 7.7.2 Common renderer constants (`export_reports.py`)

Colours: NAVY `#0B1F4B`, BLUE `#1E3A8A`, GREEN `#16A34A`, AMBER `#D97706`, RED `#DC2626`, GREY `#94A3B8`.
Cell words (`CELLS`): overdue → Overdue, done → Done, open → Open, due → Due soon, planned → Planned, approved → Approved, high → High, medium → Medium.

#### 7.7.3 Excel report

- Sheet **"Summary"**: A1 title (bold 14 pt, navy); A2 subtitle (grey `#64748B`); KPI label/value rows from row 4; then "About this report" with notes merged across A–F.
- One sheet per table: header bold white on `#1E3A8A`; dates `dd-mmm-yy`; column widths 10–60; freeze A2; autofilter.
- Sheet names: strip `[]:*?/\`, max 28 chars, de-duplicated.
- **Formula-injection guard**: values starting with `=`, `+`, `-`, `@` are written as text.

#### 7.7.4 PDF report

- A4 landscape, 12 mm margins. Title 18 pt navy; subtitle 9 pt grey.
- Health badge LATE / AT RISK / ON TRACK when the payload has health.
- KPI table on `#F1F5F9`.
- Gantt drawing: quarter bands navy, month letters, bars at alpha 0.3 with done fill, red today line; 26 rows per chunk; legend line.
- Tables: header BLUE, zebra white / `#F8FAFC`. Empty tables skipped except "Needs attention" ("Nothing to show.").
- Footer "WFX Flow · {code} · {title} · report date …" and "Page n". Non-Latin-1 symbols are replaced.

#### 7.7.5 PowerPoint routing

| Report | Slides |
|---|---|
| overall | summary_slide first, then overall_slides, then table slides |
| timeline | overall_slides + table slides (empty tables kept) |
| product | product_slide only |
| next_week | week_slides only |
| others | table slides: 13 rows per slide, max 150 rows, KPI strip (max 7) on the first page; when cut, footer "… more rows are in the Excel export." |

#### 7.7.6 PPTX slides (`export_pptx.py`, 13.333 × 7.5 in, blank layout 6)

Colours: NAVY `0B1F4B`, BLUE `1E3A8A`, GREEN `16A34A`, AMBER `D97706`, RED `DC2626`, GREY `94A3B8`, LIGHT `F1F5F9`, INK `1E293B`. `STATE_COLOR`: done green, in_progress amber, overdue red, upcoming grey. `GATE_COLOR`: done green, overdue red, due amber, planned grey.

Common parts:
- Header: title 20 pt navy + subtitle 10 pt grey.
- KPI strip: tiles on LIGHT, border `CBD5E1`, value 20 pt, label 8 pt.
- Footer legend: Completed / "In progress (fill = % done)" / "Overdue / planned start passed" / Upcoming + line "% = {formula} · Source: imported plan and trackers · Report date … · {extra}".
- Timeline: quarter bands "Q1 2025" navy, month letters, area label in blue ("ALL" for Project-wide), bars (in progress = LIGHT bar with amber fill to pct), span label when wider than 0.55 in, ★ stars, status text, red "Today" line; 30 rows per slide.

| Slide | Content |
|---|---|
| overall_slides | Title "{customer or name}  ·  Project Status (n/N)"; KPIs top right: OVERALL, COMPLETED, IN PROGRESS, OVERDUE PHASES, UPCOMING; timeline |
| product_slide | "{code}  —  Coverage & Status"; KPIs Overall completion, Plan tasks + tracker events done, Items overdue / start delayed, Next gate, Go-Live; timeline of first 22 rows; "Sign-Off Date Tracker" panel (9 gates, chips Done / Overdue / Due / Planned); "Needs attention" (6 bullets) |
| week_slides | "{label}  —  Plan"; navy period pill; 4 groups per slide; 7 cards per group; seq circle red for carry-over else navy; tags Due / Starts / Ends / Planned / "OVERDUE {d} d · was due"; overflow "+ n more in the web view"; empty "Nothing is due in this period." |
| delay_slide | "Delay Dashboard"; KPIs Delayed items + per source ("(later)" when unavailable); ageing bars (amber first 3 buckets, then red); By party; By product; "Most delayed" 11 rows "+n d vs plan" |
| summary_slide | navy cover band + teal line `17B9C4`; "PROJECT STATUS REPORT · AS OF …"; name 26 pt; "code · customer"; HEALTH box; GO-LIVE box `16336F` with "{n} days to go" / "{n} days past"; KPIs OVERALL COMPLETE, DONE, IN PROGRESS, OVERDUE, START DELAYED, UPCOMING MILESTONES, PHASES; stacked completion bar "{done} of {all} activities done · {reasons}"; lists "Needs attention: most overdue" (red) and "Coming up: next milestones" (blue), 7 rows each, empty "Nothing late." / "No milestones ahead."; footer health-rule text |

#### 7.7.7 Week plan Excel (`export_xlsx.week_plan`)

- Sheet "Week plan". Row 1 "{project}: {label} plan" (bold 13). Row 2 "{start} to {end} (weeks run Monday to Sunday) · report date {as_of}".
- Header row 4 (white on `1E3A8A`): #, Workstream, Activity, Detail, Owner, Responsibility, Type, Due / target, Days late, Status, % complete. Widths 5, 22, 52, 46, 20, 18, 18, 13, 10, 12, 11.
- Type words: due "Due", starts "Starts", ongoing "In progress, ends", planned "Planned", carry_over "Overdue carry-over". Status: Planned / In progress / Done.
- Freeze A5. Footer "{n} activities. {note}". Formula-injection guard.

> Angular note: keep all rendering server-side (Python libraries or a .NET/Node equivalent if the backend is also rewritten). The front end only calls the endpoint and saves the blob with the `Content-Disposition` file name.

---

### 7.8 Reports centre and status report

#### 7.8.1 `/reports`

- PageContainer title "Reports". Stats: Projects, Due in 14 days, Open risks, Late plan tasks, Average progress.
- View tabs: "All projects" / "One project" / "Effort"; URL `?view=` and `?project=`.

**All projects** (`GET /reports/portfolio`):
- Health stacked bar and filter chips (with %).
- Search placeholder "Search code, name, customer or owner"; Customer select; Status select (ACTIVE / DRAFT / ON_HOLD / CLOSED); "Excel" (portfolio.xlsx with the filters); "Print".
- Sortable table: Project, Health (+ first reason), Progress, Late plan tasks, Due in 14 d, Open risks, Go-live, All reports (link to One project). Default sort: health (red first), then late desc. tfoot totals.

**One project** (`ProjectReports`):
- Selects: Project, Product, Week plan period. At-a-glance strip.
- "Status and schedule" cards: Status report → `/reports/{id}`; Gantt; Project plan (+ xlsx `/plan-export`, §5); Project dashboard; "Summary and detailed views" (`/view-export?view=summary|detailed`, §5).
- "Management reports" cards = the 10 reports with PDF (primary) / Excel / PowerPoint.
- Without export right: "Your role can open these reports but not download them."

**Effort** (`EffortReport`): From / To dates (error "The end is before the start."), button "Excel (2 sheets)", stats Hours logged / Man-days / People, bars "Most effort by person" (`#17b9c4`), table by project/person/month.

#### 7.8.2 `/reports/[id]` — printable status report

Data: `GET /projects/{id}/summary` (§5), `GET /projects/{id}`, `GET /insights/projects/{id}`.

| Block | Content |
|---|---|
| Toolbar | back link "All reports for {code}"; PDF / PowerPoint / Excel of the overall report (as_of today, needs `dashboards:export`); Print |
| Cover | gradient `#0b1f4b → #16336f → #0f6f7a`; "Project status report · as of {date}"; name; "code · customer · status · Started {date}"; Health box (text `#4ade80` / `#fbbf24` / `#f87171`); Go-live box with "{n} days to go" / "{n} days past" |
| Numbers | progress ring in the health colour; "{done} of {total} tasks done"; tiles In progress, Not started, Late plan tasks, Due in 14 days, Open risks & issues; stacked bar |
| In short | health reasons, task counts, next milestone |
| Timeline | Gantt from `insight.timeline` |
| Milestones | table Milestone, Progress, Ends, Late; aside "{n} of {m} complete" |
| Needs attention / Coming up | late tasks top 10 with days badge; "Coming up · next 14 days" |
| Footer | health-rule text (see 7.14) |

#### 7.8.3 Portfolio and effort endpoints (`/reports`)

| Method & path | Params | Notes |
|---|---|---|
| GET `/reports/portfolio` | `as_of`, `status`, `health` | cached per user; row `{id, code, name, customer, status, owner, go_live, health, progress, total, done, late, due_soon, blocked, reasons, open_risks}`; totals `{projects, red, amber, green, late_tasks}` |
| GET `/reports/portfolio.xlsx` | same | sheet "Portfolio": Code, Project, Customer, Status, Owner, Go-live, Health, Progress %, Tasks, Done, Late, Due in 14 days, Open risks and issues, Why. Health fills red `F8D7D5`, amber `FCE3C8`, green `D6EFDD`; header bold white on `231C4F`; freeze A2; date "dd mmm yyyy"; width ≤ 60 |
| GET `/reports/effort` | `from`, `to` (default from = first of month − 62 days), `project_ids` | rows by project / person / month: hours, man_days |
| GET `/reports/effort.xlsx` | same | sheets "Effort by person" and "Effort by project" (health words On track / Watch / Over / n/a) |

---

### 7.9 Management KPIs and weekly logs (`core/kpis.py`, `api/kpis.py`)

#### 7.9.1 Task closures

`record_closure(task)` writes a **TaskClosure** when a task becomes Done:
- `closed_on` = actual_finish or today
- `on_time` = closed_on ≤ due
- `remarks`, `files` (count), `responsible_ids`

`closures(a, b)` = the latest closure per task in [a, b] while the task is still Done, plus legacy done tasks found by actual_finish. **Proof** = remarks not empty **and** files > 0.

#### 7.9.2 Who is "management"

- `management_users(project)`: heads of the project hierarchy tree on the `wfx` side (§8); else hierarchy-team levels marked `is_management`; else the top level that has people; else the project manager.
- `customer_management(customer)`: tree heads on the customer side; else marked levels of the customer team; else its top level.

#### 7.9.3 Weekly logs

- Kinds: `customer_update` (to the customer) and `management_review` (to management). Status `draft → sent → reviewed`. Unique (kind, customer_id, week_start).
- `draft_logs(week)`: creates or refreshes drafts for each customer with OPEN projects (runs Mondays, 7.12.1).
- `build_summary(customer, week)`: closures; per project `closed`, `slipped` (open with due ≤ week end), `next_week` (open, start ≤ next Sunday and due ≥ next Monday), up to 15 tasks each; totals `{closed, with_proof, slipped, next_week}`.
- **CSV** (UTF-8 with BOM): Project, Task, Closed on, Due, On time (yes/no), Closed by, Remarks, Files.
- **Recipients**: customer_update → customer recipients (7.12.4) + project managers; management_review → management on both sides. De-duplicated by e-mail.
- **send_log**:
  - rebuilds the summary;
  - attachments: the CSV, and for customer_update also the closed tasks' files (max 15 files / 15 MB in total);
  - subject "Weekly update · {customer} · week of {dd Mon YYYY}" or "Management review · {customer} · week of {dd Mon YYYY}";
  - body: the note; "Closed: {n} task(s), {m} with remarks and files. Slipped: {x}. Planned next week: {y}."; up to 40 closed lines; an Effort section per project; slipped lists;
  - queues the e-mails; for management_review also notifies each reviewer "Please review: {head}" with link `/?tab=kpis`;
  - status → sent.
- **review_log**: status reviewed, `review_comment`, `decision_open`.

#### 7.9.4 `compute(customer, week)` — KPI groups

Each KPI `{key, group, label, value, total, pct, unit, hint, items (≤ 200), note}`; `pct = round(n × 100 / total)`.

| Group / key | Label | Hint (formula) |
|---|---|---|
| team / planned_closed | Planned this week, closed | Tasks due this week that are Done ÷ tasks due this week |
| team / closed_proof | Closed with proof | Closures this week with closing remarks and at least one file ÷ all closures this week |
| team / on_time | Closed on time | Closures on or before their due date ÷ closures that had a due date |
| team / overdue | Overdue now | Open tasks past their due date ÷ open tasks (uses `assess` with task grace, excludes archived; note = top 3 by person) |
| mail / updates_on_time | Customer updates sent on time | Customers whose update for the week of {prev} was sent by Tuesday ÷ customers with active projects |
| mail / mails_delivered | Mails delivered | Weekly-log e-mails the mail server accepted ÷ weekly-log e-mails (note when SMTP missing: "E-mail sending is not configured, so nothing leaves the outbox yet") |
| mail / mails_with_files | Mails with proof attached | Weekly-log e-mails carrying at least one file ÷ weekly-log e-mails |
| management / reviews_in_time | Reviews done in time | Management reviews marked Reviewed within 2 days of being sent ÷ reviews sent |
| management / escalations_handled | Escalations handled | Tasks escalated in the last 30 days that are now Done ÷ tasks escalated |
| management / notices_read | Management reading notices | Escalation, 5-day delay and digest notices to management (30 days) that were opened ÷ sent |
| management / open_decisions | Decisions open over 2 weeks (unit count) | Reviews that asked for a decision more than 14 days ago and still have it open |
| overall / on_track | Projects on track | Projects with a green health ÷ active projects |
| overall / progress | Progress (unit pct_value) | Done plus half of what is in progress, over every dated item of the active projects (the same rule as each project) |
| overall / milestones_month | Milestones met this month | Milestones due this month that are Done ÷ milestones due this month |
| overall / escalated_open | Escalated tasks open (unit count) | Open tasks that have moved up the hierarchy because they are late |

Also returned: `pm_evaluation` per project — `pm, pm_active, update {status | missing, sent_at, on_time (sent by Tuesday = week start + 1 day), sent_by, files (= attachments − 1, the CSV not counted), closed, with_proof}, review {status, sent_at, reviewed_at, reviewed_by, in_time (≤ 2 days), comment, decision_open}, score 0–2`; plus `week_start, week_end, logs_week` (previous Monday), `projects`, `statuses`.

`weekly_table(week)`: one row per customer — tasks grouped by phase ("No milestone" when none) with `files_list`; teams (OrgTeam — side customer when the department name is "customer"; root OrgNodes as "Team {who}"; project HierarchyTeam; customer `wfx_team` and `customer_team`; de-duplicated, §8); management both sides; `team_mail` and `management_mail` `{log_id, status | missing, sent_at, remarks, recipients, attachments, reviewed_by, reviewed_at, decision_open}`. Totals: customers, update_sent, review_sent, review_done.

#### 7.9.5 KPI endpoints

| Method & path | Permission | Body / params | Errors / notes |
|---|---|---|---|
| GET `/kpis` | projects:read | `customer_id`, `week` | 7.9.4 |
| GET `/kpis/weekly-logs` | projects:read | `week` (default last Monday), `customer_id` | returns `can_send` (projects:write or admin), `can_review` (admin or management) |
| POST `/kpis/weekly-logs/draft` | projects:write | `{week, customer_id}` | 404 "Customer not found" |
| GET `/kpis/weekly-table` | projects:read | `week` | 7.9.4 |
| GET `/kpis/weekly-logs/{id}/csv` | projects:read | — | file `update|review-{customer[:30]}-{week}.csv`, spaces → `_` |
| POST `/kpis/weekly-logs/{id}/send` | projects:write | `{note ≤ 4000}` | 409 "This log has already been sent"; audited |
| POST `/kpis/weekly-logs/{id}/review` | projects:read | `{comment ≤ 4000, decision_open}` | 409 "Send it first"; 403 "Only management of this customer's projects can review it" |
| any `/kpis/weekly-logs/{id}…` on a hidden log | — | — | 404 "Weekly log not found" |

---

### 7.10 My work (`/my-tasks`, `components/mywork/*`)

#### 7.10.1 Page frame

- PageContainer title **"My tasks"**, description "Everything that is yours, across every project, in the order it needs you.", breadcrumb "My tasks".
- Header actions: **"Add task"** (switches to the Individual tab and opens the add dialog) and **"Add to my calendar"**.
- Tabs: **Individual tasks** (`individual`), **Project tasks** (`project`), **Support tasks** (`support`, §8), **Timesheet** (`timesheet`). Tab from URL `?tab=` first, else `localStorage["wfx.mytasks.tab"]`; default `individual`.

**Add to my calendar dialog** — title "Add my tasks to my calendar", description "Your dated tasks appear as all-day events and update by themselves."
- `GET /calendar-feed` → `{url}`: read-only input "Your private link" (placeholder "Getting your link…") and a Copy button; toasts "Link copied." / "Could not copy. Select the link and copy it."
- Steps: Outlook: Add calendar → Subscribe from web → paste; Google Calendar: Other calendars → From URL → paste; calendar apps refresh every few hours.
- Warning: "Keep this link to yourself: anyone who has it can see your task names and dates."
- "Make a new link" → confirm "Make a new link? The old one stops working, so calendars using it must be set up again." → `POST /calendar-feed/reset` → toast "New link ready." (Calendar feed endpoints: §5.)

#### 7.10.2 Project tasks tab

Data: `GET /my/tasks[?include_done=true]`, `GET /my/detail-items[?include_done=true]`, `GET /my/approvals` (approvals, §6).

**Bucket tiles** (click toggles a filter; count + uppercase label):

| key | Label | Hint | Tone |
|---|---|---|---|
| overdue | Overdue | Past their date. Start here. | danger |
| today | Today | Due today | warning |
| upcoming | Next 7 days | Coming up this week | info |
| later | Later | Dated further out | lavender |
| nodate | No date | Set a date so it can be tracked | neutral |

**Filters:** project chips ("All ({n})" + "{code} ({n})" per project, shown when > 1 project); search "Search my tasks" (title, project code, phase); role select "Any role" / "I am responsible" / "I am following" / "Assigned to me"; checkbox "Show completed"; view toggle **List / My week**; group toggle **By project / By due date**; counter "{shown} of {total} task(s)".

**Waiting for your approval ({n})** panel (peach): task link, project badge, "asked by {name}", the request note in quotes, and the approve/reject DecideBar (§6). Under it: "You are waiting on {n} approval(s): {task (approver)}, … and more."

**Task row:**
- Done checkbox (non-milestones where my role is responsible or assigned). Tick → CloseTaskDialog (closing remarks + files, §5) → `PATCH /projects/{pid}/my-work/{wid}` `{status:"done", percent_complete:100, remarks}` → toast "Done: {title}". Untick → `{status:"in_progress"}` → "Reopened: {title}".
- Title (◆ prefix for milestones; struck through when closed) linking to `/projects/{pid}?tab=Plan&task={id}`; second line "{phase or 'No milestone'} · {status}" and "{n} waiting on this" (tooltip = waiting task titles).
- Badges: project code (brand); roles Responsible / Following / Assigned.
- When text: overdue "{d} day(s) late" (red bold); no finish "No date"; else "Today" / "Tomorrow" / "In {d} days"; plus the date.
- "I'm blocked" → dialog "What is blocking you?" (textarea ≤ 1000, placeholder "For example: waiting for the customer to approve the scope"; "Mark as blocked" enabled at ≥ 3 chars) → `{status:"blocked", reason}` → toast "Marked as blocked. The people who follow this task have been told." When blocked the button is "Unblock" → `{status:"in_progress"}` → "Unblocked."

**By project**: a card per project (sorted by code): badge + name link (`?tab=Plan`), "{open} open", "{n} overdue" (red), "· {n} detail lines"; tasks, then a "Detail lines" sub-list.
**By due date**: a card per bucket (tone chip, hint, count), plus a "Detail lines" card ("Lines inside a task's detail view where you are the responsible person").

**Detail line row:** checkbox → close dialog (heading "Close this line", entity `detail_row`) → `POST /my/detail-items/{row_id}/done {done, remarks}`; title (or "Untitled line") linking to the task; "in {task}"; planned date.

**My week view:** ← / "This week" / → with "{Mon} – {Sun}"; lane "Earlier and still open ({n})" (current week only); 7 day columns (today ringed), tasks due that day coloured overdue = danger, blocked = warning, else lavender.

**States:** none → "Nothing is assigned to you" / "When someone makes you responsible for a task, or adds you to follow one, it shows up here with its due date." / "Open the projects"; filtered to nothing → "No task matches" / "Try a different filter, or clear the search." / "Clear filters". Loading: 5 tile skeletons + a block. Error: ErrorState with retry.

#### 7.10.3 Individual (ad-hoc) tasks tab

Tasks outside any project. Title "Individual tasks ({open count})", sub "Your own tasks, outside any project. Give one to anyone; no team needed."; checkbox "Show done"; button "Add task". Loading "Loading…"; empty "No individual tasks yet. Press Add task to make one and give it to anyone."

Row: round checkbox (disabled without `can_edit`; done → `PATCH {status:"open"}` toast "Reopened."; open → Close dialog); title; line "To {assignees or 'nobody'} · responsible {names} · by {creator} · {last remarks line}"; paperclip count; date "done {actual}" / "revised {date}" / "planned {date}" / "no date" (red when `is_late`); delete icon for the maker (confirm `Delete "{title}"?`).

**Task dialog** (title "Add task" / "Individual task"; description "A task outside any project. Give it to anyone; no team needed." / "Made by {name}. Outside any project."):

| Field | Control | Rule |
|---|---|---|
| Task name * | text, placeholder "What needs doing?" | required ("Write a task name"), ≤ 300 |
| Assigned to * | multi-combobox from `/my/adhoc/people` ("{name} · {designation}") | ≥ 1 ("Assign it to at least one person"), ≤ 50 |
| Responsible | multi-combobox | ≤ 50 |
| Notification users | multi-combobox | ≤ 50 |
| Planned date | date | — |
| Revised date | date, hint "If the plan moved" | — |
| Actual date | date, hint "When it was done; setting it closes the task" | — |
| Remarks | textarea | ≤ 4000 |
| Attachments | drop zone "Drop files here or Choose files"; before the first save files queue as "added on save" (max 20) | extensions and size as workspace files (§5) |

Toasts "Task added. The people on it were told." / "Task saved.". Read-only users see "Close" instead of "Cancel".

**Close dialog** "Close this task": Remarks * (≥ 3 chars, placeholder "What was done?") + files → uploads then `PATCH {status:"done", closing_remarks}` → "Task closed. The people on it were told."

Backend rules (`api/adhoc.py`): visible to admin, the maker and everyone on it; editable by admin, maker, assignees, responsible; delete by admin or maker. Only ACTIVE users (422 "Only active users can be put on a task"). Creating with an actual date makes it done. Closing sets actual_date = today if empty and appends closing remarks. Reopening clears actual_date unless one is sent. `is_late` = open and (revised ?? planned) < today. Notices (kind `assignment`, link `/my-tasks`): "{actor} gave you a task: {title}" to newly added people; "{actor} closed: {title}" to everyone on it plus the maker.

#### 7.10.4 Timesheet tab

Data: `GET /my/timesheet[?week=YYYY-MM-DD]`.
- Nav: ‹ (Previous week), "This week", › (Next week), range like "30 Nov – 6 Dec 2026" (year once unless the week spans two years).
- Table: sticky "Task" column (project code, task link, "Planned {n} man-day(s)"); 7 day columns (weekday + day number, weekends shaded, today highlighted); "Total". Cells: number inputs 0–24 step 0.5, disabled outside `editable_from`…`editable_to` with tooltip "You can only log time up to today" or "Time can be logged from {date} to today. Ask your admin if you need to change older days."
- Cell border: invalid red, changed brand. Text "Use a number from 0 to 24"; "{n} unsaved change(s)"; buttons "Discard", "Save" → `PUT /my/timesheet {cells:[{work_item_id, date, hours}]}` → "Saved {n} change(s)."
- Footer "Day total": > 24 red ("More than 24 hours in one day"); > hours_per_day amber ("More than a normal day of {h} hours").
- Summary: "This week: {h} hours = {md} man-days (a day is {hpd} hours). You can log time from {date} up to today."
- With `require_logging`: "Logging time is required: nothing is logged yet for {weekdays}." (past weekdays in the window with zero hours).
- Unsaved and leaving: confirm "You have hours that are not saved. Leave this week and lose them?" plus a `beforeunload` guard.
- Empty: "No tasks to log time on this week" / "Tasks you are responsible for or assigned to show up here, so you can note the hours you spend on them."

Backend rows: tasks I am responsible for / assigned to / logged time on this week; not milestones; must count for effort; closed tasks only with time or a finish this week; not-started tasks starting after the week are skipped. Sorted by project code, then finish. Save is all-or-nothing: 404 "Task not found", 403 "You are not on the task “{title}”"; audited. Settings `hours_per_day`, `require_logging`, `log_back_days` (default 14) via admin `GET/PUT /admin/effort` (§5/§6).

#### 7.10.5 Detail-line done rule (`set_line_done`)

- DONE_WORDS: done, complete, completed, closed, approved, signed off, signed-off. OPEN_WORDS: in progress, in_progress, open, pending, not started, planned.
- Sets the line's status column and its done-date column (a date column flagged `done_date`, else one whose name contains "actual" but not plan/target/due/start/revised). Remarks are appended to `_remarks`.

#### 7.10.6 My-work endpoints

| Method & path | Permission | Notes |
|---|---|---|
| GET `/my/tasks` | signed in | `include_done`, `project_id`, `as_of`, `size ≤ 1000` (500). Mine = responsible_user, WorkItemPerson kind responsible, or assignee (followers excluded). Bucket order: overdue → nodate → today (finish ≤ today) → upcoming (≤ +7) → later. Adds `roles`, `waiting` (open successors, max 5), `waiting_count`. Sort: bucket, finish, project code, title. Returns `{as_of, counts, total, items}` |
| GET `/my/detail-items` | signed in | `{items (≤ 500), open, done}` |
| POST `/my/detail-items/{row_id}/done` | signed in | `{done, remarks}`; 403 "This line is not assigned to you" (unless admin or picked in a person column); 404 "Line not found" |
| PATCH `/projects/{pid}/my-work/{wid}` | projects:read + mine | `{status ≤ 30, percent_complete 0–100, remarks ≤ 4000, reason ≤ 1000}`; 403 "This task is not assigned to you"; blocked needs reason ≥ 3 (422 "Say what is blocking you (a few words)") and appends "Blocked: {reason}"; closing remarks are appended; empty → 422 "Send a status, a percentage or remarks"; moving to in_progress/blocked sends a `progress` notice to followers |
| GET / PUT `/my/timesheet` | projects:read | 7.10.4; ≤ 500 cells; hours 0–24 |
| GET `/my/adhoc/people` | signed in | ACTIVE users `{id, name, designation, account_type}` |
| GET `/my/adhoc` | signed in | `include_done`; newest first, ≤ 1000 |
| POST `/my/adhoc` | signed in | 201 |
| PATCH `/my/adhoc/{id}` | editor | 403 "Only the maker, the assigned or the responsible people can change this task"; `status` open \| done; `closing_remarks ≤ 2000` |
| DELETE `/my/adhoc/{id}` | maker / admin | 204; 403 "Only the maker can delete this task" |
| GET/POST `/my/adhoc/{id}/files`, GET/DELETE `/my/adhoc/{id}/files/{fid}` | viewer / editor | 422 "File type '{ext}' is not allowed"; 413 "File is larger than {n} MB"; 422 "File is empty"; 404 "File not found" / "The stored file is missing" |

Hidden ad-hoc tasks return 404 "Task not found".

---

### 7.11 Notifications

#### 7.11.1 Bell (`NotificationsBell`)

- Polls `GET /notifications/unread-count` every 30 s; the dropdown loads `GET /notifications?size=15`.
- Badge colour `var(--orange)`; "9+" above 9.
- Reading fires the window event `wfx:notifications-read` so other widgets refresh.
- Empty "You have no notifications."; footer link "See all notifications" → `/notifications`.

#### 7.11.2 `/notifications` page

- Description: "Delayed tasks escalated to you, and the Monday digest. Each one is also e-mailed."
- **NotificationSettings** table (7.11.3): switches per channel plus a pause date.
- Tabs **All / Unread**; "Mark all read".
- Kind badges: escalation "Escalation" (warning), digest "Weekly digest" (brand), info "Info".
- Expanding shows the body and "Open the project" (the `link`).
- **Admin only — "Delay escalation (Admin)"**: "Preview now" (dry run) and "Run for real…" (confirm) → shows the run report; e-mail outbox with status counts; mail server status; test e-mail form; warning when not configured.

#### 7.11.3 Per-user channel settings (`core/notify_prefs.py`)

| Group | Label | Hint | Kinds | Default app / email / whatsapp | App locked on |
|---|---|---|---|---|---|
| assignment | Work given to me | Assigned or taken off a task or detail line, a date moved, or a reminder about pending work | assignment, date_moved, reminder | on / on / on | yes |
| approvals | Approvals | Someone asks for my approval, or decides on my request | approval | on / on / on | yes |
| delays | Delays and escalations | Late tasks, late notices to the project manager and top management, escalations | delay3, delay5, escalation, digest | on / on / on | yes |
| progress | Progress on work I follow | Someone finishes or updates a task or line I follow | progress | on / on / off | no |
| mentions | Mentions and comments | Someone tags me, or comments on a task I follow | mention, comment | on / on / off | no |
| weekly | My weekly summary | Every Monday: overdue, due next week, done last week | weekly | on / on / on | no |
| other | Everything else | Register items and other updates | any other kind | on / on / off | no |

Stored in UserPref key `notify.settings`. `pause_until` holds e-mail and WhatsApp until after that date (bad value → 422 "pause_until must be a date (YYYY-MM-DD)").

#### 7.11.4 Endpoints (`/notifications`)

| Method & path | Permission | Notes |
|---|---|---|
| GET `/notifications` | signed in | `unread`, `size ≤ 200` (50) → `{items [id, kind, title, body, link, project_id, created_at, read], unread}` |
| GET `/notifications/unread-count` | signed in | count |
| GET / PUT `/notifications/settings` | signed in | `{groups [key, label, hint, locked_app, app, email, whatsapp], pause_until, has_whatsapp, whatsapp_number}` |
| POST `/notifications/read-all` | signed in | `{marked}` |
| POST `/notifications/{id}/read` | owner | 404 "Notification not found" |
| POST `/notifications/escalation/run` | admin account type | body `{dry_run (default true), as_of, project_id}` → report |
| POST `/notifications/digest/run` | admin | same body |
| POST `/notifications/completed/run` | admin | same body |
| POST `/notifications/weekly/run` | admin | same body |
| POST `/notifications/delay-notices/run` | admin | same body; also rule follow-ups |
| GET `/notifications/email-status` | admin | `{configured, host, port, from, login (bool)}` — never the password |
| POST `/notifications/test-email` | admin | `{to}`; 422 "Enter a valid e-mail address"; subject "WFX Flow test e-mail"; kind info → `{status, to}` |
| GET `/notifications/outbox` | admin | `{items, counts by status}` |
| GET `/notifications/whatsapp-outbox` | admin | items |

---

### 7.12 Escalation, notices, weekly mails and scheduler (`core/escalation.py`)

#### 7.12.1 Settings and scheduler

| Setting | Default |
|---|---|
| escalation_timezone | Asia/Kolkata |
| escalation_run_hour | 18 |
| escalation_step_days | 2 (working days between steps) |
| digest_hour | 9 |

Environment variable **names** only: `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` (default display name "WFX Flow" with a local no-reply sender), `WHATSAPP_PROVIDER`.

Tick every 60 s. Each job is claimed by writing the run date into an `app_settings` key, so it runs once even with several workers.

| When (local tz) | Job | Claim key |
|---|---|---|
| daily, hour ≥ 18 | run_escalations | `escalation_last_run` |
| daily, hour ≥ 18 | send_delay_notices + rule follow-ups | `delay_notice_last_run` |
| daily, hour ≥ 18 | trash purge (§1) | `trash_purge_last_run` |
| Monday, hour ≥ 9 | send_weekly_team_mail | `weekly_team_last_run` |
| Monday, hour ≥ 9 | send_weekly_completed | `weekly_completed_last_run` |
| Monday, hour ≥ 9 | draft weekly logs for last week (7.9.3) | `weekly_logs_last_run` |
| Monday, hour ≥ 9 | send_weekly_digest | `digest_last_run` |

> Angular note: the scheduler is backend-only. Keep it as a hosted background service with the same claim keys.

#### 7.12.2 `queue_email` and `notify`

- `queue_email` stores an **OutboundEmail**: `sent` on success; `failed` when an SMTP host is set but sending failed; `not_configured` when there is no SMTP host.
- `notify(user, kind, title, body, link, project_id, work_item_id)`:
  1. load the user's prefs for the kind's group;
  2. create a Notification (if the app channel is off, `read_at` is set at once);
  3. e-mail when the user is ACTIVE, has an e-mail, wants it and is not paused: body + "\n\nOpen: {frontend_url}{link}";
  4. WhatsApp when the user has a number and wants it (body ≤ 1000) → OutboundWhatsApp.

#### 7.12.3 Delay test

`due` = revised finish or planned finish; not closed; `today > add_working_days(due, grace, project calendar)` (§6). `days_late` = calendar days past due. Only **ACTIVE** projects run; others are reported in `skipped_projects` as "the project is {Status}, not Active"; without a hierarchy team: "it has no hierarchy team, so there is nobody above to escalate to".

#### 7.12.4 Customer recipients

Customer-side tree people of the customer's DRAFT/ACTIVE/ON_HOLD non-copy projects; `customer_team` members; customer `contact_email`; `notification_emails`. Placeholder or invalid addresses (domain `placeholder.invalid`, or containing "needs-email") are dropped. De-duplicated.

#### 7.12.5 `run_escalations(as_of, dry_run, project_id)`

1. Tasks no longer delayed get their step cleared (`reset`).
2. Skip a task escalated less than `step_days` working days ago.
3. Holder = the owner assignee, else the responsible user.
4. `_next_up`: with a project tree (§8) → the node above; holder on no level → the project manager (level "Project owner"); else the nearest higher level with active users. None → `no_one_above`; at the top → `at_top`.
5. `_apply`:
   - new person becomes assignee role **owner**; old owner becomes **helper**; `owner_name` updated;
   - `escalation_step += 1`, `escalated_at = today`, add a TaskEscalation row;
   - link `/projects/{pid}?tab=Plan&task={id}`;
   - fact text: "{code} · {title}\nDue {date}, {d} day(s) late (the grace of {g} working day(s) has passed).\nHeld by {name|nobody}; escalated to {level} (step {n})."
   - targets (kind escalation): "Delayed task escalated to you: {title}" + "It is now yours; the earlier owner stays on it as a helper." (first target) or "{name} now owns it." (others);
   - holder and watchers (notification persons or `notification_user_id`): "Task escalated: {title}";
   - if `responsible_party` = customer: e-mail customer recipients "Delayed task on {code}: {title}", body "A task held by your team is {d} day(s) past its due date ({date}).\n\n{title}\nProject: {name}\n\nPlease update us." (kind escalation).
6. Report `{as_of, dry_run, moved, reset, at_top, skipped_projects, no_one_above}`.

#### 7.12.6 `escalated_tasks(pid)`

Items `{id, title, step, since, owner, level, days_late, moves: [{step, from, to, level, at}]}`, sorted by step descending; served at `GET /projects/{pid}/escalations`.

#### 7.12.7 Weekly mails and delay notices

| Job | Recipients | Content |
|---|---|---|
| send_weekly_digest (Mon) | top hierarchy level with people, else the project manager | "Weekly delay digest, {date}"; per project "{code} · {name}: {n} delayed task(s), {m} escalated"; up to 10 lines "  - {title} ({d} d late, due {date}, step {n})", then "… and {n} more". Notification kind digest: "Weekly delay digest: {total} delayed task(s) in {n} project(s)" |
| send_weekly_team_mail (Mon) | each responsible person | "Your week, {date}" with Overdue (finish < today), "Due in the next 7 days", "Done in the last 7 days" (max 15 each). Kind weekly "Your week: {n} overdue, {m} due soon, {k} done", link `/my-tasks` |
| send_weekly_completed (Mon) | followers + the level above each doer, excluding the doers | completed tasks and detail lines (`_done`, `_done_on`) in the last 7 days; per project, max 12 lines "(by …)". Kind weekly "{n} task(s) and {m} detail line(s) completed this week" |
| send_delay_notices (daily) | `delay3` → responsible people + project manager after project field `notice_pm_after` (default "3"); `delay5` → top level after `notice_top_after` (default "5") | Title "{n} working day(s) late: {title}"; body "{code} · {title} was due {date} and is now {n} working day(s) late." Once per task per kind. Wait choices (`automation.wait_over`): 0 "straight away" (skipped here), 1–6 working days, 1w, 2w, 1m, off "never" |

---

### 7.13 Data models owned here (base conventions in §2)

| Model | Fields |
|---|---|
| Notification | id, user_id, kind (20), title (300), body, link (300), project_id, work_item_id, created_at, read_at; index (user_id, read_at) |
| OutboundEmail | id, to_email (255), subject (300), body, kind, status (sent / failed / not_configured), created_at, sent_at, notification_id, attachment_count, weekly_log_id |
| OutboundWhatsApp | id, to_number (32), body, kind, status, created_at, sent_at, notification_id |
| TaskEscalation | id, work_item_id, project_id, step, from_user_id, to_user_id, level_name (120), days_late, at |
| TaskClosure | work_item_id, project_id, closed_on, due, on_time, remarks, files (count), closed_by, responsible_ids, created_at |
| WeeklyLog | kind (customer_update / management_review), customer_id, week_start, status (draft / sent / reviewed), note, summary, recipients, attachments, sent_at, sent_by, reviewed_at, reviewed_by, review_comment, decision_open; unique (kind, customer_id, week_start) |
| DashboardLayout | name (120), scope (personal / project / management), owner, project_id, config JSON `{version, filters, widgets[]}`, version (optimistic lock) |
| AdhocTask / AdhocFile | title (300), created_by, assignee_ids / responsible_ids / notification_ids (JSON id lists), planned/revised/actual dates, remarks, status open/done, created_at; file: task_id, filename, content_type, size_bytes, storage_name, uploaded_by, created_at |
| UserPref `notify.settings` | per-group channel flags + pause_until |

Exact column types and nullability of TaskClosure, WeeklyLog and DashboardLayout: see §2.

---

### 7.14 Discrepancies and open points

1. **Health footer text is wrong.** The status report footer and the PPTX summary footer say "green ≤ 10%, amber ≤ 25%, red above". The code makes **any** late item amber (7.2.3). A 10% threshold exists only as the PPTX fallback when health is missing. Show the real rule in the rebuild.
2. The `reports.py` docstring says "eight" reports; there are **ten**.
3. `GET /kpis` `groups` KPIs (7.9.4) are computed but not shown in the current UI.
4. The Dashboard tab's report period options omit `this_month`, though the API accepts it.
5. The red health word differs: UI "Off track", Excel "Late", badge "LATE".
