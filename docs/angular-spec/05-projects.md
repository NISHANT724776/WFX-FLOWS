## 5. Projects: list, create/edit, project workspace tabs

**What this section covers**

- 5.1 Project entity summary, status codes, project colour and the "needs review" (Data Fix) rules
- 5.2 Project list screen (`/projects`): filters, saved filters, cards/table, copy flow, Data Fix banner
- 5.3 Create / edit project form (`/projects/new`, `/projects/{id}/edit`), calendar preview, validation
- 5.4 Project copy, plan versions, delete, project workbook import
- 5.5 Access gate for every `/projects/{id}/…` URL (module/action mapping, view-only, customers)
- 5.6 Project page shell: header, actions menu, tab strip, `?tab=` / `?kind=` URL parameters, TAB_ALIAS, quick-add, activity log
- 5.7 Overview tab (Summary + Dashboard): setup health, health card, KPIs, attention lists, milestones, effort panel
- 5.8 Plan tab wrapper (Plan / Weekly plan, workload) – the plan grid itself is §6
- 5.9 Delivered tab (delivery records: delivery items, BRD, helpdesk, gaps, discussions, scope, actions)
- 5.10 Pending tab (pending items / dependencies)
- 5.11 UAT tab (cycles, runner, scenarios, defects, sign-off)
- 5.12 Reports tab (integrations, reports & prints, Gantt)
- 5.13 Files tab, Chat tab, Archive tab (lifecycle: archive / trash / purge)
- 5.14 Governance pieces (stage, grace, RACI, detailed view, trackers)
- 5.15 Effort (man-days) – project-level
- 5.16 Project team / viewers / org (data side; canvas UI is §8)
- 5.17 Complete endpoint catalogue for this section

All API paths below are relative to `/api/v1`. "PRJ" means the project id path segment `{id}`. Dates are ISO `YYYY-MM-DD` on the wire; display format is defined in §9. Permissions keys are defined in §3.

---

### 5.1 Project entity, statuses and derived values

The table/columns are in §2 (`projects`, `project_products`, `project_locations`/sites, `project_departments`, `project_workspace`, `user_project_access`, `project_stage_history`, `project_phases`). This section lists the behaviour.

#### 5.1.1 Status codes

| Code | Label | Badge tone | Legacy words mapped to it on import / old data |
|---|---|---|---|
| `DRAFT` | Draft | neutral (grey) | `planned`, `draft` |
| `ACTIVE` | Active | success (green) | `active`, `in progress` |
| `ON_HOLD` | On hold | warning (amber) | `on hold`, `on_hold`, `hold` |
| `CLOSED` | Closed | info (blue) | `closed`, `completed`, `complete`, `done` |

Default on create = `DRAFT`. Status is only editable in the edit form (not on create). Portfolio effort queries exclude `CANCELLED`/`ARCHIVED` (legacy values; not offered in UI).

#### 5.1.2 Project codes

- Generated server side: `PRJ-0001`, `PRJ-0002` … (prefix `PRJ-`, 4-digit zero padded, `max(existing)+1`).
- A code can be supplied only by imports (pattern `^[A-Za-z0-9_.\-]+$`, max 50). Duplicate → 409 `Project code X already exists`.
- The code can never be changed after creation (PATCH with a different code → 422).

#### 5.1.3 Project colour (deterministic per project id)

Palette `HUES` (12): `#1f2a44, #3e6b5c, #4a6488, #5d5683, #7a3b3b, #2f5a7a, #5a6b3e, #6b4a5e, #3c5a6e, #56657d, #4a5568, #2e5e5a`.

```
h = 0
for each char c of project.id: h = (h * 31 + charCode(c)) >>> 0   // unsigned 32-bit
colour = HUES[h % 12]
```
Used for: the 1.5px gradient bar at the top of the project header, the animated tab underline, the project card accent.

#### 5.1.4 Derived/output fields (`GET /projects`, `GET /projects/{id}`)

| Key | Meaning |
|---|---|
| `id`, `code` (= `project_code`), `name`, `description`, `status` | |
| `customer_id`, `customer_name`, `customer_code` | |
| `owner_user_id` (= `manager_id`), `owner_name`, `owner_photo_url` | owner = project manager |
| `start_date`, `go_live_date` (= `target_go_live`) | |
| `grace_days` (= `delay_grace_days`) | project-wide grace (working days allowed after a target before "late") |
| `days_to_go_live` | `go_live_date − today` in calendar days (negative = past) |
| `effort_budget_md`, `hours_per_day` | see 5.15 |
| `calendar_id`, `calendar_name`, `primary_location_id`, `current_stage` | |
| `version` | optimistic-lock counter |
| `created_by`, `needs_review`, `review_notes` | Data Fix |
| `copy_pending`, `copied_from {id, code, name}` | unsaved copy |
| `product_chips[] {id, code, name, color_count, size_count}` | |
| `locations[] {id, code, name, city, is_primary}` | |
| `departments[] {id, code, name}` | |
| `team_id`, `team_name` | support/product team (§8) |
| `products`, `sites` | legacy arrays (full response only) |
| `my_access` | detail only: `full` or `view` |

**Field-level hiding**: if the user's field rules (§3, `field_modes` for entity `project`) mark a field hidden, these keys are removed from the response: owner → `owner_user_id, manager_id, owner_name`; go_live_date → `go_live_date, target_go_live, days_to_go_live`; and likewise `grace_days`, `calendar`, `start_date`, `status`, `name`, `needs_review`.

#### 5.1.5 "Needs review" (Data Fix) rules — `problems(project)`

A project is flagged `needs_review = true` with `review_notes` = the problems joined by `"; "` (cut to 500 chars) when any of these hold:

1. `no owner`
2. `owner is not an active internal or admin user`
3. `start or go-live date missing`
4. `go-live is before start`
5. `status 'X' is not one of DRAFT, ACTIVE, ON_HOLD, CLOSED`
6. `customer is inactive`
7. `a product is not mapped to the customer`
8. `a location is not mapped to the customer`
9. `the primary location is not one of the project's locations`

Recomputed on every PATCH and by `POST /projects/data-fix/rescan`. New projects are created with `needs_review = false`.

---

### 5.2 Project list (`/projects`)

#### 5.2.1 Header

- Title **Projects**; description "Every implementation, with its customer, owner, products and dates."
- Button **New project** (visible with `projects:create`) → `/projects/new`.

#### 5.2.2 Data Fix banner (only with `projects:create`)

- Loads `GET /projects/data-fix` → `{count, items[{id, code, name, customer_id, notes}]}`.
- If `count > 0`: warning banner "N older project(s) need(s) review (Data Fix)" with **Show / Hide** toggle; expanded list shows `CODE · name — notes` and a **Fix** link to `/projects/{id}/edit`.

#### 5.2.3 Filters

| Filter | Control | Query param | Notes |
|---|---|---|---|
| Search | text, placeholder "Search code or name" | `q` | 250 ms debounce; server does `ilike` on name and code |
| Customer | searchable combobox, first option "All customers" | `customer_id` | hidden for customer users; options need `master:read` (from customers master, §4) |
| Owner | select "All owners" + `GET /projects/owners` | `owner_id` | |
| Status | select: "All statuses", Draft, Active, On hold, Closed | `status` | |
| Go-live from / to | two date inputs | `go_live_from`, `go_live_to` | |
| Needs review | checkbox | `needs_review=true` | only with `projects:create` |
| Clear | button | — | resets all filters, page 1 |

Server also supports `start_from`, `start_to`, `sort` (`name|code|start_date|go_live_date|status|created`, default `created`), `dir` (`asc|desc`, default `desc`), `page`, `size` (default 50, max 200). **The list screen requests `sort=go_live_date&dir=asc&size=12`.**

Visibility: customer users only get projects of their own customer; internal users get projects they have access to (§3); an unsaved copy (`copy_pending`) is shown only to the user who created it.

#### 5.2.4 Saved filters

- Stored in `localStorage` key `wfx_projects_filters` (array of `{name, filters}`), per device.
- "Save" asks with a prompt "Name this filter" → toast "Filter saved on this device".
- Menu lists saved filters (click applies; × removes). Empty text: "None yet. Set some filters, then save them."

#### 5.2.5 View toggle

Cards / Table, stored in `localStorage` key `wfx_projects_view` (`cards` default). Count line "N project(s)".

#### 5.2.6 Card content

- Accent in project colour; `CODE` (mono, small), name (link to `/projects/{id}`), customer name, owner avatar + name.
- Status badge (5.1.1 tones).
- **DaysBadge** (go-live countdown):

| Condition | Tone | Text |
|---|---|---|
| status `CLOSED` | neutral | Closed |
| `days_to_go_live < 0` | danger | "N day(s) past go-live" (N = abs) |
| `= 0` | warning | Go-live today |
| `1…30` | warning | "N day(s) to go-live" |
| `> 30` | info | "N day(s) to go-live" |
| no go-live | — | not shown |

- Product chips: first 4 `product_chips` (code), then "+N".
- Dates: Start → Go-live.
- Actions (kebab/buttons): Open, Edit (`projects:write`), **Copy** (`projects:create`), Delete (`projects:create`, 5.4.3).

#### 5.2.7 Table columns

Code · Name · Customer · Owner · Products · Start · Go-live · (days badge) · Status · actions. Same actions as cards.

#### 5.2.8 Copy flow on the list

1. Click **Copy** → `POST /projects/{id}/copy` (5.4.1).
2. Toast: "X copied as Y. Check the name, then Save to keep it." (X = original code, Y = new code).
3. A draft card is inserted right after the original: dashed border, badge "Unsaved copy", editable name input (max 200, prefilled "Copy of {name}"), text "Copied from CODE", buttons **Save** and **Discard**.
4. Save → empty name → toast error "Give the project a name"; else `POST /projects/{newId}/copy/save {name}` → toast "Y saved as a Draft project".
5. Discard → `DELETE /projects/{newId}/copy` → toast "Copy discarded".

#### 5.2.9 Empty states & paging

- With filters: "No projects match" / "Try fewer filters."
- No filters, can create: "No projects yet" / "Create the first project."
- No filters, cannot create: "No project has been assigned to you yet."
- Pager: **Previous** · "Page X of Y" · **Next** (12 per page).

---

### 5.3 Create / edit project form

Routes: `/projects/new` (needs `projects:create`, else message "Creating a project needs the Projects: Create permission. Ask an Admin.") and `/projects/{id}/edit` (needs `projects:write` and not view-only, else "Editing a project needs the Projects: Edit permission.").

