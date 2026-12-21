## 6. Planning engine: plan grid, tasks, Gantt, dependencies, calendars, statuses, approvals, rules

**What this section covers**

- The planning vocabulary (phase / "milestone" group, task, milestone item, sub-task) and the exact hierarchy rules.
- Status model: configurable statuses, the five status categories, and how *closed*, *overdue*, *start delayed*, *late*, *due soon*, *days late* and *slippage* are computed (formulas).
- Baseline vs revised vs actual dates; the date-revision (date-change request) workflow and who may revise / approve; the Gantt reschedule algorithm.
- Dependencies (finish-to-start + lag): validation, slack, violated/critical links, critical milestones, blocked-by-late, follower push.
- Working-day calendars: how a project's working calendar is merged, date snapping, working-day arithmetic, grace days.
- Progress roll-up (detail lines → task → parent → …), "Done ⇔ actual finish" synchronisation, predecessor gate on completion.
- Task detail grid ("Details"), its column designer, row workflow, tracker-workbook import.
- Task approvals (ask a person to approve a task).
- Automation rules (triggers, conditions, actions, follow-up waits), project-level "date rule" and "delay notice" settings, the task-level part of escalation.
- Milestone templates (applying them to a project), plan custom columns and plan layout.
- Every endpoint used by the Plan tab, with permission, request and response shapes.
- Frontend: Plan tab shell, Table view (PlanGrid) column by column, Gantt, Calendar, Workload, task form (WorkItemDrawer), dialogs, bulk bar, Quick Add (plan parts), Rules tab.

Out of scope here: notifications / e-mail outbox / scheduled jobs / weekly mails (see §7), hierarchy teams and "who is below whom" (see §8), permission sets and field-level masking (see §3), the Status Configuration and Calendars and Milestone-template master screens (see §4), project creation and other project tabs (see §5), design tokens and date format (see §9). `lib/builder.ts` and `components/builder/*` are the dashboard layout builder, not plan-related (see §7).

All API paths below are relative to `/api/v1`. Every `/projects/{project_id}/…` route additionally passes the global *project gate* (the user must be allowed to open the project, else 404 "Project not found") — see §3.

---

### 6.1 Vocabulary and hierarchy

The product uses the word "milestone" for two different things. The rebuild MUST keep both, and keep the on-screen wording described here.

| Concept | Storage | Shown as | Notes |
|---|---|---|---|
| **Phase** (plan group / stage) | table `project_phases` (`id, project_id, name ≤300, sort_order, grace_days?`) | **"Milestone"** in the Table view (group row with a coloured left edge); **"Phase"** in the Gantt, Quick Add, task form and the empty-state text | Unique name per project (case/whitespace-insensitive check → 409 `A phase called '<name>' already exists`). Ordered by `sort_order` 1..n. |
| **Task** | `work_items` with `kind = "task"` | normal row | Belongs optionally to one phase (`phase_id`). |
| **Milestone item** | `work_items` with `kind = "milestone"` | Table: title prefixed with `◆ ` and bold; Gantt: a `★` glyph; Calendar: `◆ ` prefix | A single key date (start = finish). Does not count for effort by default. Not escalated (escalation only looks at `kind = task`). Can be the parent of tasks ("Tasks under this milestone"). |
| **Sub-task** | `work_items` with `parent_id` set | Form: "Sub-tasks" section; Gantt: indented with `↳ ` | Parent must be in the same project. Unlimited depth; a task cannot be its own parent (422 `An item cannot be its own parent`). Loops in old data must still render (every item is shown once). |

Hierarchy used everywhere: **Phase → (task | milestone item) → sub-task → sub-sub-task …**. `phase_id` and `parent_id` are independent columns; a child created from the form inherits the parent's `phase_id` and `product_id`.

`product_id = null` on a task means "applies to all products".

---

### 6.2 Work item fields (API shape)

`GET /projects/{pid}/work-items` and `GET …/work-items/{wid}` return every column of `work_items` (except `raw_values`, `match_key`) plus derived fields. Types: dates are ISO `YYYY-MM-DD`, ids are UUID strings.

| Field | Type | Editable via | Meaning / rule |
|---|---|---|---|
| `id` | uuid | – | |
| `title` | text 1–1000 | create, PATCH | required |
| `kind` | `task` \| `milestone` | create, PATCH | default `task` |
| `phase_id` | uuid? | create, PATCH | must be a phase of this project (422 `Phase does not belong to this project`) |
| `phase_name` | string? | derived | |
| `parent_id` | uuid? | create, PATCH | must be a work item of this project (422 `Parent does not belong to this project`) |
| `product_id` | uuid? | create, PATCH | must exist (422 `Unknown product`) and, if the project has products, be one of them (422 `This product is not on the project. Add it to the project first.`) |
| `responsible_party` | string ≤100 | create, PATCH | UI options **WFX / Customer / Partner** (label "Owner"). Value "Customer" makes the task customer-side (effort not counted by default; escalation e-mails the customer). |
| `owner_name` | string ≤150 | create, PATCH, set by assignment | name of the owner (mirrors the "owner" assignee) |
| `responsible_user_id` | uuid? | legacy single value | mirrors the FIRST responsible person |
| `responsible_user_ids` | uuid[] ≤50 | create, PATCH | "Responsible" (multi). Stored in `work_item_people(kind="responsible", position)` |
| `responsible_users` | `[{id, full_name}]` | derived | in position order |
| `notification_user_id` / `notification_user_ids` / `notification_users` | same as above, `kind="notification"` | create, PATCH | "Notification user" (multi) |
| `location_ids` / `locations` | uuid[] ≤50 / `[{id,name}]` | create, PATCH | from the project's locations (422 `Choose locations of this project. Add the location to the project first.`; unknown → `Unknown location`). `location_id` mirrors the first; `location_label` = names joined `", "` sorted |
| `location_label` | string ≤200 | PATCH (form "Location" free text) | legacy text |
| `delivery_mode` | `onsite` \| `online` \| null | create, PATCH | UI label "Mode" / "Onsite / Online", options **Onsite / Online** |
| `planned_start`, `planned_finish` | date? | **create only** | the **baseline**; never changed by PATCH (PATCH schema forbids them; extra fields → 422) |
| `duration_days` | int? | import only | not used by the UI |
| `revised_start`, `revised_finish` | date? | only by an approved date revision | latest APPROVED revision |
| `effective_start`, `effective_finish` | date? | derived | `revised_* ?? planned_*` |
| `actual_start`, `actual_finish` | date? | PATCH | see §6.6 sync rules; finish < start → 422 `actual_finish is before actual_start` |
| `status_raw` | string ≤50 | via `status` code | the status LABEL (from Status Configuration) |
| `status_category` | `not_started`\|`in_progress`\|`done`\|`blocked`\|`cancelled` | via `status` code | category of the chosen status |
| `status` (input only) | status code | create (default `not_started`), PATCH | must exist for entity `work_item` (422 `Unknown status '<code>' for work_item`) |
| `percent_complete` | int 0–100? | PATCH | what the owner reports; dashboards still count status |
| `percent_mismatch` | bool | derived | `percent_complete != null and ((pct < 100 and closed) or (pct == 100 and not closed))` |
| `dependencies_text` | text | create, PATCH, import | free text from source plans; used only for suggestions |
| `resource_allocation` | string ≤100 | create, PATCH | e.g. "50%" halves the effort suggestion |
| `remarks` | text | PATCH | closing remarks are appended (see §6.6) |
| `extra` | `{colKey: value}` | PATCH (`extra` merged; `null`/"" clears a key) | values of the project's own plan columns (§6.13) |
| `sort_order` | int | create (`after_id`), reorder | |
| `grace_days` | int? | not exposed in UI | per-task grace override (else phase, else project) |
| `delay_reason` | text | not used by UI | |
| `escalation_step`, `escalated_at` | int, date | escalation job | §6.16 |
| `effort_planned_md`, `effort_remaining_md` | float 0–100000? | create, PATCH | man-days |
| `effort_counts` | 1 \| 0 \| null | create, PATCH | 1 counts, 0 not, null = by the rule (customer-side and milestone items do not count) |
| `effort` | `{counts, planned_md, actual_md, remaining_md, forecast_md, earned_md, has_estimate}` | derived | see §6.12 |
| `is_closed`, `is_overdue`, `is_start_delayed`, `days_late`, `slippage_days` | derived | – | §6.4 |
| `is_critical_milestone`, `blocked_by_late` | derived (list only) | – | §6.8 |
| `has_pending_revision` | bool (list only) | – | a `proposed` date revision exists |
| `assignees` | `[{user_id, full_name, email, role: owner\|helper}]` | `PUT …/assignees` | §6.10 |
| `attachment_count`, `detail_rows` | int | – | files on the task; rows in its detail grid |
| `date_adjustments` | `[{field, from, to, because}]` | create response only | dates moved off non-working days |
| Detail only: `predecessors`, `successors` | `[{id (dependency id), work_item_id, title, type, lag_days}]` | | |
| Detail only: `revisions` | Revision[] (§6.7) | | |
| Detail only: `linked_records` | `[{link_id, type, kind, label, id, title, tab}]` | | records of other tabs linked to this task (see §5) |

Field-level masking: fields the user's access marks "hidden" are removed from the output; writing a read-only field is refused (`check_writable`) — see §3. Records denied to the user are removed from lists; opening/editing/deleting one checks record-level rights (view/edit/delete) — see §3.

---

### 6.3 Statuses and categories

Statuses are rows of `status_configs` for `entity_type = "work_item"` (editable in Status Configuration, see §4). Each has `code`, `label`, `category`, `color`, `sort_order`. Seeded defaults (also seeded for entities milestone, delivery_item, dependency, helpdesk_item, integration_item, report_item):

| code | label | category | colour |
|---|---|---|---|
| `not_started` | Not Started | not_started | `#64748b` |
| `in_progress` | In Progress | in_progress | `#d97706` |
| `done` | Done | done | `#16a34a` |
| `blocked` | Blocked | blocked | `#dc2626` |
| `cancelled` | Cancelled | cancelled | `#94a3b8` |

(The dev database also carries user-added work_item statuses: `in_review` "In Review" in_progress `#d97706`; `waiting_customer` "Waiting on Customer" in_progress `#2563eb`; `on_hold` "On Hold" blocked `#6b7280`; `qa_passed` "QA Passed" done `#16a34a`. The rebuild must support any number of statuses per category.)

Rules:
- Setting a status stores `status_raw = label`, `status_category = category`.
- "First status of a category" = lowest `sort_order` in that category; used whenever the system moves an item automatically.
- The frontend identifies the current status by matching `status_raw` to a label (`statuses.find(s => s.label === w.status_raw)`).
- Categories (fixed list, used by filters and rules): `not_started`, `in_progress`, `done`, `blocked`, `cancelled`. *Closed* categories = `done`, `cancelled`.
- Status filter in the Plan (dropdown "Status"): Any / Not started / In progress / Done / Blocked (values are category codes).
- Gate (sign-off) statuses use their own entity `approval_gate` (Not submitted, Submitted, Under review, Changes requested, Approved, Rejected) — see §5; gate rule: closed when `approval_category == 'done'`, or (legacy, empty category) a sign-off date exists or the status text starts with "approved"; overdue when not closed and `planned_date + grace < as_of`.

---

### 6.4 Delay maths (the single definition)

Pure function `assess(planned_start, planned_finish, revised_start, revised_finish, status_category, actual_start, actual_finish, as_of, grace)`:

```
es = revised_start  ?? planned_start          # effective start
ef = revised_finish ?? planned_finish         # effective finish
closed        = status_category in (done, cancelled) OR actual_finish != null
overdue       = !closed AND ef != null AND ef + grace (calendar days) < as_of
started       = actual_start != null OR status_category in (in_progress, done)
start_delayed = !closed AND !overdue AND !started AND es != null AND es + grace < as_of
days_late     = overdue ? max((as_of - ef).days - grace, 0) : 0
slippage_days = (ef and planned_finish) ? (ef - planned_finish).days : 0     # vs BASELINE, can be negative
```

