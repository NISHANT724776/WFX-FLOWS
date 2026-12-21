## 8. Support module, Customer Hub, hierarchies & people

**What this section covers**

- The design decisions behind customer support, customer-bound support teams and the workload view.
- Data model of the support tables, the hierarchy-team master tables and the hierarchy canvas tables (summary; full column list in §2).
- Every enumeration and its user-facing label (engagement, support type, report priority, task status, priority, issue type, raised by, pending with, assigned team, allocation source, role sides).
- Who may see and change what (customer managers, product team, Admin, customer users).
- The allocation resolution rule ("most specific wins"), the task queue, task refs, completion with proof.
- Every `/support/*` endpoint, the hierarchy endpoints (`/hierarchy/*`), and the hierarchy-canvas endpoints for projects and customers.
- How imported allocation sheets and issue lists appear in support and the Customer Hub (the file format itself is in §4).
- Screens: **Customer Hub** (`/customers`: customers/users perspectives, cards/table, column filters, pop-ups), **Customer workspace** (`/customers/:id`: support dashboard, support task table and Gantt, all dialogs, Hierarchy/allocation view), **My tasks › Support tasks**, **Administration › Hierarchy** (team master: WFX, Customer, Product teams), the **interactive hierarchy canvas** (Customer and WFX tabs, used by projects and customers), the customer master's **Hierarchy** tab and support fields, and **photo editing** for people and customers.
- Legacy components/endpoints that still exist, and known gaps.

Out of scope here: the project's Team tab and how the project tree drives task escalation (see §5 and §7), task assignees in the plan (see §6), the Excel parsing rules for imports (see §4), users/roles/permission keys (see §3), design tokens and the app shell (see §9).

---

### 8.1 Concepts and design decisions

#### 8.1.1 Vocabulary

