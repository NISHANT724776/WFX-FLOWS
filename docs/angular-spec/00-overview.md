## 0. How to use this document, product overview and build order

**What this section covers**
- Who this spec is for and how to read it
- What the product is, who uses it and the ten business requirements it must meet
- Glossary of the words used everywhere in the app and in this spec
- Module map (which section describes which part)
- Recommended build order for the Angular rewrite
- Non-functional requirements and the final acceptance checklist

### 0.1 Who this is for

This file is the complete hand-over for rebuilding **WFX Flow** (also called **WFX PMO**) in **Angular**. It was written from the code as it stood on 21 Dec 2026: FastAPI + SQLAlchemy 2 + Alembic backend, Next.js 16 + React 19 + Tailwind 4 frontend.

Reading rules for the engineer or AI model doing the rebuild:
1. Treat every table of fields, options, colours, permission keys and endpoints as a **requirement**, not as a suggestion. Labels in quotes are the exact text users see.
2. Sections are independent. Read this section and §1 first, then the section for whatever you are building.
3. The backend can be **kept as is** (it is a clean REST API under `/api/v1`) and only the frontend rebuilt in Angular, or rebuilt as well. §1 and §2 give enough detail for both. If the backend is kept, the Angular app must call exactly the endpoints listed in §3–§8.
4. Where a section says "Angular notes", that is a suggestion for structure. The behaviour described around it is the requirement.
5. No secrets are in this file. Environment variable **names** are listed in §1; their values come from the deployment environment.

### 0.2 What the product is

WFX Flow is a **project management and delivery governance platform for ERP implementations** run by WFX (World Fashion Exchange) for fashion and apparel customers (for example Tegra and Shahi). One customer can have several projects. Each project implements one or more WFX **products** at one or more **locations**.

For each project the app holds:
- a **plan**: phases → milestones → tasks → sub-tasks, with owners and Planned / Revised / Actual dates. Original dates are never lost; every change is kept as a revision;
- **trackers**: dev-plan items, specifications/gaps, reports and prints, integrations;
- **pending items**, split into pending with the customer and pending with WFX (internal team or external partner);
- a **UAT** scenario tracker and UAT cycles;
- **delivery** records and deliverables;
- the project **team and hierarchy** (customer side and WFX side), approvals, rules/automation, chat, an activity log, versions (snapshots) and an archive.

Across projects it gives:
- a **Home** page ("what needs you"), portfolio dashboards, KPIs, health (On track / At risk / Off track), a portfolio Gantt and status reports;
- PowerPoint and Excel exports;
- **masters**: customers, products, locations, departments, resources/users, calendars and holidays, statuses, milestone templates and flex fields;
- **Excel import for everything**: Smart Import / Excel Intelligence and master import;
- a **Support module and Customer Hub**: customer-bound support teams, allocation and workload;
- full **access control**: five permission sets, designation-based full access, product-wise rights, project-level sharing, customer (portal) users, MFA, and an audit log.

#### The ten business requirements (the acceptance lens)
1. Project plan, customer-wise and product-wise: milestones, tasks, responsibility, planned/revised/actual dates, location, onsite/online, flex fields.
2. A project tracker like the Tegra and Shahi dev plans.
3. Pending with customer.
4. Pending with WFX.
5. UAT scenario tracker.
6. Reports + prints + integrations tracker.
7. Delay dashboard (plan + trackers + pending + dev).
8. This-week / next-week dashboard.
9. Original and revised dates preserved.
10. Excel import and export for everything.

#### Kinds of users
| User | What they do | Notes |
|---|---|---|
| Administrator | Everything, including users, permission sets, masters and the audit log | Full-access designations behave like admins (§3) |
| PMO / project manager | Creates and runs projects, plans, approvals, reports | Usually edit rights on own projects |
| Team member (WFX consultant/developer) | Works on assigned tasks, logs time, updates status | Sees "My work" |
| Viewer / management | Reads dashboards and reports | View-only project access |
| Customer user | Sees only their customer's projects, in a customer-safe view (portal) | Some tabs are hidden for customers (§5) |
| Support team member | Customer-bound support work and allocation | §8 |