- `as_of` ("Report date") defaults to today; the Plan filters panel lets the user change it (date input "Report date"). It is sent as `as_of` to list/dependency endpoints.
- **Grace** per task = `task.grace_days` if set, else its phase's `grace_days`, else `project.delay_grace_days` (default 0). Note: `assess` adds grace as *calendar* days; the escalation / delay-notice jobs count grace in *working* days (§6.16). The dependency analysis (`analyse`) uses the project grace only. Keep these exactly to reproduce numbers.
- **Late** (UI filter "Delayed only", API `overdue=true|false`) = `is_overdue OR is_start_delayed` (computed after the query, then paged).
- **Due soon** (project summary, §7) = not closed AND `today ≤ effective_finish ≤ today + 14 days`, for tasks that are not late; dashboards use the constant `DUE_SOON_DAYS = 14`.
- **Slippage** is always against the baseline so a revision never hides a delay; UI shows `+N d` / `−N d`.
- Effective dates also drive: Calendar placement (effective_finish), Gantt bars, Workload, due-date filters (`due_from/due_to` filter `coalesce(revised_finish, planned_finish)`).

Status colours used by plan visuals (from `lib/status-colors.ts`, "one colour language"):

| State | Hex | Label |
|---|---|---|
| done | `#3e7a5c` | Done |
| in_progress | `#2f5a7a` | In progress |
| overdue | `#a8403c` | Overdue |
| upcoming (not started) | `#94a3b8` | Not started |
| blocked | `#5d5683` | Blocked |
| track / no data | `#e2e8f0` | |

`barColor(w)`: overdue → overdue colour; else done category or `is_closed` → done; else in_progress → in_progress; else blocked → blocked; else upcoming. (Order matters: overdue wins.)

Phase-state colours (`lib/phase-state.ts`, used by project Overview stage strips, see §5/§7): done `#3e7a5c` "Done"; in_progress `#2f5a7a` "In progress"; pending `#b0843a` "Pending"; not_started `#7a8090` "Not started"; overdue `#a8403c` "Overdue". `phaseState(total, done, {late, current})`: `total>0 && done>=total` → done; else `late>0` → overdue; else `done>0` → in_progress; else `current` → pending; else not_started. Order in legends: done, in_progress, pending, not_started, overdue.

---

### 6.5 Who can do what

Permission codes (derived from the permission matrix, see §3): `projects:read` (= projects.view), `projects:write` (= projects.edit), `plan:approve` (= plan.approve), `plan_columns.configure`, `detail_columns.configure`, `plan_details.edit`, `imports:commit`.

| Action | Requirement |
|---|---|
| See the plan, open a task | `projects:read` + project access; record-level view right |
| Create task (API) | `projects:read` + field write rights. **UI** shows create controls only with `projects:write` |
| Edit task cells / form, copy, reorder, delete, phases (add/rename/reorder/delete), dependencies, product tagging | API: `projects:read` + record-level edit/delete right; **UI**: `projects:write` (`canWrite`) |
| Responsible people | must be on the project team AND (if newly added) people the actor may hand work to (lower on the hierarchy, or themselves) — 422 `<name> cannot be assigned by you. Work goes to people on the project hierarchy at a lower level than yours.`; team check 422 `Only people on the project team can be chosen. Add them to the team first.` Notification users only need to be on the team. See §8 |
| **Revise dates** (`may_revise`) | Admin, OR the project owner (`project.manager_id`), OR designation (case-insensitive) in: `coo, vp, avp, am, pm, product manager, product owner, pmo lead`. Else 403 `Only the project manager can revise dates`. List response carries `can_revise` for the UI |
| Approve/reject date revisions, "approve immediately" | `plan:approve` (Full access, Manager sets; legacy PMO/PM/APM/Account manager). 403 `Missing permission: plan:approve` |
| Plan custom columns & layout | `plan_columns.configure` |
| Detail grid columns | `detail_columns.configure` |
| Detail grid rows (add/edit/delete/reorder) | `plan_details.edit` (record edit right also checked) |
| Update **my own** task (status / % / remarks) | anyone responsible or assigned (owner/helper) on it: `PATCH /my-work/{wid}` |
| Update **my own** detail line | person named in a "person" column of that line: `PATCH /my-work/{wid}/rows/{rid}` |
| Ask for a task approval / withdraw | `projects:write` |
| Decide a task approval | only the person asked |
| Rules: list | `projects:read`; add/change/delete: `projects:write`. Customers cannot reach the rules API at all |
| Date rule / delay-notice waits | `projects:write` AND `may_revise` (else 403 `Only the project manager can change this rule` / `Only the project manager can change when people are told`) |
| Tracker import | `projects:write` + `imports:commit` |
| Milestone templates master | masters.view / create / edit / delete; apply to project: `projects:write` |
| Calendars master | masters.view / create / edit |

---

### 6.6 Status ⇔ actual-date synchronisation, completion gate and roll-up

#### 6.6.1 `sync_done` (server, applied on every task PATCH and every automatic status move)
Inputs: did the status change, was `actual_finish` sent, was it done before, start floor = `revised_start ?? planned_start`.
1. Status changed:
   - new category `done` → `actual_finish = actual_finish ?? today`; `actual_start = actual_start ?? (start_floor if start_floor ≤ today else today)`.
   - was done, now not, and no `actual_finish` was sent → `actual_finish = null` (reopen).
2. Status not changed but `actual_finish` sent:
   - finish set and not done → status = first status of category `done`; `actual_start = actual_start ?? (start_floor ≤ today ? start_floor : min(actual_finish, today))`.
   - finish cleared while done → status = first of `in_progress` if `actual_start` else first of `not_started`.
3. Then `actual_finish < actual_start` → rollback, 422.

The task form mirrors this client-side before saving: choosing a Done status fills empty Actual finish/start with today; choosing a non-done status after Done clears Actual finish; typing an Actual finish switches status to the first Done code (and fills Actual start with that date if empty); clearing it while Done switches to the first Not-started (else In-progress) code. Warning text if status code is `done` with no actual finish: "Marked done without an actual finish date. Enter the date the work really finished; it is not assumed."

#### 6.6.2 Completion gate
When a task becomes done (was not), `check_predecessors`: if any predecessor's category is not done/cancelled → rollback and 422 `It waits for 'A', 'B', 'C' and more. Finish that first.` (max three names quoted, then " and more").

#### 6.6.3 Roll-up to parents (`refresh_parents`)
After any task change, walk up `parent_id` (cycle-safe). For each parent, take its children's categories, drop `cancelled` ("live"):
```
if live non-empty and all live == done           -> parent to first 'done' status
elif any live in (done, in_progress, blocked):    -> if parent in (null, not_started, done): parent to first 'in_progress'
elif parent in (done, in_progress) and all live in (null, not_started) -> parent to first 'not_started'
else no change; stop walking when a parent does not change
```
Every automatic move also runs `sync_done` (fills/clears actual dates).

#### 6.6.4 Roll-up from detail lines (`refresh_from_rows`)
The grid's *status column* = first `select` column whose key or label contains "status". Each line's category:
- `_done` ticked, or status value starts with one of `done, complete, completed, closed, approved, passed, deployed, signed` → done
- value starts with `in `, `partial`, `review`, `under`, `pending`, `open` → in_progress
- other non-empty value, or no status column → not_started
Then the same `_from_children` rule moves the task; if it changed, its parents are refreshed. Triggered when a line's status value or its `_done` tick changes.

#### 6.6.5 % complete
There is **no numeric % roll-up** in the plan. `percent_complete` is reported per task only (form field "% complete (reported on this task)", 0–100) and darkens the Gantt bar. Group/phase progress shown on the plan = count of closed tasks / total (`done/n`). Project progress % shown in headers/dashboards comes from §7 ("one percent-complete for the whole app"). Effort "earned" uses: done → 100, cancelled → 0, else reported %, else in_progress → 50, else 0.

#### 6.6.6 Closing a task (UI, every screen)
Whenever a not-closed, non-milestone task is about to be set to a status whose category is `done` (grid status cell, round tick button, form Save, bulk status), the **Close dialog** opens first:
- Title "Close this task" (bulk: "Close N tasks"), description = task title (bulk: first 3 titles, "and N more").
- **Remarks \*** textarea (rows 4, max 1500, placeholder "What was done? Anything the next person should know.") — min 3 chars.
- **Attachments \*** drop zone "Drop the files here, or [Choose files]" (max 20 files); when none chosen a checkbox "There is nothing to attach for this task". Ready = remarks ≥3 AND (files or checkbox).
- Hint: "Both appear on the task in the plan: the remarks in the Remarks column, the files in Attachments, where anyone can open or download them."
- Buttons Cancel / "Close the task" (bulk "Close N tasks"). On confirm: each file is uploaded to every task being closed (`POST /projects/{pid}/attachments`, entity_type work_item), then the PATCH is sent with `remarks = old ? old + "\n" + new : new`.
Server side, when a non-milestone task becomes done: its people, the holders of its parent chain (up to 10 levels) and the project manager are notified ("<user> updated '<title>': <label>", body "<CODE> · <title> is now <label>, finished DD Mon YYYY." + "Remarks: …" (only the newly appended text) + "N files on the task."), and a closure record is kept for KPIs (§7).

---

### 6.7 Date revisions (date-change requests) and approvals

Table `date_revisions` (append-only): `id, project_id, entity_type, entity_id, field, old_date (effective date at request), new_date, reason, status proposed|approved|rejected, requested_by, requested_by_email, requested_at, decided_by, decided_by_email, decided_at`.

Revisable fields per entity (`ENTITY_FIELDS`): work_item: `planned_start`→`revised_start`, `planned_finish`→`revised_finish`; dependency_item (pending): `target_date`→`revised_target_date` (baseline `original_target_date`); delivery_item: `delivery_target_date`; gap_specification, brd_requirement, integration_item, report_item: `target_date` → `revised_target_date`.

**Create** (`create_revision`):
1. Requires `may_revise` (403 otherwise).
2. `new_date` is snapped to the next working day (§6.9).
3. `field` must be valid (422 `field must be one of [...]`).
4. `approve=true` requires `plan:approve` (403).
5. `old = revised ?? baseline`; `new_date == old` → 422 `New date equals the current date`.
6. Reason trimmed, 3–1000 chars. Stored `proposed`; audited. If `approve`, decided immediately.

**Decide** (`decide`):
1. Not `proposed` → 409 `Revision is already <status>`.
2. Approve on a work item: resulting `start = new (if start field) else revised_start ?? planned_start`; `finish` likewise; finish < start → 422 `That date would put the finish before the start`.
3. Copy `new_date` into the revised column; if the finish moved, run rules with trigger `finish_moved_later` (§6.15).
4. Set status approved/rejected, decided_by/at; audit `approve_revision` / `reject_revision`.

**Non-PM proposals**: only the detail-grid path (§6.11.4) can create a `proposed` revision for someone who is not allowed to revise; the normal endpoints refuse non-PMs.

**UI — task form "Date revisions" section**: DateJourney widget (original planned finish → current → actual, slippage days); text "Baseline <start> → <finish> is never overwritten. Each change is a revision with a reason; only approved revisions move the dates."; timeline list (newest order = requested_at asc) with dot colour approved=green health, rejected=surface-3, proposed=warning-soft; badge tone green/slate/amber; line "**finish** 10 Dec 2026 → **12 Dec 2026**", second line "“reason” — requester email · date-time · approved by email". Approve / Reject ghost buttons on proposed items when user has `plan:approve`. Form (when `projects:write`): "Change" select (Finish date = planned_finish, Start date = planned_start), "New date" (required), "Reason \*" (min 3, placeholder "Why is the date moving?"), checkbox "approve immediately" (only with `plan:approve`), button label "Propose revision" / "Revise and approve". Empty: "No revisions."

**UI — Revise dialog (grid "Revised" cell)**: title "Revise the dates", description task title; text "Baseline <ps> → <pf> is kept. This adds a revision with your reason."; "New start" and "New finish" (min = start) prefilled with effective dates; "Why are the dates changing? \*" (placeholder "For example customer asked for more time"); buttons Cancel / "Revise dates" (disabled until reason ≥3 and a date changed). Sends only changed dates to the reschedule endpoint with `approve = can("plan:approve")`.