| Term | Meaning |
|---|---|
| **Customer** | A row of the Customer master (§4). For support it carries an *engagement* (implementation/support/on hold/drop), a *support type*, a *report priority*, a photo, and its own task-table column configuration. |
| **Department** | A row of the Department master (Base, ERP, PLM, PPC, Finance, Ops, FA …). |
| **Customer department** | A department a customer uses, with its own engagement, support type, report priority, the WFX team that serves it, notes and display position. |
| **Support role** | One *allocation slot* — a column of the business's "allocation sheet": Support Execution 1, Escalation Manager, BI Consultant, Account Manager, VP … Each role has a *function* (groups people in the workload view), a *side* (support / implementation / management) and a *level* (1 = does the work; higher = above it). |
| **Allocation / slot** | Who holds a role. Scoped to exactly one of: a customer department (a *dedicated* person), the whole customer, or a team (the team's *default*). |
| **Support task** | A unit of support work for one customer (optionally one of its departments and one role). Has a unique, never-reused ref `CUSTOMERCODE-S-0001`, an optional external *Issue ID*, dates, effort, status, and proof files. |
| **Queue** | A task with no assignee "waits in the queue" of whoever holds its role for that customer department. That person sees it under "Waiting in my queues" and can *Take it*. |
| **Hierarchy team (master)** | A named team drawn as a tree in Administration › Hierarchy. Kind `wfx` (our people), `customer` (a customer's own contacts) or `product` (the central product team with full access). Levels are derived from the drawing. |
| **Hierarchy canvas** | The interactive org chart (boxes, hierarchy lines, relationship links, sections, notes) owned either by a **project** or by a **customer**. Each owner has two tabs/sides: **Customer** and **WFX**. |

#### 8.1.2 Design decisions (from the product owner, Dec 2026) — build around these

1. The support hierarchy binds **Customer → support teams (grouped by function) → people**. There are **no Dev or QA functions** in it for now; do not add them until asked.
2. Support functions should follow industry-standard naming (the seeded roles: Support execution, Reports & BI, Escalation, Implementation, Project management, Account management, Customer success, Leadership).
3. Work is **team-based**: a customer may or may not have a dedicated person. A dedicated person comes from a team, and **one person can be dedicated to several customers**. This is why an allocation can be set per customer department (dedicated), per whole customer, or as a team default, and the most specific wins.
4. A **workload view per user per customer, grouped by function**, must show **both task counts and effort, kept visibly separate** — never mix counts and hours in one figure. (The backend endpoint exists, §8.12; no screen has been built yet.)
5. Support work is kept separate from implementation projects (support tasks are not project work items).

---

### 8.2 Data model (summary; see §2 for full DDL)

#### 8.2.1 Support tables

**`support_roles`** — allocation slots.

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| code | varchar(40) unique | machine code, e.g. `support_exec_1`. Generated from name on create (see 8.6.2). |
| name | varchar(80) | label, e.g. "Support Execution 1" |
| function | varchar(80) | grouping for workload, e.g. "Support execution" |
| side | varchar(16) default `support` | `support` \| `implementation` \| `management` |
| level | int default 1 | 1–9; 1 = execution |
| position | int default 0 | display order |
| is_active | bool default true | switched-off roles are hidden from allocation, imports and the grid |
| created_at / updated_at | timestamps | |

Seeded on first read of the roles list (if the table is empty), in this order (position 0..10):

| # | code | name | function | side | level |
|---|---|---|---|---|---|
| 0 | support_exec_1 | Support Execution 1 | Support execution | support | 1 |
| 1 | support_exec_2 | Support Execution 2 | Support execution | support | 1 |
| 2 | bi_consultant | BI Consultant | Reports & BI | support | 1 |
| 3 | escalation_manager | Escalation Manager | Escalation | support | 2 |
| 4 | impl_exec_1 | Implementation Execution 1 | Implementation | implementation | 1 |
| 5 | impl_exec_2 | Implementation Execution 2 | Implementation | implementation | 1 |
| 6 | impl_exec_3 | Implementation Execution 3 | Implementation | implementation | 1 |
| 7 | project_manager | Project Manager | Project management | implementation | 2 |
| 8 | account_manager | Account Manager | Account management | management | 3 |
| 9 | customer_success | Customer Success Manager | Customer success | management | 3 |
| 10 | vp | VP | Leadership | management | 4 |

**Display order of roles on the Customer Hub list** (the allocation sheet's column order, `ROLE_ORDER`): `support_exec_1, support_exec_2, escalation_manager, impl_exec_1, impl_exec_2, impl_exec_3, bi_consultant, project_manager, account_manager, customer_success, vp`; unknown codes go last (index 99). Elsewhere (workspace, task grid) roles appear in server order (`position`, then `name`).

**`customer_departments`** — unique (customer_id, department_id).

| Column | Type | Notes |
|---|---|---|
| customer_id | FK customers, cascade | |
| department_id | FK departments, cascade | |
| engagement | varchar(16) default `support` | engagement enum |
| support_type | varchar(12) null | support type enum |
| report_priority | varchar(12) null | report priority enum |
| team_id | FK hierarchy_teams, set null | the WFX team that serves this department (its defaults apply) |
| notes | text null | ≤ 2000 chars on input |
| position | int | display order |

**`support_assignments`** — who holds a role. Exactly one scope:

| Scope | customer_id | department_id | team_id | Meaning / source label |
|---|---|---|---|---|
| Dedicated | set | set | null | `dedicated` — "Named for this department" |
| Whole customer | set | null | null | `customer` — "Named for the whole customer" |
| Team default | null | null | set | `team` — "From the team" |

Columns: role_id (FK cascade), user_id (FK users cascade), customer_id, department_id, team_id (FK hierarchy_teams cascade).

**`support_tasks`**

| Column | Type | Default | Notes |
|---|---|---|---|
| ref | varchar(60) unique | | `CODE-S-0001`, never reused |
| seq | int | | per-customer sequence |
| customer_id | FK cascade | | |
| department_id | FK set null | null | null = "Whole customer" |
| role_id | FK set null | null | |
| title | varchar(300) | | shown as **"Issue Description"** |
| description | text | | shown as **"Details"**, ≤ 8000 |
| external_ref | varchar(60) | | shown as **"Issue ID"**; unique per customer (case-insensitive) |
| status | varchar(20) | `open` | task status enum |
| priority | varchar(10) | `medium` | priority enum |
| assignee_id | FK users set null | | null = in the queue |
| due_date | date | | **Planned Finish** |
| done_on | date | | **Actual Finish** (set on completion) |
| effort_estimate_h | float | | 0–10000 |
| effort_logged_h | float | | 0–10000 |
| customer_visible | bool | true | customer users can see it when assigned to them |
| created_by | FK users | | |
| closed_at | timestamptz | | set when done |
| issue_type | varchar(24) indexed | | issue type enum |
| raised_by | varchar(10) | | `client` \| `impl` |
| pending_with | varchar(10) | | `support` \| `tech` \| `client` \| `impl` |
| assigned_team | varchar(10) | | `impl` \| `support` |
| remarks | text | | ≤ 8000; completion remarks are appended |
| report_priority | varchar(12) | | report priority enum |
| planned_start, revised_finish, actual_start | date | | plan dates |
| people | JSON | | `{role_id: user_id}` people named on this task, overriding the customer's allocation |
| extra | JSON | | values of the customer's own columns `{column key: value}` |

**`support_files`** — proof and other files: task_id (cascade), filename (≤255), content_type, size_bytes, storage_name (≤80), uploaded_by, created_at.

#### 8.2.2 Customer columns used by support (on `customers`, §2/§4)

| Column | Notes |
|---|---|
| engagement | `implementation \| support \| on_hold \| drop`, null = "Not tagged" |
| support_type | `straight \| low \| med \| high \| complex` |
| report_priority | `low \| med \| high \| on_hold` ("how urgent its BI reports are") |
| support_columns | JSON `{columns: [{key,label,type,options?}], layout: {labels: {colKey: label}, hidden: [colKey]}}` |
| photo | storage name of the logo; served as `/api/v1/customers/{id}/photo?v={first 8 chars}` |
| wfx_team_id, customer_team_id | FK hierarchy_teams: the teams picked on the customer master's Hierarchy tab (8.16) |

#### 8.2.3 Hierarchy master tables (governance)

| Table | Columns |
|---|---|
| `hierarchy_teams` | name (≤150, unique), description (≤500), kind (`wfx`\|`customer`\|`product`, default `wfx`), customer_id (FK set null; always set for a customer team, null for product), tree (JSON list of boxes `[{key, parent_key, label, user_id, color}]`) |
| `hierarchy_team_levels` | team_id, name (≤120), position (1 = top), is_management (bool) |
| `hierarchy_team_members` | team_id, level_id, user_id (unique per team), position, reports_to_user_id |
| `hierarchy_levels` | the older global ladder: name (unique), rank (1 = top), description, designations (JSON list) |
| `escalation_levels` | name (unique), rank, response_hours, description, hierarchy_level_id |
| `project_escalations` | project_id, escalation_level_id, user_id (unique triple), position |

#### 8.2.4 Hierarchy canvas tables (`models/org.py`)

| Table | Purpose / key columns |
|---|---|
| `project_org_nodes` (OrgNode) | One box. Owner = `project_id` **or** `customer_id`; `side` (`wfx`\|`customer`, default `wfx`); `team_id` (legacy per-team chart; null for the canvas); `parent_id` (the hierarchy); `position` (order among siblings); `designation` (≤120, the box name/role); `user_id`; `color` (≤20); `hierarchy_team_id` (box stands for a master team); `kind` (`department\|team\|subteam\|person\|role\|group`, null = older box, inferred); `subtitle` (≤200); `description`; `meta` (JSON label→value); `x,y,w,h` floats; `collapsed`; `section_id`; `edge` (JSON style of the line to its parent). |
| `project_org_links` (OrgLink) | Non-hierarchy relationship: owner, side, source_id, target_id, kind (`reporting\|membership\|collaboration\|support\|assigned\|custom`), label (≤120), notes, style JSON. Never changes who is above whom. |
| `project_org_sections` (OrgSection) | Visual area or sticky note: owner, side, kind (`section\|note`), name (≤150), description, color, x, y, w (default 480), h (default 320), collapsed, position. |
| `project_org_canvas` (OrgCanvas) | One per project (PK project_id): root `{x,y}`, viewport `{x,y,zoom}`, settings JSON, revision int, updated_at, updated_by, customer_view JSON (`{root, viewport, settings}` of the Customer tab; the plain columns belong to the WFX tab). |
| `customer_org_canvas` | Same, one per customer (PK customer_id). |
| `project_org_versions` (OrgVersion) | Saved snapshot: owner, side, created_at, created_by, label (≤120), auto (bool), summary `{boxes, people, links, sections}`, snapshot (the whole canvas document). |
| `project_org_departments`, `project_org_teams` | Legacy "Departments → Teams → chart" structure of a project (8.18). |

---

### 8.3 Enumerations and labels (exact UI text)

| Enum (code → label) | Values |
|---|---|
| **Engagement** (`ENGAGEMENT`) — label and badge tone | `implementation` → "Implementation" (tone brand) · `support` → "Support" (info) · `on_hold` → "On hold" (warning) · `drop` → "Dropped" (danger). Null customer → badge "Not tagged" (neutral). |
| **Support type** (`SUPPORT_TYPE`) | `straight` "Straight" · `low` "Low" · `med` "Medium" · `high` "High" · `complex` "Complex". Card badge text: "{label} support". |
| **Report priority** (`REPORT_PRIORITY`) | `low` "Low" · `med` "Medium" · `high` "High" · `on_hold` "On hold" |
| **Task status** (`STATUS`) | `open` "Open" (neutral) · `in_progress` "In progress" (info) · `waiting_customer` "Waiting on customer" (warning) · `done` "Done" (success) · `cancelled` "Cancelled" (danger). Open statuses (`TASK_OPEN`) = open, in_progress, waiting_customer. |
| **Priority** (`PRIORITY`) | `low` "Low" (neutral) · `medium` "Medium" (info) · `high` "High" (warning) · `critical` "Critical" (danger) |
| **Issue type** (`ISSUE_TYPE`) — order matters (dashboard columns) | `alert_improvement` "Alert Improvements" · `bug` "Bug" · `ccr` "CCR" · `configuration` "Configuration" · `data_update` "Data Update" · `explanation` "Explanation" · `new_development` "New Development" · `performance` "Performance" · `product_improvement` "Product Improvement" |
| **Raised by** | `client` "Client" · `impl` "IMPL" |
| **Pending with** | `support` "Support team" · `tech` "Tech team" · `client` "Customer" · `impl` "IMPL team" |
| **Assigned team** (`TEAM`) | `impl` "IMPL Team" · `support` "Support Team" |
| **Role side** (`SIDE_LABEL`) | `support` "Support" · `implementation` "Implementation" · `management` "Management" |
| **Allocation source** (`SOURCE_LABEL`) | `dedicated` "Named for this department" · `customer` "Named for the whole customer" · `team` "From the team". (A task-level override has source `task`, tooltip "Named on this task".) |
| **Workspace hierarchy level names** (`LEVEL_NAME`) | 4 "Leadership" · 3 "Account & success" · 2 "Escalation & project management" · 1 "Execution" |
| **Custom column types** | `text` "Text" · `number` "Number" · `date` "Date" · `select` "List to pick from" |
| **Hierarchy team kind** | `wfx` "WFX hierarchy"/"WFX team" · `customer` "Customer hierarchy"/"Customer team" · `product` "Product team" |
| **Canvas box kind** (`KIND_LABEL`, order `KIND_ORDER`) | `department` "Department" · `team` "Team" · `subteam` "Sub-team" · `person` "Person" · `role` "Role" · `group` "Group" |
| **Canvas link kind** (`LINK_LABEL`) | `reporting` "Reports to" · `membership` "Member of" · `collaboration` "Works with" · `support` "Functional support" · `assigned` "Assigned to" · `custom` "Related to" |

Formatting helpers: `hours(v)` → "–" when null, else `"{round(v,1)} h"`. Dates use the app's single date format `fmt()` (§9).

---

### 8.4 Permissions and visibility

| Rule | Definition |
|---|---|
| **internal_only** | Customer accounts (`account_type == "customer"`) get **403** "This part of the project is internal". Used on most `/support/*` endpoints. |
| **Customer manager** (`_manages`) | `user.is_admin` **or** has permission `master:write` **or** is on a **product** hierarchy team (`in_product_team`). May change any customer's support set-up (roles, departments, slots, team defaults, columns, customer hierarchy canvas) and edit any support task. Error when not: 403 "Only people who manage customers can change the allocation". |
| **is_admin** | Admin account, or internal user whose designation grants full access, or product team member (§3). |
| **Product team** | Members of a `kind=product` hierarchy team can open every project, every support customer and support task (full access). Only an Admin may create/change/delete the product team (403 "Only an Admin can change the product team: everyone on it gets full access"). |
| **Can edit a support task** (`can_edit` on each task) | Customer user: only if they are the assignee. Internal: customer manager, or task unassigned, or assignee is me, or I created it. |
| **Sees a task** | Customer user: own customer **and** assignee is them **and** `customer_visible`. Internal: all. |
| **Customer user PATCH limit** | May only send `status`, `effort_logged_h`, `remarks`; otherwise 403 "You can update the status of your own tasks". In My tasks they cannot pick "Cancelled". |
| **Delete a support task** | Admin or the task's creator; else 403 "Only its creator or an Admin can delete it". (No delete button exists in the UI.) |
| **Nav entry** | "Customer Hub" (`/customers`, icon Building2, shortcut `G C`, requires permission `master:read`; search keywords: support, implementation, allocation, workload, departments, support tasks) in the "Work" group (§9). |
| **Administration › Hierarchy** | Read: `users:read`; change: `users.manage`. Without read: PermissionDenied "The hierarchy is part of Users and access. Ask an Admin." |
| **Project canvas** | Read: `projects:read` + project access. Change: **Admin only** (403 "Only a Super Admin can change the project's departments, teams and charts"). |
| **Customer canvas** | Read: internal_only. Change: customer manager (403 "Only an admin, a master-data editor or the product team can change a customer's hierarchy"). |
| **Customer 404 rule** | `_customer_or_404`: 404 "Customer not found" if missing, or if a customer user asks for another customer. |

---

### 8.5 Core algorithms

#### 8.5.1 Resolving the allocation ("most specific wins")

For one customer and its customer-department rows:

```
whole   = {role → user} from assignments with customer_id = C and department_id IS NULL
for each customer department D (with optional team T):
    mine = {role → user} from assignments with customer_id = C and department_id = D
    team = {role → user} from assignments with team_id = T   (if T set)
    for each role in mine ∪ whole ∪ team:
        if role in mine:  slot = (mine[role], "dedicated")
        elif role in whole: slot = (whole[role], "customer")
        else:             slot = (team[role], "team")
```

`holder(customer, department, role)` = who a new task goes to: the resolved slot for that department and role; with no department, the whole-customer assignment for the role; with no role → nobody (queue).

Per task, the shown people (`task.people` in the API) = resolved slots of its department (or the whole-customer slots when it has no department), then overridden by the task's own `people` JSON (a non-null value replaces with source `task`; a null value removes the role from the task).

#### 8.5.2 Task reference

`code` = customer code upper-cased, letters/digits only, first 12 chars, or `CUS`. `seq` = max(seq for this customer) + 1. `ref = f"{code}-S-{seq:04d}"`; while that ref already exists anywhere (two customers may share a code prefix) increment seq. Never reused, even after deletes.

#### 8.5.3 Creating a task (server rules)

1. Customer must exist (404). Department, if given, must be set up for the customer (422 "That department is not set up for this customer"). Priority must be valid (422 "Unknown priority"). Role must exist (422 "Unknown role").
2. Assignee: if the body **contains** `assignee_id` (even null) use it; otherwise `holder(...)`. The person must be ACTIVE or PENDING (draft) (422 "Only active or draft users can be allocated"); a customer-account user only for their own customer (422 "A customer's own people can only be allocated to that customer").
3. Vocabulary fields validated (422 "Unknown {issue type|raised by|pending with|team|report priority}: {v}"); `people` keys must be role ids; `extra` keys must be the customer's columns (422 "Unknown column {k}"), string values ≤ 2000 (422 "A value is too long").
4. Issue ID unique per customer, case-insensitive: 409 "Issue ID {ext} is already on a task of {customer name}".
5. Defaults: `status=open`; `raised_by` → `impl` when not given; `assigned_team` when not given and the role is set → `impl` if role side is implementation, `support` if side is support, else null.
6. Audit `create support_task`; notify the assignee (if not the actor): type `assignment`, title "Support task {ref} is yours", body "{actor} gave you {ref}: {title}", link `/my-tasks?tab=support` (§7).

#### 8.5.4 Updating a task

- 404 if not visible; 403 "Only the person it is assigned to, its creator or a customer manager can change it".
- Issue ID change: 409 "Issue ID {x} is already on another task".
- `status`: must be valid (422 "Unknown status"). Moving to `done` requires ≥1 attached file (422 "Attach the proof to complete the task") and sets `done_on = today`, `closed_at = now`. Moving back to an open status clears `done_on` and `closed_at` ("reopen"; proof stays).
- `done_on` may be edited only while status is done.
- Changing `assignee_id` re-validates and notifies the new assignee.
- Title may not become empty: 422 "The issue description cannot be empty".
- String fields are trimmed; empty → null (except description and remarks which are kept as typed).
- `people` / `extra` merge into the existing JSON (null/"" removes the key).

#### 8.5.5 Completing with proof

`POST /support/tasks/{id}/complete` (multipart: `files[]` 1–20, `remarks` ≤ 4000):
1. 409 "This task is already completed" if done. 422 "Attach the proof to complete the task" if no files; 422 "At most 20 files at once".
2. Each file: allowed extensions `.pdf .png .jpg .jpeg .gif .webp .doc .docx .xls .xlsx .csv .ppt .pptx .txt .zip .msg .eml` (else 422 "File type '{ext}' is not allowed"); size ≤ `MAX_UPLOAD_MB` setting (413 "{name} is larger than {n} MB"); empty → 422 "{name} is empty".
3. `status=done`, `done_on=today`, `closed_at=now`. If `actual_start` is empty: set to `planned_start` when planned_start ≤ today, else today.
4. Remarks appended to the task's remarks as a new line: `"{YYYY-MM-DD} {actor full name}: {note}"`.

Removing a file: if the task is done and this is its last file → 422 "This is the proof of a completed task. Reopen the task first."

#### 8.5.6 Open/overdue counts

- Per task (`overdue`, `days_late`): finish = `revised_finish` or `due_date`; overdue when status is open and finish < today; `days_late = today − finish`.
- Customer/department counts (`open_tasks`, `overdue_tasks`) count open tasks; overdue there uses **`due_date` only** (not revised finish) — keep or harmonise deliberately (8.19).

---

### 8.6 Support API (`/api/v1/support`)

All paths below are relative to `/api/v1/support`. "Mgr" = customer manager (8.4).

#### 8.6.1 Endpoint table

| Method & path | Auth | Request | Response / notes |
|---|---|---|---|
| GET `/roles` | internal | — | `{items: Role[]}`; seeds defaults on first call. Role = `{id, code, name, function, side, level, is_active}` |
| POST `/roles` | internal + Mgr | `RoleIn` | 201 Role |
| PATCH `/roles/{rid}` | internal + Mgr | `RoleIn` (full) | Role; 404 "Role not found" |
| GET `/customers?engagement=&support_type=&q=` | internal | filters | `{items: CustomerRow[], roles: Role[] (active only), can_edit}` |
| GET `/customers/{cid}` | internal | — | `Workspace` |
| PATCH `/customers/{cid}` | internal + Mgr | `{engagement?, support_type?, report_priority?}` (only sent fields change; "" → null) | `Workspace`. 422 "Pick Implementation, Support, On hold or Drop" / "Unknown support type" / "Unknown report priority" |
| PUT `/customers/{cid}/departments` | internal + Mgr | `{departments: DeptIn[] (≤60)}` whole list in display order | `Workspace` |
| PUT `/customers/{cid}/slots` | internal + Mgr | `{slots: SlotIn[] (≤400)}` | `Workspace` |
| GET `/teams` | internal | — | `{items: [{id, name, customers (count of customer departments served), slots: {role_id: Person}}]}` — only `kind=wfx` hierarchy teams, sorted by name |
| PUT `/teams/{tid}/slots` | internal + Mgr | `{slots: [{role_id, user_id?}]}` | same as GET /teams; 404 "Team not found" |
| GET `/tasks?customer_id=&department_id=&assignee_id=&open_only=true` | any signed-in | filters | `{items: SupportTask[]}` sorted due_date nulls last, then due_date, then seq; limit 2000. Customer users only see their own visible tasks. |
| GET `/my-tasks?include_done=false` | any | — | `{as_of, items, queue, counts: {open, overdue, queue}}` (8.11) |
| POST `/tasks` | internal | `TaskIn` | 201 SupportTask (8.5.3) |
| GET `/tasks/{tid}` | any (visibility rule) | — | SupportTask |
| PATCH `/tasks/{tid}` | any (edit rule) | `TaskPatch` (partial) | SupportTask (8.5.4) |
| DELETE `/tasks/{tid}` | internal; Admin or creator | — | 204 |
| GET `/workload?customer_id=&function=&engagement=` | internal | filters | 8.12 |
| GET `/tasks/{tid}/files` | visibility | — | `{items: [{id, filename, size_bytes, created_at, by}]}` ordered by created_at |
| POST `/tasks/{tid}/files` | edit rule | multipart `file` | 201 `{id, filename, size_bytes}` |
| GET `/tasks/{tid}/files/{fid}` | visibility | — | file download (`application/octet-stream`, original filename, `X-Content-Type-Options: nosniff`); 404 "File not found" / "The stored file is missing" |
| DELETE `/tasks/{tid}/files/{fid}` | edit rule | — | 204 (8.5.5 last-proof rule) |
| POST `/tasks/{tid}/complete` | edit rule | multipart `files[]`, `remarks` | SupportTask (8.5.5) |
| GET `/customers/{cid}/columns` | internal | — | `ColumnsConfig` |
| PUT `/customers/{cid}/columns` | internal + Mgr | `{columns: ColumnIn[] (≤60), layout?: {labels, hidden (≤200)}}` | `ColumnsConfig` |
| GET `/dashboard?customer_id=&scope=open\|all` | internal | — | `Dashboard` (8.9.2) |
| GET `/customers/{cid}/org/canvas?side=wfx\|customer` | internal | — | canvas document (8.15.3); `project` = `{id, code, name, kind: "Customer"}` |
| PUT `/customers/{cid}/org/canvas?side=` | internal + Mgr | `CanvasIn` | canvas document |
| GET `/customers/{cid}/org/canvas/versions?side=` | internal | — | `{items: Version[]}` (newest 100) |
| POST `/customers/{cid}/org/canvas/versions?side=` | internal + Mgr | `{label?}` | `{id}`; label defaults to "Saved version", trimmed to 120 |
| GET `/customers/{cid}/org/canvas/versions/{vid}` | internal | — | `{id, created_at, label, side, snapshot}` |
| GET `/import/allocation/template` | internal | — | `Customer_Allocation_Template.xlsx` (§4) |
| POST `/import/allocation` | internal + Mgr | multipart (8.7.1) | preview/commit result |
| GET `/import/tasks/template` | internal | — | `Support_Issues_Template.xlsx` (§4) |
| POST `/import/tasks` | internal | multipart (8.7.2) | preview/commit result |

#### 8.6.2 Request/response shapes

```ts
RoleIn   = { name: string(1..80), function: string(1..80), side: "support"|"implementation"|"management" = "support", level: int 1..9 = 1, is_active: bool = true }
// code on create: lowercase name, every non-alphanumeric → "_", trimmed of "_", first 30 chars (or "role"); if taken append _2, _3 …; position = max+1

DeptIn   = { department_id: uuid, engagement = "support", support_type?: enum|null, report_priority?: enum|null, team_id?: uuid|null, notes?: string(≤2000) }
// errors 422: "A department is listed twice", "Unknown department", "Pick Implementation, Support, On hold or Drop", "Unknown support type",
//             "Unknown report priority", "Unknown team". A department left out is deleted AND its dedicated assignments are deleted
//             (its tasks keep department_id → they show under the department still; the UI text says they stay "under the whole customer").
// NOTE: every row's report_priority and notes are overwritten with what is sent (omitted → null).

SlotIn   = { role_id: uuid, department_id?: uuid|null (null = whole customer), user_id?: uuid|null (null = nobody named, inherit) }
// each slot replaces what was there for (customer, role, department). 422 "Unknown role", "Add the department to the customer first", person rules (8.5.3).

Person   = { id, name, designation, status, photo_url }
Slot     = { user: Person|null, source: "dedicated"|"customer"|"team" }

CustomerRow = { id, code, name, photo_url, engagement, support_type, report_priority,
                people: [{ role_id, code, role, names: string[], users: [{id,name,designation,photo_url}] }],   // active roles with ≥1 holder, distinct people across departments + whole customer
                user_count,                                        // distinct people over all roles
                departments: [{ name, engagement, support_type }],
                projects (count of projects of this customer), open_tasks, overdue_tasks }

Workspace = { customer: {id, code, name, engagement, support_type, report_priority}, can_edit, roles: Role[] (all, incl. inactive),
              departments: DeptRow[], customer_slots: {role_id: Person}, projects: [{id, code, name, status}], open_tasks }
DeptRow   = { id, department: {id, name, code}, engagement, support_type, report_priority, team: {id, name}|null, notes,
              slots: {role_id: Slot}, open_tasks, overdue_tasks, projects: [{id, code, name, status}] /* projects of this customer linked to the department */ }

TaskIn    = { customer_id, department_id?, role_id?, title(1..300), description?(≤8000), external_ref?(≤60), priority = "medium",
              assignee_id? (absent = holder; null = queue), due_date?, effort_estimate_h?(0..10000), customer_visible = true,
              issue_type?, raised_by?, pending_with?, assigned_team?, remarks?(≤8000), report_priority?, planned_start?, revised_finish?, actual_start?,
              people?: {role_id: user_id|null}, extra?: {key: string|number|bool|null} }
TaskPatch = all of the above optional (no customer_id) + status?, effort_logged_h?, done_on?

SupportTask = { id, ref, title, description, external_ref, customer: {id, name, code}, department: {id, name}|null,
                role: {id, name, function}|null, assignee: Person|null, status, priority, due_date, done_on, overdue, days_late,
                effort_estimate_h, effort_logged_h, customer_visible, can_edit, created_at, issue_type, raised_by, pending_with,
                assigned_team, remarks, report_priority, planned_start, revised_finish, actual_start,
                people: {role_id: {user: Person|null, source: "dedicated"|"customer"|"team"|"task"}}, extra: {}, files: number }

ColumnIn     = { key: string(≤40) = "" (empty → generated "c_" + 8 hex), label: string(1..60), type: "text"|"number"|"date"|"select", options?: string[] (≤60) }
ColumnsConfig = { columns: [{key, label, type, options?}], layout: { labels: {colKey: label(≤60)}, hidden: colKey[] } }
// 422 "A column is text, number, date or a list to pick from"; select without choices → 422 "Give the choices for {label}";
// duplicate key → 422 "Two columns have the same key"; options trimmed to 60 chars, empties removed. layout omitted → keep current.
```

All mutating support endpoints write an audit entry (§1): `support_role`, `customer_support`, `customer_departments`, `customer_allocation`, `team_allocation`, `support_task` (create/update/delete/attach/detach/complete/import), `customer_support_columns`, `customer_tree`.

---

### 8.7 Imports as they appear in support (file formats: §4)

#### 8.7.1 Allocation sheet → customer departments and slots

`POST /support/import/allocation` (multipart): `file` (.xlsx), `customer_id?` (limit the import to one customer; other customers' rows become **skipped**), `sheet_departments?` (JSON `{sheet name: department id}` overriding the department guessed from the sheet name), `commit` (bool, default false = preview; preview runs in a transaction that is rolled back).

Effect on support data (per matched row):
1. Customer matched by name or code (never created). Unmatched → row status `error`, warning "No customer with this name or code. Create it under Masters > Customers first."
2. Department from the row's Department column, else the sheet's department. Missing → `error` "Which department? Pick one for this sheet, or add a 'Department' column."
3. If the customer does not yet use the department, a **customer department is added** (engagement from the row or `support`), change text "Adds {dept}".
4. Engagement ("Status"), support type and report priority set on the customer department when understood; **the customer itself takes the first value it gets** for each of those three fields if still empty.
5. Each role column with a name: matched to an ACTIVE or PENDING internal user (exact full name, else unique "starts with", else unique first name). Sets a **dedicated** slot (customer + department + role). Empty cells leave the role unchanged. Unknown name → warning "{header}: no user called '{name}'."
6. Row statuses: `ok` "Ready" (success), `warning` "Ready, with notes" (warning), `error` "Not imported" (danger), `skipped` "Skipped" (neutral).

Response: `{committed, sheets: [{name, department: {id,name}|null, rows, note}], rows: [{sheet, row, customer, department, status, changes[], warnings[]}], departments: [{id,name}] (all active, for the pickers), summary: {rows, customers, slots, departments_added, skipped, errors, unmatched_people[], unmatched_customers[]}}`. Sheet notes: "No 'Client' column, so this sheet was skipped." · "No role columns found, so this sheet was skipped." · "Pick the department for this sheet."

#### 8.7.2 Issue IDs → support tasks

`POST /support/import/tasks` (multipart): `customer_id` (required), `text?` (pasted lines) **or** `file?` (.xlsx), `department_id?` and `role_id?` (defaults when a row does not say), `commit`.

Per row: Issue ID already on a task of this customer (or repeated above) → `skipped` "Already imported as {ref | a row above}". Department not set up for the customer → `error`. Unknown role → note "Role '{x}' not known; no role set". Priority words map (P1 → critical, P2 → high, P3/normal → medium, P4 → low); default medium. Title defaults to "Issue {id}". `raised_by` defaults to **client** here (unlike manual create). `assignee = holder(customer, dept, role)`; with nobody → queued. `assigned_team` from the role's side. On commit each new task gets a ref (8.5.2) and its assignee is notified. Response `{committed, items: [{issue_id, title, department, role, assignee, priority, due_date, status: new|created|skipped|error, note, ref, issue_type, raised_by}], summary: {new, skipped, errors, queued}, tasks: SupportTask[] (on commit)}`. No rows → 422 "No issue IDs found. Paste one per line, or upload the issues sheet."

---

### 8.8 Screen: Customer Hub (`/customers`)

Page title **"Customer Hub"**, description "Who works on which customer: the people allocated to each customer, or the customers each person is on.", breadcrumb "Customer Hub".

**Header actions:** "Import allocation" (secondary, Upload icon; only when `can_edit`) → AllocationImportDialog (all customers). "New support task" (primary, Plus) → SupportTaskDialog with customer picker.

#### 8.8.1 Toolbar

| Control | Detail |
|---|---|
| Search (w 288px, Search icon) | aria "Search", placeholder "Search customers or people". Customers perspective: matches `name code` + all holder names. Users perspective: name, designation, customer names. Client-side. |
| Engagement select (w 288px) | aria "Implementation or support"; options "Implementation and support" (all) + engagement labels. Sent as `engagement` to the API (matches customer engagement **or** any department engagement). |
| Support type select (w 224px) | aria "Support type"; "Every support type" + support types. Sent as `support_type` (same any-match rule). |
| Clear (ghost, X) | shown when any filter, search or focus is active; clears all. |
| "See by" radio group | "Customers" (Building2) / "Users" (UserRound). Persisted in localStorage `wfx.customers.persp` (default `customers`). |
| "View" radio group | icon buttons "Cards" (LayoutGrid) / "Table" (List). Persisted in `wfx.customers.disp` (default `cards`). Active segment: surface bg + soft shadow; inactive: muted text. |
| Count line (right-aligned, aria-live) | Users: "{n} person/people on {m} customer(s)". Customers: "{n} customer(s) · {s} in support · {i} in implementation" (counts by customer engagement among the shown rows). |

**Focus mode**: picking a customer from a person (card, pop-up or table) sets `focus = customerId`, clears search, switches to Customers perspective and scrolls to top. A banner (brand-soft bg, brand/40 border, brand-fg text, role=status) shows: avatar, "Showing **{name}** {code}", link pill "Open in Masters →" (`/masters?customer={id}`), ghost button "Show all customers".

States: loading → 6 skeleton cards (h 208px) in a 1/2/3-column grid; error → ErrorState with retry; Customers empty → "No customers match" / "Change the filters, or add customers under Masters › Customers."; Users empty → "Nobody allocated yet" / "Import the allocation sheet, or allocate people on each customer's page."

#### 8.8.2 Customer card (Customers × Cards)

Grid 1 col / 2 (sm) / 3 (xl), gap 16px, staggered entry animation. Card: rounded card, border tinted `color-mix(hue 38%, line)`, background `linear-gradient(180deg, color-mix(hue 9%, surface) 0%, surface 62%)`, a 6px top stripe in `hue`, hover lifts 2px with stronger shadow. `hue = projectColor(customer.id)` — deterministic hash (`h = h*31 + charCode` unsigned) into the palette `#1f2a44 #3e6b5c #4a6488 #5d5683 #7a3b3b #2f5a7a #5a6b3e #6b4a5e #3c5a6e #56657d #4a5568 #2e5e5a`.

Content top→bottom:
1. Avatar (photo or initials, md) + name (semibold, truncated with tooltip) + code in bold in `hue`. Right: engagement badge or "Not tagged".
2. Badges: "{Support type} support"; "Reports: {Report priority}"; right side Users icon "**{n}** person/people".
3. Role list (`dl`): every active role (hub order) that has holders: role name (muted, 160px) → holder names comma-joined. None → "Nobody allocated yet" (subtle).
4. Footer (top border): "**{n}** open task(s)" or "No open tasks" (subtle); if overdue > 0: danger "⚠ {n} late". Right: **Hierarchy** button (secondary sm, Network icon, aria "Hierarchy of {name}", tooltip "Build or view the customer's hierarchy") → HierarchyDialog.

> The card itself has no link to the customer workspace; the workspace is reached from My tasks › Support tasks (customer header link) or by URL. Consider adding a link in the rebuild (8.19).

#### 8.8.3 Customers table (Customers × Table) — `FilterTable`

Generic **FilterTable**: scroll container max-height 70vh, rounded border; sticky header (bg surface-2, z 3); **second header row with a text filter under every filterable column** (input h 28px, placeholder "Filter…", aria "Filter {heading}"). Filters combine with AND; each is a case-insensitive substring test on the column's `text(row)`. When any filter is active, a line above shows "{shown} of {total} shown" and a ghost button "Clear column filters". No rows → "No rows match these filters." Sticky first column (left 0). Row hover bg surface-2.

Columns (in order):

| Heading | Cell | Filter text |
|---|---|---|
| Customer (sticky) | avatar sm + name, code below (caption, muted) | name + code |
| Impl/Support | engagement badge or "–" | label |
| Support type | label or "–" | label |
| one column per active role, hub order; **"Report priority" inserted right after "BI Consultant"** (or at the end if no BI role) | each holder name on its own line, or "–" | names joined by space / report priority label |
| People (right-aligned) | **user_count** bold | the number |
| Hierarchy (no filter) | Hierarchy button | — |

Rows are clickable rows (`wfx-row` behaviour, §9) to `/masters?customer={id}` with hover pill "Open {code}".

#### 8.8.4 Users perspective ("user-wise") — derived on the client

Build from the customers list: for every customer → every `people` role → every user: group by user id → `{id, name, designation, photo_url, customers: [{id, name, code, roles: [role names]}], byRole: {role_id: [customer names]}}`. Sort by number of customers desc, then name. Filtered by the search box.

**User card** (Cards): same card style (hue from the user id); clickable (role button, Enter/Space) → PersonDialog, aria "{name}: {n} customers. Open the list". Top: photo avatar, or a 40px circle in `hue` with white initials (first letters of first two words); name; designation or "–"; right: big number = customer count + "customer(s)". List: each customer as a link-style button (primary colour, 160px, tooltip "Show {customer} in the hub") → focus that customer; then the person's roles on it (muted, comma-joined).

**Users table** (FilterTable, label "People and the customers they handle"):

| Heading | Cell | Filter text |
|---|---|---|
| Person (sticky) | avatar + name button → PersonDialog (tooltip "See this person's customers") | name |
| Designation | designation or "–" | designation |
| Customers (right) | count as bold primary link → PersonDialog ("See the list") | count |
| Customers handled | list: customer name link (→ focus customer) + code caption | names + codes |
| Role on each | list (one line per customer, same order): roles comma-joined | all role names |

#### 8.8.5 PersonDialog ("user's customers" pop-up)

Title "Customers of {name}", description "{designation | No designation} · on {n} customer(s). Choose one to see it in the Customer Hub.", max-width xl. Scrollable list (max 60vh) of cards with staggered entry (40ms × index, max 8): avatar, name (semibold), code, engagement badge; roles line; "**{open}** open", "{n} late" (danger, only when > 0), "{user_count} people"; arrow icon that nudges right on hover. Hover: lift, brand border, raised shadow. Click → focus customer and close.

#### 8.8.6 HierarchyDialog (customer hierarchy)

Title "{customer} · Hierarchy", description "Build the customer's hierarchy: its own people on the Customer tab, the WFX people on the WFX tab. Changes save by themselves.", width up to 96vw. Body = **SidedHierarchy** with base `/support/customers/{id}` (8.15).

---

### 8.9 Screen: Customer workspace (`/customers/:id`) — support tasks view

Route component re-mounts per id. Loads `GET /support/customers/{id}` and `GET /my/adhoc/people` (all ACTIVE users: `{id, name, designation, account_type}`; "staff" = non-customer accounts). URL query `?view=hierarchy` opens the Hierarchy view; toggling updates the URL with `history.replaceState`.

Page title = customer name; description "{code} · {tags} · {n} open support task(s)" where tags = engagement label, "{support type} support", "Report priority {label}" (those present, joined " · "). Breadcrumbs: "Customer Hub" (`/customers`) › name — or, in Hierarchy view, "Customer Hub" › name (link) › "Hierarchy". Loading: skeleton h 384px with breadcrumbs "Customer Hub › Details"; error: ErrorState with message (default "Could not load the customer") and retry.

**Header actions:** "Import allocation" (ghost, FileSpreadsheet; only `can_edit`) → AllocationImportDialog scoped to this customer · "Import issues" (secondary, Upload) → IssueImportDialog · "Hierarchy" (Network; primary when active, `aria-pressed`) toggles the Hierarchy view · "Add task" (primary, Plus) → SupportTaskDialog for this customer. After a new task or issue import the view switches back to tasks and refreshes.

Banner when the customer has no engagement and the user can edit (warning-soft bg, warning text): "This customer is not tagged as Implementation or Support yet. Set it, with its support type and report priority, in **Masters › Customers**." (link `/masters?customer={id}`).

The tasks view = **Support dashboard** (8.9.2) then the **tasks panel** (8.9.3). Clicking a dashboard number sets a dashboard filter and smooth-scrolls to the tasks panel.

#### 8.9.1 Data refresh

A `tick` counter reloads tasks and the dashboard after changes; a separate `dtick` reloads only the dashboard after an inline edit ("touched").

#### 8.9.2 Support dashboard

`GET /support/dashboard?scope={open|all}&customer_id={id}`. Server computation (over all tasks of the customer, or all customers when no id):

```
TECH_BUGS = [bug, performance];  TECH_NEW = [new_development, ccr, product_improvement, alert_improvement]
tech_bugs[who] = count(open AND pending_with=tech AND issue_type ∈ TECH_BUGS AND (raised_by or "impl") = who)   for who ∈ {client, impl}
tech_new[who]  = same with TECH_NEW
client_new     = count(status = "open" AND raised_by = client)              // not started
pending_support= count(open AND pending_with = support)
matrix[team][type] = count(assigned_team = team AND issue_type = type AND (scope = all OR open))   team ∈ {impl, support}
total_open     = count(open)
```

UI: card "Support dashboard", subtitle "{total_open} open issue(s). Click a number to see those issues below.", right segmented control "Open issues" / "All issues" (scope; selected = brand bg). Two tables (side by side ≥ 2xl, ratio 0.75 : 1.6):

Table 1 — header "Pending" | "Raised by clients" | "Raised by IMPL":

| Row label | Clients cell | IMPL cell |
|---|---|---|
| Bug / performance issues pending with the tech team | tech_bugs.client | tech_bugs.impl |
| New development / unplanned issues pending with the tech team | tech_new.client | tech_new.impl |
| Client's new issues arrived (not started) | client_new (tone warning) | (empty grey cell) |
| Issues pending with the support team | pending_support spanning both columns (tone danger) | |

Table 2 — header "Issues assigned to" | each issue type (order of 8.3) | "Total". Rows "IMPL Team" (label cell bg info-soft) and "Support Team" (bg success-soft).

Each number is a button (disabled and subtle when 0; default tone info; hover brand-soft). Click sets a **DashFilter** shown above the task list:

| Cell | Filter label | Filter |
|---|---|---|
| tech bugs / clients | "Bug/performance with tech, raised by clients" | issue_types TECH_BUGS, pending_with tech, raised_by client |
| tech bugs / IMPL | "Bug/performance with tech, raised by IMPL" | … raised_by impl |
| tech new / clients | "New dev/unplanned with tech, raised by clients" | TECH_NEW … |
| tech new / IMPL | "New dev/unplanned with tech, raised by IMPL" | |
| client new | "New client issues" | raised_by client, status open |
| pending support | "Pending with the support team" | pending_with support |
| matrix cell | "{Team} · {Issue type}" | issue_types [type], assigned_team, all = (scope = all) |
| matrix total | "{Team} · every type" | assigned_team, all = (scope = all) |

When `all` is true the task list loads closed tasks too. Client-side, `raised_by` null counts as `impl` for the filter.

#### 8.9.3 Tasks panel

Toolbar: view tabs **Table** (TableIcon) / **Gantt** (GanttChart) — selected = brand bg, brand-on text; persisted in localStorage `wfx.support.view` · search (w 256, aria "Search tasks", placeholder "Issue ID, description, remarks"; matches external_ref, ref, title, remarks) · Department select ("Every department" + departments) · Issue type select ("Every issue type" + types) · switch "Show completed" (loads `open_only=false`) · in Table view, right: ghost "Columns" (Columns3 icon), suffix " (yours)" when the user has a personal order/hidden set.

Dashboard filter chip (brand-soft, rounded): "From the dashboard: **{label}**" + X (aria "Clear the dashboard filter").

Load: `GET /support/tasks?customer_id={id}&open_only={!(showCompleted || dash.all)}` and `GET /support/customers/{id}/columns`.

States: loading skeleton h 288; no tasks → EmptyState title "No support tasks yet" (when Show completed) or "No open support tasks", description "Add a task, or import issues by their issue ID.". Footer under the table: "{shown} of {total} task(s). Click a cell to change it, double-click a row to open the task, drag a header to move its column. Tick a task to complete it with its proof."

Inline edit = `PATCH /support/tasks/{id}` with only the changed field; on success replace the row and refresh the dashboard; on error toast the message (default "Could not save"). **Reopen** (unticking a done task): confirm "Reopen {issue id or ref}? Its actual finish date is cleared; the proof stays attached." → PATCH `{status: "open"}`.

#### 8.9.4 Support task grid (`SupportGrid`)

Table, `max-height 70vh`, sticky header (bg surface-2, caption, uppercase, tracking-wide), header cells draggable (cursor grab, GripVertical icon, tooltip "Drag to move the column"; dropping on another header moves the column before it and saves the order). First sticky column **"Done"** (tooltip "Completed"): checkbox (accent brand) checked when status done; disabled when the user cannot edit or the task is cancelled; aria "Complete {id}" / "Reopen {id}". Done rows get a light success tint (success-soft 30%).

**All columns** (key — label — default width px — editor kind):

| Key | Label | W | Kind | Display / edit |
|---|---|---|---|---|
| issue_id | Issue ID | 110 | text | mono; when empty shows the ref in subtle text. Patch `external_ref` |
| title | Issue Description | 280 | longtext | semibold; done → muted + line-through; empty input ignored. Patch `title` |
| remarks | Remarks | 220 | longtext | Patch `remarks` |
| `role:{code}` (one per active role, server order) | role name | 150 | person | holder name; bold when named on the task (tooltip "Named on this task"), else tooltip "From the customer's allocation". Empty option text "From the allocation". Patch `people: {roleId: userId or null}` |
| report_priority | Report Priority | 120 | select | inserted right after the BI Consultant role column (or after all role columns). Patch `report_priority` |
| department | Department | 130 | select (customer's departments) | null → "Whole customer" (subtle). Patch `department_id` |
| issue_type | Issue Type | 150 | select | |
| raised_by | Raised By | 100 | select | |
| pending_with | Pending With | 130 | select | |
| assigned_team | Assigned Team | 125 | select | |
| assignee | Assigned To | 150 | person (staff) | null → italic "Queue"; empty option "Nobody (queue)". Patch `assignee_id` |
| status | Status | 150 | select (all statuses **except Done**) | chip: done = success-soft/success, in_progress = info-soft/info, waiting_customer = warning-soft/warning, cancelled = danger-soft/danger, open = surface-3/muted. Not editable when done. |
| priority | Priority | 100 | select | empty → medium |
| planned_start | Planned Start | 118 | date | |
| planned_finish | Planned Finish | 118 | date → `due_date` | danger + semibold when overdue and no revised finish |
| revised_finish | Revised Finish | 118 | date | danger + semibold when overdue |
| actual_start | Actual Start | 118 | date | |
| actual_finish | Actual Finish | 118 | readonly (`done_on`) | success colour |
| est | Estimate (h) | 100 | number (min 0, step 0.5) | `hours()` |
| logged | Logged (h) | 100 | number | |
| attachments | Attachments | 110 | readonly | Paperclip + count |
| ref | Task No. | 120 | readonly | mono, muted |
| `x:{key}` (customer's own columns) | column label | text 160 / others 120 | text/number/date/select | Patch `extra: {key: value}` (number parsed; "" → null) |

Cell behaviour: editable when `task.can_edit`, the column is not readonly and (not status on a done task). Click → editor (input bg brand-soft/40, border brand). Select/person: commit on change; blur cancels. Text/number/date: commit on blur or Enter; Escape cancels. Long text: textarea 3 rows, Enter commits, Shift+Enter newline, Escape cancels. No change → no request. Double-click a cell opens the task dialog. Long text cells clamp to 3 lines; others truncate; max width = column width + 120.

Column labels can be renamed per customer (`layout.labels`) and switched off per customer (`layout.hidden` — "Used" unticked); each user also has a personal order and hidden list stored in user preferences `GET/PUT /prefs/support.columns` (array of column keys) and `/prefs/support.hidden` (§7/§9). Order: keys in the saved order first, unknown keys after in natural order. Shown = not hidden by customer and not hidden by the user.

#### 8.9.5 Columns dialog

Title "Columns", max-width 3xl. Description for managers: "Order and pick the columns you see. As a customer manager you can also rename, switch off, add and delete columns for everyone on this customer."; others: "Order and pick the columns you see. You can also drag the column headers."

Table columns: **Order** (up/down arrow buttons; immediately saves the personal order) · **Column** (label; custom ones show "({type})") · *(managers)* **Name for this customer** (input; placeholder = built-in label; for custom columns edits the label) · **I see it** (checkbox, saves personal hidden list immediately) · *(managers)* **Used** (checkbox, built-ins only) · *(managers)* "Delete" for custom columns (confirm "Delete the column {label}? Its values stop showing on every task."). Newly added (unsaved) columns are listed as "{label} (new, {type})".

Add row (managers, "Add column"): Input "Column name, e.g. Module", type select (Text / Number / Date / List to pick from), choices input "Choices, comma separated" (enabled only for list), "Add" (disabled until a name, and choices for a list).

Footer: "Add column" · ghost "Reset my order and columns" (clears personal prefs) · "Cancel"/"Close" (Cancel when dirty) · managers: **"Save for everyone"** (disabled until dirty) → `PUT /support/customers/{id}/columns`; toast "Columns saved for everyone on this customer."; tasks reload.

#### 8.9.6 Support Gantt

Constants: day width 26px, row height 34px. Left sticky column (320px) header "Issue"; each row a button (opens the task dialog): issue id/ref (mono, 80px) + title (line-through when done).

Timeline range: from = min(all task dates, today) − 5 days; length = max(45, days to max(all dates, today) + 15). Header 48px: month band (label `monthYear`, e.g. "Dec 2026") and a day band (day number; weekends shaded surface-3/50). Today line: 2px vertical, danger/60.

Bar span: finish = revised_finish ?? due_date; start = planned_start ?? (finish − 1 day); finish clamped ≥ start; no finish → no bar. Bar colours: done → success, overdue → danger, in progress → info, else brand. Bar shows the assignee name; tooltip "{title}\n{start} → {finish} · {status}{ · assignee}". Actual line (4px high, success/80) from actual_start to done_on (or today).

Interactions (only when the task is editable and not done): drag bar body = move both dates; drag the left/right 6px handles = change start/finish (handles appear on hover). On release, patch `planned_start` if changed and `revised_finish` (if the task has one) else `due_date` for the finish; if there was no planned start and the drag was not on the end handle, also send planned_start. Rows without dates: text "No dates: drag across this row to plan it" (or "No dates" read-only) — dragging across the row draws a range (brand/50) and saves planned_start + finish. Legend: Planned (brand), In progress (info), Late (danger), Done (success), Actual (thin success line), and "Drag a bar to move it, its ends to change the dates. Double-check the Table for exact dates." Empty → "No tasks to show."

#### 8.9.7 SupportTaskDialog (create / edit)

Title: edit "{ref} · {customer}"; new "New support task" (+ " · {customer}" when fixed). New-task description: "Leave the person empty: the task goes to whoever holds the role for that customer department." Max-width 3xl, 2-column grid. Loads `/my/adhoc/people`, `/support/roles` (active), and — when no customer is fixed — `/support/customers` for the picker; departments come from the caller or `GET /support/customers/{cid}`.

| Field (label) | Control | Default | Notes |
|---|---|---|---|
| Customer * | Combobox "Pick a customer" / search "Search customers" | — | only when creating without a fixed customer; changing it resets the department |
| Issue ID | Input maxLength 60 | "" | helper: new "The helpdesk or ticket number; unique for this customer", edit "Task no. {ref}" |
| Issue type | Select | "Not set" | |
| Issue description * | Input maxLength 300 | "" | spans 2 cols |
| Raised by | Select (Client/IMPL) | **Client** | |
| Pending with | Select | "Not set" | |
| Department | Select | "Whole customer" | |
| Role (function) | Select options "{role} · {function}" | "No role" | |
| Assigned to | Combobox; options "{name} · customer" for customer accounts or "{name} · {designation}" | first option "Whoever holds the role" (new) / "Nobody (back to the queue)" (edit) | new: omitted from body when not picked (server resolves holder) |
| Assigned team | Select | "Not set" | helper (new) "Set from the role when left empty" |
| Priority | Select | Medium | |
| Report priority | Select | "Not set" | |
| Status (edit only) | Select; "Done" only listed if already done | | helper: done → "Completed on {date}. Pick another status to reopen it."; else "Tick the task in the table to complete it with its proof" |
| Planned start | date | | |
| Planned finish | date (→ due_date) | | |
| Revised finish (edit) | date | | |
| Actual start (edit) | date | | |
| Effort estimate (hours) | number min 0 step 0.5 | | |
| Hours logged (edit) | number | | |
| Remarks | Textarea 2 rows | | spans 2 cols |
| Details | Textarea 2 rows (→ description) | | spans 2 cols |
| switch | "The customer can see this task when it is given to one of their people" | on | |

All fields disabled when editing a task the user cannot edit (then the only button is "Close"). Validation toasts: "Describe the issue." (empty title), "Pick the customer.". Buttons: "Cancel" · "Create task"/"Save". Success toasts: edit "Task saved."; create "{ref} created and given to {name}." or "{ref} created. It waits in the queue until someone picks it up."; failure → server message or "Could not save the task".

#### 8.9.8 CompleteDialog

Title "Complete this task", description "{issue id or ref} · {title}", max-width xl. **Proof \*** drop zone (dashed 2px; brand border + brand-soft when dragging over): UploadCloud icon, text "Drop the proof here: a screenshot, the customer's confirmation e-mail, a report, a file.", button "Choose files" (multi). Picked files list (max 20 kept): name, size ("{x.x} MB" over 1 MiB else "{n} KB", min 1), remove X. **Remarks** textarea (3 rows, max 1500, placeholder "What was done? Added to the task's Remarks."). Note "The actual finish date is set to today when you complete it." Error line (danger, role=alert). Buttons "Cancel" (disabled while busy) · "Complete task" (disabled with no files). Success toast in the workspace: "{id} completed on {date}."; the row disappears unless Show completed is on.

#### 8.9.9 Import dialogs

**AllocationImportDialog** — title "Import the allocation sheet" (or "Import allocation · {customer}"), max-width 5xl, description "One sheet per department (named after it, e.g. 'Project Allocation ERP'), one row per customer, one column per role. People are matched to users by name; an empty cell leaves that role as it is."
1. File picker row (dashed box, FileSpreadsheet icon; text = filename or "The allocation sheet (.xlsx)"; button "Choose file"/"Choose another"; accept .xlsx) + ghost "Template" (download). Picking a file runs a **preview** immediately ("Reading the file…").
2. "Sheets and their departments" list: "{sheet} · {n} row(s)", a department select ("Pick the department" + all departments; changing re-runs the preview with `sheet_departments`), warning note.
3. Five stat tiles: Rows · Customers · Roles to set · Departments to add · Not imported (danger when > 0).
4. Warning box: "**{n} customer(s) is/are not in Masters › Customers:** a, b … (first 12)" and "**{n} name(s) did not match a user** (left unchanged): … (first 15)".
5. "Row by row" + switch "Only rows with problems" (errors + warnings). Table (max 38vh): Sheet · row | Customer | Department | Result (badge) | What changes (changes joined " · " or "Nothing new"; warnings below in warning colour). Empty "No rows to show."
6. Buttons "Cancel" · "Import {ready} row(s)" (ready = ok + warning rows; disabled when 0). Success toast "Allocation imported: {n} customer(s), {m} role(s) set."; the hub/workspace reloads.

**IssueImportDialog** — title "Import issues · {customer}", max-width 4xl, description "Each new issue ID becomes a support task, given to whoever holds its role for that department. An ID already imported for this customer is skipped." Tabs "Paste issue IDs" / "Excel file". Defaults: "Department (unless the row says)" (default first department; "Whole customer" option) and "Role (unless the row says)" (default Support Execution 1; "No role"). Paste textarea (6 rows, mono, placeholder three example lines) with help "One per line: the issue ID, then the title if you have it. Rows copied straight from Excel work too, in the template's order: Issue ID, Issue Description, Issue Type, Raised By, Department, Role, Priority, Due date, Estimate, Remarks." Any change clears the preview. Validation toasts "Paste at least one issue ID." / "Choose the issues sheet.". Preview summary "**{new}** new · {skipped} already imported · {errors} with problems · {queued} will wait in a queue (nobody holds the role)" and table Issue | Title | Department · role | Goes to (assignee or italic "Queue" for new rows, else "–") | Result (badge: New=info, Created=success, Skipped=neutral, Not imported=danger, + note). Buttons "Preview" → then "Create {n} task(s)" (disabled when 0). Toast "{n} support task(s) created, {q} waiting in a queue."

---

### 8.10 Customer workspace — Hierarchy (allocation) view

Shown when the Hierarchy button is pressed (`?view=hierarchy`). Top: button "← Back to support tasks". Then four blocks:

#### 8.10.1 Support hierarchy chart (`Hierarchy`)

Header "Hierarchy" + chips: one per customer department "{department} · {engagement}" and "Whole customer" (selected chip: brand bg, brand-on text; default = first department, else Whole customer) + legend (dedicated / customer / team).

Rules: when a department is selected, roles shown = active roles whose side equals the department's side (`implementation` if the department is in implementation, otherwise `support`) **plus management roles**; whole customer → all active roles. Each role's person: department slot (with source) or whole-customer slot (source `customer`). Group by role level and show **highest level first** (4 → 1), each band titled "Level {n} · {LEVEL_NAME}", bands joined by a 24px vertical line. Role card (208px): filled → surface-2 bg; empty → dashed border, italic "Nobody". Avatar circle 36px with initials, coloured by source (dedicated: brand-soft/brand-fg; customer: info-soft/info; team: surface-3/muted; empty: surface-3 with "?"). Below the name: the role name; small line = source label. Department info strip: "Support type **x**", "Report priority **x**", "Team **x**", "{n} open task(s), {m} late". Footer note: "A support task that runs late moves up this chain, one level at a time." (Note: no server job escalates support tasks yet — 8.19.)

Empty (no filled roles): "Nobody allocated here yet" / "Name people for each role under Departments & allocation, or import the allocation sheet." with action "Set up the allocation" (editors; scrolls to the Allocation block).

#### 8.10.2 Departments table

Header "Departments" + "What the customer uses, and whether each is in implementation or support" + (editors) "Edit departments". Columns (caption uppercase): Department · Status (engagement badge) · Support type · Report priority · Team (name + "team defaults" link for editors → TeamDefaultsDialog; no team → "People named directly") · Projects (project code links to `/projects/{id}`; none + implementation → "None linked"; else "–") · Open tasks (right; "–" when 0; "(n late)" danger). Empty: "No departments yet" / "Add the departments this customer uses, such as Base, ERP, PLM, PPC or Finance." action "Add departments".

#### 8.10.3 Allocation grid

Only when there are departments. Header "Allocation", help "Who holds each role. Click a cell to change it. A person named for a department wins over one named for the whole customer, who wins over the team's default." + legend dots (dedicated brand-soft, customer info-soft, team surface-3). Columns: **Role** (sticky; name + "{function} · level {n}") · **Whole customer** · one column per department. Rows grouped by side (Support, Implementation, Management — only sides with active roles; group header row uppercase caption). Cell: person chip coloured by source (dedicated: brand-soft/brand-fg; customer: info-soft/info; team: surface-3/muted; tooltip = source label) or "–". Editors click a cell → SlotDialog.

#### 8.10.4 Implementation projects

If the customer has projects: list "Implementation projects": code badge (brand), project name link, status label (§6 status labels) on the right.

#### 8.10.5 Dialogs

**DeptsDialog** — "Departments of {customer}", description "The departments come from Masters > Departments. Add Base, ERP, PLM, PPC and the like there first if they are missing." Rows (grid): Department select (active departments from `GET /departments?size=200`; departments already used on another row disabled) · Status (engagement) · Support type ("No type" + types) · Team ("No team" + WFX teams from `/support/teams`) · remove (Trash). "Add a department" adds a row (engagement support). Warning when rows were removed: "Removing {names} also removes the people named for it. Its tasks stay, under the whole customer." Buttons "Cancel" · "Save departments" → `PUT …/departments`. Toasts "Pick a department on every row, or remove the empty row." / "Departments saved.". **Angular rebuild must also send each row's `report_priority` and `notes`** (the current dialog does not, which wipes them — 8.19).

**SlotDialog** — title "{role} · {department | whole customer}", description: department → "The person named here works on {customer}'s {department} only."; whole → "Applies to every department of {customer} that has nobody named for this role." Combobox (placeholder "Pick a person", search "Search people"): first option "Nobody named here (inherit)" (department) or "Nobody" (whole), then staff "{name} · {designation}". Current value = the dedicated person (department) or the whole-customer person. If the department currently inherits: "Without a name here it is **{name}** ({source label lower-case})." Save → `PUT …/slots` with one slot; toast "Allocation saved.".

**TeamDefaultsDialog** — "Defaults for {team}", description "Used for every customer department this team serves, unless someone is named there." One row per active role: role name + function, Combobox ("Nobody" + staff). Save → `PUT /support/teams/{tid}/slots` with all roles; toast "Team defaults saved. Every customer this team serves uses them where nobody is named."; button "Save defaults" (Users icon).

---

### 8.11 My tasks › Support tasks tab

Tab "Support tasks" of My tasks (§7); deep link `/my-tasks?tab=support`. Loads `GET /support/my-tasks[?include_done=true]`.

Server: `items` = tasks assigned to me (customer users: own customer + visible only), open only unless include_done. `queue` (staff only) = open unassigned tasks for which `holder(customer, department, role) == me`. Both sorted by due date (nulls last) then seq. `counts = {open, overdue, queue}`.

UI:
- Stat tiles: "Open" (fg), "Overdue" (danger), and for staff "In my queues" (info).
- Right: switch "Show done"; staff: "New support task" → SupportTaskDialog (customer picker).
- Empty (no items, no queue): "No support tasks for you" / staff "Support tasks given to you, or waiting in a queue you hold, show here." / customer "Tasks your support team gives you show here."
- One card per customer (sorted by name): code badge (brand) + customer name (staff: link to `/customers/{id}`) + task count; inside, sub-groups by department name ("Whole customer" when none) with an uppercase caption band.
- Task row: checkbox (complete → CompleteDialog; uncheck → PATCH status open, toast "{ref} reopened."); button with mono id + title (line-through when done) and a caption "{function} · Ref {issue id} · Estimate {h} · Logged {h}" (staff can click to open the edit dialog); priority badge; date column (overdue → danger "{n} days late" via `days()`, else planned finish or "No date"); Status select (customers cannot choose Cancelled; Done only shown when already done) → toast "{ref}: {status}.".
- "Waiting in my queues" card (info border; badge info) with help "Nobody has picked these up yet, and you hold their role for that customer." Rows show "{customer} · {department}: {title}" and a button "Take it" (Hand icon) → PATCH `assignee_id = me`, toast "{ref} is yours now."
- After completing: toast "{id} completed."

---

### 8.12 Workload API (no screen yet)

`GET /support/workload?customer_id=&function=&engagement=` (internal). Purpose: people × customers grouped by function; **two separate measures**: task counts (open, overdue, due this week) and effort (hours estimated, logged).

Algorithm:
1. Customers = ACTIVE customers, filtered by engagement (customer engagement or any department engagement) and/or one customer.
2. Allocation per person per customer = set of role names held (resolved slots of every department + whole-customer assignments), active roles only. Function votes: +1 per role held for that role's function.
3. Cells from open tasks of those customers keyed by (assignee, fn, customer): assignee null and role set → queue cell with fn = role's function. Each cell `{open, overdue (due_date < today), week (today ≤ due_date ≤ today+7, not overdue), est (Σ estimate), logged (Σ logged)}`.
4. A person's function = the function with most votes, else "Other". Filter by `function`.
5. Row per person: `{person, function, customers: {customer_id: {open, overdue, week, est, logged, roles: [names]}}, allocated_to (number of customers allocated), total}`. Queue rows: `person: null`, one per function ("Unassigned" when unknown).
6. Sort rows by function, then people before queues, then name. Response `{as_of, customers: [{id,name,code}] (only those used, by name), functions: [active role functions sorted], rows}`.

If you build the screen: matrix of people (grouped by function, queue rows last in each group) × customers; each cell shows task counts and hours **in separate, labelled figures** (e.g. "3 open · 1 late" and "12 h est · 4 h logged"), never combined.

---

### 8.13 Administration › Hierarchy (`/admin/hierarchy`) — the team master

#### 8.13.1 Screen

Title "Hierarchy", description "Draw the teams projects work with: people and label boxes in a tree, from the top down. The levels are built from the drawing. Work is handed down the levels; delays escalate up them.", breadcrumbs "Administration" (`/admin/users`) › "Hierarchy". Action (users.manage): "Add {WFX|customer|product} team" for the current tab.

Loads `GET /hierarchy/teams`, `GET /customers?size=200&status=ACTIVE`, `GET /users?size=200` (excluding DEACTIVATED/SUSPENDED).

Tabs (tablist "Hierarchy type"): "WFX hierarchy", "Customer hierarchy", "Product team", each with its count. Product tab shows an info note: "The product team is central: everyone on it can open every project, every support customer in the Customer Hub and every support task, and can work on them, without being added to each one."

Team cards (grid 1/2/3): same tinted style as hub cards (`projectColor(team.id)`), centred: up to 5 overlapping initials avatars (+N), team name in hue, customer name, description (2 lines), "👥 {n} person/people · {levels} levels · {p} project(s)", "Open the tree →". Clicking opens TeamTreeDialog in edit mode (editors) or read-only. Editors also see "Edit tree" and a red trash button. Delete confirmation: title `Delete "{name}"?`, confirm "Delete team"; text "This team is used by {n} project(s), so it cannot be deleted. Choose another team on those projects first." or "The team is removed. This cannot be undone."; toast "{name} deleted.". Empty tab: "No customer teams yet" / "No product team yet" / "No WFX teams yet"; description "Click Add team, give it a name and put people on its levels. A project picks a WFX team; a customer team shows on that customer's Hierarchy tab." (editors) or "An Admin has not added a team yet."; action "Add team".

#### 8.13.2 TeamTreeDialog

Title: new "Add {customer|product|WFX} team"; edit "Edit {name}"; read "{name}". Description (edit) "Draw the team: click a box to name it or put a person in it, add boxes under or beside it, drag a box onto another to hang it there. The levels are built from the drawing." / (read) "The team from the top down." Size up to 97vw × 94vh.

Fields (edit): **Team name \*** (placeholder "For example Tegra delivery team", min 2 chars) · **Description** ("Optional") · **Customer** (not for product; required for customer teams; options "Choose a customer"/"Any customer" + active customers; locked when editing an existing customer team).

People offered: customer team → users whose designation is "Customer contact(s)" (case-insensitive) and (no customer chosen, or user has no customer, or same customer); otherwise → non-contacts with non-customer accounts. Customer team with nobody eligible: warning "Nobody can be put in a box yet: a customer team holds only people whose designation is **Customer contact** (and who belong to this customer). You can still draw label boxes."

Body = **TreeEditor** (8.13.3) with `unique` (a person once per team), root label = team name or "New team", root hint "Customer team"/"Product team"/"WFX team", empty text "Nothing drawn yet. Click Add branch, then put a person or a label (a unit, a city) in the box." / "Nobody in this team yet."

"Levels built from the drawing" panel: chips "{n} {level name} · {count}"; management levels styled amber (border `#f2b84b`, bg `#fdf1d8`, text `#7a4f06`) with Crown; in edit each chip has a "Management" checkbox (tooltip "This level gets the weekly management review and counts as management in the dashboard KPIs"). Default management: previously saved flag for that level name, else true only for level 1. Empty: "Put people in the boxes to make levels. Work is handed down the levels; delays escalate up them." Note: "A person's level is the number of people above them on their line; label boxes do not count. The level takes the role most of its people carry."

Closing with changes asks "Close without saving the changes?". Save → POST `/hierarchy/teams` or PUT `/hierarchy/teams/{id}` with `{kind, customer_id, name, description, tree: [{key, parent_key, label, user_id, color}], management: [level names]}`; client check "Give every box a name or a person."; button "Create team"/"Save team"; success toast "{name} saved.".

**Levels from the tree** (client preview and server rule, must match):
```
walk the tree from the roots; depth counts only PERSON boxes above a box.
each person box → (depth, nearest person above = reports_to)
level d (0-based) name = most frequent non-empty label among its people (ties: first seen), else "Level {d+1}";
if that name (case-insensitive) is already used by a higher level → "{name} {d+1}"
max 12 levels (422 "A team has at most 12 levels of people")
```

#### 8.13.3 TreeEditor (shared nested-list tree)

A CSS org-tree (nested `ul/li`) with an amber root chip (2px border `#f2b84b`, FolderKanban icon `#d9901a`, people count pill bg `#fdf1d8` text `#9a6408`) and "Add branch" button. Person boxes = pill cards (avatar circle in branch colour, name, italic role = label or designation, people-below count). Label boxes = rectangles with a 3px left border in the branch colour (Building2 icon when the box stands for a master team, else Users).

Branch colours `COLORS = #2f80ed #f2994a #27ae60 #bb6bd9 #e2b007 #5b5fc7 #6b7280`; a top-level box added gets `COLORS[i % 6]`; a box without colour inherits the nearest colour above, else its top branch's index colour. Legacy soft fills map to accents: `#c7e5f5→#2f80ed, #fde0cf→#f2994a, #c8ecd2→#27ae60, #f3d3ee→#bb6bd9, #fff1b8→#e2b007, #dcdcf7→#5b5fc7, #e5e7eb/#ffffff→#6b7280`.

Clicking a box (edit) opens an "Edit box" popover: (project trees only) "Team (from the Hierarchy master)" select grouped "WFX teams"/"Customer teams" — picking a team renames the box and replaces the boxes under it with a copy of the master's tree (confirm "Replace the {n} box(es) under this one with {team}?", toast "{team}: {n} people added from the Hierarchy master. Change anyone here; the master stays as it is." or "{team} has nobody in it yet."), link "Fill again from the master"; Name/Role/Team name input; Person select ("Nobody (a label box)" + people not used elsewhere when unique); colour swatches + "branch colour"; buttons "Box under", "Box beside", "← Left", "Right →"; "Line goes up to" select (root "{rootLabel} (top)" + boxes not below it); "Remove box" (confirm when it has children: "Remove this box and the {n} box(es) under it?"). Drag a box onto another (or the root) to re-hang it (error toast "A box cannot hang under itself or under a box below it.").

#### 8.13.4 Hierarchy endpoints (`/api/v1/hierarchy`)

| Method & path | Permission | Body | Notes |
|---|---|---|---|
| GET `` | users:read | — | Global ladder: `{levels: [{id,name,rank,description,designations,people}], escalation_levels: [{id,name,rank,description,response_hours,hierarchy_level_id}], unplaced_people}`. Seeds defaults first time (below). |
| PUT `/levels` | users.manage | `{levels: [{id?, name(2..120), description?(≤300), designations[]}] (≤30)}` | rank = order. 422 "Two levels have the same name"; 422 "The designation '{d}' is listed on both '{a}' and '{b}'. A designation belongs to one level." Removed levels unlink escalation steps. |
| PUT `/escalation-levels` | users.manage | `{levels: [{id?, name(2..120), description?, response_hours?(1..1440), hierarchy_level_id?}] (≤15)}` | 422 "Two escalation levels have the same name" / "Unknown hierarchy level". Removing a step deletes it from all project matrices. |
| GET `/teams?kind=&customer_id=` | users:read | — | `{items: Team[]}` sorted by lower(name). Team = `{id, name, description, levels: [{id,name,position,is_management,members: [{id, full_name, email, designation, account_type, customer_id, reports_to}]}], tree: [{key,parent_key,label,user_id,user_name,color}], member_count, project_count, kind, customer_id, customer}` |
| POST `/teams` | users.manage (+ Admin for product) | `TeamIn` | 201 Team. 409 "Another team already has this name". |
| PUT `/teams/{id}` | same | `TeamIn` | Team |
| DELETE `/teams/{id}` | same | — | 204; 409 "This team is used by {codes}. Choose another team on those projects first." |

`TeamIn = {name(2..150), description?(≤500), levels?: [{name, is_management, user_ids (≤100), reports_to: {user: boss}}] (≤12), tree?: [{key(≤80), parent_key?, label(≤120), user_id?, color?}] (≤400), management?: [level names], kind: wfx|customer|product = wfx, customer_id?}`. With `tree` the levels are derived (8.13.2); without it `levels` must be non-empty (422 "A team needs at least one level") and the stored tree is cleared (it is redrawn from levels: each person under their `reports_to` if on a higher level, else under the first person of the level above).

Validation (422 unless noted): "Two boxes have the same key"; "A box hangs under a box that is not in the tree"; "Give every box a name or a person"; "{name} is in two boxes. A person sits in one place of a team."; "A box cannot hang under itself"/"A box hangs under itself"; "Two levels have the same name"; "{name} is on two levels. A person sits on one level of a team."; "Customer not found"; customer team: "{name} is not a customer contact. A customer team holds only people whose designation is Customer contact." and "{name} belongs to another customer."; WFX/product team: "{name} is a customer contact. Put them on a customer team."; "Only active users can be on a team" (existing members who became inactive may stay). `reports_to` kept only if the boss is on a strictly higher level. After saving, everyone on the team is granted access to every project that uses the team (audited, "added to the team {name}"). Product team has `customer_id = null`.

Defaults seeded on first read (global ladder, used by older projects without a tree): Management (COO, VP, AVP, Management) · PMO Lead · Project Manager (AM, PM, Product manager, Product owner) · Assistant Project Manager (APM) · Delivery Team (SR. Consultant, Consultant, Lead Business analyst, Business analyst, Associate Business analyst, Developer, QA) · Customer Contacts (Customer contact). Escalation steps: "L1 - Project Manager" 24h → Project Manager rung; "L2 - PMO Lead" 48h; "L3 - Management" 72h. (No current screen edits the ladder; the project escalation matrix is covered in §7.)

#### 8.13.5 Project-scoped hierarchy endpoints (in `api/hierarchy.py`; behaviour detailed elsewhere)

| Endpoint | Use | See |
|---|---|---|
| GET `/projects/{id}/hierarchy` | ladder of the project's people (from its team's levels, else designations) | §5 |
| PUT `/projects/{id}/hierarchy/team` `{team_id}` | link a WFX/customer team (422 for product team "The product team is central and is not part of a project's hierarchy. Its people already have access to every project."); grants access, auto-fills the matrix | §5 |
| GET/PUT `/projects/{id}/escalation`, POST `/escalation/auto-fill` `{replace}` | escalation matrix | §7 |
| GET `/projects/{id}/team` | people for pick-lists with `level`, `placed`, `assignable` | §6 |
| GET/PUT `/projects/{id}/work-items/{wid}/assignees` | owner + helpers; "Work goes to people on the project hierarchy at a lower level than yours." | §6 |

Rule worth repeating: **with a project tree** (8.15), who you may assign = Admin/project owner → everyone in the tree; others → people below their boxes + themselves. Without a tree → the team levels/designation ladder (lower rank only).

---

### 8.14 Project canvas usage (where the canvas appears)

- **Project › Hierarchy tab** (`ProjectHierarchyTab`): heading "Project hierarchy", text "The tree (solid lines) is the hierarchy. Dashed lines are other relationships: membership in a second team, dotted-line reporting, collaboration. Moving boxes never changes who reports to whom. Changes save by themselves." + SidedHierarchy (base `/projects/{id}`); card "How the tree is used" with four bullets (everyone placed can open the project; a person gives work to those below; a late task goes to the nearest person above who takes it, previous owner stays as helper, repeating up the branch; the top person of each branch is management and gets the weekly management review; people on the Customer tab or under a customer-team box are the customer side and get the weekly customer update and delay notices); then "Automation rules" (§6). Escalation/notification engine: §7.
- **Customer Hub › Hierarchy dialog** (8.8.6).

---

### 8.15 The interactive hierarchy canvas (`OrgCanvas`)

#### 8.15.1 SidedHierarchy wrapper

Tabs **Customer** (Building2) and **WFX** (Network); **Customer tab is selected first**. Help line: Customer → "The customer's own people, top down. Only this customer's contacts (designation Customer contact) can be placed here."; WFX → "The WFX people working on it, top down. Customer contacts go on the Customer tab." Each tab mounts its own canvas (`key = base:side`), so undo history and state are per tab.

#### 8.15.2 Owners, sides and who can be placed

| Owner | Base URL | Edit right | Head card |
|---|---|---|---|
| Project | `/projects/{id}` | Admin | `{id, code, name}` → root shows "Project · {code}" |
| Customer | `/support/customers/{id}` | customer manager | `{id, code, name, kind: "Customer"}` → "Customer · {code}" |

`people` returned with the canvas (pickers): Customer side → users with status ACTIVE/PENDING, `account_type = customer` and `customer_id` = the owner's customer (for a project: the project's customer). WFX side → ACTIVE/PENDING users with non-customer accounts. Each `{id, name, designation, draft: status == PENDING}`. Master teams offered for a box (Panel "Team from the Hierarchy master"): Customer side → `kind=customer` teams; WFX side → teams that are neither product nor customer.

#### 8.15.3 Canvas API (same contract for both owners)

| Method | Path (relative to base) | Body | Response |
|---|---|---|---|
| GET | `/org/canvas?side=wfx\|customer` | — | `CanvasOut` |
| PUT | `/org/canvas?side=` | `CanvasIn` | `CanvasOut` (after save) |
| GET | `/org/canvas/versions?side=` | — | `{items: [{id, created_at, by, label, auto, summary}]}` newest first, max 100 |
| POST | `/org/canvas/versions?side=` | `{label?}` | `{id}` (named, auto=false; label default "Saved version") |
| GET | `/org/canvas/versions/{vid}` | — | `{id, created_at, label, side, snapshot}`; 404 "Version not found" if it belongs to another owner |

`side` other than wfx/customer → 422 "side is wfx or customer".

```ts
CanvasOut = { can_edit, side, project: {id, code, name, kind?}, people: [{id, name, designation, draft}],
              revision, updated_at, root: {x,y}|null, viewport: {x,y,zoom}|null, settings: Partial<Settings>|null,
              nodes: [{ id, parent_id, position, designation, color, hierarchy_team_id, user_id, user_name, user_status,
                        kind /* inferred when null: person if user, department if top-level, else team */, subtitle, description,
                        meta: {label: value}|null, x, y, w, h, collapsed, section_id, edge: EdgeStyle|null }],
              links: [{ id, source_id, target_id, kind, label, notes, style }],
              sections: [{ id, kind: "section"|"note", name, description, color, x, y, w, h, collapsed }] }

CanvasIn  = { revision: int, force: bool = false, root?, viewport?, settings? /* each JSON ≤ 6000 chars */,
              nodes: [{ key(1..64) /* existing id or a fresh UUID */, parent_key?, designation(≤120) = "", user_id?, color?(≤20), hierarchy_team_id?,
                        kind?, subtitle?(≤200), description?(≤4000), meta?(≤6000 JSON), x?, y?, w?(40..2000), h?(24..2000), collapsed?,
                        section_key?, edge?(≤6000 JSON) }] (≤1000, in display order),
              links: [{ key, source_key, target_key, kind, label?(≤120), notes?(≤4000), style?(≤6000) }] (≤3000),
              sections: [{ key, kind = "section", name(≤150), description?, color?, x, y, w(60..20000)=480, h(30..20000)=320, collapsed }] (≤300) }

EdgeStyle = { type?: "straight"|"elbow"|"curved", arrow?: "none"|"end"|"start"|"both", color?, width?, dash?: bool, label?, labelPos?: 0.1..0.9,
              sourceAnchor?: "auto"|"top"|"right"|"bottom"|"left", targetAnchor?, waypoints?: [{x,y}] }
Settings  = { direction: "DOWN"|"UP"|"RIGHT"|"LEFT"|"RADIAL", snap: bool, minimap: bool, hierarchyEdge: EdgeStyle, autoArrange: bool }
// defaults: direction DOWN, snap false, minimap true, autoArrange true, hierarchyEdge {type elbow, arrow none, dash false, color #7b8597, width 1.5}
```

**Server save algorithm (`canvas_save`)**, in one transaction:
1. Lock the owner's canvas row (row lock on Postgres). If `body.revision ≠ stored revision` and not `force` → **409** "Someone else changed this hierarchy since you opened it. Reload to see their changes, or save yours over them."
2. Sections: unique keys (422 "Two sections have the same key"); upsert by key (a new row **keeps the client UUID** as its id when it parses and is free); order = list order. Any node's section_key must be in the list (422 "A box sits in a section that is not on the canvas"). Sections not sent are deleted.
3. Nodes (`_save_nodes`): unique keys; no product team (422 "The product team is central …"); a team box on the Customer tab must be a customer team and on the WFX tab must not be ("{team} belongs on the {WFX|Customer} tab"); every box has a name or a person (422 "Every box needs a name or a person"); valid kind ("Unknown box type '{k}'"); a person box needs a person ("'{name}' needs a person"); parent must exist ("'{name}' hangs under a box that is not in this chart"), not itself ("cannot be its own parent"), no cycles ("'{name}' would report to itself through the chain"); people must be ACTIVE/PENDING unless already placed before ("Only active or draft users can be placed in the chart"); Customer tab people must be this customer's customer accounts ("{name} is not a contact of this customer. The Customer tab holds the customer's own people."); **one person, one box** — a person may not appear more times than before or more than once ("{name} is already in the tree. Link them to the other team as a member instead of adding them twice."). New boxes are created first (keeping client UUIDs), then parents and positions set (position = 1-based order among siblings in the sent order). Layout fields (kind, subtitle, description, meta, x, y, w, h, collapsed, edge) only change when sent. Boxes not sent are deleted together with their links.
4. Links: valid kind ("Unknown relationship type '{k}'"); both ends on the canvas ("A connection points at a box that is not on the canvas"); not self ("A box cannot be connected to itself"); membership must go person → non-person box ("A membership goes from a person to a team"); no duplicate (source, target, kind) ("The same connection is there twice"). Upsert by key; others deleted.
5. View: WFX tab → root/viewport/settings columns; Customer tab → `customer_view`. revision += 1, updated_at/by.
6. "Tree changed" = any difference in (parent, user, designation, master team, kind) per box. If changed → audit `project_tree`/`customer_tree` with a summary.
7. **Auto version**: if there were boxes before **and** (tree changed **or** the last version of this tab is older than 15 minutes) → store the state **from before this save** as an automatic version. Keep only the newest **60** automatic versions per owner+side; named versions are kept forever.
8. Project only: when the tree changed, everyone placed (ACTIVE, and customer users only of the project's customer) is granted project access if missing (§3).

#### 8.15.4 Client document model

```ts
Box     = { key, parent, kind, label (=designation), subtitle, description, meta: [{k, v}], user_id, user_name, user_status, color,
            team (=hierarchy_team_id), x, y, w, h, collapsed, section, edge }
Link    = { key, source, target, kind, label, notes, style }
Section = { key, kind, name, description, color, x, y, w, h, collapsed }
Doc     = { nodes, links, sections, root: {x,y}, settings }
```

Constants: root card 280×84; box 240×72 (default); section header 44px; placement gaps X 28 / Y 84; snap tolerance 6px ÷ zoom; snap-to-grid 10px; zoom 0.08–2.5; history depth 150 with merge window 1200 ms. Keys are fresh UUIDs (`crypto.randomUUID`) so ids never change after saving. On sending, nodes are sorted by x (or y when the tree runs sideways) so siblings keep their on-screen order; numbers rounded to 0.1.

Palette for boxes, sections and connectors: `PALETTE = #4f6bed #0f9488 #7c5cc4 #c48a1a #c2557a #2f8a57 #64748b`. **Accent** of a box = its own colour, else the nearest colour above, else `PALETTE[index of its top-level branch % 6]`.

Default connector styles per link kind (style carries meaning: solid = formal, dashed = cross-functional, curved = indirect):

| Kind | Type | Arrow | Dash | Colour | Hint text |
|---|---|---|---|---|---|
| hierarchy (tree) | elbow | none | no | `#7b8597` | — |
| reporting "Reports to" | elbow | end | no | `#4f6bed` | "A dotted-line manager. The hierarchy (escalation, access) still follows the tree." |
| membership "Member of" | straight | end | yes | `#0f9488` | "The person also works in this team. One person, one box: this is how they join a second team." |
| collaboration "Works with" | curved | both | yes | `#7c5cc4` | "Two teams or people who work together across functions." |
| support "Functional support" | curved | end | yes | `#c48a1a` | "A team that gives functional support to another." |
| assigned "Assigned to" | elbow | end | yes | `#c2557a` | "Someone assigned to a team or role for a piece of work." |
| custom "Related to" | curved | none | no | `#64748b` | "Any other relationship. Name it with a label." |

All widths 1.5; label position 0.5. A new link's label defaults to its kind label.

**Client-side checks** (shown in the Canvas panel; errors block saving): "A box has no name." · "\"{label}\" needs a person." · "\"{label}\" would report to itself." · warning "{name} is no longer active." (inactive person).

**Hidden boxes** = everything below a collapsed box, plus boxes in a collapsed section.

#### 8.15.5 Loading, autosave, conflicts, recovery

1. Load `GET {base}/org/canvas?side`. If any box lacks x/y, run an automatic layout and mark the doc dirty (so it saves positions). Clear undo history. Always open **fitted** to the whole tree (ignore any saved viewport).
2. **Autosave**: whenever the doc differs from the last saved payload (payload = nodes, links, sections, root, settings — viewport excluded), store a local backup (localStorage key `org-canvas-backup:{base}:{side}` = `{revision, body, doc, at}`), then — unless there are blocking errors (status **invalid**) or a conflict — save **1200 ms after the last change** (`PUT`, background request, current revision and viewport). One save at a time; a change during a save queues one more. Viewport-only changes save 5 s after panning/zooming if otherwise saved.
3. Save status pill (editors; dot colour success/warning-pulsing/danger): "Saved {time}" or "All changes saved" · "Saving…" · "Unsaved changes" · "Fix {n} problem(s) to save" (warning) · "Changed elsewhere" (danger) · "Not saved" (danger, with "Retry", tooltip = error).
4. **409 conflict** → banner "Someone else changed this hierarchy since you opened it." with "Load their version" (drops local backup, reloads keeping the view) and "Keep mine" (save with `force: true`).
5. **Recovery**: on load, if a local backup exists with the same revision as the server and a different body → banner "Changes from {date time} were not saved." with "Restore them" (applies as an undoable change) / "Discard". Otherwise stale backups are deleted.
6. Leaving the page with unsaved/saving/invalid/error/conflict state triggers the app's unsaved-changes guard (§9).

#### 8.15.6 Layout engine

ELK (loaded lazily). Directions DOWN/UP/RIGHT/LEFT use `layered` (node spacing 32, layer spacing 84, BRANDES_KOEPF balanced placement, model order kept for nodes and edges, crossing minimisation forced to model order); RADIAL uses `radial` (spacing 60, wedge compaction). Siblings keep their current order (by x, or y sideways). The root card stays where it is (everything is offset). Waypoints on links are cleared. Sections then **grow** (never shrink) to contain their boxes (24px padding, header 44 + 16). "Tidy up" lays out one branch keeping its top box in place. With **auto-arrange** on (default), every tree change (add/remove/reparent/paste) is followed by a full layout in the same undo step, and the new box is scrolled into view if off-screen.

#### 8.15.7 Connector routing

Each connector attaches to a side of each box (auto: facing sides; vertical trees prefer top/bottom) or the chosen anchor. **Elbow** lines are routed around other boxes on an orthogonal grid built from box edges (shortest path with a cost per bend; stub 20px, padding 14px, bend cost 36) and drawn with rounded corners (radius 10); **straight** and **curved** go direct (curved = smooth curve through waypoints). User waypoints force the path through them. Paths are cached per connector until ends, style or obstacles change; during a drag, routing ignores obstacles. Labels are placed along the path at `labelPos`, nudged to avoid covering boxes (label width min(220, 6.4 px × chars + 18), height 22). Arrowheads are markers sized 8 + width.

#### 8.15.8 Canvas UI

Container: rounded border, app background, height `calc(100dvh − 210px)` (min 600px); full screen = fixed full viewport (z 45) with a dashed placeholder left in the page. Dotted background (gap 22, size 1.3, colour line-strong). Follows the app's light/dark class (not the OS).

**Top toolbar (left group):** Select tool "Select (V)" (MousePointer2) · Hand tool "Hand: drag to move around (H, or hold Space)". Editors also: **Add ▾** menu — label "Under {selected box}" or "Under the {project|customer}", items Department/Team/Sub-team/Person/Role/Group (kind icons: Building2, Users, UsersRound, User, BadgeCheck, Boxes), separator, "Section" / "Section around the selection", "Note" · **Layout ▾** — "Arrange the whole tree": Top to bottom, Bottom to top, Left to right, Right to left, Radial (✓ on current); "Tidy up the selected branch" (needs one selected box with children); "Put the boxes back where they were" (after a layout); "Arrange automatically after each change ✓"; "Snap to grid ✓" · Undo "Undo (Ctrl+Z)" · Redo "Redo (Ctrl+Shift+Z)".

**Search** (200–320px): placeholder "Find a person, team or role…", matches title, subtitle, label, kind label, description; dropdown (max 12) shows kind icon in accent colour, name, and the two nearest ancestors joined " ‹ " (or "Project"); "No match". Enter focuses the first match; Escape clears. **Focus** = expand collapsed ancestors/section, centre on the box (zoom ≥ 1), select it, spotlight its chain up (warning ring/lines) and everything below; others dim to 25%.

**Right group:** status pill · Zoom out · "{zoom}%" (click = 100%) · Zoom in · "Fit everything (Shift+1)" · "Fit the selection (Shift+2)" · Minimap toggle · "Version history" · "How to use the canvas" · "Properties panel" · "Full screen"/"Exit full screen (Esc)". Toolbar buttons are 32px icons with tooltips; active = brand-soft bg, primary icon.

**Root card** (280×84, bg `--color-blue-800` = `#1f2a44` light, white text, FolderKanban tile): "{Project|Customer} · {code}", name, "{n} branch(es) · {m} person/people". Editors: a round "+" under it ("Add a branch under the project"); when selected a floating toolbar "Add department" and "Add people".

**Box card**: white surface, rounded, 3px accent bar on the left; person → 36px circle in accent with white initials; other kinds → icon tile (accent at 14% bg). Line 1 name (person name, else label, else "Untitled"); line 2: person → label (role on the project) or subtitle or designation or "Person"; others → subtitle or kind label; " · inactive" for inactive people (dashed border). Optional line 3: master-team chip and "🔗 {n} member(s)". Collapse pill at the bottom (or right when sideways): chevron or "+{n}" hidden count. Editors: hover "+" (add under), 4 connection dots (12px, primary) on hover, resize handles when selected (min 160×56, max 600×400), double-click to rename inline (placeholder "Role, e.g. Team lead" / "Name"). Selected → primary border + ring. Floating toolbar for one selected box: "Add people" (non-person) / "Also in team" (person) · "Add sub-team"/"Add under" (Tab) · colour popover (palette + "Same as branch") · collapse toggle · "Tidy up this branch" · Delete (Del).

**Sections**: rounded 2px border at colour 45%, fill 6%, header (44px, drag handle) with collapse chevron, a coloured name pill (white text; default name "New section", default colour `#4f6bed`, no colour → `#64748b`), "{n} box(es)", description. Boxes dropped inside a section join it (smallest containing section wins; centre point test); dragged out, they leave. Moving a section moves its boxes. **Notes**: sticky note (default 200×140, bg `#fff3b0` unless coloured, text `#3b3415`), double-click to write ("Double-click to write a note").

**Interactions**:
- Drag from a connection dot onto another box (anywhere on it) → **Connect menu** titled "{A} → {B}": first option "Put {B} under {A}" ("Hierarchy: escalation, access and management follow it.", disabled if it would create a loop), then each link kind with its hint (membership only when exactly one end is a person: "{person} is a member of {team}"). Drag onto empty canvas → menu "Add under {A}" listing box kinds with "suggested" on the natural child kind (root → Department → Team → Sub-team → Role). Click outside closes.
- Drag the parent end of a selected hierarchy line onto another box = reparent (dragging the child end is refused with "To move the box, drag the other end of the line: the end at its parent."). Link ends can be dropped on another box to reconnect (same membership/duplicate rules). Midpoint handles add bends; bend handles drag; double-click removes a bend.
- Single-box drag shows magenta alignment guides (`#e5487a`) and snaps to other boxes' edges/centres; otherwise to the 10px grid when snap is on.
- Multi-select: drag on empty canvas (select tool) or Shift/Ctrl/Cmd-click.
- Adding people: People picker popover (search "Search people by name or role…", multi-select checkboxes, rows show "Already in this team" (disabled), "In {team} · will join as a member", or designation; footer "{n} picked, {m} as member(s)" / "Pick one or more", button "Add {n}"). Someone already in the tree becomes a **membership link** instead of a second box. Toasts: "{n} people added, {m} linked as members (already elsewhere in the tree)." with Undo; "They are already in this team." Team picker ("Also in team"): help "They stay where they are in the hierarchy and also show as a member of the team you pick.", search "Search teams…", empty "No other team to add them to."; toast "Also a member of {team} now."
- Copy/paste/duplicate copies selected boxes (+40,+40) and links between them; person boxes already placed are skipped ("{n} person box(es) were not copied: one person, one box. Link them as a member instead." / "Nothing to paste: …").
- Delete: a box with children opens **Delete dialog** — title "Delete {name}?" or "Delete {n} boxes?", description "Choose what happens to the boxes under it.", bullets ("{n} boxes sit under it, with {p} people in the branch." · "People taken out of the tree are no longer escalated to or managed through it. Their access to the project stays." · "{n} relationship(s) to the deleted boxes will go too." · "You can undo this, and every earlier state is kept in Version history."), buttons "Cancel", "Delete only this box: move the rest up" (children re-hang to the nearest surviving ancestor), "Delete the whole branch ({n})" (danger). Toast "{n} box(es) removed." with Undo.
- Empty canvas card: editors "Start the {customer side of the }hierarchy" / "Add the departments or teams first, then put people in them. You can also add people straight under the top card." with "Add a department" and "Add people"; read-only "No hierarchy yet."
- Wheel: in the page the wheel scrolls the page; **Ctrl/Cmd+wheel zooms**; a hint "Hold Ctrl and scroll to zoom, or open full screen" appears for 1.4 s. In full screen the wheel zooms. Right/middle mouse drag pans; Space+drag pans.
- Resizing the window re-fits only while the view is still "fitted" (opened fitted or Fit pressed); below 900px wide the panel auto-closes. Panel starts open when window ≥ 1200px.
- Minimap (bottom-left, pannable/zoomable): root `#1f2a44`, boxes in accent colour, sections outlined `#94a3b8`, mask `rgba(31,42,68,0.08)`. Over 250 boxes, only visible elements render.

**Keyboard** (ignored while typing in inputs or menus): Ctrl+Z undo · Ctrl+Y / Ctrl+Shift+Z redo · Ctrl+F search · Ctrl+A select all visible · Esc clears selection/focus/search/menu, then exits full screen · Shift+1 fit all · Shift+2 fit selection · (editors) V select tool · H hand · Ctrl+C / Ctrl+V / Ctrl+D · Delete/Backspace delete selection or selected connector · Tab add child to the selected box (or root) · Enter add sibling.

**Help card** ("How to use the canvas"): 13 rows — Add a box under another · Add a box beside it · Put people in a team · Same person in two teams · Rename · Move a box under another · Link two boxes · Select several · Move around · Full screen · Zoom · Undo / redo · Find someone — with the matching instructions, footer "Every change saves by itself. Version history keeps earlier states."

#### 8.15.9 Properties panel (right, 300px, toggleable)

Header shows "Connector", "{n} boxes", "Box", "Section" or "Canvas" + close.

- **Box**: breadcrumb "Project › …ancestors" (clickable focus). **Person** Combobox (people already placed elsewhere disabled; note "One person, one box. To put someone in a second team, link them as a member."). **Name** / **Role on the project** (placeholders "e.g. Finance" / "e.g. Team lead"). **Type** (kind). **Reports to (hierarchy)** select ("The project (top level)" + valid parents; note "Late work escalates up this line. Dragging a box around the canvas does not change it."). **Relationships ({n})** list (colour dot, "{label} → {other}" or "{other} → {label}", click selects connector, X removes) + add row (kind select — membership only for a person; box combobox "Pick a box"; "Add relationship"). "{n} boxes under it." **More options** (collapsible): Subtitle ("A short line under the name"), Description, Colour swatches ("Branch" = none), "Team from the Hierarchy master" (non-person boxes; "None" + teams "{name} · {customer}"), **Details** (free label/value rows, "Add a field"), "Style the line from its parent". "Delete box" (danger).
- **Connector (hierarchy line)**: "**Hierarchy**: {child} reports to {parent | the project}." + note "This line is the hierarchy: escalation, access and management follow it. Change who it reports to from the box, or drag this line's top end onto another box." Editors: Label, **Line style** (StyleFields), "Use the canvas default style", "Detach: move to the top level".
- **Connector (link)**: "{A} → {B}", Relationship select (+hint; changing resets style and replaces a default label), Label, Notes; editors: Line style, "Swap direction" (not for membership), "Reset style", "Delete connector"; note "Deleting a connector never deletes the boxes. Drag a bend handle on the selected line to route it by hand."
- **StyleFields**: Line (Straight/Elbow/Curved), Arrows (None/Start/End/Both), Colour (palette + "Default"), Width slider 1–5 step 0.5, Style (Solid/Dashed), "Leaves from"/"Arrives at" (Auto/Top/Right/Bottom/Left), Label position slider 0.1–0.9, "Remove {n} bend(s)".
- **Section/Note**: Name (or Note textarea), Description (sections), Colour ("Grey" = none), "{n} boxes in it. Moving the section moves them; drag a box in or out to change that. A section is only visual: it never changes the hierarchy.", Expand/Collapse, "Delete section (keep the boxes)" / "Delete note".
- **Multiple boxes** (editors): Align (left, centres, right, top, middles, bottom), Distribute (across/down; needs ≥3 else toast "Select three or more boxes to space them evenly."), Colour, "Make them all report to" ("Keep where they are", "The project (top level)", valid boxes), "Put in a section", "Duplicate", "Delete".
- **Canvas** (nothing selected): problem list (up to 8; click focuses), editors' guide "How to build the hierarchy" (4 numbered steps + "Boxes arrange themselves and every change saves by itself. Ctrl+Z undoes."), legend "What the lines mean" (hierarchy + each link kind with its colour/dash), editors: Tree direction select, "Style of the hierarchy lines", footer counts "{n} boxes · {m} relationships · {s} sections".

#### 8.15.10 Version history drawer

Title "Version history", description "The hierarchy as it was before each change to the tree, plus versions you saved by name." Editors: form "Name this version, e.g. Before go-live" + "Save" (toast "Version saved."). List items: label or "Automatic", date-time · by, "{boxes} boxes · {people} people · {links} links · {sections} sections", editors "Restore" → fetch snapshot → load it into the canvas as an **undoable change** (it then autosaves like any edit); toast "That version is back on the canvas. It saves like any change, and Undo brings yours back." with Undo. Empty "No versions yet. One is kept automatically before each change to the tree."

---

### 8.16 Customer master: Hierarchy tab and support fields

**Overview card** (`CustomerOverview`, Masters › Customers, §4) has a **Support** group, "How WFX works with them": "Customer is in" (engagement select, "Not tagged" + labels), "Support type" ("Not set" + labels), "Report priority" ("Not set" + labels), "Status" (read-only). These write `engagement`, `support_type`, `report_priority` on the customer via the customer PATCH (§4). The workspace banner (8.9) points here.

**Hierarchy tab** (`CustomerHierarchy`): tabs "Customer" / "WFX"; a "Team" select picks the customer's team (`customer_team_id`) or WFX team (`wfx_team_id`) from the master (customer options: `kind=customer` teams of this customer or unassigned; WFX options: all `kind=wfx`) — enabled only in edit mode; PATCH `/customers/{id}` with `{version, wfx_team_id|customer_team_id}`; toasts "Team linked." / "Team removed.". The chosen team renders read-only as **HierarchyTree** (one dashed band per level, joined by vertical lines; level colours `#1f2a44 #2f5a7a #3e6b5c #4a6488 #5d5683 #7a3b3b #4a5568 #2e5e5a`; person cards with initials avatar, crown for project owner; click a level name to fold the levels below). Empty texts: "No {Customer|WFX} team in the Hierarchy master yet. Make one in Administration → Hierarchy." / "Choose the {X} team above; its tree shows here." / "No {X} team is linked. Press Edit to choose one." This is separate from the Customer Hub canvas (8.15), which is the customer's free-form hierarchy.

---

### 8.17 People and customer photos (`PhotoEdit`)

Reusable avatar uploader used on Administration › Users rows, the top bar (own picture) and the customer master header.

- Read-only when `canEdit` is false (plain avatar). Editable: clicking the avatar opens a file picker (accept PNG, JPEG, WEBP, GIF); hover shows a dark overlay (black/45) with a Camera icon; a small round trash button bottom-right (hidden for size `sm`) removes it. aria "Add/Change the picture of {name}", "Remove the picture of {name}".
- Client check > 2 MB → toast "The picture is larger than 2 MB". Upload `PUT {path}` multipart `file`; remove `DELETE {path}`; response = the updated user/customer row; toasts "Picture updated" / "Picture removed" / server message or "Could not change the picture".
- Endpoints: `PUT/DELETE/GET /users/{id}/photo` — anyone for themselves; holders of `users:write` for others, but an Admin's picture only by an Admin (403 "You can change only your own picture"). `PUT/DELETE /customers/{id}/photo` require `masters.edit`; GET serves it.
- Server: max 2 MB (413 "The picture is larger than 2 MB"); type sniffed from content bytes (PNG `\x89PNG`, JPEG `\xff\xd8\xff`, WEBP `RIFF….WEBP`, GIF `GIF8`), else 422 "Use a PNG, JPG, WEBP or GIF picture"; old file deleted on replace; served with `Cache-Control: private, max-age=86400` and `nosniff`; 404 "No picture". URL form `/api/v1/{users|customers}/{id}/photo?v={first 8 chars of storage name}` (cache-busting).

---

### 8.18 Legacy and unused pieces (exist in code, not reachable in the UI)

| Item | Status | Rebuild advice |
|---|---|---|
| `/projects/{id}/org` departments/teams endpoints: GET `/org`, POST `/org/departments` `{name}`, PATCH/DELETE `/org/departments/{did}`, POST `/org/departments/order` `{ids}`, POST `/org/departments/{did}/teams`, PATCH `/org/teams/{tid}` `{name?, department_id?}`, DELETE `/org/teams/{tid}`, POST `/org/departments/{did}/teams/order`, GET/PUT `/org/teams/{tid}/tree`, GET/PUT `/org/tree` | Backend only (Admin to change; suggestions "ERP, Finance, PLM, PPC, Customer"; names unique per scope, 409 "There is already one called {name} here"). UI components `ProjectOrgBuilder`, `ProjectTree` are not mounted. | Optional; the canvas replaced them. Keep the API only if old data must be edited. |
| `ProjectCustomerHierarchy`, `TeamDialog` (level-based team editor) | Not mounted | Skip. |
| `/projects/{id}/viewers` (GET, POST `{user_id}` with `projects.share`, DELETE) — view-only sharing | Lives in `project_org.py`; belongs to §5 project access | See §5. |
| `api/setup_approval.py` | Project setup & approval after an Excel import (draft masters/people, owner/team, bulk task assignment) — not part of hierarchy | See §4/§5. |
| Role administration (POST/PATCH `/support/roles`) | API only, no screen | Add a small "Support roles" admin table (name, function, side, level, active) for customer managers. |
| Workload (`/support/workload`) | API only | 8.12. |

---

### 8.19 Known gaps and inconsistencies (decide deliberately in the rebuild)

1. **Departments dialog wipes report priority and notes** of every customer department (the client does not send them; the server overwrites with null). Send them.
2. **Overdue mismatch**: task-level overdue uses revised finish else planned finish; customer/department `overdue_tasks` counts use `due_date` only.
3. **No support escalation job**: the UI says "A support task that runs late moves up this chain, one level at a time." but no backend process escalates support tasks (project task escalation is §7).
4. **Customer tab eligibility text vs rule**: the help text says "designation Customer contact"; the server actually accepts customer **accounts** of that customer (any designation). The Hierarchy master's customer teams do use the designation rule.
5. Customer Hub cards/table rows link to Masters, not to the customer workspace; the workspace is reached from My tasks or by URL.
6. "Removing a department … its tasks stay, under the whole customer" — the server keeps `department_id` on the tasks (they still show the old department name).
7. Raised-by default differs: manual create → `impl`; issue import → `client`; the task dialog pre-selects **Client**.
8. People lists in dialogs come from `/my/adhoc/people` (ACTIVE only), while the server also accepts PENDING (draft) people for slots.

---

### 8.20 Angular notes

- **Feature modules**: `SupportModule` (routes `/customers`, `/customers/:id`), `HierarchyAdminModule` (`/admin/hierarchy`), shared `OrgCanvasModule` (standalone `OrgCanvasComponent` with inputs `base`, `side`, wrapped by `SidedHierarchyComponent`), `PeopleModule` (`PhotoEditComponent`).
- **Services**: `SupportApiService` (roles, customers, workspace, departments, slots, teams, tasks, files, completion, columns, dashboard, workload, imports), `HierarchyApiService` (`/hierarchy/*`), `OrgCanvasApiService(base)` (canvas, versions), `PrefsService` (`/prefs/support.columns`, `/prefs/support.hidden`).
- **State**: use signals or a small store per screen. Customer Hub: `persp`/`disp` signals persisted to localStorage; users view as a `computed` from the customers list. Workspace: `tick`/`dtick` refresh triggers. Canvas: immutable `Doc` signal + an undo/redo `History<Doc>` (150 steps, merge keys), a debounced (1200 ms) save effect with single-flight queueing, `localStorage` backup and recovery banner, and a 409 conflict banner.
- **Canvas rendering**: use a graph library with custom nodes/edges and viewport control (e.g. a React-Flow equivalent such as `ngx-vflow` or a custom SVG/HTML layer) plus `elkjs` for layout; implement the orthogonal router (8.15.7) as a pure TS module so it can be unit-tested.
- **Forms**: reactive forms for SupportTaskDialog, Columns dialog, TeamTreeDialog header, Slot/Team defaults dialogs; validators mirror server limits (title ≤300, issue ID ≤60, hours 0–10000, etc.).
- **Grid**: a virtualised table with sticky header/first column, draggable headers (CDK drag-drop), per-cell inline editors; `FilterTable` as a generic component taking column definitions `{key, head, cell template, text(row)?, right?, sticky?}`.
- **Guards**: route data permission `master:read` for `/customers`; `users:read` for `/admin/hierarchy`; hide editing affordances from `can_edit`/`users.manage`; customer accounts never reach `/customers`.