### 0.3 Glossary (use these words exactly)

| Word | Meaning |
|---|---|
| Customer | A company WFX implements for (e.g. Tegra). Master data (§4). |
| Product | A WFX product being implemented (e.g. PLM, ERP modules). Customer ↔ product links define what a customer has bought. |
| Location / site | A customer factory or office where a product goes live. |
| Project | One implementation engagement for a customer. It has a code (e.g. `TEG-001`), name, status, stage, start date and target go-live. |
| Project status | Draft / Active / On hold / Closed (codes `DRAFT`, `ACTIVE`, `ON_HOLD`, `CLOSED`). Always shown as words, never codes. |
| Stage | The lifecycle stage of a project (e.g. Kick-off, Design, Build, UAT, Go-live). Stage history is kept. |
| Phase | Top level of a plan. |
| Milestone | A dated checkpoint inside a phase. Shown as a diamond on Gantt charts. |
| Task / sub-task | A work item with owner, dates, status and % complete. |
| Planned / Revised / Actual dates | The original plan, the latest agreed change, and what really happened. The original is never overwritten. |
| Overdue plan task | An open plan task whose **finish** date has passed. |
| Late plan task | An open plan task whose **start or finish** date has passed (start passed but not started, or finish passed). |
| Late items | Late open items from **all sources**: plan, trackers, specs, integrations, pending. This number drives project health. |
| Open plan tasks | Plan tasks not done/closed. |
| Due soon | Due within the next 14 days. |
| Health | On track (green) / At risk (amber) / Off track (red), computed from late items and other rules (§7). |
| Task state words | Not started / In progress / Done / Overdue / Blocked. |
| Pending item | Something waiting on someone, by party: Customer, WFX, External partner, Internal team. |
| Grace | Allowed slack days before an item counts as delayed (project-level setting, §5/§6). |
| Tracker | A list of trackable items (dev plan, specs/gaps, reports, integrations) with its own statuses. |
| UAT | User acceptance testing: scenarios, cycles, results (passed, failed, blocked, retest…). |
| Flex fields | Admin-defined extra fields on records (§4). |
| Customer Hub | Per-customer workspace (§8). |
| WFX hierarchy / customer hierarchy | Org charts built on the interactive canvas (§8). |
| Permission set | One of five predefined bundles of permission keys (§3). |

Date format everywhere: **"10 Dec 2026"** (day, short month, four-digit year); date-time **"10 Dec 2026, 14:05"** (24-hour). Missing values show **"—"** or **"Not set"**. See §9.

### 0.4 Module map

| § | Area | Main screens |
|---|---|---|
| 1 | Architecture, platform, cross-cutting services, deployment, target Angular architecture | — |
| 2 | Every database table, enum and seed row | — |
| 3 | Sign-in, MFA, password flows, users, permission sets, access rules, audit, customer portal | Login, Forgot/Reset/Change password, Settings › Security, Admin › Users, Admin › Audit, Portal |
| 4 | Masters, mappings, flex fields, calendars, templates, drafts, master import, Excel Intelligence, setup workbook | Masters, Master/[entity], Excel Intelligence |
| 5 | Projects list, create/edit form, project workspace and its tabs (except planning) | Projects, New project, Project page |
| 6 | Plan grid, tasks, Gantt, dependencies, working days, statuses, date-change approvals, rules/automation | Project › Plan and related drawers |
| 7 | Home, dashboards, KPIs, portfolio, status reports, exports, My work, notifications, escalation | Home, Dashboard, Reports, My tasks, Notifications |
| 8 | Support module, Customer Hub, hierarchies (org canvas), people and photos | Customers, Customer hub, Admin › Hierarchy |
| 9 | Design tokens (all colours, light and dark), components, shell, sidebar, theming, formatting, accessibility | Every screen |