#### 6.7.1 Reschedule algorithm (`POST …/work-items/{wid}/reschedule`)
Body `{start?, finish?, reason (3–1000), approve=false}`.
1. Require `may_revise`.
2. `cur_s, cur_f = effective range`. Snap `start`, `finish` to working days (collect `date_adjustments`).
3. `new_s = start ?? cur_s`, `new_f = finish ?? cur_f`. Milestone: one date `d = finish ?? start` (422 `Send the new date` if none), `new_s = new_f = d`.
4. Both null → 422 `Send a start or a finish date`; `new_f < new_s` → 422 `The finish would be before the start`; `approve` without `plan:approve` → 403.
5. **Hard rule**: for each predecessor link, `new_s < pred_effective_finish + lag` → 422 `It cannot start on YYYY-MM-DD: predecessor '<title>' finishes YYYY-MM-DD (+N d lag)`.
6. Changes = start if `new_s != cur_s`, finish if `new_f != cur_f`; none → 422 `The dates are unchanged`.
7. Create one proposed revision per change (same reason).
8. If `approve`: decide them in an order that keeps the range valid — if the move is LATER (either date later) approve finish first, else start first.
9. If applied: list successors now squeezed: `successor_start < new_finish + lag` → `successor_conflicts[{id,title,starts,earliest}]` (saved anyway, reported as warning).
10. Response `{item, applied, revisions[], successor_conflicts[], date_adjustments[]}`.
UI message per conflict: "'<title>' now starts before its predecessor finishes (earliest DD Mon YYYY)".

#### 6.7.2 Endpoints
| Method & path | Perm | Body | Response / errors |
|---|---|---|---|
| POST `/projects/{pid}/work-items/{wid}/revisions` | projects:read + may_revise | `{field, new_date, reason (3–1000), approve=false}` | 201, revisions list of that item |
| POST `/projects/{pid}/revisions/{rid}/decision` | plan:approve | `{approve: bool}` | revisions list of that entity; 404 `Revision not found` / `Record no longer exists`; 409 |
| GET `/projects/{pid}/revisions?status=` | projects:read | – | last 200 revisions of the project (any entity), newest first |
| POST `/projects/{pid}/work-items/{wid}/reschedule` | projects:read + may_revise | see above | see above |

---

### 6.8 Dependencies

Table `work_item_dependencies`: `id, project_id, predecessor_id, successor_id, dep_type ("FS" only), lag_days (−365..365, default 0)`, unique (predecessor, successor). Only **finish-to-start**: `successor start ≥ predecessor finish + lag`. All dates are current (effective) dates.

**Add** (`add_dep`): self → 422 `An item cannot depend on itself`; both must be items of the project (404); duplicate → 409 `Dependency already exists`; cycle (successor already reaches predecessor through successor links, DFS) → 422 `That dependency would create a loop`. Audited. The add endpoint also warns (does not refuse) if `succ_start − pred_finish − lag < 0`: "'<succ>' starts N day(s) before '<pred>' finishes; adjust one of the dates".

**Analysis** (`analyse(items, deps, as_of, project_grace)`):
```
slack_days = (succ_effective_start − pred_effective_finish).days − lag     # null if a date is missing
violated   = slack < 0
critical   = predecessor not closed AND slack ≤ 0
blocked_by_late(successor) = some predecessor is not closed AND overdue
critical_milestone(item)   = kind == milestone AND not closed AND (overdue OR has a critical incoming link OR blocked_by_late)
```
There is no CPM critical path; "critical" is only the per-link/per-milestone rule above.

**Follower push** (`push_followers`, used by detail-grid date sync, §6.11.4): recursively, for each successor not done/cancelled whose start < predecessor finish + lag: shift both dates by `need − start` (keeping length), snap each to a working day, file approved revisions (finish first, then start) with reason "Follows '<title>', which now finishes YYYY-MM-DD", notify its responsible people (`'<title>' moved to DD Mon – DD Mon`), continue down the chain (cycle-safe).

**Suggestions** from free text (`GET …/dependency-suggestions`): for each item with `dependencies_text`, split on `;` or newline (also the whole text), normalise (collapse whitespace, lower-case), match ONLY exact task titles (excluding itself and existing links) → `matches[{id,title}]`; parts equal to a phase name → `phase_refs`; `unambiguous = exactly one match and that title is unique`. Never applied automatically; `POST …/dependencies/bulk {pairs:[{predecessor_id, successor_id}]}` creates selected ones → `{created, skipped:[{predecessor_id, successor_id, reason}]}`.

| Method & path | Perm | Body | Response |
|---|---|---|---|
| POST `/projects/{pid}/work-items/{wid}/dependencies` | projects:read | `{predecessor_id, lag_days=0}` (wid = successor) | 201 `{ok:true, warnings:[]}` |
| DELETE `/projects/{pid}/dependencies/{dep_id}` | projects:read | – | 204; 404 `Dependency not found` |
| GET `/projects/{pid}/dependencies?as_of=` | projects:read | – | `[{id, predecessor_id, successor_id, type, lag_days, slack_days, violated, critical}]` (only links whose both ends are active items) |
| GET `/projects/{pid}/dependency-suggestions` | projects:read | – | see above |
| POST `/projects/{pid}/dependencies/bulk` | projects:read | see above | see above |

UI (task form "Dependencies"): two columns "Waits for" (predecessors, each with ✕ remove when canWrite) and "Blocks" (successors); empty "nothing". Add: "Add a predecessor (type 2+ letters)" search input (calls list with `q`, size 30, excludes itself) + select "Select…" + "Add" button. Footer text when `dependencies_text`: "Dependencies in source file: …".

---

### 6.9 Working calendars in scheduling

#### 6.9.1 Calendar model (masters, see §4 for the screen)
`calendars(id, name ≤120, description ≤300, is_default, status ACTIVE|INACTIVE, version)`, `calendar_weekly_offs(calendar_id, weekday 0=Mon..6=Sun)`, `calendar_holidays(id, calendar_id, date, name ≤150, type PUBLIC|CUSTOMER|LOCATION|PROJECT, customer_id?, location_id?, project_id?)`, unique (calendar, date, type, customer, location, project). Default calendar "Default calendar" — "Monday to Friday working, Saturday and Sunday off" (offs 5,6), created once. A calendar can never have all 7 weekdays off. Locations carry a `calendar_id` (their holiday calendar); projects carry `calendar_id`.

#### 6.9.2 A project's working calendar (`project_workcal`)
1. Base = project's calendar, else the default calendar. Weekly offs = base calendar's offs.
2. Holiday rows = all of the base calendar's holidays + for every project location whose own calendar differs: that calendar's PUBLIC, CUSTOMER and LOCATION holidays.
3. Merge (`merge`): keep PUBLIC always; CUSTOMER only if `customer_id == project.customer_id`; LOCATION only if its `location_id` is one of the project's locations; PROJECT only if `project_id == project.id`. When several apply to one date, precedence PUBLIC > CUSTOMER > LOCATION > PROJECT (first wins).
4. `day_type(d)` = holiday type (with name) if a holiday, else `WEEKLY_OFF` if weekday is off, else `WORKING`. A holiday wins over a weekly off.

#### 6.9.3 Working-day arithmetic (backend `core/workdays.py`, frontend twin `lib/workdays.ts`, identical conventions)
- `add_working_days(d, n)`: step one day at a time (backwards if n<0), counting only working days; d itself need not be working; n=0 → d.
- `working_days_between(a, b)`: working days in the half-open range (a, b]; negative if b<a; 0 if equal.
- `count_working_days(a, b)`: closed range [a, b] = between + (a working ? 1 : 0); 0 if b<a.
- `next_working_day(d)` = add 1.
- `calculate_delay(actual, target, grace)`: `threshold = add_working_days(target, max(0, grace))`; `working_day_delay = max(0, working_days_between(threshold, actual))`; `calendar_day_delay = max(0, (actual − threshold).days)`.
- Frontend dates are `YYYY-MM-DD` handled in UTC; `weekday = (getUTCDay()+6)%7`; `buildCal(weeklyOffs, holidays, {customerId, locationIds, projectId})` and `calFromPreview(days)` (dates outside the preview treated as working).

#### 6.9.4 Snapping
Every planned date at task creation, every revision `new_date`, every reschedule date and every follower shift goes through `snap_to_working_day`: a non-working date moves FORWARD to the next working day; the adjustment `{field, from, to, because}` is returned where `because` = holiday name, or "weekly off", or "<type> holiday". The create form shows toast "Task created. 06 Dec 2026 moved to 07 Dec 2026 (weekly off)" when moved, else "Task created".
No validation rejects non-working dates; they are silently snapped. `finish ≥ start` is validated at create (422 `planned_finish is before planned_start`, checked before snapping), reschedule, and revision approval.

#### 6.9.5 Calendar endpoints (masters)
| Method & path | Perm | Body / query | Notes |
|---|---|---|---|
| GET `/calendars` | masters.view | – | `{items:[{id,name,description,is_default,status,version,weekly_offs[],holiday_count,project_count}]}` default first then name |
| GET `/calendars/{id}?year=` | masters.view | | + `holidays[{id,date,name,type,customer_id,location_id,project_id,customer_name,location_name,project_name}]` |
| POST `/calendars` | masters.create | `{name, description?, weekly_offs=[5,6]}` | 201; 422 `Weekly offs are weekdays 0 (Monday) to 6 (Sunday)`, `A calendar cannot have every weekday off`; 409 duplicate |
| PATCH `/calendars/{id}` | masters.edit | `{version, name?, description?, weekly_offs?, status?, is_default?}` | optimistic version check (§4); making default clears the others; unsetting default → 422 `There must always be a default calendar. Make another calendar the default instead.`; deactivate default → 422 `The default calendar cannot be deactivated`; deactivate when used by non-closed projects → 409 `{code:"in_use", message:"Used by N open project(s): a, b, c", blocking_projects:[{id,code,name,status}]}` |
| POST `/calendars/{id}/clone` | masters.create | `{name, include_holidays=true, year_shift=0}` | 29 Feb shifted to a non-leap year → 28 Feb |
| GET `/calendars/{id}/holidays?year=&type=&q=` | masters.view | | `{items}` |
| POST `/calendars/{id}/holidays` | masters.edit | `{version, holidays:[{date, name, type=PUBLIC, customer_id?, location_id?, project_id?}] (1–500)}` | the id matching the type is required and others forbidden (422 `A customer holiday needs the customer`, `customer_id is only for customer holidays`, `Unknown customer`); duplicate → 409 `YYYY-MM-DD (public) is already a holiday in this calendar` |
| PATCH `/calendars/{id}/holidays/{hid}` | masters.edit | `{version, date?, name?}` | 409 `That date is already a holiday of this kind` |
| DELETE `/calendars/{id}/holidays/{hid}?version=` | masters.edit | | returns calendar |
| POST `/calendars/{id}/holidays/import-csv` | masters.edit | `{version, csv (≤300000 chars), dry_run=true}` | header `date,name[,type[,customer_code[,location_code]]]`; per line `{line, date, name, type, status ok|duplicate|error, note}`; notes: `The date must be YYYY-MM-DD`, `The name is empty`, `The type must be PUBLIC, CUSTOMER or LOCATION`, `Unknown or missing customer_code`, `Unknown or missing location_code`, `Already a holiday in this calendar`; summary `{ok,duplicate,error}`; commit with errors → 422 `N row(s) have errors. Fix them or remove those rows, then import again.` |
| GET `/calendars/{id}/preview?from=&to=&customer_id=&location_id=…&project_id=` | masters.view | | ≤800 days (422 `The range is limited to 800 days`, `to is before from`); `{calendar_id, from, to, working_days, days:[{date, weekday, type, name, working}]}` |

A new project's starting calendar = its primary location's calendar, else the first chosen location with an ACTIVE calendar (see §5).

---

### 6.10 Assignment (Responsible, Notification users, Owner/Helpers)

