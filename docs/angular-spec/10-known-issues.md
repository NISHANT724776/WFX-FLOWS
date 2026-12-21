## 10. Known defects and open decisions for the rebuild

**What this section covers**
- Defects found in the current code while writing this spec. Do **not** copy these into the Angular version.
- Inconsistencies the product owner should settle before or during the rebuild.

Each item says where it is described in detail.

### 10.1 Defects (fix in the rebuild)

| # | Area | Defect | Recommended behaviour | Details |
|---|---|---|---|---|
| 1 | Plan | Bulk "Finish by" always fails with 422, because the edit endpoint refuses planned dates. | Bulk finish-date change goes through the date-revision flow (or a dedicated bulk endpoint). | §6 |
| 2 | Plan | The Table view draws each project column twice. | Render each column once. | §6 |
| 3 | Plan | The milestone draft row and the "Add task…" row get the column span wrong. | Span the full grid width. | §6 |
| 4 | Plan | "Propose revision" is shown to users the server then refuses (403). | Show it only when `may_revise` is true. | §6 |
| 5 | Plan | The create and edit work-item endpoints only check `projects:read`, while the UI requires `projects:write`. | The server requires `projects:write` (plus project edit access). | §6 |
| 6 | Planning / governance | Grace is counted three ways (calendar days, project grace only, working days). | One rule: working days, task → phase → project grace chain. | §5, §6 |
| 7 | Masters | The customer-products dialog calls `PUT /customers/{id}/products`, which does not exist. | Call `POST …/products` (map) and `POST …/products/unmap`. | §4 |
| 8 | Support | Saving the customer Departments dialog wipes `report_priority` and `notes`. | Send and keep all department fields. | §8 |
| 9 | Support | Removing a department warns that its tasks move to "whole customer", but they keep the old department. | Move the tasks, as the warning says. | §8 |
| 10 | Support | Overdue is counted from revised/planned finish for one task, but from `due_date` in customer and department counts. | One rule everywhere. | §8 |
| 11 | Access | Admin-only endpoints check account type `admin`, but the UI shows those screens to every full-access designation (Security › Admin tab, Project chats). | Make the UI and the server use the same rule. | §3 |
| 12 | Access | Activating a Draft person from the Users row menu skips the real-e-mail check that Masters › Drafts enforces. | Enforce the check in both places (server-side). | §3, §4 |
| 13 | Access | `locked_until` is stored, but whether an account is locked is decided from the login history. | One source of truth. | §3 |
| 14 | Chat | A person with view-only project access gets 403 when sending or deleting chat messages. | Decide whether viewers may chat; then make the gate match. | §1 |
| 15 | Reports | The status-report and PowerPoint footers say "green ≤ 10%, amber ≤ 25%", but any late item turns a project amber. | Footer text must state the real rule (§7). | §7 |
| 16 | Reports | The red health label is "Off track" in the UI, "Late" in Excel and "LATE" on one badge. | "Off track" everywhere. | §7, §9 |
| 17 | Search | `GET /search` accepts `project_id` but ignores it. | Filter by project when given. | §1 |
| 18 | Customer Hub | Customer cards and rows link to Masters, not to the customer's workspace. | Link to the customer workspace. | §8 |

### 10.2 Open decisions (ask the product owner)

| # | Question | Context |
|---|---|---|
| 1 | Should the Gantt bar use the configured status colour before the overdue colour? Today it does, so an overdue task can look on time. | §6, §9 |
| 2 | Build a support workload screen? `GET /support/workload` exists but nothing uses it. | §8 |
| 3 | Build a screen for support roles? Today they can only be managed through the API. | §8 |
| 4 | Should late support tasks escalate up the hierarchy, as the UI text says? No backend code does it today. | §8 |
| 5 | "Raised by" default: IMPL (manual create), Client (issue import) and Client (task dialog) disagree. Pick one. | §8 |
| 6 | Canvas Customer tab: any customer account, or only people with the "Customer contact" designation, as the help text says? | §8 |
| 7 | Show the `groups` KPIs from `GET /kpis` anywhere? They are computed but not displayed. | §7 |
| 8 | Add "This month" to the Dashboard tab's report period options? The API already accepts it. | §7 |
| 9 | Drop the unmounted "Views master" API (`api/views.py`) and the legacy org components? Recommended: yes. | §1, §8 |
| 10 | Add a delete-user feature, or keep deactivation only? Today there is no delete-user endpoint. | §3 |
| 11 | `projects.status` model default is `Planned` while the API uses `DRAFT`. Recommended: `DRAFT` everywhere, and migrate old values. | §2, §5 |
| 12 | Build a screen for the **project setup check** (§10.3.1)? The API exists but no screen calls it today. Recommended: yes, as a panel on the project Overview shown while anything is left to decide. | §10.3 |

### 10.3 Endpoints not described in the other sections

These endpoints were found during the final coverage check (256 of 264 endpoint paths already appear above). All paths are under `/api/v1/projects`, and all go through the project access gate (§3, §5).

#### 10.3.1 Project setup check (`backend/app/api/setup_approval.py`) — API only, no screen yet

This is everything an Excel upload left to decide for one project, gathered in one place.