Layout: form on the left in numbered section cards, **Schedule preview** aside on the right (sticky). Unsaved-changes guard on navigation (browser `beforeunload` + in-app link interception).

#### 5.3.1 Fields

| # | Section | Field (label) | API key | Type / control | Req. | Default | Validation / notes |
|---|---|---|---|---|---|---|---|
| 1 | Basics | Project code | `code` | read-only text | — | generated | shown on edit only |
| 1 | Basics | Project name | `name` | text | ✔ | — | 1–200 chars. Client: "Enter the project name" |
| 1 | Basics | Customer | `customer_id` | searchable select of active customers | ✔ | — | "Choose a customer". Edit helper: "Cannot be changed once the project has plan tasks, pending items or date revisions." Changing it clears product/location selections |
| 1 | Basics | Owner | `owner_user_id` (alias `manager_id`) | searchable select from `GET /projects/owners` | ✔ | creator if internal/admin | helper "Active internal and admin users only. The owner is added to the project automatically." Client: "Choose the project owner" |
| 1 | Basics | Description | `description` | textarea 2 rows | | — | max 1000 |
| 1 | Basics | Status | `status` | select Draft/Active/On hold/Closed | | DRAFT | edit only |
| 2 | Products | Products | `product_ids[]` | toggle chips of the customer's **mapped** products (§4 customer↔product mapping) | | [] | chip sub-text "N colors, M sizes" |
| 3 | Locations | Locations | `location_ids[]` | toggle chips of the customer's mapped locations | | [] | star icon on a chip marks it primary |
| 3 | Locations | Primary location | `primary_location_id` | star toggle | | first selected | must be one of selected: "The primary location must be one of the selected locations" |
| 4 | Departments | Departments | `department_ids[]` | chips of active departments + already selected ones | | [] | inactive ones labelled "inactive" (may remain) |
| 5 | Milestones (create only) | Milestone template | `milestone_template_id` | select; first option "No template (start with an empty plan)"; options "name (N milestones)" + " · default" for the default template | | default template | templates are a master (§4/§6) |
| 6 (5 on edit) | Schedule | Start | `start_date` | date | ✔ | — | "Choose the start date" |
| | Schedule | Go-Live | `go_live_date` (alias `target_go_live`) | date, `min` = start | ✔ | — | "Choose the go-live date"; "Go-Live cannot be before the start date" |
| | Schedule | Grace days | `grace_days` (alias `delay_grace_days`) | integer | ✔ | 0 | 0–365 server; helper "Working days allowed after a target date before something counts as late." Client: "Grace days must be a whole number, 0 or more" |
| | Schedule | Calendar | `calendar_id` | select of active calendars | ✔ | auto | Auto-picked from the primary location (or the first location that has a calendar) until the user picks one manually; helper "Picked from X…" or "Weekly offs: …". "Choose a calendar" |
| | Schedule | Effort budget (man-days) | `effort_budget_md` | number, placeholder "e.g. 120" | | empty | 0–1,000,000. "Enter the man-days as a number, 0 or more" |
| | Schedule | Hours in a man-day | `hours_per_day` | number, placeholder "8" | | empty | >0 ≤24; client "Hours in a man-day must be between 1 and 24"; helper "Leave empty to use the company default (usually 8)." |
| 7 | Team and escalation (create only) | Team members, Escalation matrix | `team_user_ids[]` (≤200), `escalation[]` (MatrixStep) | see §8 (TeamEscalationFields) | | | |
| — | hidden | Current stage | `current_stage` | — | | | ≤200; normally via Stage panel (5.14.1) |
| — | hidden | Support team | `team_id` | — | | | §8 |

#### 5.3.2 Server validation (422 `{code:"validation", message, errors:{field: msg}}`)

| Field | Message |
|---|---|
| customer_id | "Choose an existing customer" / "This customer is inactive" (only when the customer is being set/changed) |
| owner_user_id | "Choose the project owner" / "The owner must be an active internal or admin user" |
| product_ids | "Not mapped to {customer}: names" / "Inactive product: …" |
| location_ids | "Not mapped to {customer}: names" / "Inactive location: …" |
| department_ids | "Unknown department" / "Inactive department: …" (a department already on the project may stay) |
| primary_location_id | "The primary location must be one of the selected locations" |
| go_live_date | "Go-live cannot be before the start date" |
| grace_days | "Grace days must be a whole number, 0 or more" / "Grace days cannot be more than 365" |
| calendar_id | "Unknown calendar" / "This calendar is inactive" |

#### 5.3.3 Create (`POST /projects`, `projects:create`) – server steps

1. Validate (5.3.2). Generate code `PRJ-NNNN`.
2. Owner defaults to the creator when the creator is internal/admin.
3. Calendar = given → else `calendar_for_locations(primary, locations)` → else the default calendar.
4. Insert project (status default DRAFT), product/location/department links.
5. Grant the owner `UserProjectAccess` level `full` (unless the owner already has global access).
6. Create the `ProjectWorkspace` row.
7. Apply the milestone template (creates phases/milestones, §6).
8. `link_team`, then `seed_for_new_project(team_user_ids, escalation)` (team + escalation matrix, §8).
9. If `current_stage` given → record stage history.
10. `needs_review = false`, audit row, notify owner.
11. Response 201 = project out (5.1.4).

**Client after create**: full-screen overlay "Project created" + code + "Opening its hierarchy and escalation matrix…", then navigate to `/projects/{id}?tab=Hierarchy` after 1.5 s (0.5 s when `prefers-reduced-motion`).

#### 5.3.4 Edit (`PATCH /projects/{id}`, `projects:write`, not view-only)

Body = any subset of create fields plus `version` (required for optimistic lock).

| Case | Response |
|---|---|
| `version` ≠ current | 409 `{code:"version_conflict", message:"Someone else changed this record while you were editing it. Reload to see their changes.", current_version}` → client toast "Someone else changed this project. The latest version is shown." and reloads the form |
| `code` differs | 422 |
| customer changes while project `has_activity` (any WorkItem, DependencyItem/pending item or DateRevision) | 409 `{code:"has_activity", message:"The customer cannot be changed: this project already has plan tasks, pending items or date revisions."}` → shown as error under Customer |
| customer changes and `product_ids` not sent | 422 `product_ids: "Products belong to the old customer. Choose the new customer's products."` |
| ok | `version += 1`, recompute needs_review/review_notes, audit; client toast "Project saved", go to `/projects/{id}` |

#### 5.3.5 Schedule preview (aside)

- Calls `GET /calendars/{calendar_id}/preview?from={start}&to={to}&customer_id&location_id={primary}` with 250 ms debounce whenever start/go-live/grace/calendar/location change (calendar engine §6).
- `to = go_live + min(max(grace*2 + 21, 21), 400)` days. If `go_live − start > 780` days → error "The window is too long to preview" (no call).
- Tiles: **Working days** (start→go-live) and **Go-Live with grace** (the date after adding `grace` working days).
- Timeline bar: plan segment in brand colour, grace segment in warning colour.
- Holiday chips in range, tone by holiday type: PUBLIC → danger, CUSTOMER → warning, LOCATION → info, PROJECT → brand.
- Warnings list: go-live on a weekly off / holiday; start on a weekly off / holiday; start = go-live (same day); fewer than 5 working days.

---

### 5.4 Copy, versions, delete, workbook import

#### 5.4.1 Copy (`POST /projects/{id}/copy`, `projects:create`)