Two independent people models exist on a task:
1. **Responsible / Notification users** (`work_item_people`, multi, ordered) — the grid columns and the form selects. Saving replaces the list; the legacy single column mirrors the first person. Newly added people (not the actor) get a notification + e-mail: Responsible → title "Task assigned to you: <title>", lead "<actor> assigned you as responsible for this task."; Notification → "You will be notified about: <title>", lead "<actor> added you as a notification user for this task."; body lines: Project: …, Milestone: <phase>, Task: …, "Starts DD Mon YYYY, due DD Mon YYYY". Removed people get "You are no longer responsible for: <title>" / "…a notification user of: <title>". Giving someone a task grants them project access (§8). Link `/projects/{pid}?tab=Plan&task={wid}`.
2. **Assignees** (`work_item_assignees`, role `owner` (max 1) | `helper` (many)) — the "Assign" grid. `PUT /projects/{pid}/work-items/{wid}/assignees {owner_user_id?, helper_user_ids[] ≤50}` (projects:write): helpers exclude the owner; all must be on the team; NEW ones must be assignable by the actor; owner's name copied to `owner_name` (cleared if the owner is removed and the name matched). `GET …/assignees` → `{assignees, has_team, team_name, team:[{id, full_name, email, designation, account_type, level, assignable}], can_assign}`. Escalation moves the owner role (§6.16).

`GET /projects/{pid}/team` → `{team:{id,name}|null, items:[{id, full_name, designation, level, placed, assignable, …}]}` — used for every people pick-list; `assignable` = the signed-in person may hand work to them.

**Assign grid UI** (task form section "Assign" and dialog "Assign task"): text "One owner is accountable for the task; helpers work on it. You can assign people on the project hierarchy who are below you (see the Hierarchy tab)."; search "Find a person" when team > 6; table Person (name, designation or account type · level) / Owner (radio; clicking the checked radio clears the owner) / Helper (checkbox, disabled for the owner). Only assignable people or people already on the task are listed. Every click saves immediately (toast "Assignment saved"). Empty states: no team → warning box "This project has no hierarchy team, so there is nobody to assign yet." + "Choose the team that works on this project. Its people get access, and you can then hand tasks down its levels." + button "Choose the team" (→ Hierarchy tab); no people → "This project has no people yet. Add them on the Hierarchy tab."; nobody below → "You can assign people below you on the project hierarchy, and nobody is there yet. Place them on the Hierarchy tab."; search none → "Nobody matches."

Bulk assign (Overview/setup health, §5): `POST /projects/{pid}/bulk-assign {user_id, phase_id?, only_unassigned=true}` → `{assigned}`; one notice "N tasks assigned to you in <CODE>".

---

### 6.11 Task detail grid ("Details")

Each task may own one `task_detail_sheets` row (`work_item_id, project_id, title ≤200, columns JSON`) and many `task_detail_rows` (`sheet_id, sort_order, data JSON`).

Column definition: `{key (1–40, [A-Za-z0-9_]), label (1–80), type, options? (≤40, select only), required?, hidden?, done_date? (date only, at most one)}`. Types: `text` (≤500 chars), `longtext` (≤4000), `date` (ISO), `number` (int or float), `select`, `person` (value = user id of a team member; an old plain name is kept until someone picks). 1–40 columns.

Default columns when a task has no sheet: Item (text), Owner (text), Planned date (date), Actual date (date), Status (select: Open, In progress, Done, Blocked), Remarks (longtext). A sheet row is created lazily on first row/column save.

Every line also has system keys regardless of columns: `_done` (true/null), `_done_on` (date), `_remarks` (≤4000).

Value cleaning: unknown keys dropped; "" → null; bad date → 422 `'<label>' needs a date (YYYY-MM-DD)`; bad number → 422 `'<label>' needs a number`. Adding a row WITH data checks required columns → 422 `Fill in: A, B`; an empty row is allowed (blank line to type into).

#### 6.11.1 Endpoints
| Method & path | Perm | Body | Response |
|---|---|---|---|
| GET `/projects/{pid}/work-items/{wid}/details` | projects:read + record view | – | `{exists, title, columns, rows:[{id, data, files}], task:{id,title}}` |
| PUT `…/details` | detail_columns.configure + record edit | `{title="Details", columns[1–40]}` | unique keys (422 `Column keys must be unique`), known types (422 `Unknown column type 'x'`); values of removed columns are dropped from every row; audited |
| POST `…/details/apply-view` | projects:write | `{view_id}` (a `kind=detail` view of the Views master, §4) | columns from the view; columns it does not name are kept but hidden |
| POST `…/details/rows` | plan_details.edit | `{data={}, after_id?}` | 201 `{id, data, impact}`; `after_id` inserts below (422 `after_id is not a row of this grid`) |
| PATCH `…/details/rows/{rid}` | plan_details.edit | `{data}` (merged) | `{id, data, impact}` |
| DELETE `…/details/rows/{rid}` | plan_details.edit | – | 204 |
| POST `…/details/rows/reorder` | plan_details.edit | `{ids}` exactly all rows | `{ok:true}`; 422 `ids must be exactly the rows of this grid` |
| PATCH `/projects/{pid}/my-work/{wid}/rows/{rid}` | projects:read; line names me in a person column | `{data}` | 403 `This line is not assigned to you`; changing a person column → 403 `You cannot change who a line is assigned to` |
| POST `/projects/{pid}/tracker-import?attach_only=false` | projects:write + imports:commit | multipart `file` (.xlsx/.xlsm, ≤ max upload MB) | `{milestones, tasks, sheets, rows, updated}` (§6.11.5) |

#### 6.11.2 After every row change (server)
1. Newly picked people in person columns must be on the team and assignable (same errors as §6.10) and get project access; they are notified "Detail item assigned to you: <line label>" ("<actor> gave you an item under '<task>' (<CODE>).") — line label = first non-empty text/longtext value (≤120) else "a detail item". People removed are told "You are no longer on a detail item: …".
2. Audit one entry per change, filed under the task id, values keyed by column label with people as names.
3. If the status column changed to done/complete/completed/closed → progress notice "<actor> finished: <line>".
4. If the status or `_done` changed → `refresh_from_rows` (§6.6.4).
5. If the **planned-date column** changed → `sync_task_from_rows` → `impact`.

#### 6.11.3 Planned-date column
`planned_key` = first `date` column whose key or label contains "plan", "target" or "due".

#### 6.11.4 Dates from detail rows → task (`sync_task_from_rows`)
1. Skip if no dated rows or the task is a milestone item.
2. `new_f = snap(max(row dates))`, `new_s = snap(min(row dates))`.
3. Changes: finish if `new_f != cur_f`; start if `cur_s` is null or `new_s < cur_s`; if `new_f < cur_s` (all rows before the task starts) → change both.
4. `approve = user has plan:approve AND project.date_rule != "always_request"`.
5. For each change (finish first when moving later, else start first), skip if an identical proposed revision exists; if `may_revise` → create revision (approved when `approve`); else insert a `proposed` revision directly (request for the PM).
6. If applied → `push_followers` and audit `dates_from_details`.
7. `impact = {applied, proposed, changes[{field,to}], moved[{id,title,start,finish}], start, finish}`.
UI toast: applied → "The task now ends DD Mon YYYY. N follow-on tasks moved: a, b, c…"; otherwise info "Sent to the project manager as a date change request. The task keeps its dates until it is approved."

Project setting **date rule** (`project.date_rule`): `pm_applies` (default) — "The project manager's change moves the task at once; anyone else's is a request"; `always_request` — "Every change is a request for the project manager to approve". `GET/PUT /projects/{pid}/date-rule {mode}`.

#### 6.11.5 Tracker workbook import
Workbook must contain a sheet whose name starts with "master" (422 `The workbook has no 'Master Sheet'`), with two header rows (422 `The Master Sheet has no header rows`). Row 1 (merged) holds product names; from column index 3, a row-2 header starting with "planned" starts a planned/actual pair for the current product. From row 3: column A = event (task title), B = responsible party, C = owner name.
- Event → phase by prefix: business blueprint → "Business Blueprint"; gap tracker → "Gap Tracker - Proto & Specs"; end to end → "End to End Workflow"; functionality → "Functionality"; uat acceptance / uat accecptence → "UAT Acceptance Criteria"; reports + prints → "Reports + Prints"; integration → "Integration"; uat → "UAT"; else the event text. Phases created if missing.
- Existing task matched by exact title (case-insensitive) → updated, else created. Planned start/finish = min/max planned across products; done when every planned product has an actual (actual_finish = max actual); status done / in_progress (some actuals) / not_started.
- A new task gets a "Schedule by product" grid (Product text, Planned date, Actual date, Status select Open/Done) with one row per product that has a date.
- Other sheets (except "lists") become the grid of their owning task by name prefix: "blue print" → event starting "business blueprint sign"; "gap tracker" → "gap tracker - proto & specs creation"; "e2e" → "end to end"; "uat acc" → "uat accecptence criteria receipt"; "reports" → "reports + prints consolidation"; "integration" → "integration touch". Header row = first of the first 12 rows with ≥2 text cells (ignoring "Back to Master Tracker"); column type inferred (≥60% dates → date; all numbers → number; ≤8 distinct short values with ≥4 values → select; >80 chars → longtext; label matching responsib/spoc/assignee/owner → person); ≤2000 rows. Re-running replaces those grids (no duplicates).
- `attach_only=true`: no new phases/tasks, no task changes; each sheet goes to the first task (by sort order) whose title contains all words: blue print→("blue print","sign off"); gap tracker→("gaps scope document submission"); e2e→("end to end"); uat acc→("uat acceptance"); reports→("reports + prints sign"); integration→("integration scope submission").
- Errors: 422 `File is empty or too large`, `Upload an .xlsx workbook`, `Could not read the workbook: <error>`.

#### 6.11.6 Details dialog (UI)
- Modal titled with the task title, description "Details · <phase name>" (or "Details"). Size 88dvh × min(96vw, 80rem); a Full-screen toggle (icon) remembered in `localStorage["wfx.details.full"]`.
- Toolbar: search box "Search this grid…" (matches any value); counter "N of M rows" / "N rows"; pill "X of N done" (success colours) + checkbox "Hide done"; buttons: "Add task" (plan_details.edit or projects:write), "Columns" (detail_columns.configure), "History"/"Back to the grid" (hidden for customer accounts; shows audit log of this grid: "Nothing has been changed in this grid yet."), "Export" (CSV of visible columns, UTF-8 BOM, CRLF, file `<task title>.csv`), full-screen icon.
- Filters row: one select per text/select/person column having 2–40 distinct values; columns whose label matches /module/ first, then /responsib/; first 4 shown, "More filters (N)" / "Fewer filters"; "Clear filters". Active filter select gets brand border and brand-soft fill.
- Progress strip: first `select` column; legend with counts and a 2px-high stacked bar. Tone by value regex (case-insensitive, start of text): **good** `approved|done|closed|pass|passed|yes|complete|completed|deployed|signed|reviewed|currently in use` (success); **bad** `not approved|rejected|fail|failed|blocked|no|overdue|dropped` (danger) — bad is tested first; **mid** `in progress|in dev|in development|in qa|pending|review|under|awaited|partial|open` (warning); else neutral. Pills use the same tones.
- Table: sticky "#" column (drag handle when editing and not filtering; round tick button; line number), first data column sticky; column widths: text min 11rem, longtext 26rem, date 9rem, number 7rem right-aligned, select min 10rem, person min 12rem. Extra columns: "Actual date" (`_done_on`) only if the grid has no "actual" column, "Remarks" (`_remarks`), "Attachments" (paperclip + count, opens attachments dialog for `entity_type=detail_row`), delete icon. Required columns show red " \*". Rows zebra-striped. "Add row…" at the bottom. Empty for read-only: "Nothing here yet.". Hint when no grid yet: "This task has no detail grid yet. Add a row to start one, or use Columns to design it."
- Cells: click to edit; Enter saves (Shift+Enter newline in longtext), Esc cancels, blur saves; select/person are inline selects (person options = project team; unknown value shown as "<value> (not on the team)").
- Who may edit: grid editors; or, on a line that names me in a person column, any non-person cell, the tick, remarks and files (via the my-work endpoint).
- **Done flow** on a line: status column = first select whose key/label contains "status", else first select; *actual* column = the column flagged "Filled on completion", else first date column whose name contains "actual", else first date column whose name does NOT match `plan|target|due|expect|start|begin|raise|creat|report|log|open|schedul` and DOES match `complet|clos|done|finish|deliver|resolv|go.?live|end|signed|approv|fixed|release|handover`. doneOpt = first option matching *good*; openOpt = first option that is none of good/bad/mid, else first non-good. Tick: with status column and doneOpt → set status to doneOpt/openOpt; else toggle `_done`. Setting `_done` fills `_done_on` today; setting `_done_on` sets `_done` and moves status; a good status sets `_done`, `_done_on` and fills an empty actual column; a non-good status on a done line clears the actual column; typing/clearing the actual column moves status. Closing a line opens the Close dialog ("Close this line", files to `detail_row`), remarks appended to `_remarks`.
- **Column designer** ("Columns"): "Grid name" input; per column: ↑/↓ move, name, type (Text, Long text, Date, Number, Choice list, Person (project team)), for Date a radio "Filled on completion", for Choice list "Choices, separated by commas", checkbox "Show", checkbox "Mandatory" (disabled when hidden), delete (not the last column). "Add column" (key `c<base36 timestamp>`, label "New column", text). Note "Removing a column deletes its values." Buttons Cancel / "Save columns" (empty labels become "Column", empty title "Details"). Toast "Columns saved.".