| Method | Path | Permission | Body | Response / errors |
|---|---|---|---|---|
| GET | `/{project_id}/setup` | `projects:read` | — | See the response shape below |
| POST | `/{project_id}/setup/assign` | `projects:write` | `{ phase_id?: uuid, all_milestones: bool = false, responsible_user_id?: uuid, notification_user_ids: uuid[] = [] }` | `{ responsible_set: n, notification_added: n }`. **422** "Choose a Responsible person, Notification users, or both". People must be on the project team and assignable (same checks as task assignment, §6). |
| POST | `/{project_id}/setup/customer-email` | `projects:write` **and** `master:write` (or admin) | `{ email }` | `{ email }`, stored lower-case as the customer's `contact_email`. **403** "Missing permission: master:write". **422** "Enter the customer's real contact e-mail address" when the address is malformed or is a placeholder. |

`GET /setup` response:
```json
{
  "project": {"id", "code", "name"},
  "masters": {"customers": [Draft], "products": [Draft], "locations": [Draft], "departments": [Draft]},
  "people": [{"id", "name", "email", "account_type", "designation", "needs_email": bool, "tasks": n, "suggest": Match|null}],
  "owner": {"id", "name"} | null,
  "team": {"id", "name"} | null,
  "customer": {"id", "name", "email", "email_missing": bool} | null,
  "tasks": {"open": n, "unassigned": n, "groups": [{"phase_id": uuid|null, "name", "open": n, "unassigned": n}]}
}
// Draft = {"id", "code", "name", "suggest": Match|null};  Match = {"id", "code", "name", "score": 0.72–1.0}
```

Rules:
- **Draft masters** are the project's customer, products (on the project or on any live work item), locations (project or site) and departments that still have status `DRAFT`.
- **Draft people** are status `PENDING` users who are on a live work item, are the project manager, or are on the project's team.
- **Placeholder e-mail:** an address is a placeholder (`needs_email` / `email_missing`) when it is empty or contains `@replace-me.example`, `@placeholder.invalid` or `needs-email`.
- **Suggestion** (the "did you mean" match against ACTIVE records):
  1. Normalise both names: lower-case, keep letters and digits, and drop the noise words `pvt, ltd, limited, private, inc, llp, co, the, and`.
  2. Score each pair: an exact match scores 1.0; one name inside the other (both at least 3 characters) scores at least 0.85; anything else scores the sequence-similarity ratio.
  3. Return the best match when its score is at least **0.72**. Draft masters compare name and code; people compare name only.
- **Open task** means kind `task`, not deleted or archived, and status category not `done` or `cancelled`. A task is **unassigned** when it has no responsible user. Tasks are grouped by milestone (phase) in plan order, and tasks without a phase are grouped as "No milestone".
- **Assign:** puts the Responsible person only on open tasks that have none, and **adds** the Notification users to every open task in scope, keeping existing ones and their order. Scope is one milestone, "No milestone" when `phase_id` is null, or all milestones. The new responsible person gets a notification: "{n} task(s) assigned to you in {code}", linking to `/my-tasks`. The change is written to the audit log.
- Approving or mapping the Draft masters and people uses the Drafts endpoints in §4 and §3.

#### 10.3.2 Action items: resolve and reopen (`backend/app/api/workspace.py`)

| Method | Path | Permission | Body | Errors |
|---|---|---|---|---|
| POST | `/{project_id}/records/action-items/{rid}/resolve` | `projects:write` | `{ reason: 3–2000 chars, to?: ≤150 chars }` | **409** "Already resolved" |
| POST | `/{project_id}/records/action-items/{rid}/reopen` | `projects:write` | same | **409** "Only a resolved action can be reopened" |

The action-item record itself is described with the other Delivered record kinds in §5.

#### 10.3.3 UAT: carry into the next cycle (`backend/app/api/uat.py`)

| Method | Path | Permission | Body | Errors |
|---|---|---|---|---|
| POST | `/{project_id}/uat/cycles/{cid}/carry` | `projects:read` + project UAT edit gate | `{ to_name: 1–60 chars, which: "not_passed" \| "all" = "not_passed", start_date?, end_date? }` | **422** "Pick a different cycle to carry into" |

This starts the next cycle. The scenarios that did not pass move to it (or all of them for a regression round, `which: "all"`) and go back to Not run. Their results so far stay in each scenario's run history and in this cycle's snapshot. The UAT screen is described in §5.

#### 10.3.4 Task detail grid: row and view operations (`backend/app/api/task_details.py`)

| Method | Path | Permission | Body | Errors |
|---|---|---|---|---|
| PATCH | `/{project_id}/work-items/{wid}/details/rows/{rid}` | `plan_details.edit` | changed cell values | **404** "Row not found" |
| DELETE | `/{project_id}/work-items/{wid}/details/rows/{rid}` | `plan_details.edit` | — | 204; **404** "Row not found" |
| POST | `/{project_id}/work-items/{wid}/details/rows/reorder` | `plan_details.edit` | `{ ids: uuid[] }`, exactly this grid's rows in the new order | **422** "ids must be exactly the rows of this grid" |
| POST | `/{project_id}/work-items/{wid}/details/apply-view` | `projects:write` | `{ view_id }` | **404** "View not found". Sets the task's grid columns from a detail view. Columns the view does not name stay (hidden), so no values are lost. |

The detail grid itself is described in §6. The "Views master" behind `apply-view` is not mounted today (§1), so this endpoint cannot currently be reached from any screen; see open decision 9.