- 409 "Save this copy before copying it again" if the source itself is an unsaved copy.
- New project: next `PRJ` code, `name = ("Copy of " + name)[:200]`, status DRAFT, `copy_pending = true`, `copied_from_id = source`.
- **Copied**: description, customer, start/go-live, owner, grace, date_rule, notice_pm_after, notice_top_after, effort_budget_md, hours_per_day, calendar, primary location, plan_columns, plan_layout, plan_view_id, team_id; products (with each product's go_live_date), locations, departments, access rows (the copier gets `full`), workspace, phases (name, sort, grace), and every non-deleted, non-archived task with: phase, product, title, responsible_party, owner_name, location label/id, delivery_mode, planned dates, duration, dependencies_text, resource_allocation, remarks, extra, sort_order, kind, percent_complete, effort_planned_md, effort_counts, grace_days, responsible_user_id, notification_user_id; parent links, responsible people, locations and assignees are re-mapped.
- Every copied task status is reset to `not_started`.
- **Not copied**: actual dates, statuses, date revisions, pending items, logs, comments, files.
- `POST /projects/{id}/copy/save {name?}` → `copy_pending=false`, `version+1`. `DELETE /projects/{id}/copy` → hard-deletes the unsaved copy.
- Save/discard only by the creator or an Admin: 403 "Only the person who made the copy can save or discard it"; 409 "This project is not an unsaved copy".

#### 5.4.2 Plan versions

- Created automatically when a workbook import overwrites the plan (5.4.4) and by plan snapshots (§6).
- `GET /projects/{id}/versions` → `{items:[{version, created_at, created_by, source, tasks, milestones, detail_lines, rows}], next}`.
- `GET /projects/{id}/versions/{v}` → same + `tasks_list` (≤500 `{title, status}`); 404 "Version not found".
- UI: header More menu → **Versions** → dialog "Versions of this project's plan": table Version · When · By · Source · Milestones · Tasks · Detail lines; clicking a row expands its task list. Empty: "No version yet…" (explains that a version is saved whenever the plan is overwritten by an import).

#### 5.4.3 Delete project

- Only with `projects:create`. More menu → **Delete**.
- Dialog: title "Delete CODE?"; description "This deletes the project for good, with its plan, trackers, files, chat and history. It cannot be undone."; danger box "**name** and everything in it will be removed. Copies made from it stay."; input "Type CODE to confirm" (case-insensitive match enables the button); button **Delete project** (danger).
- `DELETE /projects/{id}` → 204, audit row. Toast "CODE deleted", navigate to `/projects`.

#### 5.4.4 Import into this project (More menu → Import, `projects:write`)

Dialog "Import into this project":
1. Download template link (setup workbook template, §4).
2. Choose file (.xlsx).
3. Mode radio: **Add on to the data** (default) or **Overwrite the data** ("the current plan is saved as Version N first"). Overwrite requires ticking a confirmation checkbox.
4. Preview → `POST /setup-workbook/preview` (multipart `file` + `config` JSON `{project_id, mode, decisions, draft}`) shows per-sheet counts, problems, decisions (§4 Smart Import).
5. Commit → `POST /setup-workbook/commit` (same body). Done screen: version saved (if overwrite), credentials of any new users created (shown once), warnings.

#### 5.4.5 Project workbook (create a project from one Excel; `/project-workbook`)

All endpoints need `projects:create` + `master:write` + `imports:commit`.

- `GET /project-workbook/template` → `WFX_Project_Workbook_Template.xlsx`: sheets "Read me", "Project", the master sheets (§4) and the Teggra plan sheet (§6). Header fill `#1E2A78`, white bold.
- `POST /project-workbook/preview`, `POST /project-workbook/commit`: multipart `file` + `config`. Upload limit = `MAX_UPLOAD_MB` setting → "File is empty or too large".
- **Project sheet** columns: Customer*, Project code*, Project name*, Start date, Go-live date, Current stage, Grace days, Products, Sites. Exactly one data row.

| Error code | Meaning |
|---|---|
| project_sheet_missing | no "Project" sheet |
| missing_column | a header missing |
| no_project_row / many_project_rows | 0 or >1 rows |
| required | Customer, code or name empty |
| unknown_customer | customer not found (after masters in same file) |
| invalid_code | not `[A-Za-z0-9._-]{1,50}` |
| duplicate_project | code exists |
| invalid_date / date_order | bad date / go-live before start |
| invalid_number | grace not 0–60 |
| unknown_product / unknown_location | items split on `,` `;` or newline |

- Commit is blocked when: master sheets have problems; rejected master rows exist and `confirm_rejected` is not set; Project sheet has errors; the plan sheet does not match the Teggra template version.
- Commit order: masters → project → plan (Smart Import pipeline, `create_only`). Any failure rolls everything back: 409 "… Nothing was kept: undid …".

---

### 5.5 Access gate for project URLs

Every router mounted at `/projects` depends on `project_gate`; routers `register`, `automation` and `effort` also depend on `internal_only` (customer user → 403 "This part of the project is internal").

`project_gate` algorithm:
1. Take the path segment after `/projects/{id}/` → module via SEGMENT_MODULE; for `records/{kind}` use KIND_MODULE.
2. Map HTTP method to action: GET → `view` (`export` for `exports`/`view-export`/`dashboard-exports`); path ending `/decision` → `approve`; raci/hierarchy/escalation writes → `assign`/`edit`; POST → `create`; DELETE → `delete`; else `edit`.
3. Require permission `module.action` (§3 permission sets).
4. `ensure_project_access`: project must be visible to the user else **404 "Project not found"** (existence is not revealed). Customer users: only their customer's projects.
5. If the user's access level on this project is `view` and method ≠ GET → 403 "You have read-only access to this project". An Account Manager gets `view` on projects not assigned to them.

| Segment(s) | Module |
|---|---|
| work-items, phases, dependencies, revisions, grace, apply-milestone-template, team, escalations | plan |
| stage, products, sites | projects |
| detailed, dashboards, exports, view-export, widgets, dashboard-pref | dashboards |
| pending-items, pending-summary | pending |
| uat | uat |
| deliverables | reports |
| approval-gates, gap-specifications, tracker-events | trackers |
| links, link-suggestions | delivery |
| raci, hierarchy, escalation | raci |
| comments, attachments | comments |

| records/{kind} | Module |
|---|---|
| delivery-items, requirements, helpdesk-items, discussions, scope-decisions, action-items | delivery |
| gap-specifications, approval-gates | trackers |
| coverage-activities, week-plan-items | plan |
| uat-scenarios, uat-defects | uat |
| integration-items, report-items | reports |

---

### 5.6 Project page shell (`/projects/{id}`)

Loads `GET /projects/{id}` (with `my_access`). Load error → error box + link "Back to projects".

#### 5.6.1 Header

- Top: 1.5 px bar, linear gradient of the project colour (5.1.3) → transparent.
- Title: `CODE · name`.
- Subtitle: `Status label · Stage: {current_stage} · {start} – {go-live}` (parts omitted when empty).
- Right-side actions:

| Control | Visible when | Action |
|---|---|---|
| "View only" chip | `my_access == "view"` | — |
| Share | `projects.share` and not view-only | ShareProject dialog (5.16.1) |
| Edit project (link) | `projects:write` and not view-only | `/projects/{id}/edit` |
| More (⋯, aria "More actions") | always | menu below |

More menu items (in order): **Archive** (opens Archive tab; if allowed – 5.6.3) · **Project team (hierarchy)** (`projects:read`, not customer → `?tab=Hierarchy`) · **Import** (`projects:write`; 5.4.4) · **Versions** (5.4.2) · **Delete** (`projects:create`; 5.4.3).

#### 5.6.2 Tabs

Internal keys (order) and visible labels:

| # | Key | Label shown | Icon | In strip? |
|---|---|---|---|---|
| 1 | Summary | Overview | overview | yes |
| 2 | Dashboard | Dashboard | dashboards | **no** – reached via menu/alias; renders as the lower half of Overview |
| 3 | Plan | Plan | plan | yes |
| 4 | Delivery | Delivered | delivery | yes |
| 5 | Pending | Pending | pending | yes |
| 6 | UAT | UAT | uat | yes |
| 7 | Reports & integrations | Reports | reports | yes |
| 8 | Files | Files | box | yes |
| 9 | Chat | Chat | users | yes |
| 10 | Archive | Archive | archive | **no** – More menu only |

Selecting `Dashboard` shows the Overview and scrolls to element `#project-dashboard` after 400 ms.

**Visibility (`tabAllowed`)**

| Tab | Visible when |
|---|---|
| Summary | always |
| Dashboard | `dashboards.view` or `projects:read` |
| Plan | `plan.view` or `projects:read` |
| Delivery | not customer user and (`delivery.view` or `projects:read`) |
| Pending | `pending.view` or `projects:read` |
| UAT | `uat.view` or `projects:read` |
| Reports & integrations | `reports.view` or `projects:read` |
| Files, Chat | not customer user |
| Archive | not customer user and `projects:write` |

Disallowed tab (e.g. via URL) → PermissionDenied panel: "This tab is not part of your access" / "Your account does not include this part of the project."

**URL parameters**

- `?tab=<key>`: selects the tab; invalid keys fall back to Summary. Tab switching updates the URL with `history.replaceState` (no new history entry); `popstate` re-reads it. In Angular: use `router.navigate([], {queryParams:{tab}, replaceUrl:true, queryParamsHandling:'merge'})`.
- `TAB_ALIAS` (old links): `Log→Summary`, `Rules→Summary`, `Register→Summary`, `Dashboards→Dashboard`, `Overview→Dashboard`, `Trackers→Dashboard`, `RACI→Dashboard`.
- `?tab=Hierarchy` → opens the project hierarchy screen instead of the tabs (canvas, §8).
- `?kind=<slug>` → passed to the tab as its initial sub-view (e.g. `Delivery&kind=gap-specifications`, `Reports & integrations&kind=report-items`). `kind=next-week` opens Plan → Weekly plan.
- `?task=<id>` (with tab=Plan) opens that task's drawer (§6).

**Tab strip**: horizontal, scrollable; the active tab has an animated underline in the project colour (slides between tabs, 200 ms). **Chat** shows an unread badge from `GET /projects/{id}/chat/unread` polled every 20 s: red when it includes @mentions of me, otherwise neutral; shows `99+` above 99.

#### 5.6.3 Quick add ("+" next to tabs)

Visible when not customer user, `projects:write`, not view-only. Menu items depend on the tab (`TAB_ADDS`), always ending with "Something else…" (opens the full type list):

| Tab | Items |
|---|---|
| Summary | Task, Milestone, Pending item, UAT scenario, File |
| Dashboard | Task, Weekly item, Pending item, UAT scenario |
| Plan | Task, Milestone, Phase, Dependency, Weekly item |
| Delivery | Delivery item, Requirement, Helpdesk item, Gap/spec, Discussion, Scope decision, Activity |
| Pending | Pending item, Dependency |
| UAT | UAT scenario, Defect |
| Reports & integrations | Integration, Report |
| Files | File |
| Chat | Activity, File |
| Archive | — (no button) |

`SUB_FOR` maps each quick-add type to its record slug (e.g. requirement→`requirements`, helpdesk→`helpdesk-items`, gap→`gap-specifications`, defect→`uat-defects`, integration→`integration-items`, report→`report-items`) so the tab opens the right sub-view after creating. After a quick add the tab content reloads; if the current tab has unsaved inline edits, instead show toast "Created. Save or discard your edits, then refresh to see it." with action **Refresh now**. The quick-add dialogs themselves are generic record forms driven by the record specs (5.9.2) and the task dialog (§6).

#### 5.6.4 Activity log (FloatingLog / LogPanel)

- Floating button "Activity log" bottom-right (hidden for customer users) opens a right drawer.
- `GET /projects/{id}/log?area&entity_id&action&who&q&date_from&date_to&page&size`; CSV download with `format=csv` → `project-log.csv`.
- Areas filtered per tab: Summary = whole project; Dashboard = trackers; Plan = plan, details, approvals, comments; Delivery = delivery; Pending = pending; UAT = uat; Reports = reports; Files = files; Archive = actions archive/restore/delete/purge. On the hierarchy screen: "the hierarchy and rules" (areas rules, project).
- Each entry: who (avatar), relative time (`ago()`: "just now", "N min ago", "N h ago", "yesterday", then date), area chip (coloured by area), action text, change pills `field: old → new`; "Show all N changes" expands; "Show more" pages.

---

### 5.7 Overview tab (Summary + Dashboard)

Order on the page: SetupHealth card → Health card → KPI tiles → "Work that needs attention" → "Who has the work" → Milestones → anchor `#project-dashboard` section **"Dashboard and reports"** (Dashboards component, §7) → EffortPanel (not for customer users, 5.15).

Data: `GET /projects/{id}/summary?as_of={today}&trend=true`.

#### 5.7.1 Summary computation (server)

Tasks counted = non-milestone, non-deleted, non-archived work items.

```
es = revised_start  ?? planned_start
ef = revised_finish ?? planned_finish
grace = task.grace_days ?? phase.grace_days ?? project.grace_days
closed  = status_category in (done, cancelled) or actual_finish
overdue = !closed and ef + grace < as_of
started = actual_start or status_category in (in_progress, done)
start_delayed = !closed and !overdue and !started and es + grace < as_of
days_late = max(0, (as_of - ef) - grace)            // overdue rows
          | (as_of - es - grace)                     // start-delayed rows
late = overdue or start_delayed                      // sorted by days_late desc
due_soon = open and today <= ef <= today+14          // sorted by ef
```

**Health** (`project_insight`, `LATE_SHARE_RED = 0.25`):
- `none` (no dated data) → shown as green.
- **red**: late share of open items > 25 %, or go-live passed with items open, or the plan's last finish is after the target go-live.
- **amber**: any late item, or proposed date revisions waiting, or an open critical/high UAT defect (status open/in_fix/retest).
- **green** otherwise. `health_reasons[]` are human sentences generated for each triggered rule.

Response: `as_of, health, health_reasons, progress (0–100), late_by_source[{key,label,count}], late_items, open_items, counts{total, done, in_progress, not_started, blocked, late, overdue, due_soon}, go_live, late[≤10], due_soon[≤10], milestones[{id,name,total,done,late,finish,pct}], blocked_by_late[≤10]{id,title,waiting_on,waiting_on_id,days_late}, people[≤8]{user_id,name,open,late}` (sorted late desc then open desc), `register{kind:n}` (open/mitigating/in_progress/proposed), `approvals_waiting, attachments{count,bytes}, uat{scenarios,defects}`, and with `trend=true`: `prev{as_of (=as_of−7d), late, overdue, late_items}`. For customer users `people`, `register`, `approvals_waiting`, `attachments` are emptied.

#### 5.7.2 Setup health card

Shown only with `projects:write` and when not complete. `GET /projects/{id}/setup-health` → `{checks[{key, ok, label, detail, fix}], done, total}`.

Card: title "Finish setting this project up", "N of M done", text "Until these are done, some people will not hear about their work." Each failing check row shows label, detail and a fix button:

| Check key | Fix kind | Button | Action |
|---|---|---|---|
| drafts | setup | Review the drafts | `/masters/drafts` (§4) |
| access (only listed when failing) | access | Give them access | `POST /projects/{id}/sync-access` → toast with `granted[]` names |
| owner | edit | Edit project | edit form |
| team | edit | Edit project | edit form |
| assigned | assign | Assign all to one person | dialog "Assign all unassigned tasks" (person select from `GET /projects/{id}/team`, optional milestone, "Only unassigned" checkbox default on) → `POST /projects/{id}/bulk-assign {user_id, phase_id?, only_unassigned}` → toast "N tasks assigned"; server sends one notification "N tasks assigned to you in CODE"; user must be a team member and assignable |
| dated | plan | Open the plan | `?tab=Plan` |
| email | hierarchy | Set the customer hierarchy / Open customers | `?tab=Hierarchy` / customers master |

#### 5.7.3 Health card

- Health label: green "On track", amber "At risk", red "Off track" with matching tone; ProgressRing showing `progress` %.
- Badges: "as of {date}", "Go-live {date}".
- Reasons joined with " · ".
- Late-by-source chips (count > 0), click navigates to the tab via LATE_TAB: plan_task→Plan; tracker_event, approval_gate→Dashboard; pending_item→Pending; gap_specification, delivery_item→Delivery; uat_scenario, uat_defect→UAT; integration_item, report_item→Reports & integrations.
- Line: "X of Y tasks done, …(in progress, not started, blocked)".

#### 5.7.4 KPI tiles (5)

| Tile | Value | Help text (tooltip) |
|---|---|---|
| Late plan tasks | counts.late | "Plan tasks not done whose finish date (plus the project's grace days) has passed, or have not started although their start date has passed." |
| Overdue plan tasks | counts.overdue | "Plan tasks not done whose finish date (plus the project's grace days) has passed." |
| Late items (all sources) | late_items, sub "of N open items" | "Everything late across the plan, tracker sign-offs, gap specifications, integrations and registers. This drives project health." |
| Due in 14 days | counts.due_soon | |
| Waiting approval | approvals_waiting | |

Trend under late tiles (from `prev`): "▲ N vs 7 days ago" (red, worse), "▼ N vs 7 days ago" (green), or "same as 7 days ago".

#### 5.7.5 Work that needs attention

Segmented tabs **Late** / **Due in 14 days** / **Blocked**.
- Late row: title, milestone, owner, "starts N days overdue" (start-delayed) or "N days overdue".
- Due row: title, finish date.
- Blocked row: title, "waiting on {predecessor} (N days late)".
- Each title links to `?tab=Plan&task={id}`.
- Empty texts: "Nothing is overdue." / "Nothing is due in the next 14 days." / "Nothing is blocked by an overdue predecessor."

#### 5.7.6 Who has the work

Horizontal bar per person (≤8): late part red (`danger`), remaining open part brand; label "open · late".

#### 5.7.7 Milestones

Row per milestone: name, finish, `done/total`, percent bar coloured by state:

| State | Colour | Rule (in this order) |
|---|---|---|
| done | `#3e7a5c` | all tasks done |
| overdue | `#a8403c` | any late task |
| in_progress | `#2f5a7a` | some done |
| pending | `#b0843a` | it is the current (first open) milestone |
| not_started | `#7a8090` | otherwise |

#### 5.7.8 Empty project

If `counts.total == 0`: empty state "No tasks yet" / "Add milestones and tasks on the Plan tab, or import your tracker. The summary fills in by itself." with button **Go to Plan**.

---

### 5.8 Plan tab (wrapper)

- Sub-tabs (segmented): **Plan** | **Weekly plan**.
- **Plan** → the plan grid, Gantt, board, calendar, task drawer, bulk bar, approvals and rules: **see §6**.
- **Weekly plan**: explanatory note (what is due this week and next, per person), then:
  - **EffortWeek**: toggle This week / Next week; `GET /projects/{id}/effort/week?start={monday}` → `{start, people[{user_id, name, planned_md, available_md, over}]}`; one row per person with a load bar scaled to 1.5 × available (bar red when `over`), label "planned of available md".
  - Dashboards component with kinds `["next-week"]` (week plan dashboard, export PPTX/XLSX; §7).
- **Workload** view (opened from the plan toolbar, §6), documented here because it is a project component:
  - Controls: "Capacity per person per week" number 1–50 (default 5, stored in `localStorage` key `wfx_workload_cap`) "tasks"; "Show" select 4/8/12/16 weeks (default 8).
  - Legend chips: within capacity (success), a little over (warning), overloaded (danger).
  - Counted tasks: open, non-milestone, leaf tasks (a parent is counted through its sub-tasks). A task counts in each week between its effective start and finish; tasks already late count in "This week". Undated open tasks are reported: "N open task(s) have no dates, so they are not counted."
  - Rows per responsible user (tasks without one go to "Nobody yet", always last); sort by peak desc, then name. Row header: initials avatar, name, "peak N".
  - Cell colour: 0 → muted "·"; Nobody row → neutral; `n ≤ cap` success; `n ≤ cap×1.25` warning; above → danger bold.
  - Footer row "All people" totals. First column header "This week", the others the short Monday date.
  - Clicking a cell lists its tasks below: "{name} · this week / week of {date} (N tasks)"; each row: title, "milestone · status", and "Nd late" (red) or "start → finish"; clicking opens the task (§6).
  - Empty: "No open dated tasks in this period."

---

### 5.9 Delivered tab (Delivery records)

Hidden for customer users. Header select **View** listing the 7 delivery kinds with counts; button **Suggested links** (5.9.6). Default kind = `delivery-items` or `?kind=`.

DELIVERY_KINDS (in order): delivery-items, requirements, helpdesk-items, gap-specifications, discussions, scope-decisions, action-items.

Each kind is rendered by the generic **RecordsTab** (5.9.3) driven by a per-kind config (5.9.2). The same component is reused for UAT scenarios/defects, integrations, reports, approval gates, coverage and week-plan items.

#### 5.9.1 Record field types (server)

`str` (trimmed), `text` (long text), `date`, `uuid` (product/department/location/scenario/task id), `int:lo[:hi]`, `choice:a|b|c`. Unknown keys → 422. Required fields missing → 422 "Required: field, field". The revision (baseline) date cannot be edited after creation: 422 "'k' cannot be edited here; change the delivery date with a date revision". The baseline may be set at creation.

#### 5.9.2 Kinds

| Slug | type_name | UI label (singular) | Required | Search fields |
|---|---|---|---|---|
| delivery-items | delivery_item | Delivery items (delivery item) | description | description, external_id, module, tracker_ref |
| requirements | brd_requirement | Requirements (BRD) (requirement) | description | description, brd_serial, module, remarks |
| helpdesk-items | helpdesk_item | Helpdesk & operations (helpdesk item) | description | description, external_id, tracker_ref |
| gap-specifications | gap_specification | Gaps & specifications (gap specification) | description | description, external_issue_id, module, wfx_solution |
| discussions | discussion_item | Open discussions (discussion) | name | name, concern, module, remarks |
| scope-decisions | scope_decision | Out of scope (scope request) | customer_feedback | customer_feedback, original_scope, new_requirement |
| action-items | action_item | Actions (action) | title | title, description, owner_name, last_action |
| approval-gates | approval_gate | Sign-off dates (sign-off date) | name | name, approver_name, comments, gate_type |
| coverage-activities | coverage_activity | Coverage activities (coverage activity) | title, department_id, location_id | title, responsible_name, remarks |
| week-plan-items | week_plan_item | Week plan activities (planned activity) | title | title, owner_name, module, remarks, workstream |
| uat-scenarios | uat_scenario | UAT scenarios (UAT scenario) | title | title, scenario_id, module, tester, expected_result |
| uat-defects | uat_defect | UAT defects (defect) | title | title, defect_ref, description, owner_name |
| integration-items | integration_item | Integrations (integration) | name | name, partner, system, message_type, owner_name |
| report-items | report_item | Reports + prints (report or print) | name | name, folder, sub_folder, module, owner_name |

**Columns and filters (UI, `lib/records.ts`)**

| Slug | Table columns (label) | Filter facets |
|---|---|---|
| delivery-items | ID, Stream, Module, Description, Status, Helpdesk, Tech owner, Delivery date | Stream, Status category, Helpdesk category, Priority, Module, Tech owner |
| requirements | Sr, BRD serial, Requirement, Module, BRD status, In prototype, Responsibility, Target | Module, BRD status, In prototype, Responsibility |
| helpdesk-items | Kind, Helpdesk ID, Category, Description, Status, Responsibility, Target | Kind, Category, Status category, Responsibility |
| gap-specifications | Issue ID, Event, Module, Description, Priority, Spec status, Responsibility, Target, Approval | Event, Team, Module, Priority, Spec status, Responsibility, Approval |
| discussions | Topic, Type, Module, Concern, Responsibility, Target, Status | Type, Module, Status, Responsibility |
| scope-decisions | Customer feedback, Scope as agreed, New requirement, Decision, Decided by, Date | Decision, Decided by |
| action-items | Action, Owner, Priority, Due, Status, Latest action | Status, Priority, Owner |
| approval-gates | Set, Gate, Product, Approver, Planned, Submitted, Approved, Status | Set, Status, Approver |
| coverage-activities | Activity, Department, Location, Product, Responsible, Planned, Completed, % | Department, Location, Responsible |
| week-plan-items | Week of, Activity, Workstream, Owner, Module, Target, %, Status | Workstream, Owner, Status, Module |
| uat-scenarios | ID, Scenario, Module, Cycle, Tester, Planned, Executed, Result, Defect | Result, Module, Cycle, Tester |
| uat-defects | Ref, Defect, Scenario, Severity, Status, Owner, Raised, Target, Closed | Status, Severity, Owner |
| integration-items | Integration, Partner, Direction, Technology, Region, Owner, Status, Target, UAT | Status category, Direction, Technology, Partner, Region, Owner |
| report-items | Report / print, Type, Module, Folder, Sub folder, Count, Complexity, Owner, Status, Target, UAT | Status category, Type, Module, Folder, Complexity, Owner |

**Editable fields (server SPECS) and rules**

- **delivery-items**: external_id, stream, module, description (text), priority, product_id, functional_owner, product_owner, tech_owner, qa_owner, specs_responsibility, testing_responsibility, customer_discussion_status, functional_specs_status; dates spec_closure_date, spec_closure_actual, dev_initiation, dev_completion, qa_release, uat_release, customer_release, customer_uat_closure, actual_completion; texts dev_remarks, meeting_remarks, pd_remarks, remarks. Status from status master entity `delivery_item` (§4) plus a helpdesk status. Revision field label **Delivery date** (`delivery_target_date` baseline → `revised_target_date`). On create: `sources=["manual"]` and the target is derived (5.9.5).
- **requirements**: sr_no, brd_serial, description, module, brd_status, development_phase, covered_in_proto, responsibility, req_type, remarks. Revision **Target date** (`target_date` → `revised_target_date`). Closed when brd_status ∈ closed/completed/done.
- **helpdesk-items**: external_id, category, description, responsibility, target_date, remarks, request_from, division, request_date. Status entity `helpdesk_item`. Created with `kind = "open_point"`.
- **gap-specifications**: external_issue_id, event, team, module, development_scope, description, priority, category, wfx_solution (text), spec_status, remarks, responsibility, actual_date, submission_date, signoff_date, approval_status. Revision **Specs target date**. Closed when signoff_date set or approval_status starts with "approved".
- **discussions**: name (text), concern, responsibility, target_date, status (`open|decided|closed`), final_decision, meeting_remarks, remarks, module, item_type, functionality_status, product_id.
- **action-items**: title, description, owner_name, priority (`low|medium|high|critical`), due_date, status (`open|in_progress`), product_id, linked_work_item_id, source_type, source_id. Default sort due_date. Rules: the linked task must be in this project; every edit writes `last_action = "Edited: field, field"`; a resolved action cannot change status (409); an escalated action set back to open becomes in_progress.
- **approval-gates**: name, gate_type, product_id, approver_name, planned_date, submission_date, signoff_date, comments. Status field `approval_status` via status entity `approval_gate`. Rules: signoff date not before submission; a done-category status needs `plan:approve` and both submission and signoff dates; a "blocked" status needs Comments; reopening needs `plan:approve` and clears the signoff date.
- **coverage-activities**: title, department_id, location_id, product_id, responsible_name, planned_count (int ≥0, default 1), completed_count (int ≥0, must be ≤ planned), remarks. `%` = completed / planned.
- **week-plan-items**: title, workstream, owner_name, product_id, module, target_date, week_start, percent_complete (0–100), status (`planned|in_progress|done`), remarks, source_type, source_id. week_start must be a Monday (derived from target_date when missing); the target must fall inside that week. Sort week_start, target_date.
- **uat-scenarios**: scenario_id, title, module, functionality, scenario_type, source_ref, linked_cases, uat_role, product_id, business_objective, pre_condition, test_data, steps, expected_result, tester, cycle, planned_date, executed_date, result (`not_run|in_progress|passed|failed|blocked|retest`), actual_result, defect_ref, remarks. Rules: passed/failed need tester + executed_date (not in the future); failed needs actual_result; cannot be passed while it has open defects.
- **uat-defects**: defect_ref, title, description, scenario_id, product_id, severity (`low|medium|high|critical`), status (`open|in_fix|retest|closed|rejected`), raised_on, raised_by, owner_name, target_date, closed_on, resolution, remarks. Rules: scenario must be in the same project; closed_on ≥ raised_on; closing needs closed_on + resolution; rejecting needs resolution; closing the last open defect of a failed scenario sets the scenario to `retest`; an open defect cannot be raised against a passed scenario. Extra `age_days` while open.
- **integration-items**: name, company, process, documented, wfx_status, partner, system, direction (`inbound|outbound|bidirectional`), technology (label "Technology (API, SFTP, EDI…)"), message_type ("Message / object"), business_domain, region, endpoint, owner_name, product_id, start_date, actual_date, uat_status, remarks. Status entity `integration_item`. "Target date (baseline)" only on create; later via revision.
- **report-items**: name, report_type ("Type (report, print, form…)"), module, folder, sub_folder, complexity (`low|medium|high`), reports_count (int ≥0), owner_name, product_id, start_date, actual_date, uat_status, remarks. Status entity `report_item`. Same target rule.
- **scope-decisions**: customer_feedback, original_scope ("Scope as agreed"), new_requirement, reason, approval_status (`pending|approved|rejected`, label "Decision"), decision_owner, decision_date, remarks. Approve/reject needs `plan:approve` and decision_owner + decision_date.

**Computed extras per row** (`grace` = project grace):

| Kind | is_closed | is_overdue / days_late |
|---|---|---|
| delivery | 5.9.5 | delivery date + grace < as_of |
| brd / gap | see above | effective target (revised ?? baseline) + grace < as_of |
| discussion | status ≠ open | open and target < as_of (no grace) |
| action | resolved | not resolved and due < as_of |
| week plan | status done | target + grace < as_of |
| uat scenario | result = passed | result ∈ not_run/in_progress/blocked/retest and planned + grace < as_of; days_late = as_of − planned − grace |
| uat defect | closed/rejected | status ∈ open/in_fix/retest and target + grace < as_of |
| integration/report | status_category done/cancelled or actual_date | assess(target, revised, grace); also `slippage_days`, `effective_target_date` |

#### 5.9.3 RecordsTab (generic list)

- Toolbar: search "Search text, ID…" (server `q`); **Filters** button opening a floating panel: one multi-select per facet (values from `GET …/records/{kind}/facets`, top 60 values each), "Delayed only" checkbox (`overdue=true`), **Report date** (`as_of`, default today), **Show**: Active / Archived / Trash (`state`).
- Table: checkbox column, configured columns, **Flag** column (red "N d late" when `is_overdue`; "Closed" when closed), row click opens RecordDrawer. Inline cell editing of simple fields (`projects:write`): Enter/blur saves via PATCH, Esc cancels.
- Bulk bar: **Archive**, **Delete** (to trash), **Set field…** (field + value); in Archived/Trash view **Restore** and **Delete permanently** (purge, `projects:create`, confirm). Uses `POST /projects/{id}/lifecycle/{type}/bulk`.
- Pager, 50 per page.

#### 5.9.4 RecordDrawer

- Header: kind singular + title; status select (status master for kinds with a status entity, otherwise the choice field).
- Fields form (typed controls: text, textarea, date, number, select, reference select for products/departments/locations/scenarios).
- FlexFields (custom fields, §4); merge notes (when an import merged records); **Revisions** for kinds with a revision field: list (from → to, reason, by, proposed/approved/rejected) + "Revise" form (new date, reason*) → `POST …/records/{kind}/{rid}/revisions`; approval rules in §6.
- **Links**: linked records/tasks with link type; "Link to…" search (2+ letters) over plan tasks or any record kind; link types `related | same_ticket | parent_child | brd_discussion`; optional basis (≤300). Unlink ×.
- **Stage lifecycle row** (delivery items only, 5.9.5).
- Discussion (comments + attachments) and LifecycleBar (Archive / Move to trash / Restore / Duplicate / Delete permanently).

#### 5.9.5 Delivery lifecycle (delivery items)

| # | Stage | Date field |
|---|---|---|
| 1 | Customer spec closure | spec_closure_date (actual: spec_closure_actual) |
| 2 | Dev initiation | dev_initiation |
| 3 | Handover to QA | dev_completion |
| 4 | QA release | qa_release |
| 5 | Release to UAT server | uat_release |
| 6 | Customer UAT release | customer_release |
| 7 | Customer UAT closure | customer_uat_closure |

- Ticket closed = status or helpdesk status category done/cancelled, or actual_completion set. Started = status in_progress or done.
- Stage state: **done** if the ticket is closed, or (stage 1) spec_closure_actual is set, or (stage 2) work has started; **late** if date + grace < as_of; **upcoming** if dated; **none** if no date.
- Delivery date = the approved revision, else the baseline = first non-empty of customer UAT release → UAT release → QA release → dev completion.
- UI: row of 7 stage dots coloured done `#3e7a5c`, late `#a8403c`, upcoming `#2f5a7a`, none grey.

#### 5.9.6 Links and suggestions

- `GET /projects/{id}/link-suggestions` → suggested pairs from rules `helpdesk_id`, `parent_ticket`, `parent_ticket_helpdesk`, `brd_serial`, plus an `unmatched` count. Drawer lists each with a checkbox; **Link selected** → `POST /projects/{id}/links/bulk`.
- `POST /projects/{id}/links {source_type, source_id, target_type, target_id, link_type, basis}` errors: 409 "These records are already linked"; 422 "A record cannot be linked to itself".

#### 5.9.7 Tab ownership map (TAB_OF)

Used to deep-link records from dashboards and notifications: delivery, brd, helpdesk, gap, discussion, scope, action, coverage → Delivery; uat → UAT; integration, report → Reports & integrations; week_plan_item, approval_gate → Plan; pending → Pending.

---

### 5.10 Pending tab

Pending items are open points or dependencies waiting on someone (model `dependency_item`).

#### 5.10.1 Constants

| `pending_with` | Label |
|---|---|
| customer | Customer |
| wfx | WFX |
| external | External partner |
| internal | Internal team |

Statuses come from the status master for entity `pending_item` (§4). "Soon" = target within 3 days.

#### 5.10.2 Layout

1. Four owner cards (one per `pending_with`): Open · Overdue · Closed from `GET …/pending-summary` (`by_owner`). Clicking a card filters by it.
2. Filters: Search (description), **Open only** (default on), **Overdue only**, **Report date** (as_of), **WFX department** (options = project departments, else all active departments), "Showing: X ✕", button **Add pending item**.
3. Grid columns: Item, With / department, Owner, Target, Revised, Closed, Status, Flag (overdue "N d late" red; due within 3 days amber; closed green), Actions (Close, Move date, Notify, Open, Reopen as applicable).
4. Bulk actions: **Close**, **Pending with…**, **Owner…**, **Status…**, **Move to trash**.

#### 5.10.3 Fields (drawer / add form)

| Label | Key | Type | Req. | Rules |
|---|---|---|---|---|
| Pending with * | pending_with | select (5.10.1) | ✔ | |
| WFX department | department_id | select | | only when pending_with = wfx, else 422 "A department is only set when the item is pending with WFX"; "Unknown department"; "The department X is switched off" |
| Description * | description | textarea | ✔ | 1–2000 |
| Owner | owner_name | text | | ≤200 |
| Group / category | category | text | | ≤200 |
| Product | product_id | select (project products) | | |
| Target date (baseline) | original_target_date | date | | create only; later only via a revision |
| Actual closure date | actual_closure_date | date | | not in the future: 422 "The closure date is in the future" |
| Status | status | select | | default not_started |
| Remarks | remarks | textarea | | |
| Linked task | linked_work_item_id | task picker | | 422 "Linked task does not belong to this project" |

PATCH forbids unknown keys. `sync_closure`: setting Done fills the closure date with today; reopening clears it; entering a closure date sets Done; clearing it sets in_progress (or not_started).

**Move date**: New target date*, Reason* → `POST …/pending-items/{did}/revisions {target_date, reason}`; history with DateJourney (baseline → each revision) and Approve / Reject for proposed revisions (`plan:approve`, §6).

**Notify**: people (team members only, 1–50) + message (≤1000) → `POST …/pending-items/{did}/notify`; 422 "Pick people who work on this project"; 422 for closed items. Notification "Reminder: {description[:120]}" linking `/projects/{id}?tab=Pending`; updates notify_count and last_notified_at; appends "[dd Mon] Reminder sent to …" to remarks.

The drawer also shows FlexFields, Discussion and LifecycleBar. DELETE moves the item to the trash.

#### 5.10.4 Bulk endpoint and computed values

`POST /projects/{id}/pending-items/actions {ids (1–500), action close|reopen|status|update, closure_date?, status?, note? (≤2000), pending_with?, owner_name?, category?, department_id?}`, all or nothing; a note is appended to remarks as "[dd Mon] note". Returns `{done, skipped}`. Errors: "No Done status is set up for pending items", "Pick a status", "Nothing to change".

Row values: `effective_target_date` (revised ?? original), `is_overdue` (open and effective + project grace < as_of), `days_late`, `slippage_days`, `is_closed`, `department_name`.

---

### 5.11 UAT tab

Header: cycle chips ("All cycles" + one per cycle; dot signed off `#3e7a5c`, active `#2f5a7a`, planned grey) and **Download** buttons (ExportButtons `report="uat"`, 5.12.3). KPIs from `GET /projects/{id}/uat/summary?as_of&cycle&product_id` (scenarios, executed, passed, failed, blocked, pass rate, open defects by severity) plus "results by module / by cycle" stacked bars.

Result colours (UI): passed `#3e7a5c`, failed `#a8403c`, blocked `#5d5683`, retest `#b0843a`, in_progress `#2f5a7a`, not_run `#64748b` (bar track `#cbd5e1`). Labels: Passed, Failed, Blocked, Retest, In progress, Not run. Badge tones in the runner: passed green, failed red, blocked/retest amber, in_progress blue, not_run slate. Server-side exports use passed `16a34a`, failed `dc2626`, blocked `7c3aed`, retest `d97706`, in_progress `2563eb`, not_run `94a3b8`.

Constants: UAT_NOT_DONE = not_run, in_progress, blocked, retest; DEFECT_OPEN = open, in_fix, retest.

Sub-tabs: **Run tests** · **Scenarios** (RecordsTab uat-scenarios) · **Defects** (RecordsTab uat-defects) · **Cycles & sign-off**.

#### 5.11.1 Run tests (UatRunner)

- Left: queue from `GET /projects/{id}/uat/queue?cycle&mine&include_done&as_of` (overdue and retests first). Controls: Search "ID, title, module, tester" (client filter), checkbox "Only mine (name)", checkbox "Include passed and failed", text "N to show in {cycle}". Row: **ID** title; "module · tester (or 'no tester') · planned {date}"; result badge; "overdue" and "N open defect(s)" in red.
- Empty: "No scenarios match." (include done) / "Nothing left to test here. Tick “Include passed and failed” to see the rest."
- Right: RunPanel: heading `ID · title`, meta (module · functionality · cycle · "run by {uat_role}" · planned), result badge; red notice listing open defects "… It can pass once they are closed."; blocks Objective, Pre-condition, Test data; **Steps** parsed from `steps` (one per line; a leading "Step 1." / "1)" / "1:" is stripped) as checkboxes with "(x of n done)"; if none: "No steps written for this scenario. Add them under Scenarios."; Expected result box.
- Run form (write permission): Tester * (default scenario tester, else my name), Executed on * (date, max today, default today), "Actual result (needed for Fail and Blocked)" textarea (placeholder "What happened when you ran it").
- Buttons: **Pass** (green `#3e7a5c`; disabled while open defects, tooltip "Close its open defects first"), **Fail…** (opens fail box), **Blocked** (needs actual result; tooltip "Say what blocks it under Actual result"), **Started, not finished** (in_progress), **Skip ›**.
- Fail box: checkbox "Raise a defect for this failure" (default on); Defect title * (prefilled "ID: title", max 200 in UI, ≥3 chars), Severity (Critical/High/Medium/Low, default Medium), Fix owner, Fix by (date). Buttons "Record the failure and raise the defect" (or "Record the failure") and "Back".
- `POST /projects/{id}/uat/scenarios/{sid}/run {result passed|failed|blocked|retest|in_progress, tester, executed_date, actual_result, defect?{title 3–1000, severity, description, owner_name, target_date}}`. Server: failed/blocked need actual_result; a defect only with failed; defect ref auto-numbered `DEF-001`…; a run on a signed-off cycle is refused. Response `{defect: {defect_ref} | null}`. Toast "{ID} passed" / "{ID} failed; defect DEF-00N raised"; reload; move to the next scenario.
- "Run history (N)" collapsible (open when there are runs): Date, Cycle, Tester, Result, Defect, What happened — from `GET …/uat/scenarios/{sid}/runs` → `{runs, defects}`. Empty "Not run yet."

#### 5.11.2 Cycles & sign-off (UatCycles)

- `GET /projects/{id}/uat/cycles` → `{cycles, not_set_up, unassigned}`. Cycle names used by scenarios with no cycle record are offered with a **Set up** prompt; `unassigned` = scenarios without a cycle.
- Cycle form: Name * (1–60, unique → 409), Status (planned/active/closed), Start, End ("The cycle ends before it starts"), Entry criteria, Exit criteria (≤4000 each), Target pass rate % (1–100, default 95). Renaming moves its scenarios; reopening clears the sign-off. Delete → 409 while scenarios are in the cycle.
- Card per cycle: name, status badge, dates, progress bar (passed/failed/blocked/not run), exit checks with ✓/✗: all executed; pass rate ≥ target; no open critical/high defects.
- **Sign off**: Signed off by * (2–150), Sign-off date * (not in the future), Note, checkbox "Sign off with exceptions" (needs a note when checks fail) → `POST …/uat/cycles/{cid}/signoff {signoff_by, signoff_date, note, with_exceptions}` → status closed + stored snapshot.
- **Next cycle…** (carry): new cycle name (suggested by incrementing a trailing number, e.g. "Cycle 1" → "Cycle 2", else "X retest"), Which: "Not passed" (default) / "All", Start, End → `POST …/uat/cycles/{cid}/carry {to_name, which not_passed|all, start, end}` → `{moved, cycle}`.

---

### 5.12 Reports tab (Reports & integrations)

Title "Reports, prints and integrations" and a note: each item has an owner, a status and a target date; the target is the baseline and moves only through a dated revision with a reason, so slippage is measured against the original; late items appear on the Delays dashboard and the week plan.

#### 5.12.1 KPIs

`GET /projects/{id}/deliverables/summary?as_of` → `{available, formula, integrations:{total, by_status, overdue, due_in_14_days, closed, done_pct}, reports:{…, reports_count}}`.

Six tiles: Integrations (click selects integrations), Integrations overdue (colour `#a8403c` if > 0 else `#3e7a5c`; sub "N% done"), Integrations due in 14 days (`#b45309`), Reports + prints (sub "N in the inventory"; click selects reports), Reports overdue, Reports due in 14 days. When `available=false`: "No integrations or reports yet. Add them below, or import the integration register / reports inventory sheet under Smart Import."

#### 5.12.2 Body

- Segmented: **Integrations N** | **Reports + prints N** (initial from `?kind=report-items`).
- View toggle **Table** | **Gantt**; ExportButtons (`report="deliverables"`, file name `reports-and-integrations`); status breakdown line "n status · n status".
- Table = RecordsTab (5.9.3) of the kind.
- **Gantt** (DeliverablesGantt): loads `…/records/{slug}?size=200&as_of`; rows = items with any date, sorted by start; bar from start (or finish − 14 days, drawn dashed/lighter as "no start date yet") to finish (actual ?? revised ?? target); ◆ marks the baseline target when it differs. State colours (from §9 STATE_COLOR): done, active (= in_progress), open (= upcoming), overdue (finish < today and not done). Legend: Done, In progress, Not started, Overdue, "◆ baseline target", "no start date yet". Zoom select: Week (14 px/day), Month (5, default), Quarter (2.2), Year (0.9). Axis padded 21 days before and 28 after, month labels, today line. Left label column 256 px ("name" / "owner (or No owner) · status (or No status)").
- Drag (with `projects:write`): drag bar = move; left handle = start; right handle = finish (not for done items). Start saved via PATCH `start_date`; finish saved as an approved revision `{new_date, reason:"Moved on the Gantt chart", approve:true}` → toast "Finish moved to {date}. The original target is kept." Help line: "Drag a bar to move it. Drag its left or right end to change the start or the finish. A moved finish is saved as a dated revision, so the original target stays." Empty: "No {label} have a date yet, so there is nothing to draw."

#### 5.12.3 ExportButtons

Label "Download" + buttons PDF / Excel / PowerPoint → `GET /projects/{id}/exports/{report}?format=pdf|xlsx|pptx&as_of` (needs `projects:read` + `dashboards:export`); server file name `{CODE}-{report}-{as_of}.{fmt}`; an audit row is written per export. Catalogue `GET /projects/{id}/exports` and report content: §7.

---

### 5.13 Files, Chat, Archive tabs

#### 5.13.1 Files (not for customers)

- `GET /projects/{id}/attachment-summary?q&kind&page&size` (comments:read, default size 60) → `{items[{id, filename, ext, size, note, by, at, entity_type, entity_id, where, title}], matched, page, size, total, bytes, by_type}`.
- "where" labels: Task, Delivery, Pending item, UAT scenario, UAT defect, Register, Project.
- Search box, type chips from `by_type`, rows: icon coloured by extension, filename, size (B / KB / MB), "where · title", by, date, note; download `GET /attachments/{aid}/download`; "Show more (N left)". Empty: "No files yet". Files are uploaded through record discussions or the Quick add "File".

#### 5.13.2 Chat (not for customers)

- `GET /projects/{id}/chat?size=50`; poll `?after={lastId}` every 4 s; scrolling up loads `?before={firstId}`.
- `POST /projects/{id}/chat {body (≤2000), mentions[user_ids]}`; `DELETE /projects/{id}/chat/{mid}` (own message or Admin) → shown as "This message was removed"; `POST /projects/{id}/chat/read`; `GET /projects/{id}/chat/people`; `GET /projects/{id}/chat/unread` (badge, 5.6.2).
- Composer: Enter sends, Shift+Enter new line; `@` opens a picker with 6 matches. Day separators; messages by the same person within 5 min are grouped. Empty: "No messages yet. Say hello to the team, and tag someone with @."

#### 5.13.3 Archive (More menu; not for customers; `projects:write`)

- Intro: "Archived records are hidden from lists and dashboards but kept. Records in the trash can be restored for 30 days after they were deleted; after that they are removed for good (someone with permission can also delete them earlier)."
- `GET /projects/{id}/lifecycle` → `{type: {archived, deleted}}`; then per type with counts `GET /projects/{id}/lifecycle/{type}?state=archived|deleted&size=200`.
- Section per type, heading "Label (N)": work_item "Plan tasks and milestones", dependency_item "Pending items", approval_gate "Sign-off dates", delivery_item "Delivery items", brd_requirement "Requirements (BRD)", helpdesk_item "Helpdesk & operations", gap_specification "Gaps & specifications", discussion_item "Open discussions", scope_decision "Out of scope", action_item "Actions".
- Row: badge "trash" (red) or "archived" (amber), title, date; for trash "removed for good on {deleted_at + 30 days}" in red. Buttons **Restore** (`projects:write`) and **Delete permanently** (trash only, `projects:create`) → confirm "Delete permanently?" / "“title” will be removed with its links and revision history. This cannot be undone. The audit log keeps a copy." → `POST …/lifecycle/{type}/{rid}/purge {confirm:true}`.
- Empty: "Nothing is archived or in the trash."

**Lifecycle rules (server)**: states active / archived (`archived_at`) / deleted (`deleted_at` = trash). Actions `archive`, `restore`, `delete` (to trash), `purge` (only from trash; `projects:create` + `confirm=true`; removes links and revisions), `duplicate` (active only; title + " (copy)"; per-type reset of status/dates/actuals). Sub-tasks move with their parent. Bulk `POST …/lifecycle/{type}/bulk {ids ≤200, action (incl. update), fields, confirm}`: delete/purge need confirm; update is all or nothing ("… (record X); nothing was changed"). The daily scheduler purges trash older than 30 days. Bulk-update fields for work_item: owner_name, responsible_party, product_id, phase_id, remarks, delivery_mode (`onsite|online`), location_label; dependency_item is also managed.

---

### 5.14 Governance pieces

#### 5.14.1 Stage

- `GET /projects/{id}/stage` → `{current, suggested (first phase with open work), phases[{name, total, done, pct}], history[≤30]}`.
- `PUT /projects/{id}/stage {stage 1–200, note ≤1000}` (`projects:write`) → updates `current_stage` and adds ProjectStageHistory.
- StagePanel: current stage, suggested stage with a button to use it, free-text stage + note, phase progress bars, history list.

#### 5.14.2 Grace (per milestone / task)

- `PUT /projects/{id}/grace {phase_id | work_item_id (exactly one), grace_days 0–60 or null (inherit), delay_reason}`.
- Effective grace of a task = task value ?? phase value ?? project value.
- Grace status (`grace.py`):
```
used        = max(0, (actual or as_of) - due)
delayed     if used > allowed
approaching if open and (used > 0 or 0 <= days_to_due <= 3)
on_track    otherwise;  no_date when there is no due date
remaining   = max(0, allowed - used)
```
- DetailedView (`GET /projects/{id}/detailed`): table per milestone/task with grace chip — On track (success), Approaching delay (warning), Overdue (danger), Not set (neutral) — grace bar (used vs allowed), per-task grace input (0–60, saves on blur). Export `GET /projects/{id}/view-export?view=detailed|summary&stage&state&as_of` (`dashboards:export`, xlsx, header `#1E2A78`).

#### 5.14.3 RACI

- `GET /projects/{id}/raci` → `{subjects (project, phases, milestones ≤300), people, assignments, no_accountable, legend}`.
- `PUT /projects/{id}/raci {subject_type project|phase|task|milestone, subject_id, role R|A|C|I, user_id | person_name ≤150}`; only one **A** per subject (409); duplicate assignment (409). `DELETE /projects/{id}/raci/{rid}`.
- RaciTab UI: two views (matrix subjects × people, list by subject); role chips R Responsible, A Accountable, C Consulted, I Informed, each with its own tone; warning listing subjects without an Accountable; "Add" dialog (subject, role, person or free name).

#### 5.14.4 Trackers (legacy read-only view under Dashboard)

Segments: "Milestone events by product" (`tracker-events`; product filter "All products"; columns Product, Event, Responsibility, SPOC, Planned, Actual), "Sign-off dates" (`approval-gates`; columns Sign-off set, Department / sign-off, Target, Submitted, Signed off, Status, Comments), "Gap / specification tracker" (`gap-specifications`; search "Search description or module…"; columns Issue ID, Module, Description, Priority, Spec status, Responsibility, Target, Approval). Page size 50. Empty: "Nothing here yet. Records arrive through Smart Import."

#### 5.14.5 Project-level settings used by §6 rules

- `GET/PUT /projects/{id}/date-rule` → `pm_applies` | `always_request`; PUT needs `projects:write` and project-manager rights (403 "Only the project manager can change this rule").
- `GET/PUT /projects/{id}/delay-notices` → `{pm_after (default "3"), top_after (default "5")}`, allowed `1`…`6` (days), `1w`, `2w`, `1m`, `off`; otherwise "Choose 1 to 6 days, 1 week, 2 weeks, 1 month or never".
- `GET /projects/{id}/plan-export` → xlsx sheets "Plan" and "Detail lines". Plan columns: Milestone, Task, Parent task, Kind, Status, Responsible, Notification users, Planned start, Planned finish, Revised start, Revised finish, Late (days), Percent done, Remarks. Header `#231C4F` white bold, freeze A2, dates "dd mmm yyyy", file `{code}-plan-{date}.xlsx`.

Other admin dialogs reachable from project screens (CustomerProductsDialog → `PUT /customers/{id}/products`; ProjectAccessDialog → `PUT /users/{id}/project-access` and customer-access; PermissionSets / SetEditor / UserPermissions): see §3 and §4.

---

### 5.15 Effort (man-days)

Internal only (customers get 403). Shown as **EffortPanel** at the bottom of Overview.

#### 5.15.1 Formulas

A task counts unless `effort_counts` forces it; by default milestones, deleted tasks and tasks whose `responsible_party` contains "customer" do not count.

```
hpd        = project.hours_per_day ?? app setting effort.hours_per_day (default 8)
planned    = effort_planned_md
actual     = logged hours / hpd
remaining  = 0 if done/cancelled; else effort_remaining_md ?? max(planned - actual, 0)
forecast   = actual + remaining
pct        = 100 if done; 0 if cancelled; percent_complete ?? (50 if in_progress else 0)
earned     = planned * pct / 100
planned_to_date = Σ planned × (working days of the task up to today / all its working days)
reference  = budget ?? baseline ?? total planned
used_pct   = actual / budget × 100        (null without budget or without logged time)
variance   = round((forecast - reference) / reference × 100)
EPI        = earned / actual              SPI = earned / planned_to_date
unplanned  = actual on tasks created after baseline_at / actual
rework     = actual on tasks linked to UAT defects / actual
health     = none (no variance) | green < 5% | amber 5–15% | red > 15%
suggest    = working days × max(people on task, 1) × allocation   ("50%" in resource_allocation → 0.5; clamp 0.05–1)
utilisation (last 28 days) = hours logged on any project / (Mon–Fri days × default hpd)
week load  = Σ planned × (working days inside the week / task working days) / people on task; over if > available + 0.05
```
App settings (Admin, `PUT /settings/effort`): hours_per_day (>0 ≤24), require_logging (bool), log_back_days (0–365, default 14).

#### 5.15.2 Endpoints

| Method & path | Perm | Body / params | Response / errors |
|---|---|---|---|
| GET `/projects/{id}/effort?as_of` | projects:read | | `{project_id, code, name, as_of, hours_per_day, budget_md, baseline_md, baseline_at, reference budget|baseline|plan, totals{planned_md, actual_md, remaining_md, forecast_md, earned_md, planned_to_date_md}, kpis{used_pct, variance_pct, epi, spi, unplanned_pct, rework_pct}, health, tasks{counted, estimated, excluded}, baseline_over_budget, logged, by_milestone[{phase_id, name, planned_md, actual_md, forecast_md, earned_md}], by_person[{user_id, name, planned_md, actual_md, utilisation_pct}], burnup[{week, planned_md, actual_md}], can_edit, settings}` |
| PUT `/projects/{id}/effort/settings` | projects:write + PM | `{budget_md 0–1e6, hours_per_day >0 ≤24, set_baseline}` | summary; 403 "Only the project manager can change the effort budget" |
| POST `/projects/{id}/effort/suggest` | projects:write + PM | `{only_empty=true}` | `{filled}`; 403 "Only the project manager can fill in the effort" |
| GET `/projects/{id}/effort/week?start` | projects:read | start snapped to Monday | `{start, people[]}` |
| GET/POST `/projects/{id}/work-items/{wid}/time`, DELETE `/projects/{id}/time/{eid}` | projects:read | `{date, hours 0–24, note ≤300}` | time logging; errors "Time can be logged from {dd Mon} to today", "This task does not count for effort", "That makes more than 24 hours on {dd Mon}", "Enter the hours", 403 "Only the people on this task can log time on it", 403 "Only the person who logged it or the project manager can remove it". Timesheet/portfolio/report: §7 |

Burn-up: weekly points from the Monday of the earliest task date or time entry (max 104 weeks back) to today + 6 days; planned cumulative from task spreads, actual cumulative from time entries (null after today).

#### 5.15.3 EffortPanel UI

- Health badge: green "On budget", amber "Watch", red "Over budget", none "No estimate yet".
- 8 tiles: Budget, Planned, Actual, Forecast, Used %, Variance %, EPI, SPI (EPI/SPI shown red when < 0.9).
- Settings (when `can_edit`): Budget (md), Hours in a man-day, "Set baseline", fill estimates from dates (suggest).
- Burn-up SVG chart: planned line, actual line, budget line.
- Tables "By milestone" (Planned, Actual, Forecast, Earned) and "By person" (Planned, Actual, Utilisation %).

---

### 5.16 Project team, viewers and org (data side)

#### 5.16.1 Share for viewing

- ShareProject dialog "Share for viewing": people from `GET /my/adhoc/people`; badges "View only" or "Works on it".
- `GET /projects/{id}/viewers` → `{items[{id, name, designation, level}]}`; POST and DELETE need `projects.share`. Only active users; a customer user must belong to the project's customer; only people who cannot already open the project are added (level `view`). DELETE only removes view shares: 409 "Only a view-only share can be taken back here".

#### 5.16.2 Org structure (only Admin edits; 403 "Only a Super Admin can change the project's departments, teams and charts")

- `GET /projects/{id}/org` → `{can_edit, suggestions (ERP, Finance, PLM, PPC, Customer – those not used yet), departments[{id, name, position, teams[{id, name, position, nodes, people}]}]}`.
- Departments: POST `/projects/{id}/org/departments {name 1–120}`, PATCH/DELETE `/org/departments/{did}` (delete cascades to teams and nodes), POST `/org/departments/order {ids}`.
- Teams: POST `/org/departments/{did}/teams {name}`, PATCH `/org/teams/{tid} {name ≤150, department_id}`, DELETE `/org/teams/{tid}`, POST `/org/departments/{did}/teams/order`, GET/PUT `/org/teams/{tid}/tree`, GET/PUT `/org/tree`.
- Duplicate names (case-insensitive) → 409 "There is already one called X here".
- Canvas (UI in §8): GET/PUT `/projects/{id}/org/canvas?side=wfx|customer` with `{revision, nodes ≤1000, links ≤3000, sections ≤300, root, viewport, settings, force}`; stale revision → 409 "Someone else changed this hierarchy since you opened it…". Versions: GET/POST `/org/canvas/versions` (label ≤120, default "Saved version"; auto versions capped at the newest 60 per side, taken when the structure changed or the last is older than 15 min), GET `/org/canvas/versions/{vid}`. Node kinds department, team, subteam, person, role, group; link kinds reporting, membership, collaboration, support, assigned, custom. Rules: every box needs a name or a person; a person box needs a user (ACTIVE or PENDING); no loops; one box per person; the customer side holds only the customer's own contacts; the product team cannot be placed; membership links go from a person to a team. People placed in the tree get project access.

---

### 5.17 Endpoint catalogue (this section)

All under `/api/v1`. Every `/projects/{id}/…` path also passes the project gate (5.5).

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | /projects | projects:read | list (5.2.3) → `{items,total,page,size}` |
| POST | /projects | projects:create | create (5.3.3) → 201 |
| GET | /projects/owners | projects:read | `?q`, limit 300 → `{items[{id,full_name,email,designation,account_type}]}`; customers 403 "Not available for customer accounts" |
| GET | /projects/data-fix | projects:create | `{count, items}` |
| POST | /projects/data-fix/rescan | projects:create | `{flagged}` |
| GET | /projects/{id} | projects:read | + my_access |
| PATCH | /projects/{id} | projects:write | 5.3.4 |
| DELETE | /projects/{id} | projects:create | 204 |
| POST | /projects/{id}/products | projects:write | legacy `{product_id, go_live_date}`; 409 "Product already on this project"; "This product is not mapped to the project's customer. Map it in Master management first." |
| DELETE | /projects/{id}/products/{link_id} | projects:write | legacy |
| POST | /projects/{id}/sites | projects:write | legacy `{location_id, entity_name}` |
| DELETE | /projects/{id}/sites/{site_id} | projects:write | clears the primary location if it was that site |
| POST | /projects/{id}/copy | projects:create | 5.4.1 |
| POST | /projects/{id}/copy/save | creator or Admin | `{name?}` |
| DELETE | /projects/{id}/copy | creator or Admin | discard |
| GET | /projects/{id}/versions, /versions/{v} | projects:read | 5.4.2 |
| GET | /project-workbook/template | projects:create + master:write + imports:commit | xlsx |
| POST | /project-workbook/preview, /commit | same | multipart file + config |
| GET | /projects/{id}/summary | projects:read | `?as_of&trend` |
| GET | /projects/{id}/setup-health | projects:read | `{checks, done, total}` |
| POST | /projects/{id}/bulk-assign | projects:write | `{user_id, phase_id?, only_unassigned=true}` → `{assigned}` |
| POST | /projects/{id}/sync-access | projects:write | `{granted[]}` |
| GET | /projects/{id}/attachment-summary | comments:read | 5.13.1 |
| GET/PUT | /projects/{id}/date-rule | read / write + PM | |
| GET/PUT | /projects/{id}/delay-notices | read / write | |
| GET | /projects/{id}/plan-export | projects:read | xlsx |
| GET | /projects/{id}/log | projects:read | `format=csv` |
| GET | /projects/{id}/phases | projects:read | |
| GET | /projects/{id}/tracker-events | projects:read | `?product_id&page&size` (≤200, default 100) |
| GET | /projects/{id}/approval-gates | projects:read | `?gate_type` |
| GET | /projects/{id}/gap-specifications | projects:read | `?q&issue_id` (size 50); raw_values and match_key hidden |
| GET | /projects/{id}/records/{kind} | projects:read + gate | `?q&<facet>=…&overdue&as_of&state&page&size≤200` → `{items,total,page,size,as_of,grace_days}` |
| GET | /projects/{id}/records/{kind}/facets | | top 60 values per filter |
| GET | /projects/{id}/records/{kind}/{rid} | | + links, revisions |
| POST | /projects/{id}/records/{kind} | gate create | |
| PATCH | /projects/{id}/records/{kind}/{rid} | gate edit | |
| DELETE | /projects/{id}/records/{kind}/{rid} | gate delete | to trash |
| POST | /projects/{id}/records/{kind}/{rid}/revisions | gate | `{new_date, reason, approve?}` |
| POST | /projects/{id}/links, /links/bulk | delivery.create | |
| DELETE | /projects/{id}/links/{lid} | delivery.delete | |
| GET | /projects/{id}/link-suggestions | delivery.view | |
| GET | /projects/{id}/pending-items | pending.view | `?pending_with&overdue&open_only&product_id&department_id&q&as_of&page&size≤500` → items + departments |
| GET | /projects/{id}/pending-summary | pending.view | `{by_owner}` |
| GET | /projects/{id}/pending-items/{did} | pending.view | + departments, revisions |
| POST/PATCH/DELETE | /projects/{id}/pending-items[/{did}] | pending.create / edit / delete | |
| POST | /projects/{id}/pending-items/{did}/revisions | pending.edit | `{target_date, reason}` |
| POST | /projects/{id}/pending-items/actions | pending.edit | bulk |
| POST | /projects/{id}/pending-items/{did}/notify | pending.edit | `{user_ids, message}` |
| GET | /projects/{id}/uat/summary | projects:read | `?as_of&product_id&cycle` |
| GET/POST | /projects/{id}/uat/cycles | uat | |
| PATCH/DELETE | /projects/{id}/uat/cycles/{cid} | uat | |
| POST | /projects/{id}/uat/cycles/{cid}/signoff, /carry | uat | |
| POST | /projects/{id}/uat/scenarios/{sid}/run | uat | |
| GET | /projects/{id}/uat/scenarios/{sid}/runs | uat.view | `{runs, defects}` |
| GET | /projects/{id}/uat/queue | uat.view | `?cycle&mine&include_done&as_of` |
| GET | /projects/{id}/deliverables/summary | projects:read | |
| GET | /projects/{id}/exports, /exports/{report} | projects:read (+ dashboards:export) | `format=pdf|xlsx|pptx&as_of&product_id&period` |
| GET | /projects/{id}/lifecycle, /lifecycle/{type} | projects:read | `?state` |
| POST | /projects/{id}/lifecycle/{type}/{rid}/{action} | projects:write (purge: projects:create) | archive / restore / delete / purge / duplicate |
| POST | /projects/{id}/lifecycle/{type}/bulk | projects:write | |
| GET | /projects/{id}/detailed | dashboards.view | |
| GET/PUT | /projects/{id}/stage | read / projects:write | |
| PUT | /projects/{id}/grace | plan.edit | |
| GET/PUT | /projects/{id}/raci; DELETE /raci/{rid} | raci | |
| GET | /projects/{id}/view-export | dashboards:export | |
| GET/PUT/POST | /projects/{id}/effort, /effort/settings, /effort/suggest, /effort/week | 5.15.2 | internal only |
| GET/POST/DELETE | /projects/{id}/viewers | projects.share for writes | |
| * | /projects/{id}/org… | Admin for writes | 5.16.2 |
| GET/POST/DELETE | /projects/{id}/chat, /chat/{mid}, /chat/unread, /chat/read, /chat/people | projects:read | 5.13.2 |
| GET | /attachments/{aid}/download | comments:read | |
| GET | /calendars/{cid}/preview | calendars | form preview (§6) |
| GET/POST | /setup-workbook/template, /preview, /commit | imports | 5.4.4 (§4) |

Out of scope here: plan grid, tasks, Gantt, dependencies, approvals and rules → **§6**; dashboards, report content, My work, timesheet, notifications → **§7**; hierarchy canvas, Customer Hub, support → **§8**; shared UI components, status colour map, date format → **§9**; permission keys and sets → **§3**; masters (customers, products, locations, departments, calendars, statuses, templates) → **§4**.