---

### 6.12 Effort (task level)

Per task that counts (`effort_counts` forced, else not milestone, not trashed, and `responsible_party` does not contain "customer"):
```
planned   = effort_planned_md (0 if empty)
actual    = hours logged on the task / hours per man-day (project.hours_per_day, else setting effort.hours_per_day = 8)
remaining = 0 if done, else effort_remaining_md ?? max(planned − actual, 0)
forecast  = actual + remaining
earned    = planned × pct_done/100   (pct_done: §6.6.5)
has_estimate = planned set
```
Forecast colour: > planned × 1.15 → danger; > planned × 1.05 → warning; else normal. Effort suggestion = working days of task × people on it × allocation ("NN%" in resource_allocation, clamped 5–100%). Project KPIs (EPI, SPI, variance…) are §7.

Time log: `GET /projects/{pid}/work-items/{wid}/time` → `{items:[{id,user_id,user_name,date,hours,note}], effort, hours_per_day, can_log, window:{from,to}}`; `POST …/time {date, hours 0–24, note ≤300}` (only people on the task: 403 `Only the people on this task can log time on it`; window = today − log_back_days (default 14) .. today → 422 `Time can be logged from DD Mon to today`; task not counting → 422 `This task does not count for effort`; >24 h a day → 422 `That makes more than 24 hours on DD Mon`; 0 hours → 422 `Enter the hours`); `DELETE /projects/{pid}/time/{eid}` (own entry or plan:approve). Customers cannot reach effort APIs.

Form section "Effort (man-days)" (not for milestone items): checkbox "Counts for effort"; if off: "Left out of the project's effort (for example, work done by the customer). Tick “Counts for effort” to include it."; stat tiles Planned / Spent ("Logged time ÷ 8 hours") / Left / Forecast ("Spent + left"); inputs "Planned (md)" and "Left (md)" (step 0.5, placeholder "<planned−spent> by default") + Save; log form Day (min/max window) / Hours (0.25–24, step 0.25) / "What was done (optional)" ≤300 / "Log time"; list of entries (date, person, hours "N h", note, ✕ for own or approver). Empty: "No time logged yet. Log it above, or week by week in My tasks → Timesheet."

---

### 6.13 Plan columns (project-level) and per-user column preferences

**Built-in columns** of the Table view, in default order (`COLS`) and fixed pixel widths:

| Key | Width px | Header (default label) |
|---|---|---|
| (Task, sticky left) | 400 | Task |
| Product | 60 | Product |
| Owner | 76 | Owner |
| Responsible | 120 | Responsible |
| Notification user | 116 | Notification user |
| Location | 112 | Location |
| Mode | 60 | Mode |
| Planned | 160 | Planned |
| Revised | 124 | Revised |
| Actual | 144 | Actual |
| Status | 118 | Status |
| Remarks | 190 | Remarks |
| Attachments | 96 | Attachments |
| Assigned | 60 | Assigned |
| Effort md | 96 | Effort md |
| Spent md | 72 | Spent md |
| Left md | 72 | Left md |
| Forecast md | 84 | Forecast md |
| (actions, sticky right) | 44 | "reset" link when the order/visibility is customised |
| each project column | 140 | its label |

Table min width = 400 + 44 + 140 × projectColumns + Σ widths of shown columns. Fixed table layout.

**Project columns & layout** (`project.plan_columns`, `project.plan_layout`):
- `GET /projects/{pid}/plan-columns` (projects:read) → `{columns:[{key,label,type,options?}], layout:{labels:{builtInKey: label}, hidden:[builtInKey]}}`.
- `PUT /projects/{pid}/plan-columns` (plan_columns.configure) body `{columns: [{key?, label 1–60, type text|number|date|select, options? ≤40}] ≤20, layout?: {labels, hidden ≤30}}`. New key = `x_` + label lower-cased, non-alphanumerics → `_`, trimmed to 30 (or `col`); `_2` appended on clash. Duplicate label → 422 `There is already a column called <label>`. Removed columns' values are deleted from every task. Labels equal to the key or blank are dropped. Audited.
- Values (`extra`): number → int/float (422 `'<label>' needs a number`), date → ISO (422 `'<label>' needs a date`), select → must be an option (422 `'<v>' is not a choice of '<label>'`), text → ≤1000 chars; unknown key → 422 `'<k>' is not a column of this plan`.
- Layout `hidden` built-in columns disappear for everyone; `labels` rename headers for everyone.

**Per-user preferences** (stored server-side per login, `PUT /prefs/{key} {value}`, `GET /prefs/{key}` → `{value}`; see §1): `plan.columns` (column order; unknown keys ignored, missing appended), `plan.hidden` (columns I hide), `plan.filters` (`{productId, status, late, q, view}`, saved 600 ms after a change; not saved when the Plan is embedded with `hideViews`). Reset → both set to null.

**Columns dialog** ("Columns"): description for managers "Task-level columns of this project's plan. Changes here apply to everyone on the project."; for others "Choose the columns you see. Only an Admin, PM or APM can add, rename or delete the project's columns." Table: Column | Name on this project (managers; input, placeholder = key) | I see it (checkbox; disabled if not used) | Used (managers) | (delete for project columns, confirm "Delete the column <label>? Its values are removed from every task when you save."). Project columns show "added · <type>". Buttons: "Add column" (managers), "Show all for me" (when I hid some), Cancel/Close, "Save for everyone" (enabled when changed and no empty label) → toast "Columns saved for everyone on this project.".
**Add a column** dialog: "A column of this project's plan. Everyone on the project sees it and can fill it in on each task."; "Column name" (placeholder "For example Effort (days)"), "Type" (Text, Number, Date, Choice list), "Choices" for choice list (placeholder "Separated by commas, for example Dev, QA, Live", required); Cancel / "Add column" → toast "Column <label> added.". Header "×" on a project column (managers) → confirm "Remove the column <label>? Its values are removed from every task." → "Column removed.".
Column headers are draggable to reorder (when canWrite) — "Drag to move this column"; drop target shows a 2px brand inset line.

---

### 6.14 Task approvals (ask a person to approve a task)

Table `task_approvals(id, project_id, work_item_id, requested_by, approver_user_id, request_note ≤1000, status pending|approved|rejected|cancelled, decision_note ≤1000, created_at, decided_at)`.

| Method & path | Perm | Body | Rules / response |
|---|---|---|---|
| GET `/projects/{pid}/approvals?work_item_id=` | projects:read | – | `{items:[Approval]}` newest first |
| POST `/projects/{pid}/approvals` | projects:write | `{work_item_id, approver_user_id, note?}` | task must be on the project (422 `That task is not on this project`); approver ACTIVE and able to open the project (422 `Choose an active person who can open this project`); not yourself (422 `Ask someone else to approve it`); one pending per approver per task (409 `<name> has already been asked and has not answered`). Notifies approver: "<asker> asks you to approve: <title>", body note or "Please open the task and approve or reject it." 201 Approval with `task_title`, `project` |
| POST `/projects/{pid}/approvals/{aid}/decide` | projects:read, only the approver (403 `Only the person who was asked can decide`) | `{decision: approved|rejected, note?}` | not pending → 409 `This was already <status>`; reject needs note ≥3 (422 `Say why you are rejecting it`); asker notified "<approver> approved|rejected <title>" body note or "No comment." |
| POST `/projects/{pid}/approvals/{aid}/cancel` | projects:write | – | status `cancelled` |
| GET `/my/approvals` | signed in | – | `{waiting_for_me:[…], asked_by_me:[…]}` pending only, accessible projects, oldest first (used by My work, §7) |

Approval JSON: `{id, work_item_id, status, request_note, decision_note, requested_by (name), approver (name), approver_user_id, created_at, decided_at, task_title?, project?:{id,code,name}}`.
UI panel "Approvals (N)" in the task form: pills pending "Waiting" (warning), approved "Approved" (success), rejected "Rejected" (danger), cancelled "Withdrawn" (surface-3/muted). "Ask for approval" → select "Choose who should approve" (team minus me), note "What should they check? (optional)", Cancel / "Send request" → toast "Sent. They are told by notification and e-mail.". Each item: "<approver> was asked by <asker>" + date; "Withdraw" link (pending, canAsk, not the approver); request note in quotes; decision "<approver>: <note>". Decide bar for the approver: note input "Add a note (needed to reject)", "Approve", "Reject" (disabled until note ≥3, tooltip "Write why first"). Toasts "Approved." / "Rejected. The person who asked is told.". Panel hidden when no items and the user cannot ask. Empty text: "Nobody has been asked to approve this yet."

---

### 6.15 Automation rules

Table `automation_rules(id, project_id, name 2–200, trigger, condition JSON, action, params JSON, enabled 0/1, run_count, last_run_at, created_by, created_at)`; `rule_followups(id, rule_id, project_id, work_item_id, fired_on, what ≤300, state ≤100, pm_sent_at, top_sent_at, closed_at)`.

**Triggers** (where they fire):
| Trigger | UI label | Fires on | Condition |
|---|---|---|---|
| `status_changed` | "a task changes status" | task PATCH (any screen) when `status_raw` differs from before | optional `to_category` ∈ not_started, in_progress, done, blocked, cancelled (UI "…to": any status / Done / In progress / Blocked / Not started / Cancelled) |
| `finish_moved_later` | "a finish date moves later" | approval of a `planned_finish` revision | `min_days` int 1–365 (default 1): fires when `new effective finish − old ≥ min_days` (UI "by at least (days)") |
| `task_created` | "a task is added" | task create | – |
Common optional conditions: `phase_id` (UI "Only in milestone (optional)" / "Any milestone"), `product_id`.

**Actions**:
| Action | UI | Params | Effect |
|---|---|---|---|
| `notify` | "tell people" | `user_ids` 1–30 (UI "Who to tell \*"), `message` ≤500 ("Message (optional)") | each ACTIVE person except the actor gets notification kind `rule`: title "<rule>: <task>", body "<task> <what>." + "\n<message>" |
| `flag_risk` | "flag a risk in the register" | `title` ≤200 (default "Needs attention"; UI default "Date slipped") | creates register item kind risk, title "<title>: <task>" (≤300), description "Raised by the rule “<rule>”: the task <what>.", status open, impact medium, likelihood high, owner = task responsible, linked to task — not raised again while an identical one is open/mitigating |
`what` = "changed from <old status> to <new status>" | "finish date moved N day(s) later" | "was added".