### 0.5 Recommended build order for the Angular rewrite

Build in this order. Each step should be usable and tested before the next.

1. **Foundation (§1, §9):** Angular workspace, environment config, `ApiService` + HTTP interceptors (credentials, error mapping, offline detection), design tokens as CSS variables (light + dark), the base component library (button, badge, inputs, date picker showing "10 Dec 2026", select, combobox, dialog, drawer, tabs, table, toast, empty/loading states), the app shell (sidebar from the nav config, top bar, theme menu, notifications bell, search, 404, "server unreachable" screen).
2. **Auth and access (§3):** login, remember device, MFA, password flows, `AuthService`, route guards driven by the route→permission map, permission-aware directives (`*ifCan="'projects:write'"`), Admin › Users, permission sets, audit log.
3. **Masters (§4):** the generic master screen driven by the master config, then the special masters (products, locations, calendars, templates, drafts, flex fields), mappings and delete-when-in-use rules.
4. **Projects (§5):** list (cards + table, filters, status/health badges, dates), create/edit form, project page header and tab strip, Overview tab, More menu (archive, team, import, versions, delete).
5. **Planning (§6):** plan grid with inline editing, task drawer, bulk bar, Gantt, dependencies, working-day calendar, date-change approvals, rules tab.
6. **Trackers and delivery (§5):** pending, UAT, delivery, reports & integrations, trackers, RACI, chat, log, effort, archive.
7. **Dashboards and reports (§7):** Home with "Needs you", KPI board, portfolio KPIs/Gantt/effort, project dashboards and drill-downs, status reports, PPTX/XLSX exports (server-side), My work, timesheet, notifications, escalations.
8. **Imports (§4):** Excel Intelligence wizard (upload → mapping → validation → import), master import, one-file setup workbook.
9. **Support, Customer Hub and hierarchies (§8).**
10. **Hardening:** accessibility pass, responsive and phone layout, print styles, end-to-end tests that repeat the flows in §3–§8.

### 0.6 Non-functional requirements

- **Security:** every API call is permission-checked on the server. A project the user cannot see returns **404**, not 403, so its existence is not revealed. Every write is audited. No secrets in the frontend.
- **Data safety:** soft delete and archive by default. Permanent delete only where §5 says so, behind a typed confirmation. Original dates are never overwritten.
- **Consistency:** one date format, one status colour map, one set of health/state words (§9).
- **Accessibility:** keyboard reachable, visible focus ring, labelled controls, `aria` roles for tabs, radio groups, menus and dialogs. Colour is never the only signal: always add a label or icon.
- **Responsive:** usable on a phone (≥ 360 px). Tables scroll horizontally, tab strips scroll, and the sidebar collapses.
- **Performance:** lists paginate or virtualise. Dashboards load in parallel and show skeletons. Sign-in check times out after 20 s and then shows the "server unreachable" screen.
- **Dark mode:** a separate, designed set of tokens (§9), not an automatic inversion.
- **Locale:** British English, en-GB dates, 24-hour time. Calendar dates (YYYY-MM-DD) are handled as UTC so they never shift by a day.

### 0.7 Final acceptance checklist

- [ ] Every route in §1 exists and is guarded by the permission listed in §3.
- [ ] Every master in §4 has its list, form, validation, mapping and in-use delete rule.
- [ ] Every project tab in §5/§6 exists with the same fields, columns and actions.
- [ ] Late / Overdue / Late items numbers match the backend definitions in §6/§7 for the same data.
- [ ] Health words and colours match §7/§9 on every screen.
- [ ] All dates read "10 Dec 2026"; all date inputs display that format.
- [ ] PPTX and XLSX exports open and contain the slides/sheets listed in §7.
- [ ] Excel imports accept the templates in §4 and report errors row by row.
- [ ] Light and dark themes both pass WCAG AA contrast.
- [ ] Customer (portal) users never see internal-only tabs or other customers' data.