**Follow-up waits** (both actions): `pm_after`, `top_after` ∈ WAITS: `"0"` Straight away, `"1".."6"` N day(s) (working days of the project calendar), `"1w"` 1 week, `"2w"` 2 weeks (7/14 calendar days), `"1m"` 1 month (same day next month, clamped), `"off"` Never. On firing, a follow-up record is started (an open one for the same rule+task is closed first); "0" tells immediately. A daily job (§7) tells the project manager / top management (top level of the hierarchy team that has people, else the PM) once the wait passed AND the rule still holds: for status_changed with to_category → task still in that category; without → `status_raw` unchanged; other triggers → task not done/cancelled and no actual finish. Message: "<CODE> · <task> <what> today|on DD Mon YYYY. It is still the case.\nSent to the project manager|top management by the rule “<name>”." Records close when all stages are sent/off, or the rule is disabled/deleted, or the task is gone.

Rules run inside a savepoint; an error is logged and never blocks the edit. Each run increments `run_count` and sets `last_run_at`.

Validation errors (422): `Unknown trigger or action`; `to_category must be one of …`; `min_days must be a whole number from 1 to 365`; `phase_id is not valid`; `Choose who to tell (1 to 30 people)`; `A person is not valid`; `One of the people you chose no longer exists. Remove them and choose again.`; `<name> is not an active user, so cannot be told. Remove them or choose someone else.`; a person who cannot open the project but is on the team is given access, otherwise `<name> is not on this project and cannot open it, so cannot be told. Add them to the project's team first.`; `pm_after must be one of …`.

| Method & path | Perm | Body | Response |
|---|---|---|---|
| GET `/projects/{pid}/rules` | projects:read (internal users) | – | `{items:[{id,name,trigger,condition,action,params,enabled,run_count,last_run_at}], triggers[], actions[]}` oldest first |
| POST `/projects/{pid}/rules` | projects:write | `{name, trigger, condition{}, action, params{}, enabled=true}` | 201 rule |
| PATCH `/projects/{pid}/rules/{rid}` | projects:write | `{name?, condition?, params?, enabled?}` (trigger/action are fixed) | rule |
| DELETE `/projects/{pid}/rules/{rid}` | projects:write | – | 204 |
| GET/PUT `/projects/{pid}/date-rule` | read / write + may_revise | `{mode: pm_applies|always_request}` | `{mode}` |
| GET/PUT `/projects/{pid}/delay-notices` | read / write + may_revise | `{pm_after, top_after}` (any WAITS key except "0") | `{pm_after (default "3"), top_after (default "5")}`; 422 `Choose 1 to 6 days, 1 week, 2 weeks, 1 month or never` |

**Rules tab UI** (rendered inside the project's Hierarchy area, see §8):
- Intro: "Rules work for you in the background. When a task changes the way you describe, the rule tells the right people or flags a risk, so nobody has to remember. A rule never blocks or undoes an edit."
- Presets (chips "Start from"): **Task blocked** (status_changed→blocked, notify; pm 3, top 5), **Task done** (status_changed→done, notify, pm "0", top off), **Date slips** (finish_moved_later min 5, flag_risk "Date slipped"), **New task** (task_created, notify, pm off, top off); plus "New rule". Blank draft defaults: trigger status_changed, to_category blocked, min_days 5, action notify, title "Date slipped", pm_after "3", top_after "5".
- "Always on for every project" panel: "The task's owner and the project manager are told when a task is late by [select WAITS without Straight away]"; "Top management is told when a task is late by [select]"; "Keeps slipping: the task moves up the escalation matrix one level every few days."; "Every Monday: each person gets a mail with what is overdue, due next week and done last week."; "Every Monday: management gets the delay digest."; "A detail date moves: the task and the tasks that follow it move with it."; note "Days are working days of the project calendar; a week and a month are calendar time. Your own rules below add to these."; "When a date on a detail line changes:" select (date rule). Changes save immediately (toasts "Saved. Late tasks follow the new waits from the next daily run." / "Date rule saved."; on 403 revert).
- Rule cards: icon, name (click to edit), sentence "**When** a task becomes Blocked in <milestone>, **then** tell A, B; also tell the project manager after 3 days and top management after 5 days.", run info "Ran N times, last on DD Mon YYYY" / "Has not run yet"; On/Off switch; delete (confirm "Delete the rule “<name>”?"). Disabled cards at 60% opacity. Empty: "No rules yet" / "Pick an example above. For instance: when a task is blocked, tell the project manager straight away."
- Editor dialog "New rule"/"Edit rule" ("Describe what to watch for and what should happen."): Name \* (≤200); **When** box (trigger select disabled when editing; to-category; min days 1–365; milestone); **Then** box (action select disabled when editing; people multi-combobox with chips from the team — people no longer on the team shown as struck-through red chips "Someone no longer on this project ✕"; message; or risk title with hint "The task's name is added. It is not raised twice while the first one is open."); **Also tell, if it is still the case** box: "The project manager" / "Top management" selects (Straight away, After 1 day … After 1 month, Never) with note "Counted from when the rule fired. Nobody is chased if the task has moved on by then (for example it is no longer blocked, or it is finished)."; Save disabled until name ≥2 and (notify ⇒ ≥1 person). Toast "Rule saved.".

---

### 6.16 Escalation and delay notices (task-level rules only; delivery see §7)

- **Delayed (escalation)**: task (`kind=task`) with `due = revised_finish ?? planned_finish`, not closed, no actual finish, and `today > add_working_days(due, project.delay_grace_days)`; `days_late = (today − due).days` (calendar).
- Daily run, ACTIVE projects with a hierarchy team only: a delayed task moves ONE level up — holder = assignee with role owner, else responsible_user. Next level = nearest person above in the project tree, else the first level above the holder's level with an ACTIVE person, else (holder not placed) the project owner. The first person becomes **owner**, previous owner becomes **helper**, `owner_name` updated, `escalation_step += 1`, `escalated_at = today`, a `task_escalations` row is written. A task moved fewer than `escalation_step_days` working days ago waits. Not delayed any more → `escalation_step = 0`. Customer-held tasks (`responsible_party == "customer"`) also e-mail the customer's contacts. Notification texts and digests: §7.
- **Delay notices** (daily): late task (fin < today, open) → kind `delay3` to responsible people + PM once `wait_over(fin, today, project.notice_pm_after)`; kind `delay5` to top management once `notice_top_after` passed; each once per task. Title "N working day(s) late: <title>".

---

### 6.17 Milestone templates (applying to a project)

Master `milestone_templates(id, name 2–150 unique case-insensitive, description ≤500, is_default)` + `milestone_template_items(template_id, name ≤300, sort_order, tasks JSON [{title ≤500, product_id?}] ≤100)`. Default template seeded once when none exist: **"WFX ERP + MES + Finance implementation"** ("The milestone list used on the Tegra project", default) with milestones in order: Project Kick Off; Business Blueprint - Initial Draft; Business Blueprint - Updated Draft; Blueprint Submission & Scope Conclusion; Integration & Report / Layout Mapping; Gaps Scope Documents; Data Migration; MES - Current State Assessment & Department Workshops; ERP Configuration & Build; MES + Finance - Development & Configuration; UAT - WFX ERP + MES + Finance; End User Training & Reports; Go-Live & Stabilization - PLM + ERP + PLAN + MES + Actual Costing. Only one default at a time.

| Method & path | Perm | Body | Notes |
|---|---|---|---|
| GET `/milestone-templates` | masters.view | – | `{items:[{id,name,description,is_default,items:[{id,name,tasks:[{title,product_id}]}],milestone_count}]}` default first |
| POST `/milestone-templates` | masters.create | `{name, description?, is_default=false, items:[{name, tasks:[{title, product_id?}]}] ≤100}` | 409 `Another template already has this name`; 422 `The milestone '<n>' is listed twice`, `Unknown product on the task '<t>'` |
| PUT `/milestone-templates/{id}` | masters.edit | same | replaces the whole list |
| POST `/milestone-templates/{id}/clone` | masters.create | – | name "<name> (copy)", then "(copy) 2", … |
| DELETE `/milestone-templates/{id}` | masters.delete | – | projects keep their copies |
| POST `/projects/{pid}/apply-milestone-template` | projects:write | `{template_id}` | `{template, milestones_added, tasks_added}` |

**Apply algorithm**: for each template item in order, if the project has no phase with that name (trim, case-insensitive) create it at the end (`sort_order = max+1`) and create its starter tasks under it (kind task, status "Not Started"/not_started, appended to the end of the plan, `product_id` kept only if the product is on the project). Existing phases are never changed and their starter tasks are not added again (applying twice never duplicates). Nothing is removed.

---

### 6.18 Endpoint reference — tasks and phases

| Method & path | Perm (API) | Request | Response / errors |
|---|---|---|---|
| GET `/projects/{pid}/work-items` | projects:read | query: `q` (title ilike), `status_category`, `phase_id`, `product_id`, `include_unassigned=true` (with product: also tasks with no product), `kind`, `parent_id`, `mine` (I am responsible/notification/assignee), `overdue` (bool, late filter), `due_from`, `due_to`, `as_of`, `page≥1`, `size 1–500 (default 50)` | `{items, total, page, size, as_of, grace_days, can_revise}`; ordered by `sort_order, id` |
| GET `/projects/{pid}/work-items/{wid}?as_of=` | projects:read + record view | – | detail (§6.2); 404 `Work item not found` |
| POST `/projects/{pid}/work-items` | projects:read (+ field write) | `{title, kind, phase_id, parent_id, product_id, responsible_party, owner_name, responsible_user_ids, notification_user_ids, location_ids, after_id, location_label, delivery_mode, planned_start, planned_finish, status="not_started", remarks, resource_allocation, dependencies_text, effort_planned_md, effort_remaining_md, effort_counts}` (legacy singles accepted) | 201 item + `date_adjustments`. `after_id` inserts right below that item (others shift +1; 422 `after_id is not an item of this project`), else appended. Runs `task_created` rules. |
| PATCH `/projects/{pid}/work-items/{wid}` | projects:read + record edit | any of: title, kind, phase_id, parent_id, product_id, responsible_party, owner_name, responsible_user_ids, notification_user_ids, location_ids, location_label, location_id, delivery_mode, actual_start, actual_finish, percent_complete, status, remarks, resource_allocation, dependencies_text, effort_*, extra. Unknown fields (incl. planned dates) → 422 | item. Order: refs check → people check → set fields → status → sync_done → predecessor gate → parent roll-up → people/locations → actual range check → audit → `status_changed` rules → closure notice/KPI |
| POST `/projects/{pid}/work-items/{wid}/copy` | projects:read + view | – | 201 new item right below: title "<title> (copy)", same kind/phase/parent/product/party/mode/planned dates/remarks/allocation/owner_name/people/locations/assignees; status Not Started; no actuals, no revisions |
| POST `/projects/{pid}/work-items/reorder` | projects:read | `{ids: 2–500}` (siblings in new order) | `{ids}`. All must be distinct items of the project with the same parent (422 `Every id must be a different item of this project`, `Only items with the same parent can be reordered together`); they re-use their own slots (renumbered consecutively if slots collide) |
| DELETE `/projects/{pid}/work-items/{wid}` | projects:read + record delete | – | 204; moves to trash with its sub-tasks (restorable; lifecycle §5) |
| PATCH `/projects/{pid}/my-work/{wid}` | projects:read; task is mine (403 `This task is not assigned to you`) | `{status? (code ≤30), percent_complete?, remarks? ≤4000, reason? ≤1000}` | blocked needs reason ≥3 (422 `Say what is blocking you (a few words)`) and appends "Blocked: <reason>" to remarks; done + remarks appends to existing remarks; empty → 422 `Send a status, a percentage or remarks`. Moving to in_progress/blocked notifies the task's people, parent holders and PM |
| GET `/projects/{pid}/phases` | projects:read | – | `[{id, name, sort_order, grace_days, …}]` by sort_order |
| POST `/projects/{pid}/phases` | projects:read | `{name 1–300, after_id?, before_id?}` | 201 `{id,name}`; whitespace collapsed; placed after/before the referenced phase (422 `That milestone is not in this project`) else at the end; all renumbered 1..n |
| POST `/projects/{pid}/phases/reorder` | projects:read | `{ids}` | phases in the given order first, the rest after; 422 `Send each milestone of this project once` |
| PATCH `/projects/{pid}/phases/{phase_id}` | projects:read | `{name}` | rename; 409 duplicate; 404 `Phase not found` |
| DELETE `/projects/{pid}/phases/{phase_id}?with_tasks=false` | projects:read | – | with_tasks: its top-level tasks (with sub-tasks) go to trash and every remaining reference is cleared; without: 409 `The phase still has tasks (including archived or trashed ones). Move or purge them first` |
| POST `/projects/{pid}/phases/{phase_id}/assign-product` | projects:read | `{product_id?}` | tags every task of the phase (null clears) → `{updated}` |
| GET/PUT `/projects/{pid}/plan-columns` | read / plan_columns.configure | §6.13 | |
| GET `/projects/{pid}/plan-export?as_of=` | projects:read | – | .xlsx `<CODE>-plan-<date>.xlsx`: sheet **Plan** (Milestone, Task, Parent task, Kind, Status, Responsible, Notification users, Planned start, Planned finish, Revised start, Revised finish, Late (days), Percent done, Remarks; active items ordered by phase order then sort_order) and **Detail lines** (Milestone, Task, Grid, then every detail column label found; people as names). Header row bold white on `#231C4F`, frozen; date format `dd mmm yyyy`; column width = longest value + 2, clamped 10–60 |
| POST `/projects/{pid}/lifecycle/work_item/bulk` | projects:write | `{ids, action: delete|restore|…, confirm:true for delete}` | used by bulk delete and its Undo (§5) |
| POST `/projects/{pid}/lifecycle/work_item/{id}/restore` | projects:write | – | Undo of a single delete |
| POST `/projects/{pid}/attachments` (multipart, `entity_type`, `entity_id`), GET `…/attachments?entity_type=&entity_id=`, GET `…/attachments/{id}/download` / `/preview`, DELETE `…/attachments/{id}` | | | see §5 |

---

### 6.19 Plan tab — screen behaviour

Route: project workspace tab "Plan" (`/projects/{id}?tab=Plan`), sub-tabs **Plan** and **Weekly plan** (the weekly plan is §7). Deep links: `?task=<id>` opens that task's form on load; `?view=Gantt|Table|Calendar|Workload` opens that view. The PlanTab component is also embedded on dashboards with `initialView="Gantt"` and `hideViews` (no view switch, filters not persisted).

#### 6.19.1 Data loading
On load and whenever as-of / product / only-tagged / status / late / search changes, in parallel:
`GET work-items?size=500&as_of&product_id&include_unassigned=!onlyTagged&status_category&overdue=true(if late)&q`, `GET phases`, `GET dependencies?as_of`. Also once: `GET plan-columns`, `GET /status-configs?q=work_item&size=50` (filter entity_type work_item), `GET /projects/{pid}/team`, `GET /projects/{pid}` (locations), prefs. Error → ErrorBox "Failed to load plan". Loading → spinner.
Cell edits update the row in place from the PATCH response (optimistic: no full reload), then the project header refreshes 3 s later (debounced). Structural changes (delete, phases, dialogs) reload everything.

#### 6.19.2 Toolbar
- Search input (placeholder "Search tasks…  (press /)", 40px high, max 28rem).
- View switch (radio group "Plan view type"): **Table | Gantt | Calendar | Workload**.
- "Filters" button (primary when open; label "Filters (N)" when N active). Floating panel (fixed right, 288px): **Product** select ("All products" + product codes); when a product is chosen checkbox "Only tasks tagged to this product"; **Status** (Any, Not started, In progress, Done, Blocked); checkbox "Delayed only"; **Report date** (date); "Clear filters" link (product, status, late, only-tagged). Active-count counts product, status, late.
- Table only: Expand all / Collapse all icon buttons; "Columns" button ("Columns (shown/total)" when I hid some).
- "Export" (downloads `plan.xlsx` from plan-export; toast "Export failed" on error).
- Table + canWrite: primary "Add milestone".

Empty state (no items AND (not Table or no phases)): Quick-add bar (if projects:write) + "No plan items match. Import a project plan under Smart Import, or add a milestone (phase) from the Gantt view."

#### 6.19.3 Table view (PlanGrid)
Groups = phases in `sort_order`, plus "(no phase)" for tasks without (or with an unknown) phase. **By default only the first group is open**; groups toggle individually; Expand all opens every group (and marks every task open), Collapse all closes all.

**Group (milestone) row**: 48px high, surface-2 background, 4px brand left border; drag handle (canWrite) to reorder phases (optimistic, `POST phases/reorder`, error toast "Could not move the milestone"); chevron + name (bold) toggles; a 64×6px progress bar (success fill = done/n); caption "done/n · L late". When the group is collapsed its cells show a summary: Owner = the parties (one, or "First +N"); Planned = min start → max finish; Revised = min revised start → max revised finish; Actual = min actual start → (max actual finish only when all done); Status pill: "No tasks" / "Done" (success-soft) / "In progress d/n" (brand-soft) if any actual start or closed / "Not started" (surface-3). Effort columns always show the group totals of counted tasks (bold; forecast coloured by the 5%/15% rule). Group menu (⋯ or right-click, canWrite): **Add task**, **Add milestone above**, **Add milestone below**, **Revise milestone** (rename dialog "Revise milestone", "Milestone name", Save enabled when changed), **Delete milestone** (confirm "Delete this milestone?": "“Name” and its N tasks (with their sub-tasks) go to the trash and can be restored from the Archive tab." or "“Name” has no tasks and is removed."; calls DELETE with `with_tasks=true` if it has tasks; toast "Milestone deleted.").

**Milestone draft row** (Add milestone / above / below): input "Write a milestone name", Enter saves, Esc cancels; after saving, the new group opens and a task draft row appears for its first task.

**Task rows**: all items of the group are listed **flat**, sorted by `sort_order` (sub-tasks are not indented in the Table view in the current build; the tree helper `flatten` with guide lines exists and indents 22px per level — the Gantt and the form show the hierarchy). 44px high, hover surface-2.
Sticky Task cell (400px): select checkbox (visible on hover or when any selected; canWrite), drag handle (reorder among items with the same parent AND phase; otherwise toast "Drag a task among the tasks at the same level."; optimistic then `POST work-items/reorder`; failure "Could not reorder" + reload), round **done toggle** (closed → filled success with white check, "Mark as not started"; open → outline, "Mark as done"; toggles between the first done code and the first not_started code; going done opens the Close dialog), title (milestone items "◆ " + bold; closed → muted + line-through) editable in place (click → input; Enter/blur save, Esc cancel; tooltip "<title> (click to rename)"), attachment count chip (paperclip), red chip "Nd late" when overdue, Details button (grid icon + row count; brand colour when rows exist; tooltip "Details (N rows)" / "Open the detailed view of this task").

Cells (disabled = read-only text when not canWrite):
| Column | Editor | Behaviour |
|---|---|---|
| Product | select of product codes, placeholder "All" | `{product_id}` |
| Owner | select WFX / Customer / Partner, placeholder "—" (unknown stored value still shown) | `{responsible_party}` |
| Responsible | multi-select popover (search when >6 options; options = team, hint "designation · level"; people not assignable disabled with hint "not below you"; footer "N chosen", Clear, Done) — commits when closed if changed | `{responsible_user_ids}`. Summary: first name + "+N" pill |
| Notification user | same, all team members selectable | `{notification_user_ids}` |
| Location | same, options = project locations | `{location_ids}` |
| Mode | select Onsite / Online | `{delivery_mode}` |
| Planned | read-only "DD Mon YYYY → DD Mon YYYY" | baseline |
| Revised | button: shows revised range in brand colour when revised, else "✎ revise" (can_revise) or "—"; tooltip "Revise the dates (the original is kept, a reason is needed)" / "Only the project manager revises dates" | opens Revise dialog |
| Actual | two inline date cells (start → finish); Enter/blur save, Esc cancel | `{actual_start}` / `{actual_finish}` |
| Status | 8px dot + select of status labels (placeholder current label) | dot: closed success `#2f6b4f`, overdue danger `#962f2c`, in_progress brand `#0b6b75`, blocked warning `#7a5316`, else line-strong `#8790a0` (light theme tokens, §9). Choosing a done status opens the Close dialog |
| Remarks | truncated text (newlines shown as " · "), placeholder "+ remark" / "–"; popover textarea (5 rows, ≤4000) with Cancel/Save | `{remarks}` |
| Attachments | paperclip + count / "+" / "–" | opens Attachments dialog |
| Assigned | avatar group (max 3) of assignees or "—" | opens Assign dialog |
| Effort md | milestone items "—"; toggle chip "md" (brand-soft when counts, struck-through when not; tooltips "Counts for effort. Click to leave it out (for example, work done by the customer)." / "Left out of effort. Click to count it.") + number cell (step 0.5, ≥0, placeholder "+ est.") or "off" | `{effort_counts}`, `{effort_planned_md}` |
| Spent md | button with logged man-days (or "0"), opens the task form | |
| Left md | number cell (placeholder = computed remaining) when counting and open; "0" when closed | `{effort_remaining_md}` |
| Forecast md | value when an estimate exists, coloured by 5%/15% rule, tooltip "Spent + left" | |
| project columns | select ("–" + options) / date input / text cell | `{extra:{key:value}}` |

Row actions menu (⋯ visible on hover, or right-click on the row): header = title; **Duplicate** (copy endpoint; new row flashes), **Assign task**, **Copy link** (copies `<origin>/projects/{pid}?tab=Plan&task={id}`; toasts "Link copied." / "Could not copy the link."), **Attachments** (count), **Details** (row count), **Edit in form**, separator, **Delete** (destructive; confirm "Delete this task?" — "“Title” and its sub-tasks are removed from the plan."; toast "Task deleted." with **Undo** action restoring it). Write-only items hidden for read-only users.

"Add task…" line at the bottom of each open group (canWrite) → **Draft row** (brand-soft background): title input ("Write a task name" / "Write a sub-task name"), cells for Product, Owner, Responsible, Notification user, Location, Mode, Planned start/end (end min = start), Status (default first not_started); other columns say "after saving"; ✓ save (Enter) and ✕ cancel (Esc). Validation: empty title → "Write a task name"; end < start → "The end date is before the start date". Saved via POST with `after_id` = last root of the group (then the new task) so lines stay in order; the title clears for the next line immediately (restored if saving fails); pressing Enter while a save is running queues one more save. **Paste** of multiple lines (Excel): each line → a task, column 1 = name (≤300 chars), column 2/3 = optional start/finish (`YYYY-MM-DD…` or `D/M/YYYY`, `.`/`-` also accepted), max 200 lines, inserted in order.
New rows flash briefly (`wfx-flash`); a dragged-over row shows a drop highlight.

**Keyboard (Table view only; ignored while typing in a field or when a dialog is open)**: `/` focuses search; `Ctrl/Cmd+Z` undo last change; `Ctrl/Cmd+D` duplicates every selected task; `Esc` clears the selection.

**Undo stack**: up to 30 entries; each cell edit pushes its inverse (status code from the current label, people/location id lists, raw values); bulk changes push one entry; deletes push a restore. Toasts "Undone: <label>." / "Nothing to undo.".

**Bulk bar** (Table, canWrite, ≥1 selected): floating pill at bottom centre (brand background, white text): "N selected"; select "Set status…" (all statuses; if the status is a done status and some selected are open non-milestone items → Close dialog for those, remarks appended to each); select "Add responsible…" (assignable team members; adds to each task's existing list); date "Finish by" (sends `{planned_finish}` — **note**: the PATCH schema forbids planned dates, so this action currently fails with 422 for every task; in the rebuild either remove it or implement it as a reschedule/revision for the finish date); "Delete" (confirm "Delete N tasks?" — "They and their sub-tasks go to the trash. You can undo this straight afterwards, or restore them from the Archive tab."; bulk lifecycle delete; toast with Undo → bulk restore); ✕ clear (Esc). After a bulk change toast "<label>: N tasks updated." with Undo.

#### 6.19.4 Gantt view
Constants: row 24px, header 40px, label column 320px. Zoom select "Zoom": **Year** 1.5 px/day, **Quarter** 3 (default), **Month** 6, **Weeks** 12. Links "Collapse phases" / "Expand all". Edit toolbar (projects:write): "＋ Phase" (dialog "Add a phase", reason label "Phase name", text "A phase groups tasks on the plan and on the dashboards. Add tasks to it afterwards."), "＋ Task", "＋ Milestone" (open the task form prefilled), help text "Drag a bar to move it, drag its ends to resize, drag the ○ at its end onto another bar to link them. Drag a task name onto a phase to move it there. Double-click a name to rename. ★ marks a milestone." Quick-add bar shown when editable (below).
- Time range: earliest of all planned/effective/actual dates and the report date minus 45 days → first of that month; latest plus 60 days → first of the following month. Header: quarter band (dark navy `#172554`, white "Q1 2026" when wider than 50px) and month initials J F M A M J J A S O N D; month grid lines.
- Rows: every phase (including empty ones) then its items in tree order (children indented 12px per level with "↳ "; milestone items "★ " coloured by status). Phase label "▾/▸ Name  (done/total, N late)" — click toggles. Phase summary bar: navy at 70% opacity, 6px high, from min start to max finish. Items without a phase go under "(no phase)".
- Bar: from effective start to effective finish (+1 day width), min 4px, 11px high; colour = the Status Configuration colour of its `status_raw` when one is set, else `barColor` (§6.4) (so with the seeded statuses the bar shows the status colour, not the overdue red); closed at 85% opacity; % complete overlay (black 30%) when 0<pct<100 (pct = reported %, else 100 when closed); start-delayed → 1px red ring; pending revision → 2px dotted `#1d4ed8` outline; dragging → 2px blue ring and a floating label "DD Mon YYYY → DD Mon YYYY". Baseline: dashed slate line under the bar when revised or slipped. Actual: 2px dark line from actual start to actual finish (or report date). Milestone item: ★ 18px glyph centred on the date; critical milestone glows (`text-shadow 0 0 0 #b45309, 0 0 4px #b0843a`).
- Tooltip: title; "Plan <ps> → <pf>"; "Current <es> → <ef> (+N d)" if revised; "Actual …"; status · "N% reported" · "N days late"; "A date change is awaiting approval"; "Critical milestone: overdue, or blocked by a late predecessor".
- Interaction (editable): pointer-drag body = move, 6px left edge = start, 6px right edge = end (cursor ew-resize); day delta = round(px / px-per-day); resizing clamps so start ≤ finish; milestones always move. Movement ≤3px = click → opens the task. On release with a change: confirm "Change the dates?" showing old → new start/finish, reason "Why are the dates changing?" (≥3), note "The original planned dates are kept. This is recorded as a date revision with your reason." → reschedule with `approve = can(plan:approve)` → notice "<title>: dates changed · start … · finish …. The baseline is kept and the reason is in the revision history." (+ " Check: <conflicts>" as warning). No dates → error "This item has no dates yet. Open it and set them first."
- Linking: drag the small ○ after a bar's end onto another bar → dependency (that bar becomes the successor) → notice "Dependency created: A → B" (+ warnings).
- Hovering a bar dims all bars that are not it or its direct predecessors/successors (30% opacity) and highlights their arrows.
- Arrows (SVG, orthogonal elbows from predecessor finish to successor start; if there is no room a detour path): default `#64748b` 1px; violated `#a8403c` dashed "4 2"; critical `#a8693a`; hovered/selected `#1d4ed8` 2px; arrowheads in matching colours. Clicking an arrow selects it → info strip: "**A** must finish before **B** starts (+N d lag)." + "Violated by N d." (red) / "Slack N d (critical: predecessor still open and no room)." / "No dates to compare." + "Remove dependency" + "Close".
- Today line: 2px red `#dc2626` vertical at the report date with a red label "DD Mon YYYY".
- Name column (editable): drag a task name onto a phase row → `PATCH {phase_id, parent_id:null}` → "<title> moved to <phase>."; double-click → inline rename (Enter saves → "Renamed."); hover buttons on phase rows "＋ task", "＋ ◆", "✎" (rename dialog "Rename phase"); on task rows ★ toggle ("Mark as a milestone (★)" / "This is a milestone (★). Click to make it a normal task" → "Marked as a milestone ★." / "Now a task.") and a compact status select ("Status changed to <label>.").
- Notices: a dismissible strip in green/amber/red ("dismiss").
- Legend: Done / In progress / Overdue / Not started / upcoming swatches; "★ milestone (coloured by its status) · ★ glowing = critical milestone (overdue, or blocked by a late predecessor)"; baseline; actual; date change awaiting approval; violated / critical link; "Darker fill = % complete reported on the task. Today marker = report date. Bars follow the latest approved revision."
- No dated items → "No dated items to draw."

**Quick-add bar** ("Add directly"): Name (required, placeholder "New task or milestone"), Type (Task / ★ Milestone), Phase ("No phase" + phases), Start / Date (required), Finish (task only, min = start; default = start); "Add"/"Adding…". Milestone: start = finish = date. Uses the plan's product filter as product. Messages "Task added to the plan." / "Milestone added to the plan.".

#### 6.19.5 Calendar view
Month grid Monday–Sunday, 6 weeks (42 cells). Controls: "‹", month name, "›", "Report date" (jump back). Caption "Shows when each item is due (latest approved finish date)." Each item placed on its `effective_finish`; up to 4 coloured buttons per day (`barColor`, white text, milestone "◆ " prefix; click opens the task) then "+N more". Out-of-month cells muted; the report-date cell has an inset danger ring.

#### 6.19.6 Workload view
Weeks starting Monday of the report date; "Capacity per person per week" (1–50, default 5, saved in `localStorage["wfx_workload_cap"]`) and "Show" 4/8/12/16 weeks (default 8). Counts open, non-milestone items that have no children ("a task with sub-tasks is counted through them"). A task counts in every week its [start, finish] overlaps; in the first week also when it is already late (finish before this Monday). People = responsible users, else "Nobody yet" (sorted last). Rows sorted by peak desc then name. Cell tone: 0 → muted "·"; Nobody → surface-3; ≤cap → success; ≤1.25×cap → warning; above → danger bold. Header first column "This week". Clicking a cell lists its tasks. Text "N open tasks have no dates, so they are not counted."; empty "No open dated tasks in this period."

#### 6.19.7 Task form (WorkItemDrawer)
Full-screen page-level dialog (portal to body; Esc or "← Back to plan" closes, with unsaved-changes confirm "Discard your unsaved changes?"); header title = task title / "New task" / "New sub-task" / "New milestone" (+ muted "milestone" tag); "↑ Parent task" link when it has a parent. Content max-width ~64rem.

**Create form** (`itemId = new`; prefill from Gantt/phase buttons): Title \* ; Type (Task, Milestone); Phase (— + phases); Under milestone (tasks only; "— none —" + kind=milestone items, titles cut to 70 chars); Product ("All products" + codes); Status (all statuses; default not_started); Owner (WFX / Customer / Partner) select; Responsible (person) select (assignable team members, "Name (Level)"); Notification user select (all team); Planned start (baseline); Planned finish (baseline); Onsite / Online. Text: "Planned dates become the baseline. Later changes are made as date revisions, so the original plan is never lost." Button "Create". Empty strings are sent as null.

**Edit form** sections, in order:
1. Badges: "N days late" (red), "start delayed" (amber), "milestone" (slate); line "Baseline ps → pf · current es → ef (+N d vs baseline)".
2. Fields: Title; Status (placeholder = current label); Phase; Under milestone (tasks); Product; Onsite / Online; Owner (WFX / Customer / Partner); Responsible (person) (assignable + current); Notification user; Location (free text `location_label`); Actual start; Actual finish; % complete (0–100). Percent mismatch warning "The reported % and the status disagree (N% reported, status X). The status decides what the dashboards count; change one of them so they agree."; Remarks textarea; source dependencies text; "Save" (canWrite) → toast "Changes saved"; done transitions go through the Close dialog (toast "Task closed").
3. **Sub-tasks** / "Tasks under this milestone" (N): table Sub-task | Assigned (owner name, else responsible) | Due (effective finish, red when overdue) | Status; click opens it; add form "Add a sub-task…" / "Add a task…" + "Add sub-task"/"Add task" (creates with parent, same phase and product; toast "Sub-task added"). Empty "No sub-tasks yet. Add the first one below."
4. **Assign** (§6.10).
5. **Effort** (§6.12) — not for milestone items.
6. **Date revisions** (§6.7).
7. **Dependencies** (§6.8).
8. **Linked records (N)**: "label › title" + link to its tab; empty "Nothing is linked to this task yet. Link a delivery item, UAT case or pending item to it from its own screen."
9. **Custom fields** (flex fields for entity `work_item`, see §4): dropdown/date/text inputs, "Save custom fields" → "Saved".
10. **Approvals** (§6.14).
11. **Discussion** (comments, see §5) and the lifecycle bar (archive / delete / restore, see §5).

#### 6.19.8 Attachments dialog
"Attachments" / task title; left: drop zone "Drop files here or [Choose files]" (canWrite), file list (name, size "N KB"/"N.N MB", date); right: preview — images (png/jpg/jpeg/gif) inline, pdf/txt/csv in an iframe, else "There is no preview for this type of file. Use Download to open it."; "Download", "Remove" (canWrite). Empty "No files attached yet." / "Choose a file to preview it". Toasts "Attached." / "Removed.".

#### 6.19.9 Global Quick Add (plan parts)
`Alt+Q` (or the top-bar +) opens "Quick add". Project (required), read-only Customer, Product ("All / not specific", limited to the project's products). Plan-related types:
- **Task** ("A plan task with planned dates"): Task \*, Phase, Owner (owner_name), Planned start, Planned finish → POST work-items (status not_started).
- **Milestone** ("A single key date on the plan"): Milestone \*, Phase, Owner, Date \* → kind milestone, start = finish = date.
- **Phase** ("A group of tasks on the plan (the Plan calls it a milestone)"): Phase \* → POST phases.
- **Dependency** → "Kind of dependency": "Waiting on someone (pending item)" (see §5) or "One task must finish before another": "Must finish first" \* and "Can start after that" \* (task pickers: search box + select of up to 25 matches, debounced 250ms) → POST dependency (lag 0).
Checkbox "keep open to add another" keeps non-primary fields. Toast "<Type> created: <title>". Validation "Choose the project first." / "Fill in: …".

---

### 6.20 Known inconsistencies to resolve deliberately in the rebuild

1. Bulk "Finish by" sends `planned_finish` in a PATCH, which the API forbids → always 422 (see §6.19.3).
2. The Table view row renders each project column twice (a placeholder "after saving" cell and then the editor), so project-column headers misalign; render only the editor cell.
3. `MilestoneDraft` and the "Add task…" row compute `colSpan` without (or with) project columns inconsistently; span the full width.
4. Grace: `assess` uses calendar-day grace (task→phase→project), dependency analysis uses project grace only, escalation/notices use working-day grace. Keep identical numbers unless the business decides otherwise.
5. Gantt bar colour uses the Status Configuration colour before the overdue colour; Calendar uses the overdue colour. The legend implies overdue red.
6. API create/edit endpoints only require `projects:read` (plus record/field rights) while the UI hides editing without `projects:write`; the rebuild should enforce `projects:write` server-side for plan edits unless the "my work" path is used.
7. Task proposals by non-PMs: the "Propose revision" form is shown to anyone with `projects:write`, but the endpoint refuses non-PMs (403); only detail-grid date changes create requests for non-PMs.

**Angular notes**: suggested split — `PlanService` (work-items, phases, dependencies, revisions, plan-columns, prefs), `CalendarMathService` (port of `workdays.ts`, pure), `DelayService` (port of `assess`, `barColor`, `phaseState`), `PlanShellComponent` (toolbar, filters, view switch, undo stack, keyboard via `HostListener`), `PlanTableComponent` (CDK virtual scroll recommended for 500 rows; `OnPush` rows keyed by id), `GanttComponent` (SVG + pointer events), `CalendarViewComponent`, `WorkloadComponent`, `TaskFormComponent` (reactive form with the status⇔actual-date value-change logic), `DetailsGridDialogComponent`, `CloseTaskDialogComponent`, `RulesComponent`. Persist filters/columns through the prefs API with `debounceTime(600)`.
