# WFX Flow — complete specification for the Angular rebuild

Written from the code on 21 Dec 2026. One file: sections 0–9 describe the application, section 10 lists defects not to copy, open decisions and the last endpoints. Start with §0.

## Contents

- [0. How to use this document, product overview and build order](#0-how-to-use-this-document-product-overview-and-build-order)
  - [0.1 Who this is for](#01-who-this-is-for)
  - [0.2 What the product is](#02-what-the-product-is)
  - [0.3 Glossary (use these words exactly)](#03-glossary-use-these-words-exactly)
  - [0.4 Module map](#04-module-map)
  - [0.5 Recommended build order for the Angular rewrite](#05-recommended-build-order-for-the-angular-rewrite)
  - [0.6 Non-functional requirements](#06-non-functional-requirements)
  - [0.7 Final acceptance checklist](#07-final-acceptance-checklist)
- [1. Architecture, platform & cross-cutting services](#1-architecture-platform--cross-cutting-services)
  - [1.1 Overall architecture](#11-overall-architecture)
  - [1.2 The HTTP contract (implement exactly)](#12-the-http-contract-implement-exactly)
  - [1.3 Backend start-up and configuration](#13-backend-start-up-and-configuration)
  - [1.4 Router map (`api/router.py`)](#14-router-map-apirouterpy)
  - [1.5 Database layer (`db/`)](#15-database-layer-db)
  - [1.6 Cross-cutting backend services (`core/`)](#16-cross-cutting-backend-services-core)
  - [1.7 Platform APIs (endpoint by endpoint)](#17-platform-apis-endpoint-by-endpoint)
  - [1.8 Running, deploying and migrating](#18-running-deploying-and-migrating)
  - [1.9 Tests](#19-tests)
  - [1.10 Current frontend routes (Next.js `frontend/src/app`)](#110-current-frontend-routes-nextjs-frontendsrcapp)
  - [1.11 Recommended Angular target architecture](#111-recommended-angular-target-architecture)
- [2. Data model (every table) & seed data](#2-data-model-every-table--seed-data)
  - [2.1 Database targets and global conventions](#21-database-targets-and-global-conventions)
  - [2.2 Authentication, users and access (module `auth`)](#22-authentication-users-and-access-module-auth)
  - [2.3 Master data (module `master`, `calendar`, parts of `governance`)](#23-master-data-module-master-calendar-parts-of-governance)
  - [2.4 Projects and planning (modules `master`, `canonical`, `governance`, `workspace`)](#24-projects-and-planning-modules-master-canonical-governance-workspace)
  - [2.5 Project records ("canonical" trackers) and workspace (modules `canonical`, `workspace`)](#25-project-records-canonical-trackers-and-workspace-modules-canonical-workspace)
  - [2.6 Imports, hierarchy, notifications, audit, organisation canvas, support](#26-imports-hierarchy-notifications-audit-organisation-canvas-support)
  - [2.7 Entity-relationship overview](#27-entity-relationship-overview)
  - [2.8 Enumerations and code sets (single catalogue)](#28-enumerations-and-code-sets-single-catalogue)
  - [2.9 Seed data](#29-seed-data)
  - [2.10 Migration history (Alembic, `backend/alembic/versions`)](#210-migration-history-alembic-backendalembicversions)
  - [2.11 Not determinable from the models alone](#211-not-determinable-from-the-models-alone)
- [3. Authentication, users, roles & access control](#3-authentication-users-roles--access-control)
  - [3.1 Glossary and core concepts](#31-glossary-and-core-concepts)
  - [3.2 Data model summary (details in §2)](#32-data-model-summary-details-in-2)
  - [3.3 Configuration (environment variable names; values never in the spec)](#33-configuration-environment-variable-names-values-never-in-the-spec)
  - [3.4 Session, token and cookie architecture](#34-session-token-and-cookie-architecture)
  - [3.5 Sign-in flow (backend)](#35-sign-in-flow-backend)
  - [3.6 Logout, sessions, keep-alive](#36-logout-sessions-keep-alive)
  - [3.7 Passwords](#37-passwords)
  - [3.8 Multi-factor authentication (TOTP)](#38-multi-factor-authentication-totp)
  - [3.9 Users, account types, designations and permission sets](#39-users-account-types-designations-and-permission-sets)
  - [3.10 Effective access engine](#310-effective-access-engine)
  - [3.11 User administration rules (`api/users.py`)](#311-user-administration-rules-apiuserspy)
  - [3.12 Personal access API (`/access`, `api/access.py` + `api/access_users.py`)](#312-personal-access-api-access-apiaccesspy--apiaccessuserspy)
  - [3.13 Auth API endpoints (`/api/v1/auth`)](#313-auth-api-endpoints-apiv1auth)
  - [3.14 Users, audit and chat endpoints](#314-users-audit-and-chat-endpoints)
  - [3.15 Frontend: auth state, API client and guards](#315-frontend-auth-state-api-client-and-guards)
  - [3.16 Sign-in screens (shared layout `AuthShell`)](#316-sign-in-screens-shared-layout-authshell)
  - [3.17 Settings › Security (`/settings/security`)](#317-settings--security-settingssecurity)
  - [3.18 Administration › Users (`/admin/users`)](#318-administration--users-adminusers)
  - [3.19 Share for viewing dialog (project header, §5)](#319-share-for-viewing-dialog-project-header-5)
  - [3.20 Audit log (`/admin/audit`, `audit:read`)](#320-audit-log-adminaudit-auditread)
  - [3.21 Project chats (`/admin/chats`, account type admin)](#321-project-chats-adminchats-account-type-admin)
  - [3.22 Customer portal (`/portal`)](#322-customer-portal-portal)
  - [3.23 Shared "manage" components (`components/manage`) and their permission rules](#323-shared-manage-components-componentsmanage-and-their-permission-rules)
  - [3.24 Angular implementation checklist for this section](#324-angular-implementation-checklist-for-this-section)
  - [3.25 Known quirks to keep or fix deliberately](#325-known-quirks-to-keep-or-fix-deliberately)
- [4. Masters, mappings, imports & Excel intelligence](#4-masters-mappings-imports--excel-intelligence)
  - [4.1 Conventions shared by all masters](#41-conventions-shared-by-all-masters)
  - [4.2 Countries (read-only reference list)](#42-countries-read-only-reference-list)
  - [4.3 Customers](#43-customers)
  - [4.4 Products (item master: colours, sizes, variants)](#44-products-item-master-colours-sizes-variants)
  - [4.5 Locations](#45-locations)
  - [4.6 Departments](#46-departments)
  - [4.7 Status words (`status-configs`)](#47-status-words-status-configs)
  - [4.8 Calendars & holidays](#48-calendars--holidays)
  - [4.9 Drafts (records waiting for approval)](#49-drafts-records-waiting-for-approval)
  - [4.10 Milestone templates](#410-milestone-templates)
  - [4.11 Flex fields (custom fields)](#411-flex-fields-custom-fields)
  - [4.12 Generic master screen `/master/[entity]`](#412-generic-master-screen-masterentity)
  - [4.13 Master import & export (`/master-import`)](#413-master-import--export-master-import)
  - [4.14 One-file setup workbook (`/setup-workbook`)](#414-one-file-setup-workbook-setup-workbook)
  - [4.15 Excel Intelligence pipeline (`/imports`)](#415-excel-intelligence-pipeline-imports)
  - [4.16 Teggra plan template v1 (strict plan format)](#416-teggra-plan-template-v1-strict-plan-format)
  - [4.17 Support imports (`/support/import/*`, internal users only)](#417-support-imports-supportimport-internal-users-only)
  - [4.18 Angular implementation checklist for this section](#418-angular-implementation-checklist-for-this-section)
- [5. Projects: list, create/edit, project workspace tabs](#5-projects-list-createedit-project-workspace-tabs)
  - [5.1 Project entity, statuses and derived values](#51-project-entity-statuses-and-derived-values)
  - [5.2 Project list (`/projects`)](#52-project-list-projects)
  - [5.3 Create / edit project form](#53-create--edit-project-form)
  - [5.4 Copy, versions, delete, workbook import](#54-copy-versions-delete-workbook-import)
  - [5.5 Access gate for project URLs](#55-access-gate-for-project-urls)
  - [5.6 Project page shell (`/projects/{id}`)](#56-project-page-shell-projectsid)
  - [5.7 Overview tab (Summary + Dashboard)](#57-overview-tab-summary--dashboard)
  - [5.8 Plan tab (wrapper)](#58-plan-tab-wrapper)
  - [5.9 Delivered tab (Delivery records)](#59-delivered-tab-delivery-records)
  - [5.10 Pending tab](#510-pending-tab)
  - [5.11 UAT tab](#511-uat-tab)
  - [5.12 Reports tab (Reports & integrations)](#512-reports-tab-reports--integrations)
  - [5.13 Files, Chat, Archive tabs](#513-files-chat-archive-tabs)
  - [5.14 Governance pieces](#514-governance-pieces)
  - [5.15 Effort (man-days)](#515-effort-man-days)
  - [5.16 Project team, viewers and org (data side)](#516-project-team-viewers-and-org-data-side)
  - [5.17 Endpoint catalogue (this section)](#517-endpoint-catalogue-this-section)
- [6. Planning engine: plan grid, tasks, Gantt, dependencies, calendars, statuses, approvals, rules](#6-planning-engine-plan-grid-tasks-gantt-dependencies-calendars-statuses-approvals-rules)
  - [6.1 Vocabulary and hierarchy](#61-vocabulary-and-hierarchy)
  - [6.2 Work item fields (API shape)](#62-work-item-fields-api-shape)
  - [6.3 Statuses and categories](#63-statuses-and-categories)
  - [6.4 Delay maths (the single definition)](#64-delay-maths-the-single-definition)
  - [6.5 Who can do what](#65-who-can-do-what)
  - [6.6 Status ⇔ actual-date synchronisation, completion gate and roll-up](#66-status--actual-date-synchronisation-completion-gate-and-roll-up)
  - [6.7 Date revisions (date-change requests) and approvals](#67-date-revisions-date-change-requests-and-approvals)
  - [6.8 Dependencies](#68-dependencies)
  - [6.9 Working calendars in scheduling](#69-working-calendars-in-scheduling)
  - [6.10 Assignment (Responsible, Notification users, Owner/Helpers)](#610-assignment-responsible-notification-users-ownerhelpers)
  - [6.11 Task detail grid ("Details")](#611-task-detail-grid-details)
  - [6.12 Effort (task level)](#612-effort-task-level)
  - [6.13 Plan columns (project-level) and per-user column preferences](#613-plan-columns-project-level-and-per-user-column-preferences)
  - [6.14 Task approvals (ask a person to approve a task)](#614-task-approvals-ask-a-person-to-approve-a-task)
  - [6.15 Automation rules](#615-automation-rules)
  - [6.16 Escalation and delay notices (task-level rules only; delivery see §7)](#616-escalation-and-delay-notices-task-level-rules-only-delivery-see-7)
  - [6.17 Milestone templates (applying to a project)](#617-milestone-templates-applying-to-a-project)
  - [6.18 Endpoint reference — tasks and phases](#618-endpoint-reference--tasks-and-phases)
  - [6.19 Plan tab — screen behaviour](#619-plan-tab--screen-behaviour)
  - [6.20 Known inconsistencies to resolve deliberately in the rebuild](#620-known-inconsistencies-to-resolve-deliberately-in-the-rebuild)
- [7. Home, dashboards, KPIs, reports, exports, My work, notifications, escalation](#7-home-dashboards-kpis-reports-exports-my-work-notifications-escalation)
  - [7.1 Landing pages](#71-landing-pages)
  - [7.2 Health, radar and project insight (`modules/dashboards/insight.py`)](#72-health-radar-and-project-insight-modulesdashboardsinsightpy)
  - [7.3 Metric formulas (`modules/dashboards/metrics.py`, `trackers.py`)](#73-metric-formulas-modulesdashboardsmetricspy-trackerspy)
  - [7.4 Endpoints](#74-endpoints)
  - [7.5 Home dashboard (portfolio) — `HomeDashboard`](#75-home-dashboard-portfolio--homedashboard)
  - [7.6 Project Dashboard tab (`components/dash/*`)](#76-project-dashboard-tab-componentsdash)
  - [7.7 Report catalogue and renderers](#77-report-catalogue-and-renderers)
  - [7.8 Reports centre and status report](#78-reports-centre-and-status-report)
  - [7.9 Management KPIs and weekly logs (`core/kpis.py`, `api/kpis.py`)](#79-management-kpis-and-weekly-logs-corekpispy-apikpispy)
  - [7.10 My work (`/my-tasks`, `components/mywork/*`)](#710-my-work-my-tasks-componentsmywork)
  - [7.11 Notifications](#711-notifications)
  - [7.12 Escalation, notices, weekly mails and scheduler (`core/escalation.py`)](#712-escalation-notices-weekly-mails-and-scheduler-coreescalationpy)
  - [7.13 Data models owned here (base conventions in §2)](#713-data-models-owned-here-base-conventions-in-2)
  - [7.14 Discrepancies and open points](#714-discrepancies-and-open-points)
- [8. Support module, Customer Hub, hierarchies & people](#8-support-module-customer-hub-hierarchies--people)
  - [8.1 Concepts and design decisions](#81-concepts-and-design-decisions)
  - [8.2 Data model (summary; see §2 for full DDL)](#82-data-model-summary-see-2-for-full-ddl)
  - [8.3 Enumerations and labels (exact UI text)](#83-enumerations-and-labels-exact-ui-text)
  - [8.4 Permissions and visibility](#84-permissions-and-visibility)
  - [8.5 Core algorithms](#85-core-algorithms)
  - [8.6 Support API (`/api/v1/support`)](#86-support-api-apiv1support)
  - [8.7 Imports as they appear in support (file formats: §4)](#87-imports-as-they-appear-in-support-file-formats-4)
  - [8.8 Screen: Customer Hub (`/customers`)](#88-screen-customer-hub-customers)
  - [8.9 Screen: Customer workspace (`/customers/:id`) — support tasks view](#89-screen-customer-workspace-customersid--support-tasks-view)
  - [8.10 Customer workspace — Hierarchy (allocation) view](#810-customer-workspace--hierarchy-allocation-view)
  - [8.11 My tasks › Support tasks tab](#811-my-tasks--support-tasks-tab)
  - [8.12 Workload API (no screen yet)](#812-workload-api-no-screen-yet)
  - [8.13 Administration › Hierarchy (`/admin/hierarchy`) — the team master](#813-administration--hierarchy-adminhierarchy--the-team-master)
  - [8.14 Project canvas usage (where the canvas appears)](#814-project-canvas-usage-where-the-canvas-appears)
  - [8.15 The interactive hierarchy canvas (`OrgCanvas`)](#815-the-interactive-hierarchy-canvas-orgcanvas)
  - [8.16 Customer master: Hierarchy tab and support fields](#816-customer-master-hierarchy-tab-and-support-fields)
  - [8.17 People and customer photos (`PhotoEdit`)](#817-people-and-customer-photos-photoedit)
  - [8.18 Legacy and unused pieces (exist in code, not reachable in the UI)](#818-legacy-and-unused-pieces-exist-in-code-not-reachable-in-the-ui)
  - [8.19 Known gaps and inconsistencies (decide deliberately in the rebuild)](#819-known-gaps-and-inconsistencies-decide-deliberately-in-the-rebuild)
  - [8.20 Angular notes](#820-angular-notes)
- [9. Design system, app shell, navigation, theming, formatting](#9-design-system-app-shell-navigation-theming-formatting)
  - [9.1 Current stack and file map (for orientation only)](#91-current-stack-and-file-map-for-orientation-only)
  - [9.2 Root document, fonts and base sizing](#92-root-document-fonts-and-base-sizing)
  - [9.3 Design tokens (`styles/tokens.css`)](#93-design-tokens-stylestokenscss)
  - [9.4 Global CSS (`app/globals.css`)](#94-global-css-appglobalscss)
  - [9.5 Theming (`lib/theme.tsx`, `components/shell/ThemeToggle.tsx`)](#95-theming-libthemetsx-componentsshellthemetoggletsx)
  - [9.6 Motion system](#96-motion-system)
  - [9.7 Formatting conventions](#97-formatting-conventions)
  - [9.8 Validation helpers (`lib/validation.ts`)](#98-validation-helpers-libvalidationts)
  - [9.9 UI primitives](#99-ui-primitives)
  - [9.10 App-wide services](#910-app-wide-services)
  - [9.11 Icons and illustrations](#911-icons-and-illustrations)
  - [9.12 App shell](#912-app-shell)
  - [9.13 Developer and help pages](#913-developer-and-help-pages)
  - [9.14 Accessibility conventions](#914-accessibility-conventions)
  - [9.15 Responsive behaviour](#915-responsive-behaviour)
  - [9.16 Angular mapping](#916-angular-mapping)
  - [9.17 Known inconsistencies to resolve deliberately in the rebuild](#917-known-inconsistencies-to-resolve-deliberately-in-the-rebuild)
- [10. Known defects and open decisions for the rebuild](#10-known-defects-and-open-decisions-for-the-rebuild)
  - [10.1 Defects (fix in the rebuild)](#101-defects-fix-in-the-rebuild)
  - [10.2 Open decisions (ask the product owner)](#102-open-decisions-ask-the-product-owner)
  - [10.3 Endpoints not described in the other sections](#103-endpoints-not-described-in-the-other-sections)

---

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

---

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

---

## 2. Data model (every table) & seed data

**What this section covers**

- Database targets (SQLite for development, PostgreSQL for production) and the shared column conventions (ids, timestamps, archive/trash, import provenance, optimistic versions).
- Every table of the application (≈100 tables), grouped by domain: purpose, every column (type, nullability, default, unique, foreign key + `ondelete`), indexes and unique constraints, relationships, soft-delete/archive columns, and the allowed values of every coded column.
- An entity-relationship overview (Mermaid `erDiagram` plus a textual map).
- A catalogue of every enumeration / status code set found in models, schemas and constants.
- All seed data: countries, default calendar, hierarchy ladder, escalation steps, departments, milestone template, permissions & permission sets, status dictionary, support roles, demo data.
- The migration history (Alembic 0001 → 0063), one line per migration.

> The backend uses SQLAlchemy 2 declarative models (`backend/app/models/*.py`). In the Angular rebuild the server is not necessarily rewritten, but whatever backend is used must reproduce this schema exactly (names, lengths, defaults, constraints) so existing data and API contracts keep working. API behaviour is in §3–§8; permissions semantics in §3; Excel import logic in §4; planning maths in §6.

---

### 2.1 Database targets and global conventions

#### 2.1.1 Engines

| Environment | Engine | Notes |
|---|---|---|
| Development | SQLite file `./dev.db` (default `DATABASE_URL = sqlite:///./dev.db`) | `PRAGMA foreign_keys=ON` is executed on every connection (SQLite ignores FKs otherwise). `check_same_thread=False`. Alembic migrations use batch mode (`batch_alter_table`) so that column changes work on SQLite. |
| Production | PostgreSQL via the psycopg 3 driver (`postgresql+psycopg://…`) | Any `postgres://` or `postgresql://` URL from a host (Neon, Render, Supabase) is rewritten to `postgresql+psycopg://`. Every connection is opened with `-c timezone=UTC`. Pool: `pool_size=10`, `max_overflow=20`, `pool_recycle=1800`, `pool_pre_ping=True`. Migration 0034 installs the `pg_trgm` extension and GIN trigram indexes for "contains" search. |

Env variable names that matter for data: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (bootstrap admin), `DEMO_PASSWORD`, `DEMO_MFA_SECRET` (dev only), `ENVIRONMENT` (`production` blocks demo accounts). Values are never stored in this spec.

All stored times are **UTC**, `timestamp with time zone`. Dates (no time) are plain `DATE`.

#### 2.1.2 Constraint naming convention (must be kept so migrations line up)

| Kind | Pattern |
|---|---|
| index | `ix_%(column_0_label)s` |
| unique | `uq_%(table_name)s_%(column_0_name)s` |
| check | `ck_%(table_name)s_%(constraint_name)s` |
| foreign key | `fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s` |
| primary key | `pk_%(table_name)s` |

#### 2.1.3 Mixins (column groups reused by many tables)

Tables below are tagged with the mixins they use; the mixin columns are **not** repeated in each table.

| Tag | Mixin | Columns |
|---|---|---|
| **[ID]** | IdMixin | `id` UUID, primary key, default `uuid4()` generated by the app. |
| **[TS]** | TimestampMixin | `created_at` timestamptz, default now (UTC); `updated_at` timestamptz, default now, **set to now on every update**. |
| **[LC]** | LifecycleMixin (archive + trash) | `archived_at` timestamptz NULL; `archived_by` UUID NULL (user id, no FK); `deleted_at` timestamptz NULL; `deleted_by` UUID NULL. Nothing is physically removed until an explicit *purge*. |
| **[IM]** | ImportedMixin (Excel provenance) | `match_key` varchar(300) NOT NULL default `''` — business key used to recognise the same record on re-import (never the external ID alone); `raw_values` JSON NULL — original text of cells that could not be parsed; `import_batch_id` UUID NULL → `import_batches.id` **ON DELETE SET NULL**, indexed. |

**Global lifecycle filter (important behaviour).** Every SELECT through the ORM automatically adds `archived_at IS NULL AND deleted_at IS NULL` for every table that has [LC]. A statement/session can switch mode: `active` (default), `archived` (`archived_at IS NOT NULL AND deleted_at IS NULL`), `deleted` (`deleted_at IS NOT NULL`), `all` (no filter — used by imports). The Angular app's API must therefore expose "Archived" and "Trash" views separately; normal lists never show archived/trashed rows. Lifecycle actions available on [LC] records: `archive`, `restore`, `delete` (to trash), `purge` (physical delete), `duplicate` (see §5).

Tables with [LC]: `work_items`, `approval_gates`, `gap_specifications`, `dependency_items`, `delivery_items`, `brd_requirements`, `helpdesk_items`, `discussion_items`, `scope_decisions`, `action_items`, `coverage_activities`, `week_plan_items`, `uat_scenarios`, `uat_defects`, `integration_items`, `report_items`.

Other soft-delete styles:
- Masters (`customers`, `products`, `locations`, `departments`, `calendars`) use `status` = `ACTIVE`/`INACTIVE` (departments also `DRAFT`) with `is_active` kept in step; INACTIVE = soft-deleted.
- `users.status` (`ACTIVE | SUSPENDED | DEACTIVATED | PENDING`), `is_active` kept in step.
- `chat_messages.deleted_at/deleted_by` (text kept for admins).
- `support_roles.is_active`, `product_variants.active`.

**Optimistic concurrency columns** (`version` int default 1; client must send the version it loaded, a stale one gets HTTP 409): `customers`, `products`, `locations`, `calendars`, `projects`, `dashboard_layouts`; `users.access_version`; canvas `revision` on `project_org_canvas` / `customer_org_canvas`.

**Type legend used in the tables:** `uuid`, `str(n)` = varchar(n), `text`, `int`, `float`, `bool`, `date`, `ts` = timestamptz, `json` (JSON on SQLite, JSON on PostgreSQL). "Null" column: **N** = NOT NULL, **Y** = nullable. "FK" notation: `→ table.col (CASCADE|SET NULL|—)` where "—" means no ondelete clause (restrict by default).

---

### 2.2 Authentication, users and access (module `auth`)

#### 2.2.1 `permissions` [ID]
Catalogue of permission codes (both legacy `module:action` codes and matrix cells `module.action`). Seeded, see §2.8.4.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(80) | N | | **unique**. e.g. `projects:write`, `plan.edit` |
| description | str(255) | Y | | human label, e.g. "Plan and dates: Edit" |

#### 2.2.2 `roles` [ID] — "permission sets"
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(50) | N | | **unique**. e.g. `super_admin`, `project_manager` |
| name | str(100) | N | | display name (e.g. "Full access", "Manager") |
| description | str(255) | Y | | |
| is_global_scope | bool | N | false | global sets see every project; others only granted projects |
| is_system | bool | N | false (server `0`) | built-in sets cannot be deleted; name/scope are fixed, permissions editable |

Relationship: `permissions` many-to-many via `role_permissions` (loaded eagerly).

#### 2.2.3 `role_permissions` (association)
| Column | Type | Null | Notes |
|---|---|---|---|
| role_id | uuid | N | **PK**, → roles.id (CASCADE) |
| permission_id | uuid | N | **PK**, → permissions.id (CASCADE) |

#### 2.2.4 `users` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| email | str(255) | N | | **unique**, indexed; plus functional unique index `uq_users_email_lower` on `lower(email)` (case-insensitive uniqueness). Stored lower-case. |
| full_name | str(150) | N | | |
| password_hash | str(255) | N | | bcrypt/argon hash (see §3); never returned by API |
| is_active | bool | N | true | legacy flag, **kept in sync with `status`**: `status=ACTIVE` ⇔ `is_active=true`; setting `is_active=false` sets status `DEACTIVATED`; setting it true sets `ACTIVE` |
| role_id | uuid | N | | → roles.id (—). The user's permission set |
| account_type | str(12) | N | `internal` | `admin` \| `internal` \| `customer` \| `partner` |
| designation | str(60) | Y | | free text but normally from the DESIGNATIONS list (§2.7.2). Drives full access and default set |
| product_groups | json (list of str) | Y | | product categories (ERP, PLM, PPC…) whose work the person may change; empty/null = every product |
| photo | str(80) | Y | | storage name of profile picture. API exposes `photo_url = /api/v1/users/{id}/photo?v={first 8 chars of photo}` |
| whatsapp_number | str(32) | Y | | international format `+` and digits |
| customer_id | uuid | Y | | → customers.id (—), indexed. **Required when account_type = customer** |
| is_customer_admin | bool | N | false | |
| status | str(12) | N | `ACTIVE` | `ACTIVE` \| `SUSPENDED` \| `DEACTIVATED` \| `PENDING` (validated; any other value is an error). Only ACTIVE may sign in |
| last_login_at | ts | Y | | |
| failed_login_count | int | N | 0 | |
| last_failed_at | ts | Y | | |
| locked_until | ts | Y | | lock after N failures (see §3) |
| password_changed_at | ts | Y | | |
| must_change_password | bool | N | false | |
| mfa_enabled | bool | N | false | |
| mfa_secret | text | Y | | TOTP secret, **encrypted at rest** |
| email_verified_at | ts | Y | | |
| access_version | int | N | 1 | bumped on every access change; stale editor → 409 |

Relationships: `role` (many-to-one, joined), `access_rules` (one-to-many, cascade delete-orphan, ordered by created_at).
Derived (not stored, compute in API): `is_admin` = account_type `admin` OR (account_type `internal` AND designation in FULL_ACCESS_DESIGNATIONS) OR member of a hierarchy team whose `kind = 'product'`; `is_global` = is_admin OR (internal AND (role.is_global_scope OR in product team)); customers are never global. `in_product_team` = exists `hierarchy_team_members` row for the user in a `hierarchy_teams` row with `kind='product'` (not for customers).

#### 2.2.5 `user_project_access`
Grant: the user may open this project.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | **PK**, → users.id (CASCADE) |
| project_id | uuid | N | | **PK**, → projects.id (CASCADE) |
| access_level | str(10) | N | `full` | `full` \| `view` (read-only on this project) |

#### 2.2.6 `user_customer_access`
Customer-level grant: every project of the customer (current and future).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | **PK**, → users.id (CASCADE) |
| customer_id | uuid | N | | **PK**, → customers.id (CASCADE) |
| access_level | str(10) | N | `full` | `full` \| `view` |

#### 2.2.7 `access_rules` [ID]
One per-person override on top of the permission set. Explicit deny beats everything; otherwise the most specific scope wins (§3).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| scope_type | str(10) | N | `global` | `global` \| `customer` \| `project` |
| scope_id | uuid | Y | | customer or project id (no FK) |
| kind | str(10) | N | | `module` \| `action` \| `field` \| `record` \| `approval` \| `assign` |
| key | str(120) | N | | module code, `module.action`, `entity.field`, or `entity:record-id` |
| effect | str(6) | N | | `allow` \| `deny` |
| value | str(20) | N | `''` | for `field`: `hidden`\|`read`\|`edit`; for `record`: `view`\|`edit`\|`delete` |
| reason | str(300) | Y | | |
| created_by | uuid | Y | | user id (no FK) |
| created_at | ts | N | server now() | |

#### 2.2.8 `auth_sessions` [ID]
One sign-in on one device; its id travels in the access token as `sid`.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| created_at | ts | N | now | |
| last_seen_at | ts | N | now | |
| expires_at | ts | N | | absolute timeout |
| idle_minutes | int | N | 30 | |
| remember | bool | N | false | "remember me" |
| device, browser, os | str(100) each | Y | | parsed from user agent |
| ip | str(64) | Y | | |
| user_agent | str(300) | Y | | |
| revoked_at | ts | Y | | |
| revoked_reason | str(30) | Y | | `logout` \| `logout_all` \| `reuse` \| `idle` \| `expired` \| `suspended` \| `password` \| `admin` |

#### 2.2.9 `refresh_tokens` [ID]
Opaque single-use refresh tokens; only a SHA-256 hash stored. Re-use of a used token revokes the whole session.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| session_id | uuid | N | | → auth_sessions.id (CASCADE), indexed |
| token_hash | str(64) | N | | **unique**, indexed |
| created_at | ts | N | now | |
| used_at | ts | Y | | |

#### 2.2.10 `login_history` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | Y | | → users.id (SET NULL), indexed |
| email_attempted | str(255) | N | | indexed |
| success | bool | N | | |
| failure_reason | str(40) | Y | | `bad_credentials` \| `locked` \| `mfa_failed` \| the user's status lower-cased (`suspended`, `deactivated`, `pending`) |
| ip | str(64) | Y | | indexed |
| user_agent | str(300) | Y | | |
| device | str(100) | Y | | |
| at | ts | N | now | indexed |
| new_device | bool | N | false | |
| flag | str(60) | Y | | `new_device` \| `locked` \| `many_failures` … |

#### 2.2.11 `password_reset_tokens` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| token_hash | str(64) | N | | **unique**, indexed |
| created_at | ts | N | now | |
| expires_at | ts | N | | |
| used_at | ts | Y | | |
| created_by | uuid | Y | | set when an Admin generated the link |

#### 2.2.12 `mfa_backup_codes` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| user_id | uuid | N | → users.id (CASCADE), indexed |
| code_hash | str(64) | N | |
| used_at | ts | Y | |

#### 2.2.13 `app_settings`
Key/value store for system flags (also one-time seed markers, §2.8.9).
| Column | Type | Null | Notes |
|---|---|---|---|
| key | str(60) | N | **PK** |
| value | str(255) | N | |

#### 2.2.14 `calendar_feeds` [ID][TS]
Private iCal link showing a person's dated tasks in Outlook / Google Calendar (resettable).
| Column | Type | Null | Notes |
|---|---|---|---|
| user_id | uuid | N | → users.id (CASCADE), **unique** (one per user) |
| token | str(80) | N | **unique**, indexed |

#### 2.2.15 `user_prefs` [ID][TS]
Per-login screen settings (e.g. plan column order), stored under a key.
| Column | Type | Null | Notes |
|---|---|---|---|
| user_id | uuid | N | → users.id (CASCADE), indexed |
| key | str(120) | N | |
| value | json (object or list) | Y | |

Unique: (`user_id`, `key`).

---

### 2.3 Master data (module `master`, `calendar`, parts of `governance`)

#### 2.3.1 `countries` [ID]
ISO 3166-1 list (≈250 rows), seeded.
| Column | Type | Null | Notes |
|---|---|---|---|
| code | str(2) | N | **unique** alpha-2 (e.g. `IN`) |
| name | str(100) | N | indexed, English short name |

#### 2.3.2 `customers` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(50) | N | | **unique**. New ones auto-numbered `CUS-0001`, `CUS-0002`… (older free codes like `ACME` kept). Pattern `^[A-Za-z0-9_.\-]+$` |
| name | str(200) | N | | |
| country | str(100) | Y | | legacy text, kept in step with `country_id` |
| contact_name | str(150) | Y | | |
| contact_email | str(255) | Y (DB) | | **mandatory on every save** (validated email); old rows may hold a placeholder `*@placeholder.invalid` / `@replace-me.example` / `needs-email` and are flagged until fixed |
| is_active | bool | N | true | follows `status` |
| country_id | uuid | Y | | → countries.id (—), indexed. = first of `country_ids` |
| phone | str(40) | Y | | |
| whatsapp_number | str(32) | Y | | `+` digits |
| status | str(10) | N | `ACTIVE` | `ACTIVE` \| `INACTIVE` (soft delete) |
| version | int | N | 1 | optimistic concurrency |
| customer_type | str(40) | Y | | indexed; one of CUSTOMER_TYPES (§2.7.3) |
| country_ids | json (list of uuid str) | Y | | every country the customer works in |
| notification_emails | json (list of str) | Y | | extra addresses that receive notifications |
| wfx_team_id | uuid | Y | | → hierarchy_teams.id (SET NULL), FK name `fk_customer_wfx_team` (use_alter) — the WFX team serving this customer |
| customer_team_id | uuid | Y | | → hierarchy_teams.id (SET NULL), FK name `fk_customer_customer_team` — the customer's own team |
| engagement | str(16) | Y | | indexed; `implementation` \| `support` \| `on_hold` \| `drop` |
| support_type | str(12) | Y | | `straight` \| `low` \| `med` \| `high` \| `complex` |
| report_priority | str(12) | Y | | `low` \| `med` \| `high` \| `on_hold` |
| support_columns | json | Y | | the customer's support-task table config: `{"columns":[{key,label,type:text|number|date|select,options?}], "layout":{"labels":{col:label},"hidden":[col]}}` |
| photo | str(80) | Y | | logo storage name |

#### 2.3.3 `products` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(50) | N | | **unique**; new ones `PRD-0001`… |
| name | str(200) | N | | |
| description | str(500) | Y | | |
| is_active | bool | N | true | |
| category | str(100) | Y | | indexed. The **product group** used for product-wise access: `ERP`, `PLM`, `PPC`, … |
| status | str(10) | N | `ACTIVE` | `ACTIVE` \| `INACTIVE` |
| version | int | N | 1 | |
| vendor | str(120) | Y | | |
| details | text | Y | | scope / modules notes |

Relationships: `colors` (→ product_colors, cascade delete-orphan, by sort_order), `sizes` (→ product_sizes, idem).

#### 2.3.4 `product_colors` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| product_id | uuid | N | | → products.id (CASCADE), indexed |
| color_code | str(30) | N | | |
| color_name | str(80) | N | | |
| hex | str(7) | N | `#808080` | |
| sort_order | int | N | 0 | |

Unique (`product_id`, `color_code`).

#### 2.3.5 `product_sizes` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| product_id | uuid | N | | → products.id (CASCADE), indexed |
| size_code | str(30) | N | | |
| size_label | str(60) | N | | |
| sort_order | int | N | 0 | |

Unique (`product_id`, `size_code`).

#### 2.3.6 `product_variants` [ID]
One colour × size combination, created on demand; a missing row = combination not offered.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| product_id | uuid | N | | → products.id (CASCADE), indexed |
| color_id | uuid | N | | → product_colors.id (CASCADE) |
| size_id | uuid | N | | → product_sizes.id (CASCADE) |
| sku | str(80) | Y | | indexed |
| active | bool | N | true | |

Unique (`product_id`, `color_id`, `size_id`).

#### 2.3.7 `departments` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(50) | N | | **unique** (e.g. `QA`, `IMPL`) |
| name | str(200) | N | | |
| is_active | bool | N | true | |
| status | str(10) | N | `ACTIVE` | `ACTIVE` \| `INACTIVE` \| `DRAFT` |

#### 2.3.8 `locations` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(50) | N | | **unique**; new ones `LOC-0001`… |
| name | str(200) | N | | |
| country | str(100) | Y | | legacy text in step with country_id |
| timezone | str(64) | Y | | IANA tz |
| is_active | bool | N | true | |
| address | str(300) | Y | | |
| city | str(100) | Y | | indexed |
| country_id | uuid | Y | | → countries.id (—), indexed |
| status | str(10) | N | `ACTIVE` | `ACTIVE` \| `INACTIVE` |
| version | int | N | 1 | |
| calendar_id | uuid | Y | | → calendars.id (SET NULL), indexed — the location's holiday calendar |

#### 2.3.9 `customer_products` [ID][TS]
Which products a customer owns (projects pick from these).
| Column | Type | Null | Notes |
|---|---|---|---|
| customer_id | uuid | N | → customers.id (CASCADE), indexed |
| product_id | uuid | N | → products.id (CASCADE), indexed |

Unique (`customer_id`, `product_id`).

#### 2.3.10 `customer_locations` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| customer_id | uuid | N | → customers.id (CASCADE), indexed |
| location_id | uuid | N | → locations.id (CASCADE), indexed |

Unique (`customer_id`, `location_id`).

#### 2.3.11 `status_configs` [ID][TS] — status dictionary per entity
The label shown is configurable; `category` drives all KPI logic.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| entity_type | str(50) | N | | `work_item`, `milestone`, `delivery_item`, `dependency`, `helpdesk_item`, `integration_item`, `report_item`, `approval_gate` (any string allowed) |
| code | str(50) | N | | |
| label | str(100) | N | | |
| category | str(20) | N | | CHECK `category in ('not_started','in_progress','done','cancelled','blocked')` (constraint `ck_status_configs_category`) |
| color | str(20) | Y | | hex, e.g. `#16a34a` |
| sort_order | int | N | 0 | |

Unique (`entity_type`, `code`). Schema `StatusConfigCreate`: entity_type 1–50, code 1–50, label 1–100, color ≤20.

#### 2.3.12 `calendars` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| name | str(120) | N | | **unique** |
| description | str(300) | Y | | |
| is_default | bool | N | false | exactly one default calendar (created by seed) |
| status | str(10) | N | `ACTIVE` | `ACTIVE` \| `INACTIVE` |
| version | int | N | 1 | |

Relationships: `weekly_offs` (cascade delete-orphan, ordered by weekday), `holidays` (cascade delete-orphan, ordered by date).

#### 2.3.13 `calendar_weekly_offs`
| Column | Type | Null | Notes |
|---|---|---|---|
| calendar_id | uuid | N | **PK**, → calendars.id (CASCADE) |
| weekday | int | N | **PK**. 0 = Monday … 6 = Sunday |

#### 2.3.14 `calendar_holidays` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| calendar_id | uuid | N | | → calendars.id (CASCADE), indexed |
| date | date | N | | indexed |
| name | str(150) | N | | |
| type | str(10) | N | `PUBLIC` | `PUBLIC` \| `CUSTOMER` \| `LOCATION` \| `PROJECT` |
| customer_id | uuid | Y | | → customers.id (CASCADE) — for type CUSTOMER |
| location_id | uuid | Y | | → locations.id (CASCADE) — for type LOCATION |
| project_id | uuid | Y | | → projects.id (CASCADE) — for type PROJECT |

Unique `uq_calendar_holiday` (`calendar_id`, `date`, `type`, `customer_id`, `location_id`, `project_id`). Working-day classification codes used by the calendar engine: `WORKING`, `WEEKLY_OFF`, `PUBLIC`, `CUSTOMER`, `LOCATION`, `PROJECT` (see §6).

#### 2.3.15 `custom_field_definitions` [ID][TS] — flex fields
5 dropdown + 5 date + 5 text slots per entity type; global (customer NULL) or per customer.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| customer_id | uuid | Y | | → customers.id (—), indexed. NULL = global definition |
| entity_type | str(50) | N | | entity the field applies to |
| field_type | str(20) | N | | CHECK in (`dropdown`,`date`,`text`) |
| slot | int | N | | CHECK `slot between 1 and 5` |
| label | str(100) | N | | |
| options | json (list of str) | Y | | dropdown choices |
| is_required | bool | N | false | |

Unique (`customer_id`, `entity_type`, `field_type`, `slot`) **plus** partial unique index `uq_cfd_global_slot` on (`entity_type`, `field_type`, `slot`) WHERE `customer_id IS NULL` (both SQLite and PostgreSQL).

#### 2.3.16 `custom_field_values` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| definition_id | uuid | N | → custom_field_definitions.id (CASCADE) |
| entity_type | str(50) | N | |
| entity_id | uuid | N | polymorphic, no FK |
| value_text | text | Y | for dropdown/text |
| value_date | date | Y | for date |

Unique (`definition_id`, `entity_id`); index `ix_cfv_entity` (`entity_type`, `entity_id`).

#### 2.3.17 `master_import_batches` [ID][TS]
One "create masters from Excel" run, undoable.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| filename | str(300) | N | | |
| mode | str(20) | N | `masters` | `masters` \| `derive` |
| status | str(20) | N | `committed` | `committed` \| `rolled_back` |
| created_by | uuid | N | | → users.id (—) |
| summary | json | Y | | counts |
| created | json | Y | | `{entity: [id,…]}` |
| updated | json | Y | | `{entity: {id: {field: previous value}}}` |
| rolled_back_at | ts | Y | | |

---

### 2.4 Projects and planning (modules `master`, `canonical`, `governance`, `workspace`)

#### 2.4.1 `projects` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| customer_id | uuid | N | | → customers.id (—), indexed |
| code | str(50) | N | | **unique**, auto `PRJ-0001`…; never changeable after creation |
| name | str(200) | N | | |
| description | str(1000) | Y | | |
| status | str(30) | N | model default `Planned`, API default `DRAFT` | `DRAFT` \| `ACTIVE` \| `ON_HOLD` \| `CLOSED`. Legacy words are mapped: planned/draft→DRAFT, active/in progress→ACTIVE, on hold/on_hold/hold→ON_HOLD, closed/completed/complete/done→CLOSED |
| start_date | date | Y | | |
| target_go_live | date | Y | | API name `go_live_date` |
| manager_id | uuid | Y | | → users.id (—). API name `owner_user_id` (project owner / PM) |
| delay_grace_days | int | N | 0 | API name `grace_days`; counted in **working days**; schema 0–60 |
| date_rule | str(20) | N | `pm_applies` | `pm_applies` \| `always_request` — what a changed date on a detail line does |
| notice_pm_after | str(4) | N | `3` | how late before owner+PM are told: `1`..`6` (working days), `1w`, `2w`, `1m`, `off` |
| notice_top_after | str(4) | N | `5` | same scale, for top management |
| effort_budget_md | float | Y | | man-days sold (0–1,000,000) |
| hours_per_day | float | Y | | length of a man-day (>0, ≤24); empty = app default |
| effort_baseline_md | float | Y | | baseline taken from plan |
| effort_baseline_at | ts | Y | | |
| current_stage | str(200) | Y | | |
| calendar_id | uuid | Y | | → calendars.id (—), indexed |
| primary_location_id | uuid | Y | | → locations.id (—) |
| version | int | N | 1 | optimistic concurrency |
| created_by | uuid | Y | | → users.id (—) |
| plan_columns | json | Y | | project's own extra plan columns `[{key,label,type:text|number|date|select,options?}]`; values live in `work_items.extra` |
| plan_layout | json | Y | | built-in plan columns renamed/hidden for everyone `{"labels":{col:label},"hidden":[col]}` |
| plan_view_id | uuid | Y | | → view_defs.id (SET NULL) |
| team_id | uuid | Y | | → hierarchy_teams.id (SET NULL), indexed |
| needs_review | bool | N | false | old project breaking new rules → "Data Fix" report |
| review_notes | str(500) | Y | | |
| copy_pending | bool | N | false | a copy not yet saved (Save / Discard) |
| copied_from_id | uuid | Y | | source project id (no FK) |

Relationships: `products` (project_products, cascade), `sites` (project_sites, cascade).

#### 2.4.2 `project_products` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| product_id | uuid | N | → products.id (—) |
| go_live_date | date | Y | per-product go-live |

Unique (`project_id`, `product_id`).

#### 2.4.3 `project_sites` [ID] (legacy; superseded by project_locations)
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| location_id | uuid | N | → locations.id (—) |
| entity_name | str(200) | Y | legal entity at that site (e.g. "Decotex") |

Unique (`project_id`, `location_id`).

#### 2.4.4 `project_locations` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| location_id | uuid | N | → locations.id (—), indexed |

Unique (`project_id`, `location_id`). One of them may equal `projects.primary_location_id`.

#### 2.4.5 `project_departments` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| department_id | uuid | N | → departments.id (—), indexed |

Unique (`project_id`, `department_id`).

#### 2.4.6 `project_workspaces` [ID][TS]
Placeholder created with every project.
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), **unique** |

#### 2.4.7 `project_stage_history` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| stage | str(200) | N | |
| note | text | Y | |
| changed_by | uuid | Y | user id |

#### 2.4.8 `project_versions` [ID][TS]
Plan snapshot kept before an overwrite import (Version 0, 1, 2 …).
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| version | int | N | |
| created_by | uuid | Y | |
| created_by_name | str(200) | Y | |
| source_filename | str(300) | Y | |
| summary | json | Y | row counts by table |
| snapshot | json | Y | every row, by table |

Unique `uq_project_version` (`project_id`, `version`).

#### 2.4.9 `project_phases` [ID][TS] — milestones / plan stages
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| name | str(300) | N | | |
| sort_order | int | N | 0 | |
| grace_days | int | Y | | NULL = use project value |
| import_batch_id | uuid | Y | | → import_batches.id (SET NULL) |

Unique (`project_id`, `name`).

#### 2.4.10 `work_items` [ID][TS][LC][IM] — plan tasks and milestones
Planned dates are the immutable baseline; `revised_*` = latest approved revision.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| phase_id | uuid | Y | | → project_phases.id (—) |
| product_id | uuid | Y | | → products.id (—); NULL = all products |
| title | text | N | | |
| responsible_party | str(100) | Y | | e.g. WFX / Customer / Partner (owner side) |
| owner_name | str(150) | Y | | mirror of the owner assignee's name |
| location_label | str(200) | Y | | free text |
| location_id | uuid | Y | | → locations.id (—); mirror of first `work_item_locations` |
| delivery_mode | str(10) | Y | | `onsite` \| `online` |
| planned_start | date | Y | | baseline |
| planned_finish | date | Y | | baseline |
| duration_days | int | Y | | |
| actual_start | date | Y | | |
| actual_finish | date | Y | | |
| status_raw | str(50) | Y | | status label (from status_configs) |
| status_category | str(20) | Y | | `not_started`\|`in_progress`\|`done`\|`blocked`\|`cancelled` |
| dependencies_text | text | Y | | imported text |
| resource_allocation | str(100) | Y | | |
| remarks | text | Y | | |
| extra | json | Y | | values of project `plan_columns`, by key |
| sort_order | int | N | 0 | |
| kind | str(12) | N | `task` | `task` \| `milestone` |
| parent_id | uuid | Y | | → work_items.id (SET NULL), indexed (sub-tasks) |
| percent_complete | int | Y | | 0–100, owner-reported |
| effort_planned_md | float | Y | | man-days |
| effort_remaining_md | float | Y | | empty = planned − logged |
| effort_counts | int | Y | | 1/0 to force; empty = counts unless task is on customer side |
| revised_start | date | Y | | latest approved |
| revised_finish | date | Y | | latest approved |
| grace_days | int | Y | | NULL = phase, then project |
| delay_reason | text | Y | | |
| escalation_step | int | N | 0 | levels moved up (0 = not escalated) |
| escalated_at | date | Y | | |
| responsible_user_id | uuid | Y | | → users.id (SET NULL), indexed (mirror of first responsible person) |
| notification_user_id | uuid | Y | | → users.id (SET NULL), indexed (mirror of first notification user) |

Indexes: `ix_wi_project_match` (project_id, match_key); from 0034: `ix_wi_project_status` (project_id, status_category), `ix_wi_project_phase_order` (project_id, phase_id, sort_order), `ix_wi_project_finish` (project_id, planned_finish), `ix_wi_project_deleted` (project_id, deleted_at, archived_at); PostgreSQL GIN trigram `ix_trgm_work_items_title`.

#### 2.4.11 `work_item_assignees` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| work_item_id | uuid | N | | → work_items.id (CASCADE), indexed |
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| role | str(10) | N | `helper` | `owner` \| `helper` (one owner per task) |

Unique (`work_item_id`, `user_id`).

#### 2.4.12 `work_item_people` [ID]
Several responsible people and notification users per task.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| work_item_id | uuid | N | | → work_items.id (CASCADE), indexed |
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| kind | str(12) | N | | `responsible` \| `notification` |
| position | int | N | 0 | |

Unique (`work_item_id`, `user_id`, `kind`); index `ix_wip_user_kind` (user_id, kind).

#### 2.4.13 `work_item_locations` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| work_item_id | uuid | N | → work_items.id (CASCADE), indexed |
| location_id | uuid | N | → locations.id (CASCADE), indexed |

Unique (`work_item_id`, `location_id`).

#### 2.4.14 `work_item_dependencies` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| predecessor_id | uuid | N | | → work_items.id (CASCADE), indexed |
| successor_id | uuid | N | | → work_items.id (CASCADE), indexed |
| dep_type | str(2) | N | `FS` | only `FS` (finish-to-start) is written/used by the code today; column sized for 2-letter codes (see §6) |
| lag_days | int | N | 0 | |

Unique (`predecessor_id`, `successor_id`).

#### 2.4.15 `date_revisions` [ID]
Append-only history of date-change requests; baselines are never overwritten.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| entity_type | str(30) | N | | `work_item` \| `dependency_item` \| `delivery_item` \| `gap_specification` \| `brd_requirement` \| `integration_item` \| `report_item` |
| entity_id | uuid | N | | |
| field | str(30) | N | | work_item: `planned_start`/`planned_finish` (revise `revised_start`/`revised_finish`); dependency_item: `target_date` (baseline `original_target_date`); delivery_item: `delivery_target_date`; gap/brd/integration/report: `target_date`. Approved value is written to the record's `revised_*` column |
| old_date | date | Y | | effective date at request time |
| new_date | date | N | | |
| reason | text | N | | mandatory |
| status | str(10) | N | `proposed` | `proposed` \| `approved` \| `rejected` |
| requested_by | uuid | Y | | |
| requested_by_email | str(255) | Y | | |
| requested_at | ts | N | now | |
| decided_by | uuid | Y | | |
| decided_by_email | str(255) | Y | | |
| decided_at | ts | Y | | |

Indexes `ix_dr_entity` (entity_type, entity_id); `ix_date_revisions_project_status` (project_id, status).

#### 2.4.16 `task_approvals` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| work_item_id | uuid | N | | → work_items.id (CASCADE), indexed |
| requested_by | uuid | Y | | → users.id (SET NULL) |
| approver_user_id | uuid | N | | → users.id (CASCADE), indexed |
| status | str(12) | N | `pending` | `pending` \| `approved` \| `rejected` \| `cancelled` |
| request_note | text | Y | | |
| decision_note | text | Y | | |
| decided_at | ts | Y | | |

Index `ix_task_approvals_approver_status` (approver_user_id, status).

#### 2.4.17 `task_detail_sheets` [ID][TS]
The detailed grid behind one task (e.g. Blueprint sign-off sheet).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| work_item_id | uuid | N | | → work_items.id (CASCADE), **unique** |
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| title | str(200) | N | | |
| columns | json | N | `[]` | `[{key,label,type: text|longtext|date|number|select|person, options?, required?, hidden?, done_date?}]` |

Default columns of a new sheet: `item` "Item" (text), `owner` "Owner" (text), `planned` "Planned date" (date), `actual` "Actual date" (date), `status` "Status" (select: Open, In progress, Done, Blocked), `remarks` "Remarks" (longtext). Column key pattern `^[A-Za-z0-9_]+$` ≤40, label ≤80, ≤40 options.

#### 2.4.18 `task_detail_rows` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| sheet_id | uuid | N | | → task_detail_sheets.id (CASCADE), indexed |
| sort_order | int | N | 0 | |
| data | json | N | `{}` | `{column key: value}` |

#### 2.4.19 `view_defs` [ID][TS] — Views master
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| kind | str(8) | N | | indexed; `plan` \| `detail` |
| name | str(120) | N | | |
| description | str(300) | Y | | |
| columns | json | N | `[]` | `[{key,label,type,options?,visible:bool,required:bool}]`; types text/longtext/date/number/select/person |
| is_default | bool | N | false | default plan view / default detail grid |
| created_by | uuid | Y | | → users.id (SET NULL) |

Built-in plan columns that a plan view can show/hide/require: Product, Owner, Responsible, Notification user, Location, Mode, Planned, Revised, Actual, Status, Remarks, Attachments, Assigned.

#### 2.4.20 `milestone_templates` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| name | str(150) | N | | **unique** (2–150 in API) |
| description | str(500) | Y | | |
| is_default | bool | N | false | |

#### 2.4.21 `milestone_template_items` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| template_id | uuid | N | | → milestone_templates.id (CASCADE), indexed |
| name | str(300) | N | | |
| sort_order | int | N | 0 | |
| tasks | json | Y | | starter tasks `[{title (≤500), product_id?}]` (≤100) |

#### 2.4.22 `raci_assignments` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| subject_type | str(12) | N | `project` \| `phase` \| `task` \| `milestone` |
| subject_id | uuid | Y | NULL for the whole project |
| role | str(1) | N | `R` \| `A` \| `C` \| `I` |
| person_name | str(150) | N | |
| person_key | str(160) | N | user id or lower-cased name |

Unique (`project_id`, `subject_type`, `subject_id`, `person_key`, `role`).

#### 2.4.23 `register_items` [ID][TS] — risk / issue / decision / assumption log
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| kind | str(12) | N | `risk` \| `issue` \| `decision` \| `assumption` |
| title | str(300) | N | |
| description | text | Y | |
| status | str(16) | N | per kind: risk `open`/`mitigating`/`closed`; issue `open`/`in_progress`/`resolved`; decision `proposed`/`decided`/`superseded`; assumption `open`/`confirmed`/`invalid`. "Open" set = open, mitigating, in_progress, proposed |
| impact | str(8) | Y | `low` \| `medium` \| `high` (score 1/2/3) |
| likelihood | str(8) | Y | `low` \| `medium` \| `high` (risks) |
| owner_user_id | uuid | Y | → users.id (SET NULL) |
| due_date | date | Y | |
| response | text | Y | mitigation / fix / decision |
| work_item_id | uuid | Y | → work_items.id (SET NULL) |
| created_by | uuid | Y | → users.id (SET NULL) |

Index `ix_register_project_status` (project_id, status).

#### 2.4.24 `automation_rules` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| name | str(200) | N | | |
| trigger | str(24) | N | | `status_changed` \| `finish_moved_later` \| `task_created` |
| condition | json | Y | | `{to_category, phase_id, product_id, min_days}` |
| action | str(24) | N | | `notify` \| `flag_risk` |
| params | json | Y | | `{user_ids, message, …waits}`; waits use `0`,`1`..`6`,`1w`,`2w`,`1m`,`off` |
| enabled | int (bool) | N | 1 | |
| run_count | int | N | 0 | |
| last_run_at | ts | Y | | |
| created_by | uuid | Y | | → users.id (SET NULL) |

#### 2.4.25 `rule_followups` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| rule_id | uuid | N | → automation_rules.id (CASCADE), indexed |
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| work_item_id | uuid | N | → work_items.id (CASCADE), indexed |
| fired_on | date | N | |
| what | str(300) | N | e.g. "changed from X to Blocked" |
| state | str(100) | Y | status moved to (to know it still holds) |
| pm_sent_at | ts | Y | |
| top_sent_at | ts | Y | |
| closed_at | ts | Y | |

#### 2.4.26 `time_entries` [ID][TS]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| work_item_id | uuid | N | → work_items.id (CASCADE), indexed |
| user_id | uuid | N | → users.id (CASCADE), indexed |
| entry_date | date | N | indexed |
| hours | float | N | |
| note | str(300) | Y | |

Unique (`work_item_id`, `user_id`, `entry_date`).

#### 2.4.27 `task_closures` [ID]
One row per close (re-open + close adds another).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| work_item_id | uuid | N | | → work_items.id (CASCADE), indexed |
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| customer_id | uuid | Y | | → customers.id (SET NULL), indexed |
| product_id | uuid | Y | | (no FK) |
| closed_by | uuid | Y | | → users.id (SET NULL), indexed |
| closed_on | date | N | | |
| closed_at | ts | N | now | |
| due_date | date | Y | | |
| on_time | bool | Y | | NULL when no due date |
| remarks | text | Y | | closing remarks |
| files | int | N | 0 | files on the task at close |
| responsible_ids | json | Y | | user ids |

Index `ix_task_closures_project_on` (project_id, closed_on).

#### 2.4.28 `weekly_logs` [ID]
Weekly record per customer.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| kind | str(20) | N | | `customer_update` \| `management_review` |
| customer_id | uuid | N | | → customers.id (CASCADE), indexed |
| week_start | date | N | | Monday; indexed |
| status | str(12) | N | `draft` | `draft` \| `sent` \| `reviewed` |
| summary | json | Y | | frozen at send: closed tasks, slipped, next week, health per project |
| note | text | Y | | PM's narrative |
| created_at | ts | N | now | |
| sent_at | ts | Y | | |
| sent_by | uuid | Y | | → users.id (SET NULL) |
| recipients | json | Y | | |
| attachments | int | N | 0 | |
| reviewed_at | ts | Y | | |
| reviewed_by | uuid | Y | | → users.id (SET NULL) |
| review_comment | text | Y | | |
| decision_open | bool | N | false | |

Unique (`kind`, `customer_id`, `week_start`).

#### 2.4.29 `adhoc_tasks` [ID][TS] — tasks outside any project (My tasks)
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| title | str(300) | N | | |
| created_by | uuid | Y | | → users.id (SET NULL), indexed |
| assignee_ids | json | Y | | who does it |
| responsible_ids | json | Y | | who answers for it |
| notification_ids | json | Y | | who is informed |
| planned_date | date | Y | | |
| revised_date | date | Y | | |
| actual_date | date | Y | | |
| remarks | text | Y | | |
| status | str(12) | N | `open` | `open` \| `done` |

#### 2.4.30 `adhoc_files` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| task_id | uuid | N | → adhoc_tasks.id (CASCADE), indexed |
| filename | str(255) | N | |
| content_type | str(120) | Y | |
| size_bytes | int | N | |
| storage_name | str(80) | N | |
| uploaded_by | uuid | Y | |
| created_at | ts | N | now |

---

### 2.5 Project records ("canonical" trackers) and workspace (modules `canonical`, `workspace`)

These are the business records an Excel import or a user creates. The `CANONICAL` map (import entity key → table) is: `plan_task`→work_items, `tracker_event`→tracker_events, `approval_gate`→approval_gates, `gap_specification`→gap_specifications, `dependency_item`→dependency_items, `delivery_schedule` and `tech_tracker`→delivery_items, `brd_requirement`→brd_requirements, `helpdesk_ops_brd` and `ops_open_point`→helpdesk_items, `discussion_item`→discussion_items, `scope_decision`→scope_decisions, `uat_scenario`→uat_scenarios, `integration_item`→integration_items, `report_item`→report_items.

#### 2.5.1 `tracker_events` [ID][TS][IM]
One event per product (unpivoted from the wide Master Sheet). Not lifecycle-filtered.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | N | | → products.id (—) |
| event_name | str(300) | N | | |
| responsibility | str(100) | Y | | |
| spoc | str(150) | Y | | single point of contact |
| planned_date | date | Y | | |
| actual_date | date | Y | | |
| sort_order | int | N | 0 | |

Index `ix_te_project_match`.

#### 2.5.2 `approval_gates` [ID][TS][LC][IM] — sign-off gates
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| gate_type | str(60) | N | | e.g. `blue_printing_signoff`, `e2e` |
| name | str(300) | N | | |
| mapping_date, planned_date, actual_date, submission_date, signoff_date | date | Y | | |
| approval_status | str(100) | Y | | label from status_configs entity `approval_gate` |
| approval_category | str(20) | Y | | `not_started`\|`in_progress`\|`done`\|`blocked`\|`cancelled`; empty on imported gates |
| approver_name | str(150) | Y | | |
| comments | text | Y | | |
| sort_order | int | N | 0 | |

Index `ix_ag_project_match`.

#### 2.5.3 `gap_specifications` [ID][TS][LC][IM]
`external_issue_id` is a reference, not a key (several rows per issue).
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| serial_no | int | Y | |
| external_issue_id | str(60) | Y | index `ix_gs_issue` |
| event | str(100) | Y | |
| team | str(100) | Y | |
| product_name | str(100) | Y | |
| module | str(150) | Y | |
| development_scope | str(150) | Y | |
| description | text | N | |
| priority | str(30) | Y | |
| category | str(100) | Y | |
| wfx_solution | text | Y | |
| spec_status | str(100) | Y | |
| remarks | text | Y | |
| responsibility | str(100) | Y | |
| target_date, actual_date, submission_date, signoff_date, received_date, created_date | date | Y | |
| approval_status | str(100) | Y | |
| proto_status | str(100) | Y | |
| specs_created | str(100) | Y | |
| revised_target_date | date | Y | latest approved revision of target_date |
| sort_order | int | N (0) | |

Index `ix_gs_project_match`.

#### 2.5.4 `dependency_items` [ID][TS][LC][IM] — "Pending items"
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| category | str(200) | Y | | section it was listed under |
| pending_with | str(10) | N | | `customer` \| `wfx` \| `external` \| `internal` |
| description | text | N | | |
| owner_name | str(200) | Y | | |
| original_target_date | date | Y | | baseline |
| revised_target_date | date | Y | | latest approved |
| actual_closure_date | date | Y | | |
| status_raw | str(50) | Y | | |
| status_category | str(20) | Y | | category set |
| remarks | text | Y | | |
| linked_work_item_id | uuid | Y | | → work_items.id (SET NULL) |
| sort_order | int | N | 0 | |
| department_id | uuid | Y | | → departments.id (—); WFX department when pending_with = wfx |
| last_notified_at | ts | Y | | last manual reminder |
| notify_count | int | N | 0 | |

Indexes `ix_di_project_match`, `ix_di_with` (project_id, pending_with).

#### 2.5.5 `delivery_items` [ID][TS][LC][IM] — development / delivery tickets
Fed by two sheets (Delivery Schedule and Tech_Final); each authoritative for its own fields (§4).
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | → products.id |
| external_id | str(60) | Y | helpdesk/tracker no. (repeats) |
| parent_external_id | str(60) | Y | "440679 : Party Configuration" → 440679 |
| stream | str(100) | Y | |
| module | str(150) | Y | |
| description | text | N | |
| priority | str(100) | Y | |
| status_raw | str(150) / status_category str(20) | Y | |
| helpdesk_status_raw | str(100) / helpdesk_status_category str(20) | Y | |
| functional_owner, product_owner, tech_owner, qa_owner, specs_responsibility, testing_responsibility | str(150) | Y | |
| functional_specs_status, customer_discussion_status, high_level_status, detail_level_status | str(100) | Y | |
| high_level_date, detail_level_date | date | Y | |
| spec_closure_date, spec_closure_actual | date | Y | |
| dev_initiation | date | Y | |
| dev_completion | date | Y | handover to QA |
| qa_release | date | Y | |
| uat_release | date | Y | release to UAT server |
| customer_release | date | Y | on customer's UAT |
| customer_uat_closure | date | Y | |
| spec_target_date, target_brd_closure | date | Y | |
| delivery_target_date | date | Y | baseline commitment (derived once from stage dates) |
| revised_target_date | date | Y | latest approved |
| actual_completion | date | Y | |
| specs_completed | bool | N (false) | source wrote "Completed" as SPECS target date |
| dev_remarks, meeting_remarks, pd_remarks, remarks, tracker_ref, helpdesk_description | text | Y | |
| sources | json | Y | e.g. `["delivery_schedule","tech_tracker"]` |
| merge_notes | json | Y | fields where sources disagreed |
| sort_order | int | N (0) | |

Indexes `ix_dlv_project_match`, `ix_dlv_ext` (project_id, external_id).

#### 2.5.6 `brd_requirements` [ID][TS][LC][IM]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| sr_no | str(30) | Y | source row number |
| brd_serial | str(60) | Y | may repeat or be "Not Received"; index `ix_brd_serial` (project_id, brd_serial) |
| description | text | N | |
| module | str(150) | Y | |
| brd_status | str(150) | Y | |
| development_phase | str(100) | Y | |
| covered_in_proto | str(100) | Y | |
| responsibility | str(150) | Y | |
| target_date, revised_target_date | date | Y | |
| req_type | str(100) | Y | |
| remarks | text | Y | |
| sort_order | int | N (0) | |

#### 2.5.7 `helpdesk_items` [ID][TS][LC][IM]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| kind | str(20) | N | `ops_brd` \| `open_point` |
| sr_no | str(30) | Y | |
| external_id | str(60) | Y | index `ix_hd_ext` |
| category | str(100) | Y | |
| tracker_ref | text | Y | |
| description | text | N | |
| status_raw str(150) / status_category str(20) | | Y | |
| responsibility | str(150) | Y | |
| target_date, request_date | date | Y | |
| request_from | str(150) | Y | |
| division | str(100) | Y | |
| remarks | text | Y | |
| sort_order | int | N (0) | |

#### 2.5.8 `discussion_items` [ID][TS][LC][IM]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| sr_no | str(30) | Y | | |
| name | text | N | | |
| brd_serial, tracker_sr_no | str(60) | Y | | |
| remarks | text | Y | | |
| item_type | str(100) | Y | | |
| module | str(150) | Y | | |
| concern | text | Y | | |
| functionality_status | str(150) | Y | | |
| document_reference | str(300) | Y | | |
| responsibility | str(150) | Y | | |
| target_date | date | Y | | |
| status | str(10) | N | `open` | `open` \| `decided` \| `closed` |
| final_decision, meeting_remarks | text | Y | | |
| sort_order | int | N | 0 | |

#### 2.5.9 `scope_decisions` [ID][TS][LC][IM]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| customer_feedback | text | N | | |
| original_scope, new_requirement, reason | text | Y | | |
| approval_status | str(12) | N | `pending` | `pending` \| `approved` \| `rejected` |
| decision_owner | str(150) | Y | | |
| decision_date | date | Y | | |
| remarks | text | Y | | |
| sort_order | int | N | 0 | |

#### 2.5.10 `requirement_links` [ID]
Many-to-many link between any two project records.
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| source_type, target_type | str(30) | N | entity type names |
| source_id, target_id | uuid | N | |
| link_type | str(20) | N | `same_ticket` \| `parent_child` \| `brd_discussion` \| `related` |
| basis | str(300) | Y | evidence text |
| created_by | uuid | Y | |
| created_at | ts | N (now) | |

Unique (source_type, source_id, target_type, target_id); indexes `ix_rl_target`, `ix_rl_source`.

#### 2.5.11 `action_items` [ID][TS][LC][IM] — "Needs attention"
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| title | str(300) | N | | |
| description | text | Y | | |
| source_type | str(30) | Y | | e.g. `work_item`, `delivery_item` |
| source_id | uuid | Y | | |
| linked_work_item_id | uuid | Y | | → work_items.id (SET NULL) |
| priority | str(10) | N | `medium` | `low` \| `medium` \| `high` \| `critical` |
| owner_name | str(150) | Y | | |
| due_date | date | Y | | |
| status | str(12) | N | `open` | `open` \| `in_progress` \| `escalated` \| `resolved` (resolve needs note; reopen needs reason) |
| escalation_level | int | N | 0 | |
| escalated_to | str(150) | Y | | |
| escalated_at | ts | Y | | |
| escalation_reason | text | Y | | |
| resolved_at | ts | Y | | |
| resolved_by_email | str(255) | Y | | |
| resolution_note | text | Y | | |
| reopen_count | int | N | 0 | |
| last_action | str(300) | Y | | |
| last_action_by | str(255) | Y | | |
| last_action_at | ts | Y | | |
| sort_order | int | N | 0 | |

#### 2.5.12 `coverage_activities` [ID][TS][LC][IM]
Coverage % = Σ completed_count / Σ planned_count (never typed).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| department_id | uuid | N | | → departments.id (—), indexed |
| location_id | uuid | N | | → locations.id (—), indexed |
| product_id | uuid | Y | | → products.id |
| title | str(300) | N | | |
| responsible_name | str(150) | Y | | |
| planned_count | int | N | 1 | |
| completed_count | int | N | 0 | |
| remarks | text | Y | | |
| sort_order | int | N | 0 | |

CHECK `counts_valid`: `planned_count >= 0 AND completed_count >= 0 AND completed_count <= planned_count`.

#### 2.5.13 `week_plan_items` [ID][TS][LC][IM]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| week_start | date | N | | always a Monday; indexed |
| title | str(300) | N | | |
| workstream | str(100) | Y | | |
| owner_name | str(150) | Y | | |
| product_id | uuid | Y | | → products.id |
| module | str(150) | Y | | |
| target_date | date | Y | | moves with week_start |
| percent_complete | int | Y | | |
| status | str(12) | N | `planned` | `planned` \| `in_progress` \| `done` |
| remarks | text | Y | | |
| source_type | str(30) | Y | | origin record type |
| source_id | uuid | Y | | |
| sort_order | int | N | 0 | |

Removing from the plan = archive.

#### 2.5.14 `uat_scenarios` [ID][TS][LC][IM]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| scenario_id | str(60) | Y | | customer's number (reference) |
| title | text | N | | |
| module | str(150) | Y | | |
| functionality | str(200) | Y | | |
| scenario_type | str(100) | Y | | |
| source_ref | str(200) | Y | | |
| linked_cases | text | Y | | |
| uat_role | str(100) | Y | | |
| business_objective, pre_condition, test_data, steps, expected_result | text | Y | | |
| tester | str(150) | Y | | |
| cycle | str(60) | Y | | name of a `uat_cycles` row |
| planned_date, executed_date | date | Y | | |
| result | str(15) | N | `not_run` | `not_run` \| `in_progress` \| `passed` \| `failed` \| `blocked` \| `retest` |
| result_raw | str(100) | Y | | imported wording |
| actual_result | text | Y | | |
| defect_ref | str(120) | Y | | |
| remarks | text | Y | | |
| sort_order | int | N | 0 | |

#### 2.5.15 `uat_defects` [ID][TS][LC][IM]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| scenario_id | uuid | Y | | → uat_scenarios.id (SET NULL), indexed |
| product_id | uuid | Y | | → products.id |
| defect_ref | str(60) | Y | | |
| title | text | N | | |
| description | text | Y | | |
| severity | str(10) | N | `medium` | `low` \| `medium` \| `high` \| `critical` |
| status | str(10) | N | `open` | `open` \| `in_fix` \| `retest` \| `closed` \| `rejected` |
| raised_on | date | Y | | |
| raised_by, owner_name | str(150) | Y | | |
| target_date, closed_on | date | Y | | |
| resolution, remarks | text | Y | | |
| sort_order | int | N | 0 | |

#### 2.5.16 `uat_cycles` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| name | str(60) | N | | e.g. "Cycle 1", "Regression" |
| status | str(10) | N | `planned` | `planned` \| `active` \| `closed` |
| start_date, end_date | date | Y | | |
| entry_criteria, exit_criteria | text | Y | | |
| target_pass_rate | int | N | 95 | percent |
| signoff_by | str(150) | Y | | |
| signoff_date | date | Y | | |
| signoff_note | text | Y | | |
| snapshot | json | Y | | results frozen at sign-off / carry-over |
| sort_order | int | N | 0 | |

Unique `uq_uat_cycle_name` (project_id, name).

#### 2.5.17 `uat_runs` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| scenario_id | uuid | N | → uat_scenarios.id (CASCADE), indexed |
| cycle | str(60) | Y | |
| tester | str(150) | Y | |
| executed_date | date | Y | |
| result | str(15) | N | same set as scenario result |
| actual_result | text | Y | |
| defect_id | uuid | Y | |
| recorded_by | str(200) | Y | |
| recorded_at | ts | N (now) | |

#### 2.5.18 Deliverables: `integration_items` and `report_items` [ID][TS][LC][IM]
Shared deliverable columns (both tables):
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| product_id | uuid | Y | | → products.id |
| owner_name | str(150) | Y | | |
| status_raw | str(100) | Y | | |
| status_category | str(20) | Y | | |
| start_date | date | Y | | left end of Gantt bar |
| target_date | date | Y | | baseline |
| revised_target_date | date | Y | | latest approved |
| actual_date | date | Y | | |
| uat_status | str(60) | Y | | |
| remarks | text | Y | | |
| sort_order | int | N | 0 | |

`integration_items` extra columns: `name` str(300) N; `company` str(150); `process` str(200); `documented` str(60); `wfx_status` str(100); `partner` str(150); `system` str(150); `direction` str(20) (`inbound` \| `outbound` \| `bidirectional`); `technology` str(100); `message_type` str(150); `business_domain` str(150); `region` str(100); `endpoint` text.

`report_items` extra columns: `name` str(300) N; `report_type` str(40) (`report` \| `print` \| `form` \| `dashboard` \| `other`); `module` str(150); `folder` str(200); `sub_folder` str(200); `complexity` str(10) (`low` \| `medium` \| `high`); `reports_count` int.

#### 2.5.19 `comments` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| entity_type | str(30) | N | |
| entity_id | uuid | N | polymorphic |
| body | text | N | |
| author_id | uuid | Y | |
| author_email | str(255) | Y | |
| created_at | ts | N (now) | |

Index `ix_comment_entity`.

#### 2.5.20 `attachments` [ID]
File stored under a generated name; the user's file name is only a label.
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| entity_type | str(30) | N | |
| entity_id | uuid | N | |
| filename | str(255) | N | |
| content_type | str(120) | Y | |
| size_bytes | int | N | |
| storage_name | str(80) | N | |
| note | str(300) | Y | |
| uploaded_by | uuid | Y | |
| uploaded_by_email | str(255) | Y | |
| created_at | ts | N (now) | |

Indexes `ix_attachment_entity`, `ix_attachments_project_created`. Allowed extensions: .pdf .doc .docx .xls .xlsx .csv .ppt .pptx .txt .png .jpg .jpeg .gif .zip .msg .eml (previewable: png/jpg/jpeg/gif/pdf/txt/csv).

#### 2.5.21 `chat_messages` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| author_id | uuid | Y | → users.id (SET NULL) |
| body | text | N | |
| mentions | json | Y | user ids tagged with @ |
| created_at | ts | N (now) | |
| deleted_at | ts | Y | soft delete |
| deleted_by | uuid | Y | → users.id (SET NULL) |

Index `ix_chat_project_created` (project_id, created_at).

#### 2.5.22 `chat_reads`
| Column | Type | Null | Notes |
|---|---|---|---|
| user_id | uuid | N | **PK**, → users.id (CASCADE) |
| project_id | uuid | N | **PK**, → projects.id (CASCADE) |
| last_read_at | ts | N (now) | unread badge |

#### 2.5.23 `dashboard_layouts` [ID][TS]
Stores only which widgets, where, and their settings (numbers are computed live).
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| name | str(120) | N | | |
| scope | str(12) | N | | `personal` \| `project` \| `management` |
| owner_id | uuid | Y | | → users.id (CASCADE) (personal) |
| project_id | uuid | Y | | → projects.id (CASCADE), indexed (project) |
| config | json | N | | widget list (see §7) |
| version | int | N | 1 | |
| created_by_email, updated_by_email | str(255) | Y | | |

Index `ix_layout_scope` (scope, project_id, owner_id).

#### 2.5.24 `dashboard_prefs`
| Column | Type | Null | Notes |
|---|---|---|---|
| user_id | uuid | N | **PK**, → users.id (CASCADE) |
| project_id | uuid | N | **PK**, → projects.id (CASCADE) |
| layout_id | str(60) | N | layout uuid or `template:<key>` |

---

### 2.6 Imports, hierarchy, notifications, audit, organisation canvas, support

#### 2.6.1 Excel import pipeline (module `imports`) — see §4 for behaviour

##### `mapping_templates` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| name | str(150) | N | | **unique** |
| customer_id | uuid | Y | | → customers.id (—) |
| definition | json | N | | `{"sheets":[…]}` saved sheet/column mapping |
| created_by | uuid | Y | | → users.id (—) |
| use_count | int | N | 0 | |

##### `import_batches` [ID][TS] (also serves as the uploaded-file record)
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| filename | str(300) | N | | user's file name |
| stored_name | str(80) | N | | storage name |
| size_bytes | int | N | | |
| sha256 | str(64) | N | | indexed (duplicate detection) |
| ext | str(10) | N | | |
| status | str(20) | N | `uploaded` | `uploaded` \| `analyzing` \| `ready` \| `failed` \| `committed` \| `rolled_back` |
| error | text | Y | | |
| uploaded_by | uuid | N | | → users.id (—) |
| project_id | uuid | Y | | → projects.id (—), indexed |
| customer_id | uuid | Y | | → customers.id (—) |
| purpose | str(30) | Y | | `new_tracker` \| `update` \| `snapshot` |
| template_id | uuid | Y | | → mapping_templates.id (—) |
| meta | json | Y | | relationships, workbook warnings |
| committed_at | ts | Y | | |
| committed_by | uuid | Y | | → users.id (—) |
| commit_summary | json | Y | | |
| rolled_back_at | ts | Y | | |

Relationship `sheets` (cascade delete-orphan, ordered by position).

##### `uploaded_sheets` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| batch_id | uuid | N | | → import_batches.id (CASCADE), indexed |
| name | str(200) | N | | sheet name |
| position | int | N | | |
| state | str(10) | N | `visible` | Excel sheet state (`visible`/`hidden`/`veryHidden`) |
| n_rows, n_cols | int | N | 0 | |
| classification | str(40) | N | `unknown` | detected sheet kind (an import entity key, §4) |
| class_confidence | float | N | 0.0 | |
| entity | str(40) | Y | | chosen target entity |
| enabled | bool | N | false | included in the import |
| config | json | N | `{}` | user-editable: header_row, product_map, value_maps, gate_type |
| profile | json | Y | | structure stats, header candidates, section rows |

Relationship `columns` (cascade, ordered by index).

##### `detected_columns` [ID]
| Column | Type | Null | Notes |
|---|---|---|---|
| sheet_id | uuid | N | → uploaded_sheets.id (CASCADE), indexed |
| index | int | N | 0-based column index |
| letter | str(5) | N | Excel letter (A, B, …, AA) |
| header | str(300) | N | |
| group_label | str(200) | Y | merged header above it |
| inferred_type | str(20) | N | e.g. text/date/number/… |
| profile | json | N | value stats |

One-to-one `mapping` (cascade).

##### `column_mappings` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| sheet_id | uuid | N | | → uploaded_sheets.id (CASCADE), indexed |
| column_id | uuid | N | | → detected_columns.id (CASCADE); **unique** |
| target_field | str(60) | Y | | canonical field name |
| score | float | N | 0.0 | |
| level | str(10) | N | `none` | `high` \| `medium` \| `low` \| `none` (confidence) |
| status | str(12) | N | `suggested` | `suggested` \| `confirmed` \| `ignored` \| `unmapped` |
| source | str(10) | N | `auto` | `auto` \| `history` \| `template` \| `user` |
| alternatives | json | Y | | other candidate fields with scores |

##### `validation_errors` (class ValidationIssue) [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| batch_id | uuid | N | | → import_batches.id (CASCADE) |
| sheet_id | uuid | Y | | → uploaded_sheets.id (CASCADE) |
| row_number | int | Y | | 1-based Excel row; NULL = sheet-level |
| column_header | str(300) | Y | | |
| field | str(60) | Y | | |
| severity | str(10) | N | | `error` \| `warning` \| `info` |
| code | str(40) | N | | machine code |
| message | text | N | | |
| raw_value | text | Y | | |
| rejects_row | bool | N | false | |

Index `ix_val_batch_sheet` (batch_id, sheet_id).

##### `import_row_references` [ID]
Provenance: which source row produced which record; enables rollback.
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| batch_id | uuid | N | | → import_batches.id (CASCADE), indexed |
| sheet_id | uuid | N | | → uploaded_sheets.id (CASCADE) |
| source_row | int | N | | |
| entity_type | str(40) | N | | CANONICAL key |
| entity_id | uuid | Y | | |
| action | str(10) | N | | `created` \| `updated` \| `skipped` |
| seq | int | N | 0 | write order; rollback undoes newest first |
| before | json | Y | | prior values when updated |
| row_stamp | str(40) | Y | | record `updated_at` right after commit (rollback refuses with 409 if the record changed since) |
| raw | json | Y | | original cells by header |

Index `ix_irr_entity` (entity_type, entity_id).

#### 2.6.2 Hierarchy and escalation (module `governance`) — see §8

##### `hierarchy_levels` [ID][TS] — organisation ladder (rank 1 = top)
| Column | Type | Null | Notes |
|---|---|---|---|
| name | str(120) | N | **unique** |
| rank | int | N | indexed |
| description | str(300) | Y | |
| designations | json (list of str) | Y | users whose designation matches (case-insensitive) sit on this rung |

##### `escalation_levels` [ID][TS] — escalation matrix steps (L1, L2, …)
| Column | Type | Null | Notes |
|---|---|---|---|
| name | str(120) | N | **unique** |
| rank | int | N | indexed |
| response_hours | int | Y | |
| description | str(300) | Y | |
| hierarchy_level_id | uuid | Y | → hierarchy_levels.id (SET NULL) — rung auto-picked for a new project |

##### `project_escalations` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| escalation_level_id | uuid | N | | → escalation_levels.id (CASCADE), indexed |
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| position | int | N | 0 | order inside a step |

Unique (project_id, escalation_level_id, user_id).

##### `hierarchy_teams` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| name | str(150) | N | | **unique** |
| description | str(500) | Y | | |
| kind | str(10) | N | `wfx` | `wfx` (our people) \| `customer` (customer's people; customer_id always set) \| `product` (central product team: members get full/global access) |
| customer_id | uuid | Y | | → customers.id (SET NULL), indexed |
| tree | json | Y | | boxes as drawn: `[{key, parent_key, label, user_id, color}]`; levels are rebuilt from it |

##### `hierarchy_team_levels` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| team_id | uuid | N | | → hierarchy_teams.id (CASCADE), indexed |
| name | str(120) | N | | |
| position | int | N | 1 | 1 = top |
| is_management | bool | N | false | gets management review; counts as management in KPIs |

##### `hierarchy_team_members` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| team_id | uuid | N | | → hierarchy_teams.id (CASCADE), indexed |
| level_id | uuid | N | | → hierarchy_team_levels.id (CASCADE), indexed |
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| position | int | N | 0 | |
| reports_to_user_id | uuid | Y | | → users.id (SET NULL) |

Unique (team_id, user_id).

#### 2.6.3 Notifications and outboxes (module `notifications`) — see §7

##### `notifications` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | N | | → users.id (CASCADE), indexed |
| kind | str(20) | N | | `escalation` \| `digest` \| `info` (plus other short kinds used by senders, e.g. `comment`, `mention`, `approval`, `assignment`) |
| title | str(300) | N | | |
| body | text | Y | | |
| link | str(300) | Y | | in-app route |
| project_id | uuid | Y | | → projects.id (CASCADE), indexed |
| work_item_id | uuid | Y | | indexed (no FK) |
| created_at | ts | N | now | |
| read_at | ts | Y | | NULL = unread |

Indexes `ix_notifications_user_unread` (user_id, read_at), `ix_notifications_user_created` (user_id, created_at).

##### `outbound_emails` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| to_email | str(255) | N | | indexed |
| subject | str(300) | N | | |
| body | text | N | | |
| kind | str(20) | N | | |
| status | str(20) | N | `not_configured` | `sent` \| `failed` \| `not_configured` |
| created_at | ts | N | now | index `ix_outbound_emails_created` |
| sent_at | ts | Y | | |
| notification_id | uuid | Y | | |
| attachment_count | int | N | 0 | |
| weekly_log_id | uuid | Y | | indexed |

##### `outbound_whatsapp` [ID]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| to_number | str(32) | N | | indexed |
| body | text | N | | |
| kind | str(20) | N | | `assignment` \| `delay3` \| `delay5` \| `escalation` \| `approval` \| `weekly` \| `mention` |
| status | str(20) | N | `not_configured` | `sent` \| `failed` \| `not_configured` |
| created_at | ts | N | now | |
| sent_at | ts | Y | | |
| notification_id | uuid | Y | | |

##### `task_escalations` [ID]
One move of a delayed task up the hierarchy.
| Column | Type | Null | Notes |
|---|---|---|---|
| work_item_id | uuid | N | → work_items.id (CASCADE), indexed |
| project_id | uuid | N | → projects.id (CASCADE), indexed |
| step | int | N | |
| from_user_id | uuid | Y | → users.id (SET NULL) |
| to_user_id | uuid | Y | → users.id (SET NULL) |
| level_name | str(120) | Y | |
| days_late | int | Y | |
| at | ts | N (now) | |

#### 2.6.4 Audit (module `platform`)

##### `audit_logs` [ID] — append-only, never updated/deleted by the app
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| at | ts | N | now | indexed |
| user_id | uuid | Y | | indexed |
| user_email | str(255) | Y | | |
| action | str(40) | N | | `create`, `update`, `delete`, `login`, `login_failed`, `complete`, `archive`, `restore`, `purge`, … |
| entity_type | str(50) | N | | |
| entity_id | str(64) | Y | | |
| before | json | Y | | |
| after | json | Y | | |
| project_id | uuid | Y | | indexed; filled when the change belongs to a project (master-data entity types such as user, customer, product, location, department, hierarchy_team, custom_field_definition, milestone_template, flex_values, dashboard, report, dashboard_layout are not project data) |

Indexes `ix_audit_entity` (entity_type, entity_id), `ix_audit_project_at` (project_id, at).

#### 2.6.5 Organisation / hierarchy canvas (module `org`) — see §8

A project's (or a customer's) own organisation: Project → Departments → Teams → chart nodes → people. Each row belongs to either a project (`project_id`) or a customer (`customer_id`, Customer Hub), and to a `side` (`wfx` | `customer` — the two tabs of a hierarchy).

##### `project_org_departments` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| name | str(120) | N | | suggestions: ERP, Finance, PLM, PPC, Customer |
| position | int | N | 0 | |

##### `project_org_teams` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | → projects.id (CASCADE), indexed |
| department_id | uuid | N | | → project_org_departments.id (CASCADE), indexed |
| name | str(150) | N | | |
| position | int | N | 0 | |

##### `project_org_nodes` [ID] — a box on the canvas
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | Y | | → projects.id (CASCADE), indexed |
| customer_id | uuid | Y | | → customers.id (CASCADE), indexed (Customer Hub hierarchy) |
| side | str(10) | N | `wfx` | `wfx` \| `customer` |
| team_id | uuid | Y | | → project_org_teams.id (CASCADE), indexed; NULL = box of the project's own tree |
| parent_id | uuid | Y | | → project_org_nodes.id (CASCADE), indexed — **the only thing that defines reporting** |
| position | int | N | 0 | order among siblings |
| designation | str(120) | N | | box title (e.g. "Project Manager") |
| user_id | uuid | Y | | → users.id (SET NULL), indexed |
| color | str(20) | Y | | box colour, e.g. `#c7e5f5` |
| hierarchy_team_id | uuid | Y | | the box stands for this Hierarchy-master team (no FK) |
| kind | str(20) | Y | | `department` \| `team` \| `subteam` \| `person` \| `role` \| `group` (NULL = older box, inferred) |
| subtitle | str(200) | Y | | |
| description | text | Y | | |
| meta | json | Y | | free label → value pairs on the card |
| x, y, w, h | float | Y | | canvas geometry |
| collapsed | bool | N | false | |
| section_id | uuid | Y | | visual section it sits in |
| edge | json | Y | | how the line to parent is drawn: type, arrows, colour, label, anchors, waypoints |

##### `project_org_links` [ID][TS] — non-hierarchy relationships
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id / customer_id | uuid | Y | | as nodes (CASCADE) |
| side | str(10) | N | `wfx` | |
| source_id, target_id | uuid | N | | → project_org_nodes.id (CASCADE), indexed |
| kind | str(20) | N | | `reporting` (dotted line) \| `membership` \| `collaboration` \| `support` \| `assigned` \| `custom` |
| label | str(120) | Y | | |
| notes | text | Y | | |
| style | json | Y | | connector type, arrows, colour, width, dash, label position, anchors, waypoints |

##### `project_org_sections` [ID][TS] — named areas / notes (visual only)
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id / customer_id | uuid | Y | | (CASCADE) |
| side | str(10) | N | `wfx` | |
| kind | str(10) | N | `section` | `section` \| `note` |
| name | str(150) | N | `''` | |
| description | text | Y | | |
| color | str(20) | Y | | |
| x, y | float | N | 0 | |
| w | float | N | 480 | |
| h | float | N | 320 | |
| collapsed | bool | N | false | |
| position | int | N | 0 | |

##### `project_org_canvas` (one per project)
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id | uuid | N | | **PK**, → projects.id (CASCADE) |
| root | json | Y | | project card position `{x,y}` (WFX tab) |
| viewport | json | Y | | `{x,y,zoom}` |
| settings | json | Y | | layout direction, grid snapping, default connector styles, mini-map |
| revision | int | N | 0 | concurrency counter (stale save → conflict) |
| updated_at | ts | Y | | |
| updated_by | uuid | Y | | |
| customer_view | json | Y | | Customer tab's own `{root, viewport, settings}` |

##### `customer_org_canvas` (one per customer) — same columns, PK `customer_id` → customers.id (CASCADE).

##### `project_org_versions` [ID] — saved snapshots of a canvas
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| project_id / customer_id | uuid | Y | | (CASCADE), indexed |
| side | str(10) | N | `wfx` | |
| created_at | ts | N | now | |
| created_by | uuid | Y | | |
| label | str(120) | Y | | |
| auto | bool | N | true | automatic vs. named save |
| summary | json | Y | | `{boxes, people, links, sections}` counts |
| snapshot | json | N | | full canvas |

#### 2.6.6 Support module (module `support`) — see §8

##### `support_roles` [ID][TS] — allocation slots (columns of the allocation sheet)
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| code | str(40) | N | | **unique** |
| name | str(80) | N | | |
| function | str(80) | N | | groups people in the workload view |
| side | str(16) | N | `support` | `support` \| `implementation` \| `management` |
| level | int | N | 1 | 1 does the work; higher = above in the chain |
| position | int | N | 0 | |
| is_active | bool | N | true | |

##### `customer_departments` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| customer_id | uuid | N | | → customers.id (CASCADE), indexed |
| department_id | uuid | N | | → departments.id (CASCADE), indexed |
| engagement | str(16) | N | `support` | `implementation` \| `support` \| `on_hold` \| `drop` |
| support_type | str(12) | Y | | `straight` \| `low` \| `med` \| `high` \| `complex` |
| report_priority | str(12) | Y | | `low` \| `med` \| `high` \| `on_hold` |
| team_id | uuid | Y | | → hierarchy_teams.id (SET NULL), indexed |
| notes | text | Y | | |
| position | int | N | 0 | |

Unique (customer_id, department_id).

##### `support_assignments` [ID][TS]
Who holds a role. Exactly one scope: customer+department (dedicated), customer (all departments), or team (default for every customer the team serves). Most specific wins.
| Column | Type | Null | Notes |
|---|---|---|---|
| role_id | uuid | N | → support_roles.id (CASCADE), indexed |
| user_id | uuid | N | → users.id (CASCADE), indexed |
| customer_id | uuid | Y | → customers.id (CASCADE), indexed |
| department_id | uuid | Y | → departments.id (CASCADE), indexed (with customer_id) |
| team_id | uuid | Y | → hierarchy_teams.id (CASCADE), indexed |

##### `support_tasks` [ID][TS]
| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| ref | str(60) | N | | **unique**, never reused: `{CODE}-S-{seq 4 digits}` where CODE = customer code upper-cased, non-alphanumerics removed, max 12 chars (fallback `CUS`), seq = max(seq for customer)+1, bumped until unused — e.g. `CUS0001-S-0001`, `ACME-S-0007` |
| seq | int | N | | per-customer counter |
| customer_id | uuid | N | | → customers.id (CASCADE), indexed |
| department_id | uuid | Y | | → departments.id (SET NULL), indexed |
| role_id | uuid | Y | | → support_roles.id (SET NULL), indexed |
| title | str(300) | N | | |
| description | text | Y | | |
| external_ref | str(60) | Y | | helpdesk / issue no. |
| status | str(20) | N | `open` | `open` \| `in_progress` \| `waiting_customer` \| `done` \| `cancelled` (open set = first three) |
| priority | str(10) | N | `medium` | `low` \| `medium` \| `high` \| `critical` |
| assignee_id | uuid | Y | | → users.id (SET NULL), indexed; NULL = waits in the role holder's queue |
| due_date | date | Y | | = planned finish |
| done_on | date | Y | | = actual finish |
| effort_estimate_h, effort_logged_h | float | Y | | hours |
| customer_visible | bool | N | true | |
| created_by | uuid | Y | | → users.id (SET NULL) |
| closed_at | ts | Y | | |
| issue_type | str(24) | Y | | indexed; `alert_improvement` \| `bug` \| `ccr` \| `configuration` \| `data_update` \| `explanation` \| `new_development` \| `performance` \| `product_improvement` |
| raised_by | str(10) | Y | | `client` \| `impl` |
| pending_with | str(10) | Y | | `support` \| `tech` \| `client` \| `impl` |
| assigned_team | str(10) | Y | | `impl` \| `support` |
| remarks | text | Y | | appended log lines `YYYY-MM-DD Name: note` |
| report_priority | str(12) | Y | | `low` \| `med` \| `high` \| `on_hold` |
| planned_start, revised_finish, actual_start | date | Y | | plan dates |
| people | json | Y | | `{role_id: user_id}` overrides for this task |
| extra | json | Y | | values of the customer's own columns |

Derived groupings used by dashboards: tech bugs = issue_type in (`bug`,`performance`); tech new = (`new_development`,`ccr`,`product_improvement`,`alert_improvement`).

##### `support_files` [ID]
Proof files; a task is completed by attaching its proof.
| Column | Type | Null | Notes |
|---|---|---|---|
| task_id | uuid | N | → support_tasks.id (CASCADE), indexed |
| filename | str(255) | N | |
| content_type | str(120) | Y | |
| size_bytes | int | N | |
| storage_name | str(80) | N | |
| uploaded_by | uuid | Y | → users.id (SET NULL) |
| created_at | ts | N (now) | |

Allowed extensions: .pdf .png .jpg .jpeg .gif .webp .doc .docx .xls .xlsx .csv .ppt .pptx .txt .zip .msg .eml.

#### 2.6.7 Dropped / historical tables
- `resources` (Resource master) — created in 0001, **dropped in 0020** (people are now `users`); `raci_assignments.resource_id` dropped at the same time. Do not recreate.
- No other models exist outside `backend/app/models` (the only other `__tablename__` reference, in `modules/excel_intel/committer.py`, just reads model table names during rollback).


---

### 2.7 Entity-relationship overview

#### 2.7.1 Mermaid diagram (core relationships; mixin columns omitted)

```mermaid
erDiagram
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : in
    ROLES ||--o{ USERS : "permission set"
    CUSTOMERS ||--o{ USERS : "customer accounts"
    USERS ||--o{ ACCESS_RULES : overrides
    USERS ||--o{ USER_PROJECT_ACCESS : granted
    USERS ||--o{ USER_CUSTOMER_ACCESS : granted
    USERS ||--o{ AUTH_SESSIONS : signs_in
    AUTH_SESSIONS ||--o{ REFRESH_TOKENS : family
    COUNTRIES ||--o{ CUSTOMERS : country
    COUNTRIES ||--o{ LOCATIONS : country
    CALENDARS ||--o{ CALENDAR_WEEKLY_OFFS : has
    CALENDARS ||--o{ CALENDAR_HOLIDAYS : has
    CALENDARS ||--o{ LOCATIONS : "holiday calendar"
    CALENDARS ||--o{ PROJECTS : "working calendar"
    CUSTOMERS ||--o{ CUSTOMER_PRODUCTS : owns
    PRODUCTS ||--o{ CUSTOMER_PRODUCTS : mapped
    CUSTOMERS ||--o{ CUSTOMER_LOCATIONS : operates
    LOCATIONS ||--o{ CUSTOMER_LOCATIONS : mapped
    PRODUCTS ||--o{ PRODUCT_COLORS : has
    PRODUCTS ||--o{ PRODUCT_SIZES : has
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    CUSTOMERS ||--o{ PROJECTS : owns
    USERS ||--o{ PROJECTS : manages
    HIERARCHY_TEAMS ||--o{ PROJECTS : "works with"
    VIEW_DEFS ||--o{ PROJECTS : "plan view"
    PROJECTS ||--o{ PROJECT_PRODUCTS : scope
    PROJECTS ||--o{ PROJECT_LOCATIONS : covers
    PROJECTS ||--o{ PROJECT_DEPARTMENTS : uses
    PROJECTS ||--|| PROJECT_WORKSPACES : has
    PROJECTS ||--o{ PROJECT_PHASES : milestones
    PROJECTS ||--o{ WORK_ITEMS : plan
    PROJECT_PHASES ||--o{ WORK_ITEMS : groups
    WORK_ITEMS ||--o{ WORK_ITEMS : parent
    WORK_ITEMS ||--o{ WORK_ITEM_DEPENDENCIES : "pred/succ"
    WORK_ITEMS ||--o{ WORK_ITEM_ASSIGNEES : assigned
    WORK_ITEMS ||--o{ WORK_ITEM_PEOPLE : "responsible/notify"
    WORK_ITEMS ||--o{ WORK_ITEM_LOCATIONS : at
    WORK_ITEMS ||--o| TASK_DETAIL_SHEETS : detail
    TASK_DETAIL_SHEETS ||--o{ TASK_DETAIL_ROWS : rows
    WORK_ITEMS ||--o{ TASK_APPROVALS : approvals
    WORK_ITEMS ||--o{ TIME_ENTRIES : effort
    WORK_ITEMS ||--o{ TASK_CLOSURES : closes
    WORK_ITEMS ||--o{ TASK_ESCALATIONS : escalations
    PROJECTS ||--o{ DATE_REVISIONS : revisions
    PROJECTS ||--o{ DEPENDENCY_ITEMS : pending
    PROJECTS ||--o{ DELIVERY_ITEMS : delivery
    PROJECTS ||--o{ APPROVAL_GATES : gates
    PROJECTS ||--o{ UAT_SCENARIOS : uat
    UAT_SCENARIOS ||--o{ UAT_RUNS : runs
    UAT_SCENARIOS ||--o{ UAT_DEFECTS : defects
    PROJECTS ||--o{ UAT_CYCLES : cycles
    PROJECTS ||--o{ INTEGRATION_ITEMS : integrations
    PROJECTS ||--o{ REPORT_ITEMS : reports
    PROJECTS ||--o{ REGISTER_ITEMS : register
    PROJECTS ||--o{ AUTOMATION_RULES : rules
    AUTOMATION_RULES ||--o{ RULE_FOLLOWUPS : fired
    PROJECTS ||--o{ PROJECT_ESCALATIONS : matrix
    ESCALATION_LEVELS ||--o{ PROJECT_ESCALATIONS : step
    HIERARCHY_LEVELS ||--o{ ESCALATION_LEVELS : "default rung"
    HIERARCHY_TEAMS ||--o{ HIERARCHY_TEAM_LEVELS : levels
    HIERARCHY_TEAM_LEVELS ||--o{ HIERARCHY_TEAM_MEMBERS : people
    PROJECTS ||--o{ PROJECT_ORG_NODES : canvas
    CUSTOMERS ||--o{ PROJECT_ORG_NODES : "hub canvas"
    PROJECT_ORG_NODES ||--o{ PROJECT_ORG_NODES : parent
    PROJECT_ORG_NODES ||--o{ PROJECT_ORG_LINKS : links
    IMPORT_BATCHES ||--o{ UPLOADED_SHEETS : sheets
    UPLOADED_SHEETS ||--o{ DETECTED_COLUMNS : columns
    DETECTED_COLUMNS ||--o| COLUMN_MAPPINGS : mapping
    IMPORT_BATCHES ||--o{ IMPORT_ROW_REFERENCES : provenance
    IMPORT_BATCHES ||--o{ VALIDATION_ERRORS : issues
    CUSTOMERS ||--o{ CUSTOMER_DEPARTMENTS : departments
    DEPARTMENTS ||--o{ CUSTOMER_DEPARTMENTS : used_by
    SUPPORT_ROLES ||--o{ SUPPORT_ASSIGNMENTS : held_by
    CUSTOMERS ||--o{ SUPPORT_TASKS : tasks
    SUPPORT_TASKS ||--o{ SUPPORT_FILES : proof
    CUSTOMERS ||--o{ WEEKLY_LOGS : weekly
    USERS ||--o{ NOTIFICATIONS : inbox
```

#### 2.7.2 Text map by domain

- **Identity & access:** users → roles (permission set) ↔ permissions; per-user overrides `access_rules`; grants `user_project_access`, `user_customer_access`; sessions `auth_sessions` → `refresh_tokens`; `login_history`, `password_reset_tokens`, `mfa_backup_codes`, `calendar_feeds`, `user_prefs`, `app_settings`.
- **Masters:** countries; customers (→ country, → WFX team, → customer team); products (→ colors, sizes, variants); departments; locations (→ country, → calendar); customer_products, customer_locations; calendars (→ weekly offs, holidays); status_configs; custom_field_definitions/values; milestone_templates (→ items); view_defs; hierarchy_levels, escalation_levels; hierarchy_teams (→ levels → members); support_roles.
- **Project:** projects (→ customer, manager, calendar, primary location, team, plan view) with project_products, project_sites, project_locations, project_departments, project_workspaces, project_stage_history, project_versions, project_escalations, raci_assignments, dashboard_layouts/prefs, chat_messages/reads, project_org_* canvas.
- **Plan:** project_phases → work_items (self-parent, dependencies, assignees, people, locations, detail sheet/rows, approvals, time entries, closures, escalations); date_revisions; automation_rules → rule_followups; register_items.
- **Trackers (project records):** tracker_events, approval_gates, gap_specifications, dependency_items, delivery_items, brd_requirements, helpdesk_items, discussion_items, scope_decisions, requirement_links (any↔any), action_items, coverage_activities, week_plan_items, uat_scenarios/defects/cycles/runs, integration_items, report_items; polymorphic comments & attachments (entity_type + entity_id).
- **Import:** import_batches → uploaded_sheets → detected_columns → column_mappings; validation_errors; import_row_references (→ any canonical record); mapping_templates; master_import_batches.
- **Notifications & reporting:** notifications, outbound_emails, outbound_whatsapp, task_escalations, task_closures, weekly_logs, audit_logs.
- **Support:** customer_departments, support_assignments, support_tasks → support_files; customers.support_columns.
- **Personal:** adhoc_tasks → adhoc_files.

**Polymorphic references (no FK, enforce in code):** `comments`, `attachments`, `custom_field_values`, `date_revisions`, `requirement_links`, `import_row_references`, `audit_logs`, `action_items.source_*`, `week_plan_items.source_*`, `raci_assignments.subject_id`, `access_rules.scope_id`, `project_org_nodes.hierarchy_team_id`.

---

### 2.8 Enumerations and code sets (single catalogue)

Store the **code** (left); show the label. Where no label is listed, the UI shows the code humanised (badge colours: see §9).

#### 2.8.1 People, accounts, access

| Set | Values |
|---|---|
| Account type (`users.account_type`) | `admin`, `internal`, `customer`, `partner` |
| User status | `ACTIVE`, `SUSPENDED`, `DEACTIVATED`, `PENDING` |
| Default permission set for a new user by account type | admin→`super_admin`, internal→`consultant` (Team), customer→`customer_user`, partner→`consultant` |
| Project / customer access level | `full`, `view` |
| Access rule scope | `global`, `customer`, `project` |
| Access rule kind | `module`, `action`, `field`, `record`, `approval`, `assign` (UI cell kinds: action, approval, assign) |
| Access rule effect | `allow`, `deny` |
| Field mode | `hidden`, `read`, `edit` |
| Record action | `view`, `edit`, `delete` |
| "Dangerous" actions (extra warning in UI) | `delete`, `manage`, `configure`, `export` |
| Session revoke reason | `logout`, `logout_all`, `reuse`, `idle`, `expired`, `suspended`, `password`, `admin` |
| Login failure reason | `bad_credentials`, `locked`, `mfa_failed`, `suspended`, `deactivated`, `pending` |
| Login flag | `new_device`, `locked`, `many_failures` |

#### 2.8.2 Designations (`users.designation`)

Full-access designations (an internal account with one of these = full admin access): `COO`, `VP`, `AVP`, `AM`, `Dev VP`, `Dev AVP`, `Dev AM`, `QA VP`, `QA AVP`, `QA AM`, `Management / Executive`, `Product specialist`.

Other listed designations: `PM`, `Product manager`, `Product owner`, `SR. Consultant`, `Consultant`, `Lead Business analyst`, `Business analyst`, `Associate Business analyst`, `Customer contact`. (Also present in the ladder/demo data: `APM`, `PMO Lead`, `Developer`, `QA`, `Management`, `Team member`, `Coordinator`.)

Designation → permission set (case-insensitive): full-access designations → `super_admin`; `pm`, `product manager` → `project_manager`; `product owner`, `sr. consultant`, `consultant`, `lead business analyst`, `business analyst`, `associate business analyst` → `consultant`; `customer contact` → `customer_user`. Others keep their current set.

#### 2.8.3 Masters

| Set | Values |
|---|---|
| Master status (customers, products, locations, calendars) | `ACTIVE`, `INACTIVE` |
| Department status | `ACTIVE`, `INACTIVE`, `DRAFT` |
| Customer type | `Textile / Fabric`, `Apparel`, `Vertical`, `Sourcing`, `Apparel Manufacturing`, `Brands`, `Home Furnishings` (matched case-insensitively) |
| Customer / department engagement | `implementation`, `support`, `on_hold`, `drop` |
| Support type | `straight`, `low`, `med`, `high`, `complex` |
| Report priority | `low`, `med`, `high`, `on_hold` |
| Auto-code prefixes | customers `CUS-0001`, products `PRD-0001`, locations `LOC-0001`, projects `PRJ-0001` (4 digits; next = highest existing numeric suffix with that prefix + 1; legacy free codes ignored) |
| Free code pattern | `^[A-Za-z0-9_.\-]+$`, 1–50 chars |
| Holiday type | `PUBLIC`, `CUSTOMER`, `LOCATION`, `PROJECT` |
| Day type (calendar engine) | `WORKING`, `WEEKLY_OFF`, `PUBLIC`, `CUSTOMER`, `LOCATION`, `PROJECT` |
| Weekday | 0 Mon, 1 Tue, 2 Wed, 3 Thu, 4 Fri, 5 Sat, 6 Sun |
| Flex field type / slots | `dropdown`, `date`, `text`; slots 1–5 each |
| Hierarchy team kind | `wfx`, `customer`, `product` |
| Product groups (`products.category`) | `ERP` (ERP, Finance, Base), `PLM`, `PPC` (product `PLAN`); free text, others allowed |

#### 2.8.4 Projects and plan

| Set | Values |
|---|---|
| Project status | `DRAFT`, `ACTIVE`, `ON_HOLD`, `CLOSED` (legacy text mapped, see 2.4.1) |
| Project date rule | `pm_applies`, `always_request` |
| Notice waits (`notice_pm_after`, `notice_top_after`, rule waits) | `0` "straight away" (rules only), `1` "1 day", `2`…`6` "n days", `1w` "1 week", `2w` "2 weeks", `1m` "1 month", `off` "never" |
| Status category | `not_started`, `in_progress`, `done`, `blocked`, `cancelled` |
| Status entity types | `work_item`, `milestone`, `delivery_item`, `dependency`, `helpdesk_item`, `integration_item`, `report_item`, `approval_gate` |
| Work item kind | `task`, `milestone` |
| Delivery mode | `onsite`, `online` |
| Assignee role | `owner`, `helper` |
| Task person kind | `responsible`, `notification` |
| Dependency type | `FS` |
| Date revision status | `proposed`, `approved`, `rejected` |
| Task approval status | `pending`, `approved`, `rejected`, `cancelled` |
| RACI role / subject | `R`,`A`,`C`,`I` / `project`,`phase`,`task`,`milestone` |
| Register kind & statuses | risk: `open`,`mitigating`,`closed`; issue: `open`,`in_progress`,`resolved`; decision: `proposed`,`decided`,`superseded`; assumption: `open`,`confirmed`,`invalid` |
| Impact / likelihood | `low`(1), `medium`(2), `high`(3) |
| Automation trigger | `status_changed`, `finish_moved_later`, `task_created` |
| Automation action | `notify`, `flag_risk` |
| Column types (project plan columns, support columns) | `text`, `number`, `date`, `select` |
| Column types (views, task detail sheets) | `text`, `longtext`, `date`, `number`, `select`, `person` |
| View kind | `plan`, `detail` |
| Ad-hoc task status | `open`, `done` |
| Weekly log kind / status | `customer_update`, `management_review` / `draft`, `sent`, `reviewed` |
| Lifecycle actions | `archive`, `restore`, `delete`, `purge`, `duplicate` |
| Lifecycle query modes | `active`, `archived`, `deleted`, `all` |

#### 2.8.5 Project records

| Set | Values |
|---|---|
| Pending with (dependency_items) | `customer`, `wfx`, `external`, `internal` |
| Approval gate statuses | see 2.9.7 (category set as above) |
| Discussion status | `open`, `decided`, `closed` |
| Scope decision approval | `pending`, `approved`, `rejected` |
| Helpdesk kind | `ops_brd`, `open_point` |
| Requirement link type | `same_ticket`, `parent_child`, `brd_discussion`, `related` |
| Action item status / priority | `open`,`in_progress`,`escalated`,`resolved` / `low`,`medium`,`high`,`critical` |
| Week plan status | `planned`, `in_progress`, `done` |
| UAT result | `not_run`, `in_progress`, `passed`, `failed`, `blocked`, `retest` |
| UAT defect severity / status | `low`,`medium`,`high`,`critical` / `open`,`in_fix`,`retest`,`closed`,`rejected` |
| UAT cycle status | `planned`, `active`, `closed` (target pass rate default 95) |
| Integration direction | `inbound`, `outbound`, `bidirectional` |
| Report type / complexity | `report`,`print`,`form`,`dashboard`,`other` / `low`,`medium`,`high` |
| Dashboard layout scope | `personal`, `project`, `management` |
| Dashboard chart types | `bar` "Bars", `donut` "Donut", `table` "Table" |

UAT result import synonyms (lower-cased, whitespace collapsed): **passed** ← pass, p, ok, success, successful, accepted, signed off, closed; **failed** ← fail, f, ng, rejected, not ok; **blocked** ← on hold, hold, cannot test; **retest** ← re test, re-test, to be retested, retest required, fixed; **in_progress** ← in-progress, wip, testing, started, ongoing, partially passed; **not_run** ← not started, pending, yet to start, open, new, planned, empty.

#### 2.8.6 Imports

| Set | Values |
|---|---|
| Import batch status | `uploaded`, `analyzing`, `ready`, `failed`, `committed`, `rolled_back` |
| Import purpose | `new_tracker`, `update`, `snapshot` |
| Mapping level | `high`, `medium`, `low`, `none` |
| Mapping status | `suggested`, `confirmed`, `ignored`, `unmapped` |
| Mapping source | `auto`, `history`, `template`, `user` |
| Validation severity | `error`, `warning`, `info` |
| Row reference action | `created`, `updated`, `skipped` |
| Master import mode / status | `masters`, `derive` / `committed`, `rolled_back` |
| Import entity keys | `plan_task`, `tracker_event`, `approval_gate`, `gap_specification`, `dependency_item`, `delivery_schedule`, `tech_tracker`, `brd_requirement`, `helpdesk_ops_brd`, `ops_open_point`, `discussion_item`, `scope_decision`, `uat_scenario`, `integration_item`, `report_item` |
| Setup-workbook owner types | `WFX`, `Customer`, `Partner` |

#### 2.8.7 Notifications, org canvas, support

| Set | Values |
|---|---|
| Notification kind | `escalation`, `digest`, `info` (plus sender-specific short kinds) |
| Outbox status (e-mail & WhatsApp) | `sent`, `failed`, `not_configured` |
| WhatsApp kinds | `assignment`, `delay3`, `delay5`, `escalation`, `approval`, `weekly`, `mention` |
| Canvas side | `wfx`, `customer` |
| Org node kind | `department`, `team`, `subteam`, `person`, `role`, `group` |
| Org link kind | `reporting`, `membership`, `collaboration`, `support`, `assigned`, `custom` |
| Org section kind | `section`, `note` |
| Support role side | `support`, `implementation`, `management` |
| Support task status | `open`, `in_progress`, `waiting_customer`, `done`, `cancelled` |
| Support task priority | `low`, `medium`, `high`, `critical` |
| Issue type | `alert_improvement`, `bug`, `ccr`, `configuration`, `data_update`, `explanation`, `new_development`, `performance`, `product_improvement` |
| Raised by | `client`, `impl` |
| Pending with (support) | `support`, `tech`, `client`, `impl` |
| Assigned team | `impl`, `support` |

---

### 2.9 Seed data

Seeding is **idempotent** and runs on every application start (`app/seed.py::seed`). It adds only what is missing; anything an Admin edited is never overwritten. Order:

1. Countries → 2. Default calendar → 3. Hierarchy ladder + escalation steps → 4. Default departments → 5. Default milestone template → 6. Permissions catalogue → 7. Permission sets (roles) → 8. One-time upgrade steps (flags in `app_settings`) → 9. Status dictionary → 10. Bootstrap admin.

Support roles are seeded lazily, on first use of the support module (2.9.12).

#### 2.9.1 Countries
Full ISO 3166-1 alpha-2 list (≈250 rows; English short names, e.g. `AF Afghanistan`, `AX Åland Islands`, …, `IN India`, `SE Sweden`, `BD Bangladesh`, `HN Honduras`, …, `ZW Zimbabwe`), added for any code not yet present. Text aliases accepted when matching country names: usa→US, uk→GB, uae→AE, korea→KR, russia→RU, vietnam→VN, turkey→TR, czech republic→CZ, ivory coast→CI, "iran, islamic republic of"→IR, "bolivia, plurinational state of"→BO.

#### 2.9.2 Default calendar
| name | description | is_default | weekly offs | holidays |
|---|---|---|---|---|
| Default calendar | Monday to Friday working, Saturday and Sunday off | true | 5 (Sat), 6 (Sun) | none |

#### 2.9.3 Hierarchy ladder (`hierarchy_levels`, only when the table is empty)
| rank | name | description | designations |
|---|---|---|---|
| 1 | Management | Executive sponsors and senior leadership | COO, VP, AVP, Management |
| 2 | PMO Lead | Programme office; owns governance across projects | PMO Lead |
| 3 | Project Manager | Runs one project end to end | AM, PM, Product manager, Product owner |
| 4 | Assistant Project Manager | Supports the project manager | APM |
| 5 | Delivery Team | Consultants, business analysts, developers and testers | SR. Consultant, Consultant, Lead Business analyst, Business analyst, Associate Business analyst, Developer, QA |
| 6 | Customer Contacts | People on the customer side | Customer contact |

One-time step `phase9_designations` adds (when not already on any rung): Management += COO, VP, AVP; Project Manager += AM, Product manager, Product owner; Delivery Team += SR. Consultant, Lead Business analyst, Business analyst, Associate Business analyst.

#### 2.9.4 Escalation levels (with the ladder)
| rank | name | response_hours | default rung | description |
|---|---|---|---|---|
| 1 | L1 - Project Manager | 24 | Project Manager | First call when something is stuck |
| 2 | L2 - PMO Lead | 48 | PMO Lead | If L1 has not resolved it in time |
| 3 | L3 - Management | 72 | Management | Executive decision |

#### 2.9.5 Departments
| code | name |
|---|---|
| QA | Quality Assurance |
| IMPL | Implementation |

Added only when the code is missing (Admin may rename or deactivate them).

#### 2.9.6 Default milestone template
Name **"WFX ERP + MES + Finance implementation"**, description "The milestone list used on the Tegra project", `is_default = true`; created only when no template exists. Items (sort_order 1–13, `tasks = []`):
1. Project Kick Off
2. Business Blueprint - Initial Draft
3. Business Blueprint - Updated Draft
4. Blueprint Submission & Scope Conclusion
5. Integration & Report / Layout Mapping
6. Gaps Scope Documents
7. Data Migration
8. MES - Current State Assessment & Department Workshops
9. ERP Configuration & Build
10. MES + Finance - Development & Configuration
11. UAT - WFX ERP + MES + Finance
12. End User Training & Reports
13. Go-Live & Stabilization - PLM + ERP + PLAN + MES + Actual Costing

#### 2.9.7 Status dictionary (`status_configs`)
For **each** of `work_item`, `milestone`, `delivery_item`, `dependency`, `helpdesk_item`, `integration_item`, `report_item`:

| sort | code | label | category | color |
|---|---|---|---|---|
| 0 | not_started | Not Started | not_started | `#64748b` |
| 1 | in_progress | In Progress | in_progress | `#d97706` |
| 2 | done | Done | done | `#16a34a` |
| 3 | blocked | Blocked | blocked | `#dc2626` |
| 4 | cancelled | Cancelled | cancelled | `#94a3b8` |

For `approval_gate`:

| sort | code | label | category | color |
|---|---|---|---|---|
| 0 | not_submitted | Not submitted | not_started | `#64748b` |
| 1 | submitted | Submitted | in_progress | `#d97706` |
| 2 | under_review | Under review | in_progress | `#d97706` |
| 3 | changes_requested | Changes requested | blocked | `#dc2626` |
| 4 | approved | Approved | done | `#16a34a` |
| 5 | rejected | Rejected | blocked | `#dc2626` |

#### 2.9.8 Permissions catalogue (`permissions`)
**Legacy codes** (still checked by endpoints; a user holds one when they hold ALL its matrix cells):

| code | description | derived from cell(s) |
|---|---|---|
| users:read | View users | users.view |
| users:write | Create/edit users, reset passwords, grant project access | users.edit |
| master:read | View master data | masters.view |
| master:write | Create/edit master data (customers, products, locations, ...) | masters.edit |
| projects:read | View projects (scoped by project access) | projects.view |
| projects:create | Create / delete projects | projects.create |
| projects:write | Edit projects, products, sites (scoped by project access) | projects.edit |
| custom_fields:write | Configure flex fields | settings.configure |
| audit:read | Read audit log | audit.view |
| dashboards:export | Export dashboards to PowerPoint | dashboards.export |
| dashboards:manage | Create, edit and delete organisation-wide (management) dashboard layouts | dashboards.manage |
| comments:read | Read internal comments and attachments (customers cannot) | comments.view |
| comments:write | Add comments and attachments on records they can see | comments.create |
| plan:approve | Approve or reject date revisions | plan.approve |
| imports:read | View own / accessible Excel imports and templates | imports.view |
| imports:upload | Upload workbooks, edit mappings, validate and preview (no commit) | imports.import |
| imports:commit | Approve and commit an import into a project (project-scoped) | imports.approve |
| imports:rollback | Roll back a committed import | imports.manage |

**Matrix cells** `module.action`, description `"<module label>: <action label>"`. Action labels: view "View", create "Create", edit "Edit", delete "Delete / archive", assign "Assign", approve "Approve", import "Import", export "Export", manage "Manage", configure "Configure", share "Share for viewing".

| module | label | actions |
|---|---|---|
| masters | Master data | view, create, edit, delete, import, export |
| projects | Projects | view, create, edit, delete, assign, share |
| plan | Plan and dates | view, create, edit, delete, assign, approve, import, export |
| delivery | Delivery and development | view, create, edit, delete, assign, export |
| pending | Pending items | view, create, edit, delete, assign, export |
| uat | UAT scenarios and defects | view, create, edit, delete, assign, approve, export |
| reports | Reports, prints and integrations | view, create, edit, delete, approve, export |
| trackers | Trackers and sign-off dates | view, create, edit, delete, approve, export |
| dashboards | Dashboards | view, export, manage |
| raci | RACI | view, edit, assign |
| comments | Comments and files | view, create, delete |
| imports | Excel import | view, import, approve, manage |
| users | Users and access | view, create, edit, assign, manage |
| audit | Audit log | view, export |
| settings | Settings and flex fields | view, configure |
| plan_columns | Plan columns (task level): add, rename, hide, delete | configure |
| detail_columns | Task detail columns: add, rename, hide, delete | configure |
| plan_details | Task detail lines: add, edit, close, delete | edit |

Total: 18 legacy codes + 76 matrix cells. Evaluation rules: see §3.

#### 2.9.9 Permission sets (`roles`, all `is_system = true`)
**The five current sets** (the only ones created on a fresh install):

| code | display name | is_global_scope |
|---|---|---|
| super_admin | Full access | true |
| project_manager | Manager | false |
| consultant | Team | false |
| management | Viewer | true |
| customer_user | Customer | false |

Their permissions come from a **simple grid** (5 areas × 7 actions). Each tick expands to these matrix cells:

| Area (label) | view | create | edit | delete | assign | approve | export |
|---|---|---|---|---|---|---|---|
| projects (Projects) | projects.view, raci.view | projects.create | projects.edit, raci.edit | projects.delete | projects.assign, raci.assign, projects.share | – | – |
| work (Plan and work) | plan/delivery/pending/uat/reports/trackers .view, comments.view, imports.view | the 6 modules .create, comments.create, imports.import, plan.import | the 6 modules .edit, plan_details.edit, detail_columns.configure, plan_columns.configure | the 6 modules .delete, comments.delete | plan/delivery/pending/uat .assign | plan/uat/reports/trackers .approve, imports.approve | the 6 modules .export |
| dashboards (Dashboards) | dashboards.view | – | dashboards.manage | – | – | – | dashboards.export |
| masters (Masters) | masters.view | masters.create, masters.import | masters.edit | masters.delete | – | – | masters.export |
| admin (Administration) | users.view, audit.view, settings.view | users.create | users.edit, settings.configure, imports.manage | – | users.assign, users.manage | – | audit.export |

Ticks per set:

| Set | projects | work | dashboards | masters | admin |
|---|---|---|---|---|---|
| super_admin (Full access) | all | all | all | all | all |
| project_manager (Manager) | view, edit, assign | all 7 | view, export | view, create, edit, export | – |
| consultant (Team) | view | view, create, edit, assign, export | view, export | view | – |
| management (Viewer) | view | view, export | view, export | view, export | – |
| customer_user (Customer) | view | view, but **without** comments.view and imports.view (customers never see internal comments) | view | – | – |

**Retired sets** (created only in legacy/test mode; deleted on upgrade when no user holds them): `pmo` "PMO" (global), `assistant_pm` "Assistant Project Manager", `functional_consultant` "Functional Consultant", `developer` "Developer", `team_member` "Team member", `qa` "QA", `account_manager` "Account Manager" (global). Not needed on a fresh rebuild.

#### 2.9.10 One-time upgrade steps (`app_settings` keys, value `done`)
| key | what it did once |
|---|---|
| `phase6_pm_masters` | added masters.create, masters.edit to `project_manager` |
| `sets_v5` | reset the five sets to the simple grid; moved every user to a set by designation (customers → customer_user; fallback admin→super_admin, customer→customer_user, partner/internal→consultant); deleted unused retired sets; created product `BASE` "Base" (category ERP, description "ERP Base") when products exist and BASE is missing; filled empty categories ERP→ERP, FINANCE→ERP, BASE→ERP, PLM→PLM, PLAN→PPC |
| `phase7_flagged` | scanned projects and set `needs_review` on those breaking the new rules (Data Fix report) |
| `phase8_columns` | plan_columns.configure + detail_columns.configure to super_admin, pmo, project_manager, assistant_pm; detail_columns.configure to functional_consultant, developer, team_member, qa |
| `phase10_sets` | projects.share + plan_details.edit to super_admin, pmo, project_manager; plan_details.edit to assistant_pm; projects.share, plan_details.edit, plan_columns.configure, detail_columns.configure to account_manager; plan_details.edit, detail_columns.configure to consultant |
| `phase9_designations` | extended ladder designations (2.9.3) |

#### 2.9.11 Bootstrap administrator
When `ADMIN_PASSWORD` is configured (it must meet the minimum password length, otherwise start-up fails), a user is created with e-mail `ADMIN_EMAIL` (lower-cased), full name "Administrator", account_type `admin`, permission set `super_admin` — only if that e-mail does not exist yet. The password is set from env/config. Without it, a warning is logged and no admin is created.

#### 2.9.12 Support roles (on first use, when `support_roles` is empty)
| position | code | name | function | side | level |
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

#### 2.9.13 Other built-in defaults
- New task detail sheet columns: see 2.4.17.
- Built-in plan columns (Views master): Product, Owner, Responsible, Notification user, Location, Mode, Planned, Revised, Actual, Status, Remarks, Attachments, Assigned.
- Suggested project org departments: ERP, Finance, PLM, PPC, Customer.
- Every new project gets a `project_workspaces` row.

#### 2.9.14 Demo data (`python -m app.seed_demo [phase…]`, development only)
Additive. Every demo user's password comes from the `DEMO_PASSWORD` environment variable (no users are created without it); demo accounts are refused when the environment is `production`. All demo addresses use reserved example/test domains.

| Phase | Adds |
|---|---|
| `phase1` | Customers `AURORA` "Aurora Apparel Pvt Ltd" (India, contact Ravi Mehta) and `NORDIC` "Nordic Knitwear AB" (Sweden, contact Elin Berg). Users: Priya Sharma (internal, PM, project_manager), Arjun Rao (internal, APM, project_manager), Meera Nair (internal, Developer, developer), Ravi Mehta (customer AURORA, customer admin, customer_user), Sana Iqbal (customer AURORA, customer_user). |
| `auth` | Customer `ACME` "Acme Industries (demo)" (India). Six sign-in accounts: Demo Admin (admin, super_admin), Demo PM (internal, PM, project_manager), Demo APM (internal, APM, assistant_pm), Demo Customer (customer ACME, customer_user), Demo Suspended (internal, Coordinator, developer, status SUSPENDED), Demo Admin (2-step) (admin, MFA on with a public development-only secret, backup codes printed once). All with `must_change_password = false`. |
| `phase6` | Runs phase1; ensures ACME; links customer countries; locations (auto LOC codes, address "{city} industrial area"): Bengaluru Head Office (Bengaluru, IN), Tiruppur Knitting Unit (Tiruppur, IN), Stockholm Design Studio (Stockholm, SE), Dhaka Garment Plant (Dhaka, BD), San Pedro Sula Plant (San Pedro Sula, HN). Customer-location maps: AURORA ← Bengaluru Head Office, Tiruppur Knitting Unit; NORDIC ← Stockholm Design Studio, Dhaka Garment Plant; ACME ← San Pedro Sula Plant. |
| `phase7` | Runs phase6. Default calendar gets 10 PUBLIC holidays for the current year: New Year's Day (1 Jan), Republic Day (26 Jan), Good Friday (Easter − 2), Easter Monday (Easter + 1), Labour Day (1 May), Independence Day (15 Aug), Gandhi Jayanti (2 Oct), Christmas Day (25 Dec), Boxing Day (26 Dec), Year-end holiday (31 Dec). Products ERP, PLM, FINANCE, MES (if present) mapped to AURORA and NORDIC. Calendar "Aurora factory calendar" ("Aurora works Monday to Saturday; Sunday is the weekly off"; weekly off Sunday; CUSTOMER holiday 15 Mar "Aurora foundation day"; LOCATION holiday 14 Apr "Tiruppur local festival"). Projects (PRJ codes; owner = first active internal user): Aurora ERP Rollout (AURORA, ACTIVE, start today−60, go-live today+180, grace 5, Aurora calendar, ERP+FINANCE); Aurora PLM Implementation (AURORA, DRAFT, +30/+240, grace 10, Aurora calendar, PLM); Nordic ERP and MES (NORDIC, ON_HOLD, −120/+90, grace 3, default calendar, ERP+MES); Nordic Finance Close (NORDIC, CLOSED, −300/−30, grace 0, default calendar, FINANCE). Each gets up to 2 customer locations (first = primary), a workspace, and full access for the owner when the owner is not global. |
| `trio` | Users Gaurav (admin, super_admin), Nishant (internal, PM, project_manager), Vaibhav (internal, Team member, team_member); hierarchy team "Trio team" ("Nishant manages, Vaibhav builds") with levels Manager (Nishant) and Developer (Vaibhav). |

---

### 2.10 Migration history (Alembic, `backend/alembic/versions`)

Linear chain 0001 → 0063. A new database can be created straight at head; this list explains why each column exists.

| # | Summary |
|---|---|
| 0001 | Phase 1 foundation: audit_logs, customers, departments, locations, permissions, products, roles, role_permissions, status_configs, custom_field_definitions/values, users, projects, resources, project_products, project_sites, user_project_access |
| 0002 | Excel intelligence + imported records: mapping_templates, import_batches, uploaded_sheets, detected_columns, column_mappings, validation_errors, import_row_references, project_phases, work_items, tracker_events, approval_gates, gap_specifications |
| 0003 | Planning: date_revisions, dependency_items, work_item_dependencies; revised dates on work items; project grace days |
| 0004 | delivery_items, brd_requirements, helpdesk_items, discussion_items, scope_decisions, requirement_links |
| 0005 | Archive/trash columns on record tables; comments, attachments, action_items |
| 0006 | work_items.percent_complete |
| 0007 | Approval gate category; coverage_activities; week_plan_items |
| 0008 | dashboard_layouts, dashboard_prefs |
| 0009 | uat_scenarios, uat_defects, integration_items, report_items |
| 0010 | Extra tracker columns on integration_items and uat_scenarios |
| 0011 | master_import_batches |
| 0012 | projects.current_stage, phase/task grace_days, work_items.delay_reason; customer_products, project_stage_history, raci_assignments |
| 0013 | Account model: users.account_type/designation/customer_id/is_customer_admin; customers.contact_name/contact_email |
| 0014 | roles.is_system, user_project_access.access_level, user_customer_access |
| 0015 | User status & security columns; auth_sessions, refresh_tokens, login_history, password_reset_tokens, mfa_backup_codes, app_settings |
| 0016 | access_rules; users.access_version |
| 0017 | countries, product_colors/sizes/variants, customer_locations; fuller customers/products/locations; placeholder e-mails for customers without one |
| 0018 | calendars, calendar_weekly_offs, calendar_holidays, project_locations, project_workspaces; fuller project record; "Planned" → DRAFT |
| 0019 | hierarchy_levels, escalation_levels, project_escalations, work_item_assignees |
| 0020 | Customer type & notification e-mails, product vendor/details, project_departments; **resources dropped** |
| 0021 | milestone_templates, milestone_template_items; work_items.responsible_user_id / notification_user_id |
| 0022 | locations.calendar_id |
| 0023 | hierarchy_teams, hierarchy_team_levels, hierarchy_team_members; projects.team_id |
| 0024 | notifications, outbound_emails, task_escalations; work_items.escalation_step/escalated_at |
| 0025 | work_item_people, work_item_locations (single values copied in) |
| 0026 | user_prefs |
| 0027 | task_detail_sheets, task_detail_rows |
| 0028 | hierarchy_team_members.reports_to_user_id |
| 0029 | register_items, calendar_feeds |
| 0030 | task_approvals |
| 0031 | automation_rules |
| 0032 | users/customers.whatsapp_number; outbound_whatsapp |
| 0033 | projects.date_rule |
| 0034 | Speed indexes (composite indexes listed in 2.4/2.6); PostgreSQL pg_trgm GIN indexes on work_items.title, projects.name, users.full_name, customers.name |
| 0035 | audit_logs.project_id (+ index, back-filled) |
| 0036 | Data repair: full project access for team members / task holders who lacked it (no schema change) |
| 0037 | chat_messages, chat_reads |
| 0038 | customers.country_ids |
| 0039 | departments.status |
| 0040 | start_date on integration_items and report_items |
| 0041 | project_versions |
| 0042 | hierarchy_teams.kind, customer_id |
| 0043 | view_defs; projects.plan_view_id |
| 0044 | customers.wfx_team_id, customer_team_id |
| 0045 | projects.plan_columns; work_items.extra |
| 0046 | adhoc_tasks, adhoc_files |
| 0047 | task_closures, weekly_logs; outbound_emails.attachment_count/weekly_log_id; hierarchy_team_levels.is_management |
| 0048 | project_org_departments, project_org_teams, project_org_nodes |
| 0049 | Project tree: project_org_nodes.team_id nullable + color |
| 0050 | project_org_nodes.hierarchy_team_id |
| 0051 | projects.plan_layout |
| 0052 | hierarchy_teams.tree |
| 0053 | uat_cycles, uat_runs |
| 0054 | projects.notice_pm_after / notice_top_after; rule_followups |
| 0055 | Effort: projects.effort_budget_md/hours_per_day/effort_baseline_*; work_items.effort_*; time_entries |
| 0056 | dependency_items.department_id, last_notified_at, notify_count |
| 0057 | Canvas: node layout columns; project_org_links, project_org_sections, project_org_canvas, project_org_versions |
| 0058 | customers.engagement/support_type; support_roles, customer_departments, support_assignments, support_tasks |
| 0059 | report_priority on customers and customer_departments |
| 0060 | Support task dashboard/plan fields, people, extra; support_files; customers.support_columns |
| 0061 | users.product_groups |
| 0062 | `side`/`customer_id` on org nodes/links/sections/versions; project_org_canvas.customer_view; customer_org_canvas |
| 0063 | users.photo, customers.photo; projects.copy_pending, copied_from_id |

**Angular notes:** the front end never talks to the database. Generate one TypeScript interface per table (UUIDs and ISO dates as `string`), and put every code set from §2.8 into a single `enums.ts` as string-literal unions plus label maps, so dropdowns, badges and validators all share one source.

---

### 2.11 Not determinable from the models alone
- `status_configs.entity_type` accepts any string; only the eight seeded types are known to be used.
- `notifications.kind` / `outbound_emails.kind` are free strings set by many senders; only `escalation`, `digest`, `info` are documented in the model.
- The value lists for `detected_columns.inferred_type` and `uploaded_sheets.classification` live in the Excel-intelligence module (see §4).
- `work_item_dependencies.dep_type` is sized for 2 letters, but only `FS` is used.

---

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

---

## 4. Masters, mappings, imports & Excel intelligence

**What this section covers**

- The shared rules that every master uses: automatic codes, optimistic locking, soft delete, the "in use" block, audit.
- Each master: Customers, Products (with colours, sizes and variants/SKUs), Locations, Countries, Departments, Status words (status configs), Calendars and holidays, Milestone templates, Flex (custom) fields.
- Mappings between masters: customer↔product, customer↔location, customer↔WFX/customer hierarchy team, location↔calendar, template task↔product.
- Drafts: records made by imports that wait for approval, approval, and "map a draft onto an existing record".
- Master import and export: the Excel template, matching, validation codes, commit, rollback.
- The one-file setup workbook (`/setup-workbook`), the project workbook (`/project-workbook`) and the tracker converter.
- The Excel Intelligence pipeline (`/imports`): reader → profiler → classifier → mapper → relations → transform/validate → committer → recommender, plus the fixed "Teggra plan template v1".
- The support allocation-sheet import and the support issues import (the screens themselves are in §8).
- Every screen: Master management (`/masters`), Products, Locations & calendars, Drafts, Milestone templates, the generic `/master/[entity]` screen, Flex fields, Import from Excel (`/excel-intelligence`) and the import review page.

Out of scope here: table DDL (§2), permission matrix and roles (§3), project create/edit and project screens (§5), how calendars drive scheduling (§6), dashboards that use imported data (§7), the Support module and Hierarchy master screens (§8), colours/tokens/components (§9).

---

### 4.1 Conventions shared by all masters

#### 4.1.1 API base and permissions

- Every path below is relative to `/api/v1`.
- Permission keys are matrix cells `<module>.<action>` (see §3). Older codes are still accepted as aliases. The aliases this section uses:

| Old code (alias) | Matrix cell(s) it means |
|---|---|
| `master:read` | `masters.view` (also grants `masters.export`) |
| `master:write` | `masters.edit` (via forward mapping it also grants `masters.create`, `masters.delete`, `masters.import`) |
| `imports:read` | `imports.view` |
| `imports:upload` | `imports.import` |
| `imports:commit` | `imports.approve` |
| `imports:rollback` | `imports.manage` |
| `custom_fields:write` | `settings.configure` |
| `projects:read` / `projects:write` / `projects:create` | `projects.view` / `projects.edit` / `projects.create` |

- The role `project_manager` additionally has `masters.create` and `masters.edit`.
- If a permission is missing, the API returns 403 `"Missing permission: <key>"`.
- **Route guard (frontend):**
  - `/masters*` and `/master/*` need `master:read` ("Masters").
  - `/excel-intelligence*` needs `imports:read` ("Import").
  - `/admin/flex-fields` needs `custom_fields:write` ("Flex fields").
- **Navigation group "Masters"** (icon Database, shortcut `G M`):

| Child | Route |
|---|---|
| Customers | `/masters` |
| Products | `/masters/products` |
| Locations & calendars | `/masters/locations` |
| Drafts to review | `/masters/drafts` |
| Milestone templates | `/masters/templates` |
| Departments | `/master/departments` |
| Status words | `/master/status-configs` |

- **Other navigation entries:** "Import" → `/excel-intelligence` (shortcut `G I`); "Flex fields" sits under Admin.
- Matching the active child: the most specific child wins, so `/masters/calendars` highlights "Locations & calendars", not "Customers".

#### 4.1.2 Status, soft delete and `is_active`

- Customers, Products, Locations and Departments carry `status` ∈ `ACTIVE | INACTIVE | DRAFT` (string, max 10). `is_active` is kept in step with it: `is_active = (status == "ACTIVE")`.
- Nothing is hard-deleted from the main master screens. "Deactivate" sets INACTIVE; "Activate" sets ACTIVE.
- `DRAFT` = created by an import or the tracker converter and waiting for approval (see 4.9). Drafts are hidden from normal pick lists that filter on `status=ACTIVE`.

#### 4.1.3 Automatic codes

- If the user leaves the code empty on create, the server assigns the next number:

| Master | Format |
|---|---|
| Customer | `CUS-0001` |
| Product | `PRD-0001` |
| Location | `LOC-0001` |

- Algorithm `next_code(prefix)`: take all existing codes matching `^{prefix}-(\d+)$`, find the max number, add 1, zero-pad to width 4. Codes that do not match the pattern (for example `TPLM`) are ignored when numbering.
- A user-supplied code must match `^[A-Za-z0-9_.\-]+$` (max 50). A duplicate gives 409 `"<Entity> code X already exists"`, e.g. `"Customer code ACME already exists"`.

#### 4.1.4 Optimistic concurrency

- Customers, Products, Locations and Calendars have an integer `version` (starts at 1).
- Every PATCH/PUT must send the `version` the client loaded. A different version returns:

```json
409 { "code": "version_conflict",
      "message": "Someone else changed this record while you were editing it. Reload to see their changes.",
      "current_version": 7 }
```

- A successful write does `version += 1` and returns the new row.
- UI on conflict:
  - toast (warning) `"Someone else changed this calendar. The latest version is shown."` for calendars, and the same idea elsewhere;
  - then reload the record.

#### 4.1.5 "In use" block (deactivate / unmap)

- A project is **active** unless `lower(status)` is one of `completed, closed, cancelled, canceled, archived, done`.
- Deactivating a customer, product or location that any active project uses is refused:

```json
409 { "code": "in_use",
      "message": "Cannot deactivate this customer: used by 2 active project(s) (ACME ERP, ACME MES...).",
      "blocking_projects": [ { "id": "...", "code": "PRJ-0003", "name": "ACME ERP", "status": "ACTIVE" } ] }
```

- The message lists the first 3 names, then "...". The `what` text is `deactivate this customer` / `deactivate this product` / `deactivate this location`.
- Unmapping a product/location from a customer is refused when one of **that customer's** active projects uses it: `"Cannot unmap: used by N active project(s) of this customer."` (same `in_use` shape).
- UI: a dialog titled "Still in use" lists the blocking projects (code · name · status) with the text "Active projects: … Close or complete them first."

#### 4.1.6 Audit

Every create/update/deactivate/map/unmap/import/rollback writes an audit row (entity, id, action, before/after); see §1.

#### 4.1.7 Field-level visibility (customers)

The customer list/detail removes fields that the caller's field modes hide (see §3 field security):

- hiding `country` also hides `country_id`, `country_code` and `flag`;
- hiding `contact_email` also hides `email_missing`.

PATCH checks each sent field is writable for the caller.

---

### 4.2 Countries (read-only reference list)

| Item | Value |
|---|---|
| Endpoint | `GET /countries?q=` (any signed-in user) |
| Response | `{ items: [ { id, code (ISO-2), name, flag (emoji) } ] }`, ordered by name; `q` matches code or name |
| Source | Seeded ISO list (§2). No UI to edit. |
| Used by | Customer "Countries" multi-select, Location "Country" combobox |

---

### 4.3 Customers

**Purpose:** the client companies the PMO serves. A customer owns projects, has mapped products and locations, users (customer accounts), a WFX team and a customer team in the hierarchy, a support profile and notification e-mails.

#### 4.3.1 Fields

| Field (API) | UI label | Type | Required | Default | Validation / max |
|---|---|---|---|---|---|
| `code` | Customer ID | string | no (auto) | `CUS-000N` | ≤50, `^[A-Za-z0-9_.\-]+$`, unique; shown only on create; input is uppercased; placeholder "Leave empty to number it automatically"; read-only afterwards |
| `name` | Customer name | string | **yes** | – | 1–200 |
| `customer_type` | Customer type | select | no | null ("Not set") | ≤40; must be one of CUSTOMER_TYPES (case-insensitive) else 422 `"Customer type must be one of: …"` |
| `country_ids` | Countries | multi-select of countries | no | [] | ≤60 ids; unknown id → 422 `"Unknown country"`. The first id is stored as `country_id`; the text column `country` holds the joined names |
| `contact_name` | Primary contact | string | no | – | ≤150 |
| `contact_email` | E-mail | e-mail | no (API) | – | lowercased; placeholder domain → 422 `"Enter a real contact e-mail address"`; used by another customer → 422 `"Another customer already uses this contact e-mail"` |
| `phone` | Phone | string | no | – | ≤40 |
| `whatsapp_number` | WhatsApp | string | no | – | ≤40; spaces, dashes and brackets removed, then must match `^\+[1-9]\d{7,14}$` else 422 `"Use an international WhatsApp number such as +919876543210"` |
| `notification_emails` | Extra notification e-mails | list of e-mail | no | [] | request ≤40; cleaned (lowercase, de-duplicated, primary contact removed); >20 → 422 `"A customer can have at most 20 extra notification e-mails"`; placeholder → `"Enter real e-mail addresses"` |
| `engagement` | Customer is in | select | no | null | `implementation \| support \| on_hold \| drop`, else `"Pick Implementation, Support, On hold or Drop"` |
| `support_type` | Support type | select | no | null | `straight \| low \| med \| high \| complex`, else `"Pick a support type"` |
| `report_priority` | Report priority | select | no | null | `low \| med \| high \| on_hold`, else `"Pick a report priority"` |
| `wfx_team_id` | WFX team | ref hierarchy team (kind `wfx`) | no | null | wrong kind → 422 `"Choose a WFX team from the Hierarchy master"` |
| `customer_team_id` | Customer team | ref hierarchy team (kind `customer`, same customer or none) | no | null | otherwise 422 `"Choose a customer team from the Hierarchy master"` |
| `status` | Status | read-only on the form | – | ACTIVE | ACTIVE/INACTIVE/DRAFT; changed with Deactivate/Activate buttons |
| `photo` | (header avatar) | image | no | – | upload via `PUT /customers/{id}/photo` |
| `support_columns` | – | JSON | – | – | used by §8 |
| `version` | – | int | – | 1 | optimistic locking |

**Placeholder e-mail rule:** an address is treated as "missing" when it is blank or ends with `@placeholder.invalid`. The list returns `email_missing: true` for such rows. The UI shows an amber pill "Email missing" (tooltip "Add the primary contact email: the customer cannot be saved without it").

#### 4.3.2 Dropdown values

| Dropdown | Value → Label (tone) |
|---|---|
| Customer type (`GET /customers/types`, also hard-coded `CUSTOMER_TYPES`) | `Textile / Fabric`, `Apparel`, `Vertical`, `Sourcing`, `Apparel Manufacturing`, `Brands`, `Home Furnishings` (value = label); plus empty "Not set" |
| Customer is in (`engagement`) | `implementation` → "Implementation" (brand), `support` → "Support" (info), `on_hold` → "On hold" (warning), `drop` → "Dropped" (danger) |
| Support type | `straight` → "Straight", `low` → "Low", `med` → "Medium", `high` → "High", `complex` → "Complex" |
| Report priority | `low` → "Low", `med` → "Medium", `high` → "High", `on_hold` → "On hold" |
| Status filter (list) | Active / Inactive / All |

#### 4.3.3 Endpoints

| Method & path | Permission | Request | Response / notes |
|---|---|---|---|
| `GET /customers/types` | signed in | – | `["Textile / Fabric", …]` |
| `GET /customers` | `masters.view` (a customer account sees only its own customer, without the permission) | `q` (code, name, contact_email, contact_name; case-insensitive contains), `customer_type`, `status`, `country_id` (matches `country_id` or inside `country_ids`), `is_active`, `sort` = `name`(default) \| `code` \| `created` \| `status` \| `country`, `dir` = asc\|desc, `page` (1-based), `size` (default 50, max 200) | `{ items, total, page, size }`. Row: id, code, name, country_id, country, country_ids, countries[{id,name,code,flag}], country_code, flag, contact_name, contact_email, email_missing, phone, whatsapp_number, customer_type, notification_emails, engagement, support_type, report_priority, wfx_team_id, customer_team_id, status, is_active, version, product_count, location_count, user_count, project_count, photo_url (`/api/v1/customers/{id}/photo?v=<stamp>` or null), field_modes |
| `GET /customers/{id}` | same | – | same row; a customer user asking for another customer gets 404 `"Customer not found"` |
| `POST /customers` | `masters.create` | CustomerIn (fields above) | 201 row. 409 duplicate code; 409 `"Customer: a record with the same value already exists"` on other unique clashes |
| `PATCH /customers/{id}` | `masters.edit` | `{ version, …any fields, status?, wfx_team_id?, customer_team_id? }` | row; setting `status: "INACTIVE"` runs the in-use check |
| `GET /customers/{id}/products` | `masters.view` | – | `{ items: [ { id, code, name, category, status } ] }` sorted by name |
| `POST /customers/{id}/products` | `masters.edit` | `{ ids: [uuid] }` (1–500) | 201 `{ mapped: n }` |
| `POST /customers/{id}/products/unmap` | `masters.edit` | `{ ids: [uuid] }` | `{ unmapped: n }` |
| `GET /customers/{id}/locations` | `masters.view` | – | `{ items: [ { id, code, name, city, country, status } ] }` |
| `POST /customers/{id}/locations` | `masters.edit` | `{ ids }` | 201 `{ mapped }` |
| `POST /customers/{id}/locations/unmap` | `masters.edit` | `{ ids }` | `{ unmapped }` |
| `GET /customers/{id}/users` | `users.view` | – | `{ items: [ { id, full_name, email, status, is_customer_admin, designation } ] }` |
| `GET /customers/{id}/projects` | `projects.view` | – | the customer's projects (code, name, status, dates) |
| `PUT /customers/{id}/photo` | `masters.edit` | multipart `file` (image) | `{ photo_url }` |
| `DELETE /customers/{id}/photo` | `masters.edit` | – | 204 |
| `GET /customers/{id}/photo` | signed in | – | image bytes (cache-busted by `?v=`) |

**Map/unmap errors**

| Case | Status | Message |
|---|---|---|
| An id is not a product/location | 422 | `"Unknown product in the list"` / `"Unknown location in the list"` |
| Target is INACTIVE (or DRAFT) | 422 | `"<name> is inactive and cannot be mapped"` |
| Already mapped | 409 | `{ code: "already_mapped", message: "Already mapped to <customer>: <names>", ids }` |
| Unmapping something not mapped | 404 | `"Some of these are not mapped to <customer>"` |
| Used by this customer's active project | 409 | `in_use` (4.1.5) |

#### 4.3.4 Mapping rules (what the mappings mean)

1. **Customer ↔ Product** (table `customer_products`, unique pair, cascade on delete). A project of customer C may only use products mapped to C. On project save, an unmapped product gives `"Not mapped to <customer>: <codes>"`; an inactive product gives `"Inactive product: …"` (§5).
2. **Customer ↔ Location** (table `customer_locations`): the same rule for project sites.
3. **Customer → WFX team / Customer team:** the root teams of the hierarchy (§8). A customer team must belong to this customer (or to no customer).
4. **Location → Calendar:** each location may name a holiday calendar; projects pick their calendar from their sites (§6).
5. **Milestone template task → Product:** a starter task tied to a product is created only when the project has that product (4.8).
6. **Customer ↔ Department** (support allocation, `customer_departments`): created by the allocation import (4.13) and by the Customer Hub (§8).

#### 4.3.5 Screen: Master management (`/masters`)

Two-column layout: a customer list on the left and the selected customer on the right.

**Page header**
- Title "Master management".
- Actions: "Export" (customers Excel), "Import" (masters importer dialog), "New customer".

**Left column – customer list**
- Search box (debounced 250 ms).
- Segmented toggle Active / Inactive / All (default Active).
- Count text.
- Page size 30, with a "Load more (N left)" button.
- Each row shows: avatar (photo or initials), name, `code · customer type`, and small counts of products and locations.
- The selected row is highlighted.
- Deep link `?customer=<id>` selects a customer.

**Right column – customer detail**
- Header: photo (upload/remove), name, code and status badge, plus buttons Edit, Deactivate (or Activate when inactive).
- Tabs: **Overview**, **Products**, **Locations**, **Hierarchy**, **Projects**. Hierarchy and Projects are hidden for customer-account users.

**Deactivate**
- Confirm dialog text: "The customer stays in the system with its history but is hidden from active lists. It cannot be deactivated while it has active projects."
- On 409 `in_use`, show the "Still in use" dialog.

**Create**
- "New customer" opens Overview in create mode.
- After saving: toast `"Customer {code} created. Now map its products, locations and hierarchy."`

**Overview tab** – three cards:

| Card | Fields |
|---|---|
| Identity | Customer name *, Customer ID (create only), Customer type (Not set + list), Countries (multi-select with flags) |
| Support | Customer is in, Support type, Report priority, Status (read-only badge) |
| Contact | Primary contact, E-mail, Phone, WhatsApp |

Client-side errors (shown before calling the API):
- "Enter the customer name"
- "The customer ID may use letters, digits, dot, dash and underscore only"
- "Enter a valid contact e-mail address"

**Products tab / Locations tab – `MappingPanel`**
- Two drop zones, "Available" and "Mapped". Drag a card across to map or unmap. Available items are loaded from `/products?size=200&status=ACTIVE` (or `/locations?…`).
- An "Add product(s)/location(s)" drawer has a searchable checkbox list.
- Changes are optimistic, with an Undo toast.
- Remove confirm: "It stops being available for this customer's projects. You can undo this right after."
- On 409 `in_use`, show the blocking-projects dialog and revert.

**Hierarchy tab** (`CustomerHierarchy`)
- A Customer / WFX switch, then a Team select filtered by `kind` (and for customer teams by this customer).
- Saving PATCHes `wfx_team_id` or `customer_team_id`.
- If no team exists, an empty message links to `/admin/hierarchy` (§8).

**Projects tab:** read-only list of the customer's projects with status, linking to §5.

> Angular notes: one `CustomersPageComponent` with a list signal plus a selected-customer signal; tabs as child routes or a `mat-tab-group`; use the CDK drag-drop `cdkDropListGroup` for the mapping panel; put the version check in an HTTP interceptor that maps 409 `version_conflict` to a toast plus reload.

---

### 4.4 Products (item master: colours, sizes, variants)

**Purpose:** the WFX software products sold to customers (e.g. PLM, ERP, Plan, WMS, MES, Finance + Actual Costing). Projects, tasks and tracker columns are per product. The colour/size/variant grid is a generic item-master feature.

#### 4.4.1 Fields

| Field | UI label | Type | Req. | Default | Validation |
|---|---|---|---|---|---|
| `code` (`product_code` alias in list) | Product ID | string | no | `PRD-000N` | helper "Optional, for example TPLM or ERP. Leave empty to get PRD-0001…"; pattern as 4.1.3; unique |
| `name` | Name | string | **yes** | – | 1–200; PATCH with blank → 422 `"Name is required"` |
| `category` | Category | string (free, with datalist from `/products/categories`) | no | – | ≤100; helper "For example PLM, ERP, MES, Finance." |
| `vendor` | Vendor | string | no | – | ≤120 |
| `description` | Short description | string | no | – | ≤500 |
| `details` | Product in detail | long text | no | – | ≤4000 |
| `status` | Status | select Active/Inactive | – | ACTIVE | helper "Inactive products cannot be mapped to customers. A product used by an active project cannot be deactivated." |
| `version` | – | int | – | 1 | – |

**Colours** (`product_colors`, unique per product on `color_code`):

| Field | Rule |
|---|---|
| `color_code` | 1–30, pattern `^[A-Za-z0-9_.\-]+$`; matched case-insensitively |
| `color_name` | 1–80 |
| `hex` | `^#[0-9A-Fa-f]{6}$`, stored lowercase; server default `#808080`; UI default for a new chip `#2f5a7a` |
| `sort_order` | position in the list |

- Limit: `max_product_colors = 10`, else `"A product can have at most 10 colors"`.
- Duplicate: `"Duplicate color code: X"`.
- UI auto-code: the first 4 alphanumerics of the colour name, uppercased.
- Chip text colour = `onColor(hex)`: relative luminance > 0.6 → `#111111`, else `#ffffff`.

**Sizes** (`product_sizes`):

| Field | Rule |
|---|---|
| `size_code` | 1–30, pattern `^[A-Za-z0-9_.\-/]+$` |
| `size_label` | ≤60 |

- Limit 25: `"A product can have at most 25 sizes"`.
- Duplicate: `"Duplicate size code: X"`.

Size presets (UI buttons, which add these sizes):

| Preset | Codes (labels) |
|---|---|
| S to XXL | S, M, L, XL, XXL |
| XXS to 5XL | XXS, XS, S, M, L, XL, XXL, 3XL, 4XL, 5XL |
| Waist 28 to 44 | 28, 30, …, 44 (label "Waist N") |
| Kids 2 to 12 yrs | 2Y, 3Y, … 12Y (label "Kids N yrs") |
| One size | OS ("One size") |

**Variants** (`product_variants`, unique `(product, color, size)`): `active` bool, `sku` (≤80, unique within the product).

#### 4.4.2 Endpoints

| Method & path | Perm | Body / params | Response / errors |
|---|---|---|---|
| `GET /products` | `masters.view` | `q` (code, name, category), `status`, `category`, `is_active`, `sort` = name\|code\|category\|created\|status, `dir`, `page`, `size`≤200 | row: id, code, product_code, name, description, category, vendor, details, status, is_active, version, color_count, size_count, customer_count |
| `GET /products/categories` | `masters.view` | – | `["ERP","MES",…]` distinct non-empty, sorted |
| `GET /products/{id}` | `masters.view` | – | row + `colors[]`, `sizes[]`, `limits: {colors:10, sizes:25}` |
| `GET /products/{id}/customers` | `masters.view` | – | customers using it |
| `POST /products` | `masters.create` | ProductIn | 201; 409 `"Product code X already exists"` |
| `PATCH /products/{id}` | `masters.edit` | `{version, …}` | in-use check on INACTIVE |
| `PUT /products/{id}/colors` | `masters.edit` | `{version, colors:[{color_code,color_name,hex}]}` | replaces the list; dropped colours are deleted with their variants |
| `PUT /products/{id}/sizes` | `masters.edit` | `{version, sizes:[{size_code,size_label}]}` | as colours |
| `GET /products/{id}/variants` | `masters.view` | – | `{colors, sizes, cells:[{color_id,size_id,active,sku}], active_count, total (=colors×sizes), sku_count, version}` |
| `PUT /products/{id}/variants` | `masters.edit` | `{changes:[{color_id,size_id,active?,sku?,clear_sku?}]}` (≤2000) | a missing cell is created (active unless given); 422 `"A change refers to a color or size that does not belong to this product"`; 409 `"SKU X is already used by another variant of this product"` |
| `POST /products/{id}/variants/generate` | `masters.edit` | `{fill_skus=true, activate_missing=true}` | creates all missing combinations; fills empty SKUs; returns grid + `created` + `skus_filled` |

SKU formula:

```
SLUG(x) = uppercase(x) with every non-alphanumeric run removed
sku     = f"{product.code}-{SLUG(color_code)}-{SLUG(size_code)}"
if taken in this product: append "-2", "-3", … until free
```

#### 4.4.3 Screens

**Products list (`/masters/products`)**
- Columns: Code, Name, Category, Status (sortable), Customers ("used by N customers").
- Filters: Status (Active / Inactive / All statuses), Category (All categories + list).
- Page size 20.
- Status badge: success when ACTIVE, neutral otherwise.
- Actions: New product, Export, Import.

**Product drawer** (wide, max ≈ 64 rem) with tabs:

| Tab | Content |
|---|---|
| Details | The fields above |
| Colors | Chip editor: name, code, hex picker; drag to reorder |
| Sizes | List editor plus preset buttons |
| Variants | Grid: colours as rows, sizes as columns |

Variants grid behaviour:
- A mode toggle: "Toggle" (click a cell to switch active) or "SKU" (type the SKU).
- Whole row and whole column toggles.
- A "Generate SKUs" button.
- Arrow-key navigation between cells.
- A legend under the grid.
- Counts: active / total, SKUs filled.

---

### 4.5 Locations

**Purpose:** customer sites / factories where work happens (project "Sites"), and the holiday calendar each one uses.

| Field | UI label | Type | Req. | Validation |
|---|---|---|---|---|
| `code` (`location_code`) | Location code | string | no (auto `LOC-000N`) | read-only after create; unique |
| `name` | Name | string | **yes** | 1–200 |
| `address` | Address | string | no | ≤300 |
| `city` | City | string | no | ≤100 |
| `country_id` | Country | combobox (countries) | no | must exist |
| `timezone` | Time zone | string | no | ≤64; helper "For example Asia/Kolkata." |
| `calendar_id` | Holiday calendar | select: "None (use the default calendar)" + ACTIVE calendars | no | non-active → 422 `"Choose an active holiday calendar"` |
| `status` | Status | Active/Inactive | – | in-use check on INACTIVE |

**Endpoints**
- `GET /locations`:
  - params `q` (code, name, city, address), `status`, `country_id`, `city`, `is_active`, `sort` name\|code\|city\|created\|status, `page`, `size`;
  - row: id, code, location_code, name, address, city, timezone, country_id, country, country_code, flag, status, is_active, version, calendar_id, calendar_name, customer_count.
- `GET /locations/{id}`, `GET /locations/{id}/customers`.
- `POST /locations` (`masters.create`) → 409 `"Location code X already exists"`.
- `PATCH /locations/{id}` (`masters.edit`, `version`).

**Screen `/masters/locations`**
- Shared page "Locations & calendars" with tabs **Locations** / **Calendars**. Switching tabs changes the URL to `/masters/locations` or `/masters/calendars`.
- Table columns: Code, Name, City, Country (flag + name), Status, Customers.
- A row opens a drawer with the fields above and "Used by N customers".

---

### 4.6 Departments

**Purpose:** functional departments (e.g. Merchandising, Production, Finance) used for support allocation (§8), setup workbook, blueprint sign-offs and draft creation.

| Field | Label | Type | Req. | Validation |
|---|---|---|---|---|
| `code` | Code | string | **yes** | ≤50, code pattern, unique |
| `name` | Name | string | **yes** | 1–200 |
| `is_active` | Active | checkbox | – | default true |
| `status` | – | ACTIVE/INACTIVE/DRAFT | – | DRAFT when created by an import |

**Endpoints** – generic CRUD at `/departments` (read `master:read`, write `master:write`):

| Method | Path | Notes |
|---|---|---|
| GET | `/departments?q&is_active&page&size` | `q` over code, name; ordered by created_at |
| GET | `/departments/{id}` | |
| POST | `/departments` | |
| PATCH | `/departments/{id}` | |
| DELETE | `/departments/{id}` | 204; if still referenced → 409 `"Department: duplicate value or invalid reference"` |

Screen: the generic `/master/departments` (4.12).

---

### 4.7 Status words (`status-configs`)

**Purpose:** configurable labels and colours for status codes per record type. Each status maps to a fixed **category** that drives logic (done / blocked counts, etc.).

| Field | UI label | Type | Req. | Validation |
|---|---|---|---|---|
| `entity_type` | Entity ("Applies to" in Excel) | string | **yes** | 1–50, e.g. `work_item` |
| `code` | Code | string | **yes** | 1–50; unique with entity_type |
| `label` | Label | string | **yes** | 1–100 |
| `category` | Category | select | **yes** | `not_started`, `in_progress`, `done`, `blocked`, `cancelled` (DB CHECK) |
| `color` | Colour (bars and badges) | colour picker | no | ≤20; empty = "default colour" (picker shows `#94a3b8`) |
| `sort_order` | Sort order | number | no | default 0 |

- Endpoints: generic CRUD at `/status-configs` (same shape as departments).
- **Writes need the Super Admin role**, else 403 `"Only the Super Admin can change these"`. The UI hides write buttons unless `role == super_admin`.
- List rendering:
  - `color` as a dot plus hex, or the grey word "default";
  - `category` badge tones: done = green, in_progress = amber, blocked = red, others = slate; text has underscores replaced by spaces;
  - `entity_type` shown as a grey pill.

---

### 4.8 Calendars & holidays

**Purpose:** decide working days. Each project uses one calendar (§6). Locations can point to a calendar.

#### 4.8.1 Model

| Field | Type | Notes |
|---|---|---|
| `name` | string 1–120, unique | |
| `description` | ≤300 | |
| `is_default` | bool | exactly one default; seeded "Default calendar" (Mon–Fri working) |
| `status` | ACTIVE/INACTIVE | |
| `version` | int | |
| `weekly_offs` | list of weekday ints | 0 = Monday … 6 = Sunday; default `[5,6]` |
| holidays | rows | `date`, `name` (≤150), `type` ∈ `PUBLIC \| CUSTOMER \| LOCATION \| PROJECT`, `customer_id` / `location_id` / `project_id` |

Holidays are unique per (calendar, date, type, customer, location, project).

#### 4.8.2 Endpoints (`/calendars`; view `masters.view`, create/clone `masters.create`, edit `masters.edit`)

| Method & path | Body / params | Response / errors |
|---|---|---|
| `GET /calendars` | – | `{items:[{id,name,description,is_default,status,version,weekly_offs,holiday_count,project_count}]}`; default first, then by name |
| `GET /calendars/{id}?year=` | – | the same + `holidays:[{id,date,name,type,customer_id,location_id,project_id,customer_name,location_name,project_name}]` |
| `POST /calendars` | `{name, description?, weekly_offs?=[5,6]}` | errors `"Weekly offs are weekdays 0 (Monday) to 6 (Sunday)"`, `"A calendar cannot have every weekday off"`; 409 on duplicate name |
| `PATCH /calendars/{id}` | `{version, name?, description?, weekly_offs?, status?, is_default?}` | `"There must always be a default calendar. Make another calendar the default instead."` (unsetting default); `"The default calendar cannot be deactivated"`; deactivate while open projects use it → 409 `in_use` `"Used by N open project(s): names"` (open = status not `closed`). Setting `is_default:true` clears it on the others |
| `POST /calendars/{id}/clone` | `{name, include_holidays=true, year_shift=0}` | new calendar; with `year_shift`, dates move N years; 29 Feb → 28 Feb in non-leap years |
| `GET /calendars/{id}/holidays?year&type&q` | – | holiday rows |
| `POST /calendars/{id}/holidays` | `{version, holidays:[{date,name,type,customer_id?,location_id?,project_id?}]}` (1–500) | full calendar. Errors: `"A customer holiday needs the customer"` (same for location/project), `"customer_id is only for customer holidays"`, 409 `"{date} ({type}) is already a holiday in this calendar"` |
| `PATCH /calendars/{id}/holidays/{hid}` | `{version, date?, name?}` | 409 `"That date is already a holiday of this kind"` |
| `DELETE /calendars/{id}/holidays/{hid}?version=` | – | full calendar |
| `POST /calendars/{id}/holidays/import-csv` | `{version, csv (≤300 000 chars), dry_run=true}` | `{rows:[{line,date,name,type,status:"ok"\|"duplicate"\|"error",note}], summary:{ok,duplicate,error}, calendar?}` |
| `GET /calendars/{id}/preview?from&to&customer_id&location_id[]&project_id` | range ≤800 days | `{days:[{date,type:"WORKING"\|"WEEKLY_OFF"\|"PUBLIC"\|"CUSTOMER"\|"LOCATION"\|"PROJECT",name?}]}` |

**CSV import format**
- Header row must include `date` and `name`. Optional columns: `type` (default PUBLIC), `customer_code`, `location_code`.
- Dates must be `YYYY-MM-DD`.
- Per-row notes:
  - "The date must be YYYY-MM-DD"
  - "The name is empty"
  - "The type must be PUBLIC, CUSTOMER or LOCATION"
  - "Unknown or missing customer_code"
  - "Unknown or missing location_code"
  - "Already a holiday in this calendar" (status `duplicate`)
- A real import (`dry_run=false`) with any error row → 422 `"N row(s) have errors. Fix them or remove those rows, then import again."`

#### 4.8.3 Screen (`/masters/calendars`, "Calendars" tab)

- Description: "Weekly offs and holidays that decide what a working day is. Each project uses one calendar."
- Without `masters.view`: PermissionDenied "Master data needs the Master data: View permission. Ask an Admin."

**Left list**
- Each calendar shows: name, a "Default" badge (brand), an "inactive" badge, and "N holidays · M projects".
- Header action: "New calendar" (create permission).

**Editor header**
- Name + Default badge + description.
- Buttons:
  - Rename (edit);
  - Clone (create);
  - Make default (edit; only if not default and ACTIVE) → toast "Now the default calendar";
  - Deactivate / Activate (edit; never on the default).
- Deactivate confirm: title "Deactivate {name}?", text "Projects keep using it until they close, but it can no longer be chosen for new projects. A calendar used by an open project cannot be deactivated."

**Weekly offs**
- Seven pill toggles (Mon…Sun). Selected = brand fill.
- When changed, Save and Discard buttons appear.
- If all seven are on, an inline error: "A calendar cannot have every weekday off."
- Saving shows the toast "Weekly offs saved".

**Year view**
- ◀ year ▶ controls.
- Month selector, plus counters "Working days in {Month}: N" and "in {year}: N". Counters count only weekly offs and **PUBLIC** holidays.
- A legend, then a 12-month mini-grid (4/3/2 columns responsive).
- Each day is a square button coloured by type; hover shows "YYYY-MM-DD: {type name}, {holiday name}".
- Clicking a day opens the holiday drawer.
- Caption: "Click a day to add or edit its holiday."

| Day type | Label | Colour token |
|---|---|---|
| WORKING | Working day | `surface-2` |
| WEEKLY_OFF | Weekly off | `fg-subtle` at 25 % |
| PUBLIC | Public holiday | `danger` |
| CUSTOMER | Customer holiday | `warning` |
| LOCATION | Location holiday | `info` |
| PROJECT | Project holiday | `brand` |

**Holiday drawer**
- Title "Add a holiday" or "Edit holiday"; description = calendar name.
- Fields:
  - Date *;
  - Name * (error "Enter the holiday name");
  - Applies to: "Everyone (public holiday)" / "One customer" / "One location". Helper: "Public holidays apply to every project. Customer and location holidays only to projects of that customer or location."
  - Customer * or Location * combobox, depending on Applies to.
- Type and target are locked when editing.
- Buttons: Remove (ghost, danger), Cancel, Save / Add holiday.
- Toasts: "Holiday added", "Holiday saved", "Holiday removed".

**Holidays table** "Holidays in {year}"
- Search box, plus a type filter (All types / Public / Customer / Location).
- Buttons "Add several" and "Import CSV".
- Columns: Date (link), Holiday, Applies to. Applies to is a badge: Everyone = danger, `Customer: name` = warning, `Location: name` = info.
- Empty state "No holidays" with "Click a day above, add several, or import a CSV." (or "Nothing is listed for {year}." for read-only users).

**Add several:** three rows of date + name, plus "Another row". Empty rows are ignored. All rows are created as PUBLIC. Toast "N holidays added".

**Import CSV dialog** "Import holidays (Google Calendar or CSV)"
- Google Calendar `.ics` upload with a location picker ("Everyone (public holidays)" or a location).
- Conversion happens in the browser: every `VEVENT` with `DTSTART:YYYYMMDD` and `SUMMARY` becomes a row `date,"name",PUBLIC|LOCATION,,location_code`.
- Alternatively, a CSV file or pasted text in a textarea pre-filled with `date,name,type,customer_code,location_code`.
- "Preview" runs a dry run. The summary reads "**N** will be imported, **N** already exist, **N** have errors". A table shows Line / Date / Name / Result, with badges: "will import" = success, duplicate = neutral, error = danger.
- "Import N" is disabled unless the preview has ok > 0 and error = 0.

**New / Clone / Rename dialogs**
- Fields: Name *, Description (≤300).
- New description: "Starts with Saturday and Sunday off. Change that after creating it."
- Clone: default name "{name} (copy)"; description "Copies the weekly offs and all holidays."

---

### 4.9 Drafts (records waiting for approval)

**Purpose:** imports and the tracker converter never silently create live masters. New customers, products, locations and departments arrive with `status = DRAFT`; new people arrive as users with `status = PENDING` (often with a fake e-mail). A reviewer approves them, or maps a draft onto an existing approved record.

**Fake e-mail rule (people):** the address ends with `@replace-me.example` or `@placeholder.invalid`, contains `needs-email`, or does not match a basic e-mail regex. Such people return `needs_email: true`.

| Method & path | Perm | Body | Response / errors |
|---|---|---|---|
| `GET /drafts` | `masters.view` | – | `{customers:[{id,code,name}], products:[…], locations:[…], departments:[…], people:[{id,name,email,account_type,designation,needs_email}], total}` |
| `POST /drafts/{kind}/{id}/approve` | `masters.edit` (+ `users.manage` or admin for people) | people: `{email}` | draft → ACTIVE. People: become ACTIVE with `must_change_password = true`; without a real e-mail → 422 `"Enter {name}'s real e-mail address to approve them"`; duplicate → 409 `"Another user already has this e-mail address"`. Not a draft → 404 `"This record is not a draft"` / `"This person is not waiting for approval"` |
| `POST /drafts/{kind}/approve-all` | `masters.edit` | – | approves every draft of that kind; `kind=people` → 404 `"Unknown kind (people are approved one by one: each needs a real e-mail)"` |
| `GET /drafts/options/{kind}` | `masters.view` | – | approved records of that kind (map targets) |
| `POST /drafts/{kind}/{id}/map` | `masters.edit` | `{target_id}` | moves every reference (foreign key) from the draft to the target. Rows that would become duplicates (e.g. the same customer–product pair) are dropped. Then the draft is deleted. Returns `{mapped, rows_moved}`. Bad target → 422 `"Choose an approved {label} to map this draft onto"` |

`kind` ∈ `customers | products | locations | departments | people`.

**Screen `/masters/drafts`** ("Drafts to review")
- One section per kind, with its count and an "Approve all" button (not for people).
- Each row shows code · name and buttons "Approve" and "Map onto…" (a select of approved records).
- People rows show name, designation, account type, and an e-mail input (required when `needs_email`) before Approve.
- An empty state when the total is 0.
- Buttons need `master:write`.

---

### 4.10 Milestone templates

**Purpose:** the ordered milestone list (with optional starter tasks) a new project starts from (§5).

#### 4.10.1 Data

**Template**

| Field | Rule |
|---|---|
| `name` | 2–150, unique |
| `description` | ≤500 |
| `is_default` | only one template is default; setting it clears the others |
| `items` | ≤100 milestones |
| `milestone_count` | in list responses |

**Item:** `name` 1–300 (unique within the template, else `"The milestone 'x' is listed twice"`), `sort_order`, and `tasks` (≤100): `[{title 1–500, product_id?}]`. An unknown product gives `"Unknown product on the task 'x'"`.

**Seeded default** "WFX ERP + MES + Finance implementation" with 13 milestones, in order:
1. Project Kick Off
2. Business Blueprint - Initial Draft
3. Business Blueprint - Updated Draft
4. Blueprint Submission & Scope Conclusion
5. Integration & Report / Layout Mapping
6. Gaps Scope Documents
7. Data Migration
8. MES - Current State Assessment & Department Workshops
9. ERP Configuration & Build
10. MES + Finance - Development & Configuration
11. UAT - WFX ERP + MES + Finance
12. End User Training & Reports
13. Go-Live & Stabilization - PLM + ERP + PLAN + MES + Actual Costing

`GET` seeds it when no template exists.

#### 4.10.2 Endpoints

| Method & path | Perm | Notes |
|---|---|---|
| `GET /milestone-templates` | `masters.view` | `{items:[{id,name,description,is_default,milestone_count,items:[{name,tasks:[{title,product_id}]}]}]}` |
| `POST /milestone-templates` | `masters.create` | body as above; 409 `"Another template already has this name"` |
| `PUT /milestone-templates/{id}` | `masters.edit` | replaces name, description, default flag and all items |
| `POST /milestone-templates/{id}/clone` | `masters.create` | name "X (copy)", then "X (copy) 2", "X (copy) 3"… |
| `DELETE /milestone-templates/{id}` | `masters.delete` | projects keep their milestones |
| `POST /projects/{id}/apply-milestone-template` | `projects.edit` | `{template_id}` → adds milestones the project lacks (matched by name, case-insensitive) and their starter tasks. A product-bound task is created only if the project has that product. Returns `{template, milestones_added, tasks_added}` |

#### 4.10.3 Screen `/masters/templates`

- Title "Milestone templates". Description: "The milestones a new project starts from, in order. Add, remove, rename and reorder them here; projects already made keep their own copy."
- Header: "View" select — "All (the templates)" or "Project: CODE · Name" for each project (needs `projects:read`) — plus a "New template" button.

**Template mode**
- Left list: a star for the default, the name, and "N milestones".
- Editor fields:
  - Name *;
  - Description;
  - checkbox "Use this template for new projects unless another is chosen".
- Ordered milestone list. Each row has:
  - drag handle, number bubble, name input;
  - "N tasks" expander;
  - up / down / remove buttons.
- Expanded milestone:
  - caption "Starter tasks go under this milestone on a new project. Tie a task to a product if it belongs to one; it is kept only on projects that have that product.";
  - task rows: title + a product select ("All products" + product codes) + remove;
  - "Add task".
- Footer buttons:
  - "Create template" / "Save changes" (disabled unless dirty and the name has ≥2 characters);
  - Discard;
  - "Make a copy" (toast "Copied. Rename it and change what you need.");
  - "Delete template". Confirm text: "Projects already made from it keep their milestones. This cannot be undone." Success toast: "{name} deleted. Projects made from it keep their milestones."
- Switching away while dirty asks "You have unsaved changes. Switch and discard them?"
- On save: blank milestone names and task titles are dropped. Toast "{name} saved."

**Project mode**
- Shows that project's milestones (from `/projects/{id}/stage`): # · Milestone (✓ when all its tasks are done, "current" badge) · Tasks done/total · progress bar with %.
- Card "Save these milestones as a template": a name input, then Save. This creates a template whose description is "Copied from CODE".
- Card "Add milestones from a template": a template select, then Add. Toast "N milestone(s) and M task(s) added." or "Nothing to add: the project already has all of them."

---

### 4.11 Flex fields (custom fields)

**Purpose:** let admins add up to **5 drop-downs, 5 dates and 5 text fields** per record type. Fields can be global (every customer) or for one customer only. Values show in the record's side panel under "Custom fields" (§5).

#### 4.11.1 Record types (`GET /custom-fields/entities`)

| Key | Label |
|---|---|
| work_item | Plan tasks and milestones |
| dependency_item | Pending items |
| delivery_item | Delivery items |
| brd_requirement | Requirements (BRD) |
| helpdesk_item | Helpdesk and operations |
| gap_specification | Gaps and specifications |
| discussion_item | Open discussions |
| scope_decision | Out of scope |
| action_item | Actions |
| approval_gate | Sign-off dates |
| coverage_activity | Coverage activities |
| week_plan_item | Week plan activities |
| uat_scenario | UAT scenarios |
| uat_defect | UAT defects |
| integration_item | Integrations |
| report_item | Reports + prints |

#### 4.11.2 Definition fields

| Field | Rule |
|---|---|
| `customer_id` | null = every customer |
| `entity_type` | one of the keys above |
| `field_type` | `dropdown \| date \| text` |
| `slot` | 1–5; unique per (customer, entity, type). A global partial unique index applies when customer is null |
| `label` | 1–100 |
| `options` | dropdown only, non-empty list (`"dropdown fields need a non-empty list of options"`); for other types → `"options are only valid for dropdown fields"` |
| `is_required` | bool |

#### 4.11.3 Endpoints

| Method & path | Perm | Notes |
|---|---|---|
| `GET /custom-fields/entities` | `master:read` | `[{value,label}]` |
| `GET /custom-fields?entity_type&customer_id` | `master:read` | definitions |
| `POST /custom-fields` | `custom_fields:write` | 409 `"That slot is already used, or customer is unknown"` |
| `PATCH /custom-fields/{id}` | `custom_fields:write` | only `label`, `options`, `is_required` |
| `DELETE /custom-fields/{id}` | `custom_fields:write` | deletes all values too (cascade) |
| `GET /custom-field-values/{entity_type}/{entity_id}` | `projects:read` | global + that record's customer fields: `[{definition_id,label,field_type,slot,options,is_required,value}]` |
| `PUT /custom-field-values/{entity_type}/{entity_id}` | `projects:write` | `{values:[{definition_id,value}]}` |

PUT errors:
- `"'Label' is required"`
- `"'x' is not an option for 'Label'"`
- `"'Label' needs a valid date"`
- `"Unknown flex field for this record"`
- 404 `"Flex fields are not available for 'x'"`

#### 4.11.4 Screen `/admin/flex-fields`

- Title "Flex fields". Subtitle: "Extra fields on records: up to 5 drop-downs, 5 dates and 5 text fields per record type".
- Filter bar:
  - "Record type" select (default `work_item`);
  - "Applies to": "Every customer" or "{customer} only";
  - helper text: "A field for every customer shows on every project's records of this type; a customer's own fields are added to them. The fields appear in the record's side panel, under Custom fields."
- Read-only users see "You can see the fields but not change them."
- Three columns: "Drop-down lists", "Date fields", "Text fields". Each has slots 1–5:
  - a used slot shows the label, a "required" badge (amber) and its options joined by " · ", with Edit / Remove buttons;
  - an empty slot shows "not used" and a "Define" button.
- Note under the grid: "N field(s) for individual customers also exist for this record type; choose the customer above to see them."
- Edit dialog: Label, Options (one per line; dropdown only), Required checkbox.
- Remove confirm: title "Remove this field?", button "Remove field". Body: "“Label” is taken off every record, **and the values people entered in it are deleted**. This cannot be undone." Success: "“Label” removed."

---

### 4.12 Generic master screen `/master/[entity]`

Used for **departments** and **status-configs**. Customers, products and locations also have configs here, but their main screens are the richer ones above.

**MASTER config (drives the generic table and form)** — `*` = required:

| entity (route) | API path | Title | List columns | Form fields (label, type) |
|---|---|---|---|---|
| customers | `/customers` | Customers | code, name, country, contact_email, is_active | Code* (text), Name* (text), Country (text), Primary contact name (text), Primary contact email* (email), Active (checkbox) |
| products | `/products` | Products | code, name, description, is_active | Code*, Name*, Description, Active |
| locations | `/locations` | Locations | code, name, country, timezone, is_active | Code*, Name*, Country, Timezone, Active |
| departments | `/departments` | Departments | code, name, is_active | Code*, Name*, Active |
| status-configs | `/status-configs` | Status Configuration | entity_type, code, label, category, color, sort_order | Entity* (text), Code*, Label*, Category* (select not_started/in_progress/done/blocked/cancelled), Colour (bars and badges) (colour), Sort order (number) |

**Behaviour**
- Page size 20; a "Search…" box resets to page 1; a count pill "N record(s)".
- Header actions:
  - "Export to Excel" → `/master-import/export?entities=<entity with - replaced by _>`;
  - if writable: "Import from Excel" and "New".
- `canWrite = master:write`, and for status-configs also `role == super_admin`.
- Row actions:
  - Customers only: "Products" (opens the customer-products dialog);
  - Edit;
  - Delete (confirm "Delete this record? If other records use it, deactivate it instead.").
- Inline form above the table: title "New …" / "Edit …", two-column grid.
  - Defaults: checkbox = true, number = 0, others empty.
  - Empty strings are sent as null.
  - Error banner "Fix the highlighted fields to save."
- Cell rendering:
  - `is_active` → Active (green) / Inactive (slate);
  - `code` → monospace bold;
  - `contact_email` empty → the "Email missing" pill.
- Empty state: "No records yet." or "No records match your search." Unknown entity: "Unknown master data type."
- **Customer products dialog:** title "Products of {name}", text "Pick the products this customer has bought. Tick as many as you need.", a multi-select of all products, Cancel/Save.

> Implementation note: the dialog saves with `PUT /customers/{id}/products {product_ids}`, but the current backend only has `POST …/products` and `POST …/products/unmap`. In the Angular rebuild, compute the difference and call map/unmap instead.

---

### 4.13 Master import & export (`/master-import`)

#### 4.13.1 Endpoints

| Method & path | Perm | Input | Output / errors |
|---|---|---|---|
| `GET /master-import/template` | `master:write` | – | `WFX_PMO_Master_Data_Template.xlsx` |
| `GET /master-import/export?entities=a,b` | `master:read` | entity keys from `customers, products, locations, departments, status_configs, customer_products` (empty = all) | `WFX_PMO_Masters.xlsx` (all) or `WFX_PMO_{entity}.xlsx`; unknown → 422 `"Unknown master. Use: customers, products, …"` |
| `POST /master-import/preview` | `master:write` | multipart `file` + form `config` (JSON) | Report (below); 413 `"File exceeds N MB"`; 422 `"File is empty"`, `"config must be JSON"`, `"config must be an object"` |
| `POST /master-import/commit` | `master:write` | same | `{batch_id, counts:{customers:n,…}, link_rows_skipped, skipped, rejected}`; 409 with a message for blocking problems |
| `GET /master-import/batches` | `master:write` | – | last 30: `{items:[{id,filename,mode,status,created_at,summary}]}` |
| `POST /master-import/batches/{id}/rollback` | `master:write` | – | `{removed:{entity:n}, kept_because_in_use:{entity:n}, restored:{entity:n}}`; already undone → 409 `"This import was already rolled back"` |

**Config JSON**

```json
{ "mode": "masters" | "derive",
  "duplicates": "skip" | "update",
  "auto_departments": false,
  "draft": true,
  "confirm_rejected": false,
  "sheets":  { "<sheet name>": { "entity": "customers" | null, "enabled": true,
                                 "mapping": { "<col index>": "<field key or ''>" } } },
  "exclude": { "<entity>": ["<natural key>", …] } }
```

**Report**

```json
{ "mode", "sheets": [ { "name", "entity", "entity_label", "confidence",
     "mappings": [ { "index", "letter", "header", "field", "level": "high|medium|manual|none", "samples": [..3] } ],
     "fields": [ { "key", "label", "required" } ], "problems": [..], "note"?,
     "rows": [ { "row", "key", "action": "create|update|skip|rejected", "values": {..}, "messages": [..] } ],
     "summary": { "create", "update", "skip", "rejected" }, "total_rows" } ],
  "issues": [ { "sheet", "row", "field", "severity", "code", "message" } ],
  "issue_counts": { "error", "warning", "info" }, "blocking": [..], "rejected": n,
  "can_commit": bool, "entities": [ { "key", "label" } ] }
```

Caps: at most 400 issues and 500 rows per sheet are returned (all rows are still processed).

#### 4.13.2 Template / export workbook layout

- Headers are in row 1: bold white text on fill `#1E2A78`, frozen.
- The template contains one example row per sheet plus a "Read me" sheet. The example rows use placeholder data only.

| Sheet | Columns (in order) | Required | Entity key |
|---|---|---|---|
| Customers | Code, Name, Country, Contact name, Contact email, Active | Code, Name, Contact email | customers |
| Products | Code, Name, Description, Active | Code, Name | products |
| Locations | Code, Name, Country, Time zone, Active | Code, Name | locations |
| Departments | Code, Name, Active | Code, Name | departments |
| Status words | Applies to, Code, Label, Category, Colour, Sort order | Applies to, Code, Label, Category | status_configs |
| Customer products (export, and accepted on import) | Customer code, Product code | both | link sheet |

Status words example row: `work_item | in_review | In Review | in progress | #d97706 | 5`.

Processing order (spec order): Departments first, then Customers, Products, Locations, Status words, then Customer products links.

#### 4.13.3 Sheet classification (masters mode)

1. For each sheet, compute how well its headers fit each entity's columns and synonyms.
2. If the sheet name contains an entity hint (e.g. "department", "dept", "team" for departments) and the fit is ≥ 0.5, or the sheet is simply named after the entity, choose it with confidence ≥ 0.8.
3. Otherwise choose the best fit if it is ≥ 0.6. Otherwise "Not master data (leave out)".
4. "Customer products" link sheets and plan sheets (names containing "project", or "detailed project plan a") are never classified as masters.
5. The user can override the entity per sheet and remap any column (mapping level then shows `manual`).

**Derive mode** ("Pull masters out of a project workbook"): reads a plan/tracker workbook and lists the products (from group labels or product columns), locations, departments and people found. Each row has a "Use" checkbox, which writes to `exclude`.

#### 4.13.4 Row validation (codes and messages)

| Code | Severity | Message / rule |
|---|---|---|
| (blank words) | – | `#n/a, n/a, na, -, --, nan, none, null` are treated as empty |
| `code_generated` | info | the code was empty, so it is generated from the name: uppercase, non-alphanumerics → `-`, max 50 |
| `bad_active` | warning | `"'{v}' is not Yes/No; treated as Active"`. Yes words: yes, y, true, 1, active, enabled, on. No words: no, n, false, 0, inactive, disabled, off |
| `bad_category` | error | `"'{v}' is not a status category (not started, in progress, done, blocked, cancelled)"`. Words such as "in progress", "wip", "complete" are mapped through CATEGORY_WORDS |
| `bad_number` | warning | sort order is not a number → `"…; used 0"` |
| `invalid` | error | schema validation failure (e.g. a bad e-mail) |
| `no_key` | error | `"Row has no code, name or email to identify it"` |
| `duplicate_in_file` | warning | `"Same record as row N in this file; this row is skipped"` |
| `exists` | info | the record already exists → skip; or update when `duplicates = "update"` and a value changed (code and entity_type never change) |

- The **natural key** is the lowercased code; for status words it is `entity_type:code`.
- **Blocking problems** (stop the commit):
  - "Two columns are mapped to 'f'. Map each field once."
  - "Required field 'Label' is not mapped to any column." (not raised for Code when Name is mapped, because the code is then generated)

#### 4.13.5 Commit & rollback

1. The file is analysed again with the same config.
2. If rejected rows exist and `confirm_rejected` is false → refuse: "N row(s) are rejected and will not be imported. Confirm to continue without them."
3. Status words need the Super Admin, else: "Only the Super Admin can change status words. Remove the Status words sheet, or ask the Super Admin."
4. Create/update in spec order. When `draft` is true, new rows get `status = DRAFT`.
5. Apply the Customer products sheet: customers and products are matched by code or name; unknown pairs are skipped and counted in `link_rows_skipped`.
6. Save a `MasterImportBatch` with `created` ids per entity and `updated` previous values per field.

Rollback:
1. Delete created rows, newest first. A row in use (any reference) is kept and counted in `kept_because_in_use`.
2. Restore updated fields to their previous values.
3. Mark the batch `rolled_back`.

#### 4.13.6 Screen: masters importer (dialog "Import masters from Excel")

- Dialog description: "Customers, products, locations, departments, people and status words in one file. Download the template, fill it in, check the preview, then save."
- Top card "Create masters from Excel" with buttons "Export all masters" and "Download template".
- Mode switch: "A master data file" / "Pull masters out of a project workbook".
- Drop zone (`.xlsx, .xls, .csv`). Text: "Drop your master data workbook here, or" / "{file} ready. Drop another file to replace it."
- **The preview re-runs automatically** whenever the file or config changes. Older responses are ignored using a sequence counter.

**Summary bar**
- Four counters: will create (green), will update (blue), skipped (slate), rejected (red).
- "If a record already exists": "Skip it" / "Update it with the file's values".
- Checkboxes "Save new records as drafts" (default on) and "Create missing departments".

**Blocking box:** "Fix before creating:" followed by the list.

**Per-sheet card**
- Name, an entity select, "N% sure", and count badges.
- Link "Check the column mapping (X of Y columns used)". It opens a table: Excel column (header, "col L") / Example values / Goes to (field select, "(not imported)") / Match badge (high = green, medium = amber, manual = blue, none = slate).
- Rows table: first 60 rows, then "Showing 60 of N rows. All rows are checked and imported."
- Action badge colours: create = green, update = blue, skip = slate, rejected = red.

**Other parts of the dialog**
- "Show all checks (N errors, N warnings, N notes)" opens a table: Sheet / Row / Level / Message.
- Sticky footer:
  - checkbox "I understand N rejected row(s) will not be created";
  - status text: "Ready: X to create, Y to update." / "Fix the problems above first." / "Nothing to create.";
  - button "Create masters".
- On success, a green card "Masters created" shows counts. Buttons: "Create the project" (→ `/projects`), "See Master Data", "Undo this import".
- After an undo: "Undone: N record(s) removed, M kept because a project or record already uses them."
- Table "Earlier master imports": File / When / Result / Status / Undo.
- After a commit or undo, the page fires a `wfx-setup-changed` window event so the Setup guide refreshes. In Angular, use a shared service subject.

---

### 4.14 One-file setup workbook (`/setup-workbook`)

All endpoints need **`projects:create` + `master:write` + `imports:commit`**.

| Method & path | Input | Output |
|---|---|---|
| `GET /setup-workbook/template` | – | the "WFX tracker template", downloaded as `WFX_Import_Template.xlsx` |
| `POST /setup-workbook/preview` | multipart `file` + `config` JSON (`project_name`, `customer_id`, `decisions`, `drafts`, `overwrite`, `project_id`) | `{review, masters, counts, issues, blocking, can_commit}` |
| `POST /setup-workbook/commit` | same, with decisions | `{mode:"created"\|"updated", project:{id,code,name}, tasks, users, team, calendar, warnings, credentials:[{name,email,password}]}`; 409 on SetupError |
| `POST /setup-workbook/from-tracker` | a customer's tracker workbook | converted setup workbook (xlsx) + header `X-Summary` (JSON) |

> Angular note: the commit response can contain first-time passwords for newly created users. Show them once in a copyable panel, never log or cache them, and don't keep them in state after the user leaves the page.

#### 4.14.1 The downloadable template (tracker layout)

| Sheet | Layout |
|---|---|
| Master Sheet | Row 1 = product group bands: PLM, ERP, Plan, WMS, MES, Finance + Actual Costing. Row 2 = `Events`, `Responsibility`, `SPOC`, then `Planned` / `Actual` date pairs under each product |
| Blue Printing Signoff | Department/Team, Mapping Date, Submission Date, Sign-Off Date, Status, Sign-Off Status |
| Gap Tracker | S.No., Issue ID, Event, Team, Module, Development Scope, Brief Description, Priority, Category, WFX Solution, Spec Status, Remarks, Responsibility, Specs Target Date, Specs Actual Date, Specs Submission Date, Sign-Off Date, Approval Status |
| E2E | Description, Target Date, Actual Date, Submission Date, Sign-Off Date, Approval Status |
| UAT Accecptence Criteria (spelling as in the file) | 15 UAT columns (scenario ID, scenario, module, functionality, type, role, objective, pre-condition, test data, steps, expected result, tester, planned date, result, remarks) |
| Reports + Prints | Folder, Sub-Folders, Reports Count (Updated) |
| Integration | 23 integration-register columns (see `integration_item` fields in 4.15.6) |
| Lists (hidden) | drop-down sources for data validation |

#### 4.14.2 The structured setup sheets (also accepted)

| Sheet | Columns |
|---|---|
| Users | Name, E-mail, Account type, Role, Designation, WhatsApp, Customer |
| Team | Team, Level, Person, Reports to |
| Calendar | Calendar, Weekly offs, Holiday date, Holiday name, Location |
| Project | Code, Name, Customer, Owner, Team, Calendar, Products, Sites, Departments, Start, Go-live, Grace days, Date rule, Status, Description, Stage, Primary site |
| Milestones | Milestone |
| Tasks | Milestone, Task, Parent task, Responsible, Notification users, Owner type, Product, Start, Finish, Duration (days), Status, Remarks, Location, Mode, Actual start, Actual finish, Percent done, Depends on |
| Dependencies | Task, Depends on, Lag days |
| Details | Task, Item, Responsibility, Planned date, Actual date, Status, Remarks |
| Register | Kind, Title, Owner, Impact, Likelihood, Due, Mitigation, Task |
| Rules | Name, When, Status becomes, Moved later by (days), Milestone, Action, Tell, Message, On |
| Approvals | Task, Approver, Note |
| `Grid - <tab>` | free-form detail grids, stored as-is on the project |
| Detailed Project Plan-A | the Teggra layout (4.16) |

**Allowed words**

| Column | Allowed values |
|---|---|
| Account type | `admin, internal, customer, partner` (each has a default role) |
| Owner type | `WFX, Customer, Partner` |
| Task Status | `not_started, in_progress, done, blocked` (labels accepted case-insensitively) |
| Project Status | `DRAFT, ACTIVE, ON_HOLD, CLOSED` |
| Date rule | `pm_applies \| always_request` |
| Grace days | 0–60 |
| Rules → When | `status changed`, `finish moved later`, `task created` |
| Rules → Action | `notify`, `flag risk` |
| Register Kind (→ initial status) | `risk` (open), `issue` (open), `decision` (proposed), `assumption` (open) |
| Impact, Likelihood | `low, medium, high` |
| Detail Status | `Open, In progress, Done, Blocked` |
| Mode | `Onsite, Remote` (Remote is stored as `online`) |
| Percent done | 0–100 |
| Duration | 1–2000 working days |
| Depends on | `Task name +N` items separated by `;` (N = lag days) |

#### 4.14.3 Behaviour

1. **Lenient mode:** when a project name, a tracker or a `project_id` is given, an unknown person is a warning instead of an error.
2. **Review (smart matching):** every customer, product, location, department and person found in the file is compared with existing records.
   - The name key drops noise words such as "pvt", "ltd" and punctuation.
   - Exact matches are flagged green.
   - A fuzzy score ≥ 0.72 gives an amber "likely match".
   - The user decides per item: `map` (use the existing record), `new`, or `skip`.
3. New items made from a tracker become DRAFT masters / PENDING people (4.9) unless the user gives a real e-mail for a person.
4. **Commit order:**
   1. users
   2. team
   3. calendar
   4. project (create; or update in overwrite mode, after saving a version snapshot)
   5. milestones
   6. tasks — scheduled from dependencies and durations in working days; dates snap to working days (§6)
   7. dependencies
   8. details
   9. grids
   10. register
   11. rules
   12. approvals
   13. notifications
   14. stage
   15. setup health
5. **Tracker conversion** (`from-tracker`):
   - product codes come from a known-product map;
   - people without e-mail get `name@replace-me.example` placeholders;
   - the project manager is the first internal person;
   - each Master Sheet event becomes a task plus one sub-task per product, with that product's Planned/Actual dates;
   - every other tab is copied as a `Grid - <tab>` sheet.

#### 4.14.4 Screen (top card on `/excel-intelligence`)

- Title "Set up everything from one Excel file". Two explanatory paragraphs explain the template tabs and that new items are saved as drafts.
- Inputs: "Project name" (placeholder like "e.g. KS Fashion ERP rollout") and "Customer (if the file does not name it)" select.
- Buttons: "Download the template", "Choose your workbook" (`.xlsx, .xlsm`), "Check the file (writes nothing)", "Create everything".
  - "Create everything" is disabled until the check passes; its tooltip reads "Check the file first" or "Fix the problems first".
- Check result card:
  - heading "Ready to create" / "Ready to update the existing project" / "Fix these first";
  - badge "No problems" (success) or "N blocking" (danger);
  - blocking list;
  - stat tiles: new users, team people, holidays, milestones, tasks, sub-tasks, from the Teggra sheet, automation rules, approval requests, detail lines, register items, dependencies, plus per master sheet "N {entity} to create, M rejected".
- **Review before the import** (ImportReview):
  - text: "For each item choose to use a record you already have, create it new, or leave it out. A green tick is an exact match; amber is a likely match to check. Nothing is created until you press Create."
  - buttons "Use the suggestions" and "Create the rest as new";
  - counters: "N use existing" (success), "N new" (info), "N left out" (neutral);
  - per group (Customer, Products, Locations, Departments, People) a table: In the file / Used by (N tasks) / What happens / Details;
  - What happens options: "Use {name} (exact match \| likely match)", "Create new", "Leave out";
  - Details: for new non-people a name input; for new people a "real e-mail address" input with the hint "A real user with a first password." or "No e-mail yet: saved as a draft person you can approve later."; for "Leave out": "Not created. Tasks that used it are left without it.";
  - checkbox "Save what is new as drafts instead (approve it later under Masters, Drafts)".
- On success: toast "Everything was created." and a result panel (project link, counts, warnings, new-user credentials).

#### 4.14.5 Project workbook (`/project-workbook`, same three permissions)

Masters (optional) + a `Project` row + the Teggra plan, in one file.

| Method & path | Notes |
|---|---|
| `GET /project-workbook/template` | `WFX_Project_Workbook_Template.xlsx` |
| `POST /project-workbook/preview` | form `file`, `config` |
| `POST /project-workbook/commit` | `config: {confirm_rejected}`; all or nothing |

- Errors: 422 `"File is empty or too large"`, `"config is not valid JSON"`; 409 on WorkbookError.
- The UI shows three steps:
  1. Masters — "No master sheets in this file: existing masters are used." or a per-sheet line "→ N new, N updated, N already there, N rejected", plus the checkbox "Leave the N rejected row(s) out and continue".
  2. Project — "CODE · name · customer · stage · N product(s), N site(s), grace N d" plus issues.
  3. Plan (Teggra plan template v1) — "N task rows follow the template" or "N error(s). Fix them in Excel and choose the file again."
- Then the "Create everything" button.
- Success text: "Created project CODE." with a link "Open the project dashboard".

#### 4.14.6 Setup guide (4 steps, shown on the import / home pages)

| # | Title | Text | Done when | Action |
|---|---|---|---|---|
| 1 | Masters | Customers, products and locations | any customer exists | "Create from Excel" (writers) or "Open Master Data" |
| 2 | Project | Pick the customer, products and sites | any project | "Open Projects" |
| 3 | Workbook | Plan, trackers, pending items, UAT | the first project has work items | "Upload workbook" |
| 4 | Insights | Dashboards, delays, week plan | never auto | "Open dashboards" / "Needs a project" |

Step colours: done = green card with ✓; current = blue; future = white.

---

### 4.15 Excel Intelligence pipeline (`/imports`)

A generic "smart import" for messy customer workbooks: it understands any sheet layout, proposes field mappings, validates, then commits into a project with rollback.

#### 4.15.1 Batch lifecycle

`uploaded → analyzing → ready → committed → rolled_back`; `failed` on an analysis error, with the message "Could not analyse workbook (X). Check that the file opens in Excel."

- Analysis runs in a background task after upload.
- Each sheet stores its state, classification, entity, enabled flag, config (header row, product map, value maps, gate type, pending-with map) and profile.

#### 4.15.2 Step 1 — Reader

| Rule | Value |
|---|---|
| Accepted types | `.xlsx`, `.xls`, `.csv` — else `"Unsupported file type '.x'. Allowed: .xlsx, .xls, .csv"` |
| Limits | 100 000 rows, 200 columns per sheet (the rest are truncated, reported as `truncated`); max upload size from settings (`max_upload_mb`) |
| Zip-bomb guard | uncompressed > 300 MB, or compression ratio > 200 → `"Workbook expands to an unsafe size (possible zip bomb)"` |
| Macros | `vbaProject.bin` present → `"Workbooks containing macros are not accepted"` |
| Corrupt | `"File is not a valid .xlsx workbook"` / `"File is not a valid .xls workbook"` |
| CSV | decode `utf-8-sig`, falling back to `cp1252`; delimiter sniffed among `, ; TAB \|` |
| Captured | cached formula values, formula cells without a cached value, error cells (`#N/A`, `#REF!` …), hidden rows/columns, merged ranges |
| Duplicates | `sha256` of the file; the same file in the same project → see committer |

#### 4.15.3 Step 2 — Profiler

- **Blank markers:** `""`, `-`, `–`, `—`, `n/a`, `na`, `nil`, `null`, `none`.
- **Unknown markers:** `tba`, `tbd`, `to be decided`, `to be announced`, `pending` (stored as empty and reported as `unknown_date`).
- **Dates:** ISO first, then day-first, then month-first formats. Excel serial numbers between 20 000 and 80 000 are converted.
- **Header normalisation:** lowercase alphanumerics only; trailing digits removed (so "Planned 2" = "planned").
- **Header row detection:** look at the first 25 rows and score each:

```
score = non_empty_cells × string_ratio × uniqueness × support_below
```

  Keep the top 4 candidates; the best one is the default and the user can choose another (1–200).
- **Group band:** a row above the header whose labels repeat over a repeated sub-header signature, e.g. product names over Planned/Actual pairs. This makes the sheet a "matrix".
- **Section rows:** a row with a single filled cell when the header has ≥4 columns. These are treated as phase headings.
- **Column type inference** (over non-blank values):

| Type | Rule |
|---|---|
| date | ≥60 % parse as dates |
| number | ≥80 % numeric |
| boolean | all values boolean words |
| category | n ≥ 8, ≤15 distinct values and ≤50 % distinct |
| id | ≥90 % distinct, ≤40 chars, contains a digit |
| text | otherwise |

- **Sheet stats:** data_rows, duplicate_rows, section_rows, formula_cells, uncached_formulas, error_cells, hidden_columns, merged_ranges, truncated.

#### 4.15.4 Step 3 — Classifier

- Weighted header-keyword signatures per class. A sheet-name hint adds +0.12.
- Rules:
  - two or more group labels → `milestone_matrix` at 0.95;
  - best score < 0.5 with ≤15 rows, ≤5 columns and no dates → `lookup` at 0.7;
  - best score < 0.35 → `unknown`.

| Class | Label | Target entity |
|---|---|---|
| project_plan | Project plan | plan_task |
| milestone_matrix | Milestone matrix (events x products) | tracker_event |
| approval_signoff | Sign-off / approval dates | approval_gate |
| gap_tracker | Gap / specification tracker | gap_specification |
| uat_scenarios | UAT scenarios | uat_scenario |
| integration_register | Integration register | integration_item |
| reports_inventory | Reports + prints inventory | report_item |
| delivery_schedule | Delivery tracker | delivery_schedule |
| tech_tracker | Delivery tracker | tech_tracker |
| brd | BRD / requirements | brd_requirement |
| helpdesk_brd | (BRD) | helpdesk_ops_brd |
| open_points | – | ops_open_point |
| discussion | – | discussion_item |
| scope | – | scope_decision |
| dependency_register | Pending items / dependencies | dependency_item |
| wbs | WBS | none ("Phase 7", not yet importable) |
| lookup | Lookup list | none |
| unknown | Unknown | none |

The user can change "Treat this sheet as" or disable the sheet.

#### 4.15.5 Step 4 — Mapper

Scores each (column, field) pair:

```
score = 0.60·header_similarity + 0.25·value_fit + 0.15·context
if column qualifier ("actual", "revised", "original", …) ≠ field qualifier: score ×= 0.35
history boost (the same header was mapped to this field before): +0.20
template match (a saved mapping template with Jaccard header similarity ≥ 0.8): score = max(score, 0.97)
level: high ≥ 0.85, medium ≥ 0.65, low ≥ 0.45, else none
```

- Columns are assigned greedily: one field per column, each field once. In a matrix sheet the planned/actual date fields may repeat once per product group.
- Mapping `status` is `suggested | confirmed | ignored | unmapped`; `source` is `auto | history | template | user`. `alternatives` keeps the next best fields.
- **Effective mapping** = confirmed, or suggested at level high. **Medium suggestions block** the commit until confirmed (the "Confirm all medium" button).

#### 4.15.6 Target entities and fields

(`key:Label:type`, `*` = required; types: text, long_text, date, number, status, mode, id, category.)

| Entity (label) | Fields |
|---|---|
| plan_task (Project plan task) | phase:Phase:text*, title:Task / Activity:long_text*, responsible_party:Responsible party:category, owner:Owner (person), location:Location:category, planned_start:Planned start:date, planned_finish:Planned finish:date, duration_days:Duration (days):number, actual_start:Actual start:date, actual_finish:Actual finish:date, delivery_mode:Onsite / Online:mode, status:Status:status, dependencies:Dependencies, resource_allocation:Resource allocation, remarks:Remarks |
| tracker_event (Tracker event x product, matrix) | event_name:Event*, responsibility:Responsibility:category, spoc:SPOC, planned_date:Planned date (per product):date, actual_date:Actual date (per product):date |
| approval_gate (Sign-off / approval gate) | name:Department / sign-off*, mapping_date, planned_date (Target date), actual_date, submission_date, signoff_date (all dates), approval_status:category, comments |
| gap_specification | serial_no:number, external_issue_id:id, event, team, product_name, module, development_scope (categories), description*, priority, category, wfx_solution (Proposed WFX solution), spec_status, remarks, responsibility, target_date (Specs target), actual_date (Specs actual), submission_date, signoff_date, approval_status, received_date, created_date, proto_status, specs_created |
| dependency_item (Pending item) | description*, pending_with:category*, owner_name, original_target_date, revised_target_date, actual_closure_date, status:status, remarks |
| delivery_schedule (delivery item) | external_id (Delivery / helpdesk ID)*, stream, module, description*, priority, helpdesk_status:status, status (Delivery status):status, functional_owner, customer_discussion_status, spec_closure_date, dev_initiation, dev_completion (Handover to QA), qa_release, uat_release (Release to UAT server), dev_remarks, customer_release (Customer UAT release), specs_responsibility, spec_target_date, testing_responsibility, remarks, tracker_ref, helpdesk_description |
| tech_tracker (Technical development tracker) | the delivery fields up to dev_remarks, plus product_owner, tech_owner, qa_owner, functional_specs_status, spec_closure_actual, high_level_status, high_level_date, detail_level_status, detail_level_date, customer_uat_closure, meeting_remarks, target_brd_closure, pd_remarks |
| brd_requirement | sr_no:id, brd_serial:id, description (Requirement key pointer)*, module, brd_status, development_phase, covered_in_proto, responsibility, target_date, remarks, req_type |
| helpdesk_ops_brd | sr_no, category, external_id (Helpdesk ID)*, tracker_ref, description*, status (BRD status), responsibility (WFX), target_date (Target closure) |
| ops_open_point | sr_no, request_date, request_from, division, description*, status |
| discussion_item | sr_no, name (Name / topic)*, brd_serial, tracker_sr_no, remarks, item_type, module, concern, functionality_status, document_reference, responsibility, target_date |
| scope_decision (Out-of-scope request) | customer_feedback*, original_scope (Scope as agreed (BRD)), new_requirement |
| uat_scenario | scenario_id, title (Scenario)*, module, functionality, scenario_type, source_ref, linked_cases, uat_role, business_objective, pre_condition, test_data, steps, expected_result, tester, cycle, planned_date, executed_date, result (Result / status), actual_result, defect_ref, remarks |
| integration_item | name, company, process, partner, system, documented, wfx_status, direction, technology, message_type, business_domain, region, endpoint, owner_name, status, target_date, actual_date, uat_status, remarks |
| report_item | name (Report / print), report_type, module, folder, sub_folder, reports_count:number, complexity, owner_name, status, target_date, actual_date, uat_status, remarks |

**Authority rule:** delivery_schedule and tech_tracker sheets both write delivery items with the same `external_id`. Each field is written only by its authoritative sheet:
- delivery_schedule owns spec_closure_date, dev_initiation, dev_completion, qa_release, uat_release, customer_release, spec_target_date, specs_responsibility, testing_responsibility, helpdesk_description, tracker_ref, remarks;
- tech_tracker owns functional_owner, product_owner, tech_owner, qa_owner, functional_specs_status, spec_closure_actual, high/detail level status & date, customer_uat_closure, meeting_remarks, target_brd_closure, pd_remarks, dev_remarks.

**Value vocabularies**

Status → category (the UI lets the user re-classify each distinct value):

| Words | Category |
|---|---|
| done, complete, completed, closed, approved, signed off, deployed on live | done |
| in progress, in-progress, wip, ongoing, started, under development, in qa, qa complete, deployed on test, dev initiated, development complete, approved for release, under impl. review, under evaluation, under discussion | in_progress |
| not started, pending, planned, open, new | not_started |
| blocked, on hold, hold | blocked |
| cancelled, canceled, dropped | cancelled |

UI labels for the categories: Not started, In progress, Done / closed, Blocked / waiting, Cancelled.

Mode: onsite / on-site / on site → `onsite`; remote / online / offsite → `online`.

UAT results:

| Words | Result |
|---|---|
| passed, pass, p, ok, success, successful, accepted, signed off, closed | passed |
| failed, fail, f, ng, rejected, not ok | failed |
| blocked, on hold, hold, cannot test | blocked |
| retest, re test, re-test, to be retested, retest required, fixed | retest |
| in progress, in-progress, wip, testing, started, ongoing, partially passed | in_progress |
| not run, not started, pending, yet to start, open, new, planned, (blank) | not_run |

Pending with (dependency items): the user maps each value to `customer | wfx | external | internal | ignore` (UI labels include "Internal team" and "External partner").

#### 4.15.7 Step 5 — Relations

- For each pair of columns in different sheets: if they share ≥5 common values with ≥60 % overlap, they become a link candidate.

```
confidence = overlap × 0.7 + (same normalised header ? 0.3 : 0)
```

- The top 25 are kept. The user confirms or rejects each (`PATCH /imports/{id}/relationships/{i}`).
- The UI also lists "Unique ID columns" and "Repeated references (not unique keys)".
- Empty state: "No columns share enough values across sheets to suggest a link."

#### 4.15.8 Step 6 — Transform & validate (issue codes)

| Code | Effect |
|---|---|
| placeholder_date | year < 1990 or > 2100 (e.g. 1899) → empty, warning |
| unknown_date | TBA/TBD/pending → empty |
| invalid_date | text that is not a date |
| invalid_number | text where a number was expected |
| unknown_mode | Onsite/Online value not recognised |
| similar_values | two spellings with similarity ≥ 0.88 (reported, not merged) |
| case_harmonised | values differing only by case are unified |
| unconfirmed_mapping | a medium mapping is not confirmed (blocking) |
| required_unmapped | a required field has no column (blocking) |
| truncated, formula_not_cached, hidden_columns, hidden_rows, duplicate_rows | workbook-level notes |
| product_unresolved, no_product_groups | matrix product group not linked to a product (blocking until linked or excluded) |
| formula_error | `#REF!` etc.; rejects the row if the field is required |
| missing_required | rejects the row |
| date_order | finish before start, actual before planned, etc. (warning) |
| odd_id | an ID value that does not look like the others |
| unknown_status | a status word with no category until the user classifies it |
| pending_with_unresolved | a "pending with" value not mapped |
| skipped_by_choice | the user excluded the row/group |
| location_unlinked | location text not matched to a project site |
| section_phase_mismatch | section heading differs from the Phase column |
| duplicate_keys | two rows with the same match key → `#2`, `#3` suffixes |

QUALITY_LABELS (for the "Data quality" panel):

| Code | Label |
|---|---|
| placeholder_date | Placeholder dates (such as 1899) treated as empty |
| unknown_date | Dates written as TBA / unknown, stored empty |
| invalid_date | Text that is not a valid date |
| invalid_number | Text where a number was expected |
| similar_values | Spellings that look like the same value (not merged) |
| unknown_mode | Onsite / Online values not recognised |

Other codes are shown capitalised with spaces.

**Match keys** (used to find the existing record on re-import; `norm` = lowercase, trimmed, whitespace collapsed; `h(x)` = first chars of the sha1 of `norm(x)`):

| Entity | Key |
|---|---|
| plan_task | `phase \| title \| planned_start` |
| tracker_event | `product_id \| event_name` |
| approval_gate | `gate_type \| name` |
| gap_specification | `external_issue_id \| h12(description)` |
| (category-based gaps) | `category \| description` |
| delivery_schedule / tech_tracker | `external_id` |
| dependency_item / brd | `sr_no \| h10(description)` |
| helpdesk_ops_brd | `ops_brd \| external_id` |
| ops_open_point | `open_point \| sr_no \| h10(description)` |
| discussion_item | `sr_no \| h10(name)` |
| scope_decision | `h16(customer_feedback)` |
| uat_scenario | `scenario_id \| h10(title)` |
| integration_item | `name \| partner \| direction` |
| report_item | `folder \| sub_folder \| name` |

Rows are capped at 5000 stored issues per batch.

#### 4.15.9 Step 7 — Committer

1. Modes:
   - `create_only` — UI label "Add new records only (existing matches are skipped)";
   - `update` — UI label "Add new and update changed (empty cells never erase data)".
   Update never overwrites a value with blank.
2. The same `sha256` already committed into the same project → 409 `"This exact file was already imported into this project (batch …). Roll that import back first if you need to re-import it."`
3. A rejected row needs `confirm_rejected`.
4. Delivery item target date = the first non-empty of `customer_release`, `uat_release`, `qa_release`, `dev_completion`.
5. A dependency item with a revised target date also creates an approved DateRevision (history).
6. Every created/updated record gets an `ImportRowReference` (`source_row`, `action` created/updated/skipped, `before` snapshot, `row_stamp`, `raw`).
7. With `template_name`, the mappings are saved as a reusable MappingTemplate (name ≤150, unique; `use_count` increments).
8. **Rollback** deletes created records and restores `before` values, unless any record was edited after the import: 409 `"N imported record(s) were edited after the import, so rollback is not safe. Nothing was changed."`

#### 4.15.10 Step 8 — Recommender

`GET /imports/{id}/dashboard-suggestions` lists dashboards the data can support, each with a reason and the fields it needs:

- `overall_status`
- `product_coverage`
- `signoff_gates`
- `next_week_plan`
- `delay_dashboard`

The dashboards themselves are in §7.

#### 4.15.11 Endpoints

| Method & path | Perm | Notes |
|---|---|---|
| `POST /imports` | `imports:upload` | multipart `file`, `project_id?`, `purpose` (`new_tracker \| update \| snapshot`), `strict` (`teggra` → runs the Teggra check first and refuses on errors). 201 batch + `duplicate_of` (an earlier batch with the same hash) |
| `GET /imports?page&size≤100` | `imports:read` | list, newest first |
| `GET /imports/{id}` | `imports:read` | batch + sheets (name, classification, class_confidence, entity, enabled, state, n_rows, n_cols) |
| `DELETE /imports/{id}` | `imports:upload` | `"A committed import cannot be deleted; roll it back first"`; `"Only the uploader can delete this import"` |
| `GET /imports/{id}/sheets/{sid}` | `imports:read` | `status_values`, `pending_with_values`, `config`, `profile`, `entities`, `fields`, `layout`, `columns` (letter, header, group_label, inferred_type, samples, mapping {target_field, score, level, status, source, alternatives}) |
| `PATCH /imports/{id}/sheets/{sid}` | `imports:upload` | `{enabled?, entity?, header_row? (1–200), product_map?, value_maps?, gate_type? (≤60), pending_with_map?}`; only while `ready`, else `"Import is 'x'; mappings can only be edited while it is ready"` |
| `PUT /imports/{id}/sheets/{sid}/mappings` | `imports:upload` | `{mappings:[{column_id,target_field,ignore}]}`; `"Field 'L' is mapped to two columns ('a' and 'b')"` |
| `POST /imports/{id}/validate` | `imports:upload` | re-runs the transform; returns counts |
| `GET /imports/{id}/errors?sheet_id&severity&code&page&size` | `imports:read` | `{items:[{id,sheet,row,column,field,severity,code,message,raw_value,rejects_row}], total}` |
| `GET /imports/{id}/quality` | `imports:read` | `{items:[{code,severity,count,label,example}], total}`, sorted error → warning → info, then by count |
| `GET /imports/{id}/errors.csv` | `imports:read` | `{name}-error-report.csv`: columns Sheet, Row, Column, Field, Severity, Code, Row rejected, Message, Original value. Values starting with `= + - @ TAB CR` are prefixed with `'` (formula injection guard) |
| `GET /imports/{id}/preview?sheet_id` | `imports:read` | transformed rows (first N) with their action |
| `GET /imports/{id}/relationships` | `imports:read` | candidates |
| `PATCH /imports/{id}/relationships/{i}` | `imports:upload` | `{decision:"confirmed"\|"rejected"}` |
| `GET /imports/{id}/dashboard-suggestions` | `imports:read` | see 4.15.10 |
| `POST /imports/{id}/commit` | `imports:commit` | `{project_id, mode, confirm_rejected, template_name?}` |
| `POST /imports/{id}/rollback` | `imports:rollback` | see 4.15.9 |
| `GET /import-templates/teggra` | `imports:read` | `WFX_Teggra_Plan_Template_v1.xlsx` |
| `POST /import-templates/teggra/check` | `imports:upload` | multipart file → Teggra report (4.16) |
| `GET /import-templates` | `imports:read` | saved mapping templates |
| `DELETE /import-templates/{id}` | `imports:commit` | – |

#### 4.15.12 Screens

**`/excel-intelligence`** ("Import from Excel")
- Subtitle: "Upload the template and the project is built from it. Customers, products, locations, departments and people are matched to what you already have; anything new is saved as a draft."
- Content: the Setup workbook card (4.14.4), then the "Masters: import and export" card.
  - That card's text: "Customers, products, locations, departments and status words in Excel. Import a master file here and the new records are saved as drafts; approve them under Masters, Drafts."
  - Buttons: "Export all masters", "Import masters (as drafts)", and one export button each for Customers, Products, Locations, Departments, Status words.
- Without `master:write`: "You do not have permission to import. Ask an administrator for the Masters write permission."

**`/excel-intelligence/[id]`** (batch review)
- Back link "All imports".
- Per-sheet review:
  - "Detected as" class + confidence; "Treat this sheet as" select; an enable toggle; header-row picker.
  - Column table: Excel column / Sample values / mapped field select / level badge. A "Confirm all medium" button.
  - Matrix sheets show "Product columns": "Each product group becomes its own records (one per event). Link every group to a product or exclude it. Nothing is guessed." Per group: a product select or "Exclude this group from the import".
  - Status values table: "Value in the file" → category select. Success text: "Every status value is classified."
  - Pending-with values → Customer / WFX / External partner / Internal team / Ignore.
- "Run validation" button. Before the first run: "Run validation to check dates, required fields, statuses and formula errors before anything is imported."
- **Data quality** panel: "What kinds of problem the file has, grouped. Click one to list only those rows."
- Issues table with an "All severities" filter, plus "Download error report (CSV)".
- **Relationships** panel: "Possible links between sheets", "Unique ID columns", "Repeated references (not unique keys)".
- **Dashboards this data can support.**
- **Import into a project** panel:
  - project select (if none: "No project available. Create one under Projects");
  - mode radios (labels in 4.15.9);
  - a rejected-rows confirm;
  - "Save mapping as reusable template (optional)" input;
  - Import button.
  - If blocking problems remain: "Blocking problems remain (see Validation). Resolve them before importing."
- After commit: "Imported (create only / update)" summary with "Open project" and "Roll back import".
- Error texts: "Failed to load import", "Failed to load sheet", "Failed to load issues", "Validation failed", "Import failed", "Rollback failed", "Update failed".

---

### 4.16 Teggra plan template v1 (strict plan format)

| Item | Value |
|---|---|
| Version string | `Teggra plan template v1` |
| Sheet | `Detailed Project Plan-A` (exact name; if missing, the closest name ≥0.5 similarity is suggested: "Found 'x': rename it exactly.") |
| Header row | 2 (row 1 is a free title line) |
| Row meaning | a row with only Phase filled = phase heading; every other row is a task |

**Columns**

| # | Heading | Type | Required | Allowed / meaning |
|---|---|---|---|---|
| 1 | Phase | text | yes | project phase or stage |
| 2 | Task / Activity | text | yes | task or milestone name |
| 3 | Responsible Party | text | no | JOINT, WFX or the customer name |
| 4 | Location | text | no | site name, Online or All Location |
| 5 | Start Date | date | yes | planned start |
| 6 | End Date | date | yes | planned finish, not before start |
| 7 | Duration (Days) | int | no | whole days |
| 8 | Actual Start Date | date | no | a dash means none yet |
| 9 | Actual End Date | date | no | a dash means none yet |
| 10 | Onsite/Remote | word | no | `Onsite`, `Remote` |
| 11 | Status | word | yes | `Done`, `Not Started`, `In-Progress` |
| 12 | Dependencies | text | no | free text |
| 13 | Resource Allocation | text | no | free text |
| 14 | Resource Name | text | no | person or people |
| 15 | Remarks / Notes | text | no | free text |

**Issue codes**

| Code | Meaning |
|---|---|
| sheet_missing | sheet not found |
| no_header | "Row 2 must hold the column headings." |
| duplicate_column | "The column 'X' appears twice." |
| unexpected_column | "'X' is not a template column. Did you mean 'Y'?" (or "Remove it or move it outside the table.") |
| missing_column | "The column 'X' is missing." |
| required | required cell empty |
| invalid_date | not a date |
| invalid_number | not a number |
| not_allowed | word not in the allowed list |
| case | right word, wrong case (warning) |
| date_order | End before Start |
| done_no_actual | Done without actual dates |
| actual_but_not_started | actual dates on a Not Started row |
| no_rows | no task rows |

- Report shape: `{template, sheet, ok, errors, warnings, checked_rows, issues[≤500], truncated}`.
- UI card "Teggra plan template v1": "Fixed sheet, 15 column headings, dates and allowed words. Check a file before importing it." Buttons "Download template" and "Check a file". If OK, "Upload this file". Issues table: Level / Row / Column / Problem. Note "Only the first 500 problems are shown."

---

### 4.17 Support imports (`/support/import/*`, internal users only)

Screens are in §8; file formats are here.

#### 4.17.1 Customer allocation sheet

**Template:** `GET /support/import/allocation/template` → `Customer_Allocation_Template.xlsx`.
- Sheet "Project Allocation Ops", header fill `#1F2A44` with white bold text, plus a "How to fill" sheet.
- Columns: **Client**, **Impl/Support**, **Support Type**, Support Execution - 1, Support Execution - 2, Escalation Manager, IMPL Execution-1, IMPL Execution-2, IMPL Execution-3, BI Consultant, Report Priority, Project Manager, Account Manager, Customer Success Manager, VP's.

**Import:** `POST /support/import/allocation`
- Form fields: `file`, `customer_id?` (restrict to one customer), `sheet_departments` (JSON `{sheet: department_id}`), `commit` (false = preview).
- Every sheet is read; at most 3000 rows.

Header matching uses `key = lowercase alphanumerics`:

| Header keys | Role |
|---|---|
| supportexecution1 / supportexecution | support_exec_1 |
| supportexecution2 | support_exec_2 |
| escalationmanager / escalation | escalation_manager |
| implexecution1 / implconsultant(s) / implementationexecution1 | impl_exec_1 |
| implexecution2 / implementationexecution2 | impl_exec_2 |
| implexecution3 / implementationexecution3 | impl_exec_3 |
| biconsultant / bi | bi_consultant |
| projectmanager / pm | project_manager |
| accountmanager / am | account_manager |
| customersuccessmanager / csm | customer_success |
| vps / vp | vp |

- Customer column keys: `client, customer, customername, clientname`.

Word maps:

| Column | Accepted words → stored value |
|---|---|
| Impl/Support | support; implementation / impl → implementation; onhold / hold → on_hold; drop / dropped → drop |
| Support type | straight, low, med / medium → med, high, complex |
| Report priority | low, med / medium → med, high, onhold → on_hold |

- A word that is not understood gives a warning "Impl/Support 'x' not understood; left as it was." (same for "Support type" and "Report priority").
- Sheet skipped notes: "No 'Client' column, so this sheet was skipped." / "No role columns found, so this sheet was skipped."
- Department: from `sheet_departments`, else guessed from the sheet name, else from a Department column.
- Customers are **matched only, never created**. People are matched by full name, then a unique "starts with", then a unique first name.
- Each customer×department gets a `customer_departments` row (engagement default `support`) — change "Adds {department}" — and the role holders are set.
- Result: per row status `ok | warning | error | skipped` with messages, plus a summary with unmatched people and customers.

#### 4.17.2 Support issues (tasks)

**Template:** `GET /support/import/tasks/template` → `Support_Issues_Template.xlsx`. Columns: Issue ID, Issue Description, Issue Type, Raised By, Department, Role, Priority, Due date, Estimate (h), Remarks.

**Import:** `POST /support/import/tasks` takes pasted text or a file.

Header keys:

| Header keys | Field |
|---|---|
| issueid, issue, id, ticket, ticketid, ticketno, issueno, ref, key | id |
| title, summary, subject, task, issuedescription | title |
| department, dept, module | department |
| role, function | role |
| priority | priority |
| duedate, due, targetdate | due |
| estimate, estimateh, estimatehours, effort, hours | est |
| description, details | description |
| remarks, remark, comments | remarks |
| issuetype, type, category | issue_type |
| raisedby, source | raised_by |

Word maps:
- Issue type: alert(improvement(s)) → alert_improvement, bug(s), ccr / changerequest → ccr, configuration / config, dataupdate, explanation, newdevelopment / newdev, performance, productimprovement.
- Raised by: client / clients / customer → client; impl / implementation / internal → impl.
- Priority: low / p4 → low; medium / med / normal / p3 → medium; high / p2 → high; critical / urgent / blocker / p1 → critical.
- Dates: `YYYY-MM-DD`, `DD-MM-YYYY`, `DD/MM/YYYY`, `DD.MM.YYYY`, `DD-Mon-YYYY`, `DD Mon YYYY`.

Other rules:
- IDs already imported are skipped.
- The holder of the given role for that customer/department becomes the assignee.

---

### 4.18 Angular implementation checklist for this section

1. `MastersApiService` per master (typed DTOs from the tables above), plus a `VersionConflictInterceptor` and an `InUseDialogService` for 409 `in_use`.
2. Reusable components:
   - `MappingPanelComponent` (drag-drop + drawer + undo);
   - `StatusBadgeComponent`;
   - `ColorChipEditor`;
   - `VariantGridComponent` (keyboard grid);
   - `YearCalendarComponent` (12 mini-months);
   - `ImportDropzoneComponent`;
   - `IssueTableComponent`;
   - `MappingTableComponent`.
3. All Excel parsing and validation stays on the server. The browser only uploads files (`FormData` with `file` + `config` JSON) and renders reports. The one exception is `.ics` → CSV conversion for holidays, which runs in the browser.
4. Auto-preview: debounce config changes (`switchMap` cancels stale requests, replacing the React sequence counter).
5. Downloads: request with `responseType: 'blob'` and save with the file name from `Content-Disposition`, falling back to the names given above.
6. Permissions: hide write buttons with a `*hasPermission` directive using the keys in 4.1.1. Status words also need `role === 'super_admin'`.
7. Cross-screen refresh: replace the `wfx-setup-changed` window event with a `SetupChangedService` Subject.

---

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

---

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

---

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

---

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

---

## 9. Design system, app shell, navigation, theming, formatting

**What this section covers**

- The visual foundation: every design token (colour, surface, text, line, brand, semantic, health, status, chart series, focus, shadow, spacing, radius, motion, z-index, fonts, type scale) with its **light and dark** value.
- Global CSS: base element styles, tables, scrollbars, focus ring, utility classes, every animation/keyframe, reduced-motion rules, print rules, special surfaces (KPI tiles, ticker, org tree, loader, sign-in hero).
- Theming (light / dark / system, persistence, no-flash init, customer branding hook).
- Formatting rules: every date format function with examples, relative time, number/percent/man-day conventions, empty-value conventions, the fixed wording for health and task states, the single colour maps for states/health/phases, deterministic project colours.
- Every UI primitive (legacy `components/ui.tsx` and the newer `components/ui/*`): props, variants, sizes, visual description, states, accessibility behaviour.
- App-wide services: toasts, unsaved-changes guard, loading screens (BrandLoader, NavLoader), providers, body portal, draggable table columns.
- The app shell: layout, sign-in/gate redirects, "server unreachable" screen, sidebar (every item with label, icon, route, permission, group, shortcut), mobile drawer, top bar, user menu, theme menu, notifications bell, alerts bell, Quick-add button, command palette, keyboard shortcuts, breadcrumbs, route-level permission screen, 404 page, route loading state.
- The developer `/design-system` page and the `/guide` page.
- Accessibility, responsive behaviour, and an **Angular mapping** (how to rebuild all of this in Angular).

Out of scope here: what the bells' data means (see §7), Quick Add forms (see §6/§7), session timeout / MFA / password gates' own screens (see §3), page-specific screens (see §5–§8).

---

### 9.1 Current stack and file map (for orientation only)

| Concern | Current file(s) | Library used today |
|---|---|---|
| Tokens | `frontend/src/styles/tokens.css` | plain CSS variables |
| Tailwind theme + global CSS | `frontend/src/app/globals.css` | Tailwind CSS 4.3 (`@theme`, `@utility`, `@custom-variant`) |
| Root HTML, fonts, metadata | `frontend/src/app/layout.tsx` | `next/font/google` (Inter, Geist Mono) |
| Theme | `frontend/src/lib/theme.tsx` | own 70-line provider |
| Class joining | `frontend/src/lib/cn.ts` | clsx 2.1 + tailwind-merge 3.7 |
| Motion tokens | `frontend/src/lib/motion.ts` | motion 14.14 (formerly framer-motion) |
| Status / health colours | `frontend/src/lib/status-colors.ts`, `components/ui/display.tsx` (STATUS, HEALTH), `lib/phase-state.ts` | — |
| Dates | `frontend/src/lib/dates.ts` (+ `lib/plan.ts` `fmt`) | `Intl.DateTimeFormat` with locale `en-GB` |
| Project colour | `frontend/src/lib/project-color.ts` | — |
| Validation | `frontend/src/lib/validation.ts` | zod 4.6 (react-hook-form 7.92 in forms) |
| New primitives | `frontend/src/components/ui/*.tsx` | Radix UI primitives, cmdk 1.1, class-variance-authority 0.7, lucide-react 1.80 icons |
| Legacy primitives | `frontend/src/components/ui.tsx` | none |
| Shell | `components/AppShell.tsx`, `components/shell/*` | — |
| Loaders | `components/BrandLoader.tsx`, `components/NavLoader.tsx`, `app/(app)/loading.tsx` | — |
| Contrast check | `frontend/scripts/contrast-check.mjs` (`npm run contrast`) | checks token pairs for WCAG AA in both themes |

Brand assets in `frontend/public/brand/`: `wfx-flow-logo.png` (wordmark, rendered 100×29, shown `h-7` ≈ 24.5px tall), `wfx-flow-mark.png` (emblem, intrinsic 560×381, shown 42×29 in the rail, `h-6`). Favicon `app/favicon.ico`, app icon `app/icon.png`. Guide screenshots in `public/guide/*.png`.

Product name shown everywhere: **WFX Flow** (HTML title "WFX Flow", description "Project management and delivery governance"). The sidebar shows the logo image followed by the word **FLOW** (caption size, semibold, uppercase, letter-spacing 0.2em, subtle colour).

---

### 9.2 Root document, fonts and base sizing

| Item | Value |
|---|---|
| `<html lang>` | `en` |
| Classes on `<html>` | font variables (`--font-ui`, `--font-geist-mono`), `h-full`, `antialiased`, plus `light` or `dark` (set by the theme init script before first paint) |
| `<html>` font-size | **87.5%** → `1rem = 14px`. *Everything sized in rem scales with it* (Tailwind spacing unit `0.25rem = 3.5px`, so `h-10` = 35px, `px-4` = 14px, `text-sm` = 12.25px, `text-xs` = 10.5px). Reproduce this exactly or the whole UI changes density. |
| `<html>` scrollbar-gutter | `stable` (no layout jump when a scrollbar appears) |
| UI font | **Inter** (Google font, latin subset, `display: swap`) exposed as CSS var `--font-ui`. Body stack: `var(--font-ui), system-ui, sans-serif` |
| Mono font | **Geist Mono** exposed as `--font-geist-mono`; stack `var(--font-geist-mono), ui-monospace, monospace` (used for `<kbd>` shortcut chips) |
| Numerals | `body { font-variant-numeric: tabular-nums }` — every number in the app uses even-width figures. Utility `.tabular` does the same. |
| `<body>` classes | `min-h-full bg-app text-fg`; background is `var(--bg-page)` (fixed gradient) over `var(--bg)` |
| Root fallback while a route suspends | text "Loading..." (`p-8 text-sm text-fg-subtle`) |
| `<head>` | contains the inline theme-init script (§9.5) |
| Provider order | `ThemeProvider` → motion (LazyMotion + MotionConfig reducedMotion="user") → `TooltipProvider` (delay 250ms, skip-delay 120ms) → `AuthProvider` (§3) → page. Inside the signed-in shell additionally: `ToastProvider` → `UnsavedProvider` → `QuickAddProvider`. |

---

### 9.3 Design tokens (`styles/tokens.css`)

Rules of use: components use **only** semantic tokens (`bg-surface`, `text-fg`, `border-line`, `text-brand-fg`, …). Light values live under `:root, .light`; dark values under `.dark`. Any token *not* redefined under `.dark` keeps its light value in dark mode (marked "= light" below).

#### 9.3.1 Brand and accent

| Token | Purpose | Light | Dark |
|---|---|---|---|
| `--brand` | Solid brand fill: primary buttons, active nav pill, active tab, toasts background, switches/checkboxes on. White text on it ≥ 5.3:1 | `#0b6b75` (WFX teal) | `#0d7580` |
| `--brand-2` | Gradient end | `#0e8792` | `#12929e` |
| `--brand-fg` | Brand-coloured text and icons (links, highlighted menu item text) | `#0a5f68` | `#6fcfd8` |
| `--brand-soft` | Selected rows, active chips, highlighted menu/option background, `::selection` | `#e2f2f3` | `#11272b` |
| `--brand-on` | Text on brand fill | `#ffffff` | `#ffffff` |
| `--brand-gradient` | `linear-gradient(135deg, var(--brand), var(--brand-2))` | computed | computed |
| `--accent` | Slate-blue thin accent: KPI tile top rule, milestone highlights; never a fill behind text | `#4a6488` | `#7f9bc4` |
| `--primary` | Deep navy ink (legacy name; used for `::selection` text colour). **Note:** the Tailwind utility `text-primary`/`bg-primary` maps to `--brand`, not to this variable. | `#1f2a44` | = light |
| `--ink` | Legacy ink | `#1d2330` | = light |
| `--ink-2` | Legacy secondary ink | `#4b5263` | = light |
| `--muted` | Legacy muted text | `#5f6676` | = light |
| `--blue-soft` | Soft tint (cards, chips) | `#e8eef6` | `#1f2a3a` |
| `--lavender-soft` | Neutral badge fill | `#eef1f6` | `#222736` |
| `--peach-soft` | Soft tint | `#f1f3f7` | `#1e2532` |
| `--purple` | Accent (blocked state family) | `#5d5683` | `#8b84b3` |
| `--orange` | Accent (notification badge fill) | `#a87b3b` | `#c9a96a` |
| `--sky` | Accent | `#4a6f96` | = light |
| `--slate` | Accent | `#b8c0cc` | = light |

Hard-coded brand-adjacent colour used by motion/loader CSS (not a token): **WFX bright teal `#17b9c4`** (`--wfx-teal` inside the loader; row-hover bar and "Open" pill; ticker accent). Ticker "late" red `#e5484d`, ticker "soon" amber `#e0a100`. Hierarchy-editor lines amber `#f2b84b`. Loader "live" dot green `#22c55e`.

#### 9.3.2 Surfaces, lines, overlay, glass

| Token | Purpose | Light | Dark |
|---|---|---|---|
| `--bg` | Page background colour (`bg-app`) | `#eef1f5` | `#0f1218` |
| `--bg-page` | Body background image | `linear-gradient(180deg, #f3f5f8 0%, #eaeef3 100%)` | `linear-gradient(180deg, #12161e 0%, #0e1116 100%)` |
| `--bg-shell` | Sidebar glass fill | `rgba(246,248,251,0.88)` | `rgba(20,24,32,0.84)` |
| `--surface` | Default card (opaque, so sticky grid columns never show text through) | `#ffffff` | `#161a22` |
| `--surface-2` | Table heads, inputs, secondary buttons, tab track | `#f5f7fa` | `#1b2029` |
| `--surface-3` | Skeleton blocks, deeper fills | `#e9edf2` | `#222936` |
| `--elevated` | Popovers, menus, dialogs, drawers | `#ffffff` | `#1e242e` |
| `--overlay` | Modal backdrop | `rgba(20,24,34,0.38)` | `rgba(4,6,10,0.62)` |
| `--glass-bg` | Glass surfaces (top bar, glass card) | `rgba(255,255,255,0.88)` | `rgba(22,26,34,0.8)` |
| `--glass-border` | Glass hairline | `rgba(255,255,255,0.9)` | `rgba(255,255,255,0.07)` |
| `--card-edge` | Card border | `#dfe4eb` | `#262d3a` |
| `--line` | Dividers, table borders, menu borders | `#e1e6ed` | `#2a313d` |
| `--line-strong` | Input and control borders (3:1 on a card), switch track off | `#8790a0` | `#626c7d` |

#### 9.3.3 Text

| Token | Purpose | Light | Dark |
|---|---|---|---|
| `--fg` | Primary text (15:1 / 14:1) | `#1d2330` | `#e7e8ec` |
| `--fg-muted` | Secondary text, labels (8:1 / 8.7:1) | `#4b5263` | `#b6bbc6` |
| `--fg-subtle` | Captions, placeholders, group headings (5.3:1 / 5.4:1) | `#5f6778` | `#8e95a3` |

#### 9.3.4 Semantic colours (text colour passes AA on its own soft fill)

| Family | Token | Light | Dark |
|---|---|---|---|
| Success | `--success` | `#2f6b4f` | `#86bb9d` |
| | `--success-soft` | `#e5efe8` | `#15231c` |
| | `--success-line` | `#c3d9cb` | `#2a4536` |
| Warning | `--warning` | `#7a5316` | `#d6b26e` |
| | `--warning-soft` | `#f6efe0` | `#2a2215` |
| | `--warning-line` | `#e7d6b2` | `#4f4024` |
| Danger | `--danger` | `#962f2c` | `#e0938d` |
| | `--danger-soft` | `#f6e5e2` | `#2c1818` |
| | `--danger-line` | `#e5c4bf` | `#5a2c2a` |
| | `--danger-solid` (filled danger button, alert badge) | `#a23431` | `#a8403c` |
| Info | `--info` | `#2c5378` | `#93b4d6` |
| | `--info-soft` | `#e4ebf3` | `#16212d` |
| | `--info-line` | `#c4d3e3` | `#2b4058` |

#### 9.3.5 Health and status dot colours

| Token | Meaning | Light | Dark |
|---|---|---|---|
| `--health-green` | On track | `#3e7a5c` | `#86bb9d` |
| `--health-amber` | At risk | `#b0843a` | `#d6b26e` |
| `--health-red` | Off track | `#a8403c` | `#e0938d` |
| `--st-not-started` | Not started | `#7a8090` | `#9aa1ae` |
| `--st-in-progress` | In progress | `#b0843a` | `#d6b26e` |
| `--st-on-hold` | On hold | `#6a5f8f` | `#a59fca` |
| `--st-blocked` | Blocked | `#a8403c` | `#e0938d` |
| `--st-completed` | Completed | `#3e7a5c` | `#86bb9d` |
| `--st-cancelled` | Cancelled | `#8c909a` | `#6f7582` |

Status chips use the dot colour only; the label text always uses `--fg`.

#### 9.3.6 Chart series

| Token | Light | Dark |
|---|---|---|
| `--series-1` | `#257de0` | `#338ced` |
| `--series-2` | `#f47230` | `#e76624` |
| `--series-3` | `#00b894` | `#00a888` |

#### 9.3.7 Focus

| Token | Light | Dark |
|---|---|---|
| `--focus` (outline colour) | `#1f2a44` | `#a9bcdb` |
| `--focus-glow` (box-shadow) | `0 0 0 3px rgba(31,42,68,0.14)` | `0 0 0 3px rgba(169,188,219,0.25)` |

#### 9.3.8 Shadows

| Token | Use | Light | Dark |
|---|---|---|---|
| `--sh-soft` | Tiny lift: buttons, checkbox | `0 1px 2px rgba(29,35,48,.06)` | `0 1px 2px rgba(0,0,0,.4)` |
| `--sh-card` | Cards, KPI tiles, top bar | `0 1px 2px rgba(29,35,48,.05), 0 6px 18px rgba(29,35,48,.05)` | `0 1px 2px rgba(0,0,0,.35), 0 6px 18px rgba(0,0,0,.28)` |
| `--sh-raised` | Elevated card, toasts | `0 2px 4px rgba(29,35,48,.06), 0 14px 32px rgba(29,35,48,.08)` | `0 18px 40px rgba(0,0,0,.45)` |
| `--sh-hover` | Hover lift of interactive cards | `0 2px 4px rgba(29,35,48,.06), 0 10px 24px rgba(29,35,48,.08)` | `0 12px 28px rgba(0,0,0,.4)` |
| `--sh-pop` | Menus, popovers, selects, tooltips | `0 4px 10px rgba(29,35,48,.08), 0 16px 36px rgba(29,35,48,.12)` | `0 4px 8px rgba(0,0,0,.4), 0 16px 40px rgba(0,0,0,.5)` |
| `--sh-modal` | Dialogs, drawers, palette, bell pop-ups | `0 8px 20px rgba(29,35,48,.12), 0 32px 64px rgba(29,35,48,.16)` | `0 8px 20px rgba(0,0,0,.5), 0 40px 90px rgba(0,0,0,.6)` |
| `--sh-btn` | Active pill / hovered primary button | `0 1px 2px rgba(31,42,68,.2), 0 4px 10px rgba(31,42,68,.14)` | `0 4px 12px rgba(0,0,0,.45)` |

#### 9.3.9 Spacing, radius, motion, z-index, font stacks (same in both themes)

| Group | Tokens |
|---|---|
| Spacing (8px grid, px — not rem) | `--space-1: 8px`, `--space-2: 16px`, `--space-3: 24px`, `--space-4: 32px`, `--space-5: 40px`, `--space-6: 48px`, `--space-8: 64px` |
| Radius | `--r-sm: 6px`, `--r-md: 10px`, `--r-lg: 12px`, `--r-xl: 16px`, `--r-2xl: 18px`, `--r-full: 9999px`, `--r-shell: 24px`, `--r-tile: 14px`, `--r-btn: 10px`, `--r-pill: 999px`, `--r-chip: 8px` |
| Durations | `--dur-fast: 150ms`, `--dur-base: 200ms`, `--dur-slow: 300ms` (JS motion uses fast 120ms) |
| Easing | `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)`, `--ease-emphasized: cubic-bezier(0.2, 0, 0, 1)` |
| Z-index | `--z-base: 0`, `--z-sticky: 20`, `--z-header: 30`, `--z-sidebar: 40`, `--z-overlay: 50`, `--z-modal: 60`, `--z-toast: 70`, `--z-palette: 80`, `--z-tooltip: 90` |
| Fonts | `--font-sans: var(--font-ui), system-ui, sans-serif`; `--font-mono: var(--font-geist-mono), ui-monospace, monospace` |

#### 9.3.10 Semantic utility names (Tailwind `@theme inline` mapping in `globals.css`)

These are the class names used throughout the spec of other sections; reproduce them as utilities (Tailwind config) or SCSS helpers.

| Utility colour name | Points to |
|---|---|
| `app` | `--bg` |
| `surface`, `surface-2`, `surface-3`, `elevated` | same-named tokens |
| `line`, `line-strong`, `card-edge` | same-named tokens |
| `fg`, `fg-muted`, `fg-subtle` | same-named tokens |
| `brand`, `brand-2`, `brand-fg`, `brand-soft`, `brand-on` | same-named tokens |
| `primary` | **`--brand`** |
| `lavender-soft`, `blue-soft`, `peach-soft` | same-named tokens |
| `success`, `success-soft`, `success-line`, `warning*`, `danger*`, `danger-solid`, `info*` | same-named tokens |
| `health-red`, `health-amber`, `health-green` | same-named tokens |
| `st-not-started`, `st-in-progress`, `st-on-hold`, `st-blocked`, `st-completed`, `st-cancelled` | same-named tokens |
| `focus` | `--focus` |
| `canvas`, `nav` (legacy) | fixed `#eef1f5` (dark: re-pointed to `--bg` by rule, §9.3.13) |

| Radius utility | Token | px |
|---|---|---|
| `rounded-ctl` (inputs, small controls) | `--r-md` | 10 |
| `rounded-btn` (buttons) | `--r-btn` | 10 |
| `rounded-chip` (badges) | `--r-chip` | 8 |
| `rounded-card` (cards) | `--r-xl` | 16 |
| `rounded-pop` (menus, popovers, tooltips) | `--r-lg` | 12 |
| `rounded-sheet` (dialogs, palette) | `--r-2xl` | 18 |

(The source comments say "inputs: 14px / buttons: 22px"; those comments are stale — the values above are what renders.)

| Shadow utility | Token |
|---|---|
| `shadow-soft`, `shadow-card`, `shadow-pop`, `shadow-modal`, `shadow-raised`, `shadow-hover`, `shadow-btn` | `--sh-*` |
| `shadow-glow` | `--focus-glow` |

Animation utilities: `animate-shake` = `shake 360ms var(--ease-out) both` (keyframes: 0/100% x 0; 20% −5px; 40% +5px; 60% −3px; 80% +3px). `animate-pulse-ring` = `pulse-ring 1.8s var(--ease-out) infinite` (box-shadow ring from 55% danger to 8px transparent). Easing utility `ease-out-soft` = `--ease-out`.

Dark variant: `dark:` utilities apply under `.dark` or any descendant of `.dark` (`&:where(.dark, .dark *)`), so a panel with class `dark` forces dark inside a light page (used by the design-system side-by-side preview).

#### 9.3.11 Type scale

Root is 14px, so px values below are exact rendered sizes.

| Utility | rem | px | Line height | Letter spacing | Typical use |
|---|---|---|---|---|---|
| `text-display` | 2.25 | 31.5 | 1.1 | −0.03em | KPI headline numbers |
| `text-h1` | 1.5 | 21 | 1.25 | −0.02em | Page titles |
| `text-h2` | 1.375 | 19.25 | 1.3 | −0.015em | Dialog titles, section titles, 404 / server screens |
| `text-h3` | 1.125 | 15.75 | 1.35 | — | Card titles, drawer titles, empty-state titles |
| `text-h4` | 1 | 14 | 1.4 | — | Sub-headings |
| `text-body` | 0.9375 | 13.125 | 1.55 | — | Default body, inputs, menu items |
| `text-small` | 0.8125 | 11.375 | 1.5 | — | Labels, buttons (sm), breadcrumbs, secondary text |
| `text-caption` | 0.75 | 10.5 | 1.4 | — | Badges, helper/error text, group headings, timestamps |

Legacy Tailwind sizes still used by older screens: `text-xs` 10.5px, `text-sm` 12.25px, `text-base` 14px, `text-lg` 15.75px; arbitrary `text-[10px]`, `text-[11px]`, `text-[13px]` (px, not scaled). Table header text is fixed 11px.

Weights: 400 body, 500 labels/buttons/badges (`font-medium`), 600 titles (`font-semibold`), 700/800 only in loader/ticker.

#### 9.3.12 Legacy colour scales (old screens use Tailwind `slate/blue/green/red/amber…` classes)

Light theme re-points Tailwind's blue scale to the navy palette (`@theme` in globals.css):

| Class scale | 50 | 100 | 200 | 300 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|
| `blue-*` (light) | `#f1f3f7` | `#e4e8ef` | `#c9d1de` | `#a6b2c6` | `#34466b` | `#2a3857` | `#1f2a44` | `#1f2a44` | `#1a2236` |

All other Tailwind scales use Tailwind 4 defaults in light mode. In **dark** mode these scales are re-pointed (so old screens follow the theme without edits):

| Scale | Dark values |
|---|---|
| slate | 50 `#1b2029`, 100 `#20262f`, 200 `#2a313d`, 300 `#3a4250`, 400 `#7c8494`, 500 `#99a0ad`, 600 `#b2b8c3`, 700 `#c8cdd5`, 800 `#dcdfe5`, 900 `#eceef1`, 950 `#f6f7f9` |
| blue | 50 `#1c2534`, 100 `#222d40`, 200 `#2f3d56`, 300 `#45597a`, 600 `#3b5583`, 700 `#3b5583`, 800 `#364e79`, 900 `#3b5583`, 950 `#e3e9f3` |
| green | 50 = `--success-soft`, 100 `#123423`, 200 = `--success-line`, 300 `#25663f`, 700 `#86efac`, 800 `#9bf2bb`, 900 `#b6f6cc` |
| red | 50 = `--danger-soft`, 100 `#3b161b`, 200 = `--danger-line`, 300 `#8a2a35`, 700 `#fca5a5`, 800 `#fdb8b8`, 900 `#fecaca` |
| amber | 50 = `--warning-soft`, 100 `#382a0a`, 200 = `--warning-line`, 300 `#7a5a17`, 700 `#fcd34d`, 800 `#fde08a`, 900 `#fdeaa8` |
| violet | 50 `#221a45`, 100 `#2b2058`, 200 `#44338a`, 700 `#c4b5fd`, 800 `#d4c8fe` |
| orange | 50 `#2e1b0a`, 100 `#3b2410`, 200 `#6b3e12`, 700 `#fdba74`, 800 `#fed0a0` |
| sky | 50 = `--info-soft`, 100 `#0e2e42`, 200 = `--info-line`, 700 `#7dd3fc`, 800 `#a5e0fd` |
| emerald | 50 = `--success-soft`, 100 `#123423`, 200 = `--success-line`, 700 `#86efac` |
| yellow | 50 = `--warning-soft`, 100 `#382a0a`, 200 = `--warning-line`, 700 `#fcd34d` |
| purple | 50 `#221a45`, 100 `#2b2058`, 200 `#44338a`, 700 `#c4b5fd` |
| cyan | 50 = `--info-soft`, 100 `#0e2e42`, 200 = `--info-line`, 700 `#7dd3fc` |
| pink | 50 `#301529`, 100 `#3d1b34`, 200 `#6b2a58`, 700 `#f9a8d4` |

**Angular recommendation:** do not carry the legacy scales over. Build every screen on the semantic tokens; the table is here only so colours seen in old screenshots can be mapped (e.g. `bg-blue-900` badge → `bg-brand`/navy, `text-slate-500` → `fg-subtle`).

#### 9.3.13 Dark-mode fixes for utilities that cannot be re-pointed

Under `.dark` only:

| Selector | Becomes |
|---|---|
| `.bg-white` | `background: var(--surface)` |
| any `bg-white/NN` | `color-mix(in srgb, var(--surface) 82%, transparent)` |
| `.border-white` | `border-color: var(--line)` |
| `.bg-canvas`, `.bg-nav` | `var(--bg)` |
| `.text-blue-600/700/800/900` (+ hover 800/900) | `var(--brand-fg)` |
| `.text-slate-900` | `var(--fg)` |
| `.bg-slate-900/40`, `/50` | `var(--overlay)` |
| `img`, `video` | `filter: brightness(0.92)` |
| Navy hero panels `.bg-blue-950` | `#1a2336` (`/70` → 70% mix); gradient stops `from/via/to-blue-950` `#1a2336`, `to-blue-800` `#2c3d5e`, `via-blue-900` `#26344f` |
| Light text on navy `.text-blue-50/100` | `#e0e7ff`; `.text-blue-200` `#c7d2fe`; `.text-blue-300` `#a5b4fc` |

#### 9.3.14 Customer branding hook

`setCustomerBrand(hex | null, hex2?)` re-colours every brand surface at runtime by setting inline styles on `<html>`:

```
--brand      = hex
--brand-2    = hex2 ?? hex
--brand-fg   = color-mix(in srgb, hex 78%, var(--fg))
--brand-soft = color-mix(in srgb, hex 12%, var(--surface))
null → remove all four inline properties (back to WFX teal)
```
It exists as an API; no screen currently calls it. Angular: a `ThemeService.setCustomerBrand()` method doing the same.

---

### 9.4 Global CSS (`app/globals.css`)

#### 9.4.1 Base elements

| Rule | Behaviour |
|---|---|
| Scrollbars | Firefox: `scrollbar-width: thin; scrollbar-color: color-mix(fg-subtle 45%, transparent) transparent`. WebKit: 10×10px; thumb `color-mix(fg-subtle 40%)`, radius 10px, 3px transparent border (content-box clip); hover thumb 65% |
| Links | `transition: color var(--dur-base) ease` |
| `::selection` | background `--brand-soft`, text `--primary` (inside the base layer, tables etc. use `blue-100` background) |
| Focus | `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; box-shadow: var(--focus-glow) }`. Components that draw their own focus use `outline-none` + `shadow-glow`. |
| Buttons press | `button:not(:disabled):active { transform: scale(0.97) }` (all buttons app-wide) |
| `textarea, select` | radius 0.375rem (legacy native elements) |

#### 9.4.2 Tables (apply globally to every `<table>`)

| Rule | Value |
|---|---|
| Collapse | `border-collapse: collapse` |
| Header cell (`thead th`) | padding-y 0.5rem; **11px, weight 600, letter-spacing 0.04em, UPPERCASE**, colour slate-500; background slate-50; first/last header cells get 0.5rem top-left/top-right radius |
| Inside `main`, non-fixed tables | header background `--surface-2`, colour `--fg-muted`, weight 500; body and header cells padding-block **13px** ("roomy rows") |
| Body cell | padding-y 0.4rem (overridden to 13px above for normal lists); first cell padding-left 0.625rem, last cell padding-right 0.625rem |
| Row divider | `border-bottom: 1px solid slate-100` |
| Row hover | `color-mix(brand 4%, transparent)` inside `main` (base layer: blue-50 55%); 120–200ms transition |
| Column lines | every `th`/`td` gets `border-inline-end: 1px solid var(--line)` except the last cell; opt out with `data-plain` attribute on the table |
| Fixed-layout grids (`table.table-fixed`) | every cell except the first truncates with ellipsis; these keep compact rows; class `.wfx-plain` disables row entrance animation |
| Zebra | `.bg-zebra` = `color-mix(in oklab, var(--surface), var(--surface-2) 55%)` (opaque, safe under sticky columns) |
| Row entrance | `tbody tr` animates `wfx-row` (translateX −10px → 0, fade) 340ms `--ease-out`; rows 2–10 delayed 40ms steps, rows 11–15 at 400ms, rows 16+ no animation |
| Clickable rows | `tr[data-href]`: hover shows a pill following the cursor (label from `data-pill`, default **"Open"** + ↗ icon, teal `#17b9c4` fill, text `#06262a`, 11.5px bold), whole row clickable (Ctrl/⌘-click opens new tab), ignores clicks on interactive children or when text is selected. `tr.wfx-row` adds a 3px teal bar growing on the first cell and a 6% teal row tint. |
| Draggable column headings | see §9.10.6 (`th[data-colmove]` grab cursor; `.col-dragging` opacity .45; `.col-drop-left/right` 3px inset brand bar) |

#### 9.4.3 Utility classes

| Class | Effect |
|---|---|
| `.glass` | background `--glass-bg`, 1.5px solid `--glass-border`, `backdrop-filter: blur(18px)` |
| `.tabular` | tabular numerals |
| `.brand-gradient` | `background-image: var(--brand-gradient)` |
| `.text-brand-gradient` | gradient-clipped text |
| `.rise` | `wfx-rise` (opacity 0 + translateY 8px → none) .35s `cubic-bezier(.2,.8,.2,1)`, delay `var(--i,0) * 40ms` (set `--i` per element to stagger) |
| `.wfx-enter` | screen/section rise: `wfx-fade-in` (translateY 14px) 420ms `--ease-out` |
| `.wfx-grow` | bar grows from left (`scaleX 0→1`, opacity .4→1) 700ms |
| `.wfx-grow-y` | bar grows from bottom .9s |
| `.wfx-ring` | SVG ring draws itself (`stroke-dasharray 0 400 →`) 1.2s |
| `.wfx-hatch` | hatched track `repeating-linear-gradient(135deg, rgba(140,150,165,.3) 0 3px, transparent 3px 9px)` ("room left") |
| `.wfx-shimmer` | moving white highlight over a placeholder, 1.3s infinite |
| `.wfx-toast` | toast enter: translateY 16px + scale .97 → none, 320ms |
| `.wfx-progress` | thin top bar `scaleX 0→1` then fade, 700ms |
| `.wfx-flash > td` | saved row flashes brand 22% → transparent, 1600ms |
| `.wfx-check` | status circle pop (0.6 → 1.18 → 1), 320ms |
| `.wfx-draft > td` | new draft row drops in (translateY −6px), 240ms |
| `.wfx-dragover > td` | `box-shadow: inset 0 2px 0 var(--brand)` (row drop target) |
| `.wfx-gantt-bar` | Gantt/status-report bar grows from its start, .7s |
| `.wfx-tile` | KPI tile: radius 14px, 1px `--line` border, `--surface`, shadow `--sh-card` **plus inset 2px top rule in `--accent`**; flex column, content top-aligned, overflow hidden, children max-width 100%; hover lifts −4px with `--sh-hover` |
| `.wfx-tilt` | card leans toward the mouse (perspective 900px, max ±5° or `data-tilt`), glare follows cursor; disabled on touch devices and reduced motion. `.is-opening` scales .97 + fades (card opening into a page) |
| `.wfx-grow-panel` | fixed panel used by NavLoader to "swell" a card into the content area |
| `.wfx-reveal` | hidden (opacity 0, translateY 18px) until scrolled into view (IntersectionObserver adds `.is-in`; threshold .08, rootMargin bottom −6%) |
| `.wfx-reveal-word` | used by RevealTitle: each word rises from a mask (720ms, 55ms per word) |
| `.wfx-ticker*` | "Coming up" strip on dashboards (see §7): label block with brand→teal gradient, white uppercase 12px bold, optional red "late" pill; belt scrolls left 40s linear infinite, pauses on hover/focus; items: 40×40 date block tinted with item colour (`--t`: teal default, `.late` `#e5484d`, `.soon` `#e0a100`), kind (10.5px uppercase), title 13px semibold, "when" pill |
| `.org-tree`, `.org-tree-amber`, `.org-canvas` | org-chart connector lines (2px `--line-strong`, 26px gaps, rounded corners 8px, fade-in) and a dotted canvas (`radial-gradient` dots 1px every 18px). Used by hierarchy screens (see §8) |
| `.auth-*` | sign-in hero animation classes (see §3): dark navy hero `#060a1d`, background radial gradients `#1c2170`, `#0b4a86`, linear `#070c28 → #0b1240 → #07163a`; right panel `linear-gradient(180deg,#f8fafc,#eef1f5)` (dark `#11151c`) |

Legacy automatic styling (applies to old markup patterns; Angular should instead use the Card/Dialog/Drawer components):
- Any `.rounded-xl|.rounded-2xl` + `.border` + `.bg-white` inside `main` → radius **28px**, 1.5px `--card-edge` border, `--surface`, `--sh-card`. `.rounded-lg.border.bg-white` → radius 20px.
- Cards (`.rounded-card`, bordered rounded-xl/2xl, `.wfx-tile`) inside `main` rise in on arrival (`wfx-card-in` .35s) with 40ms sibling stagger (2nd…6th, 7th+ at 240ms).
- `.wfx-enter.rounded-xl/.rounded-lg` and `.wfx-tile` lift on hover (−4px).
- `[role="tab"]` anywhere: pill shape, hover brand 7% tint, `aria-selected="true"` → brand fill, brand-on text, `--sh-btn`; `[role="tablist"]` gap 4px.
- Old dialog markup `.fixed.inset-0.z-50.flex.items-center` → backdrop fade 160ms and child pop (`scale .95, translateY 8px` → none, 260ms). Old side panels `.fixed.inset-0.z-40|z-30.flex.justify-end > aside` → slide in from 48px right, 300ms.

#### 9.4.4 Overlay keyframes (used by the new primitives via `data-state`)

| Keyframes | From → To |
|---|---|
| `pop-in` / `pop-out` | opacity 0, scale .96, y 4px → none / none → opacity 0, scale .97 |
| `dialog-in` / `dialog-out` | centred translate(−50%,−48%) scale .96 → (−50%,−50%) scale 1 / reverse to (−50%,−49%) .97 |
| `overlay-in` / `overlay-out` | opacity fade |
| `drawer-in-right/left`, `drawer-out-right/left` | translateX ±100% ↔ 0 |
| `fade-up` | opacity 0, y 6px → none (tab panel enter) |
| `shimmer-slide` | translateX → 100% (skeleton highlight) |
| `toast-timer` | scaleX 1 → 0 (toast countdown bar) |
| `float-soft` | y 0 → −5px → 0 (empty-state icon float) |
| `lock-close` | lock icon drops and settles (PermissionDenied) |
| `mesh-a`, `mesh-b` | sign-in mesh drift |

#### 9.4.5 Reduced motion (honour `prefers-reduced-motion: reduce` everywhere)

- All transitions forced to 0.01ms; smooth scroll off.
- `.wfx-enter`, `.wfx-row`, `.wfx-pop` become a plain 260ms fade; table rows fade only, no delay.
- `.rise`, `.wfx-shimmer`, `.animate-shake`, card rise, grow, ring, flash, check, draft, gantt, tilt, reveal, ticker belt, row pill, word reveal: off. Ticker becomes horizontally scrollable.
- Overlays (`[data-state=open|closed]`): animation-duration 1ms.
- `.wfx-progress` top bar hidden.
- Loader: every animation off; motes, ripples, glint, shine hidden.
- Theme cross-fade skipped.
- JS motion: `MotionConfig reducedMotion="user"`; CountUp jumps straight to the final value.

#### 9.4.6 Print

- `@page { size: A4 landscape; margin: 8mm }`.
- `body`: white background, `print-color-adjust: exact` (colours kept).
- `main` padding 0; sidebar, top bar, toasts, top progress bar hidden (`print:hidden`).
- No animations in print (entrance, rows, cards, gantt bars, reveal forced visible).

---

### 9.5 Theming (`lib/theme.tsx`, `components/shell/ThemeToggle.tsx`)

| Item | Behaviour |
|---|---|
| Modes | `light`, `dark`, `system` (default `system`) |
| Storage | `localStorage["wfx_theme"]` = `"light"` / `"dark"`; anything else (or missing) = system |
| Resolution | dark if mode = dark, or mode = system and `matchMedia("(prefers-color-scheme: dark)")` matches |
| Apply | toggle classes `dark` / `light` on `<html>` and set `style.colorScheme` |
| No flash | an inline script in `<head>` runs before first paint doing the same resolution + apply (wrapped in try/catch) |
| Follow OS | while mode = system, listen to the media query `change` event and re-apply |
| Cross-fade | on a user change (and OS change), add `html.theme-transition` for 320ms → background, border, colour, fill and stroke transition 300ms `--ease-in-out` on every element; skipped under reduced motion |
| Context API | `{ mode, resolved: "light"|"dark", setMode(mode) }` |
| Theme menu (top bar) | 36×36 icon button (radius ctl, `fg-muted`, hover `surface-2`/`fg`), tooltip **"Theme"** (bottom), aria-label `Theme: <mode>. Change theme`. Icon: a sun that morphs into a moon (rays shrink/rotate away, a mask slides over the disc; spring snappy). Menu (min-width 10rem): label **THEME**, radio items **Light** (sun icon), **Dark** (moon icon), **System** (monitor icon); current item semibold brand-fg. |
| Command palette | "Light theme", "Dark theme", "Match my system" (§9.12.9) |

Angular notes: `ThemeService` (signal `mode`, computed `resolved`), `APP_INITIALIZER` is too late for no-flash — keep the inline script in `index.html`.

---

### 9.6 Motion system

`lib/motion.ts` (JS animations):

| Token | Value |
|---|---|
| `dur.fast / base / slow` | 0.12s / 0.2s / 0.3s |
| `ease.out / inOut / emphasized` | `[0.22,1,0.36,1]` / `[0.65,0,0.35,1]` / `[0.2,0,0,1]` |
| `spring.gentle` | stiffness 170, damping 22, mass 1 (sidebar width) |
| `spring.snappy` | stiffness 420, damping 32, mass 0.9 (tab indicator, theme icon) |
| `spring.bouncy` | stiffness 320, damping 15, mass 0.9 |
| `fadeSlide` | hidden {opacity 0, y 8} → show {1, 0} over 0.3s ease.out |
| `fade` | opacity 0 → 1 over 0.2s |
| `scaleFade` | {0, scale .96, y 6} → {1, 1, 0} 0.2s; exit {0, .97} 0.12s |
| `stagger(gap=0.04)` | parent staggers children by `gap` s, initial delay 0.02s |

Principles: animate transform and opacity only (the sidebar width is the one layout animation). Enter animations only (no exit on route change).

`PageTransition`: every route change, content fades in from y 10px over 0.3s ease.out (keyed by path).
Top progress bar: a 2px (`h-0.5`) brand-gradient line fixed at the top (z toast), re-run on each path change (`.wfx-progress`).
`MotionEffects` (mounted once in the shell): tilt cards, clickable-row pill + click navigation (dispatches a `wfx:navigate` event so NavLoader can show), scroll reveal (§9.4.3).
`RevealTitle`: page `<h1>` whose words rise in one after another (55ms apart); `aria-label` carries the plain text.

---

### 9.7 Formatting conventions

#### 9.7.1 Dates (`lib/dates.ts`) — every date/time in the app goes through these

Locale is always **`en-GB`** regardless of browser language. Input may be a `Date`, an ISO date `"YYYY-MM-DD"`, or an ISO timestamp. **Plain dates and `Date` objects are formatted in UTC** (so a calendar day never shifts); **timestamp strings are shown in the browser's local time zone**. Invalid or empty input returns the `empty` argument (default **"—"**, an em dash).

| Function | Intl options | Example output (2026-12-10 14:05) |
|---|---|---|
| `date(v, empty="—")` | day 2-digit, month short, year numeric | `10 Dec 2026` (single-digit days keep the zero: `03 Dec 2026`) |
| `dateShort(v)` | day 2-digit, month short | `10 Dec` |
| `weekday(v)` | weekday short, day numeric, month short | `Thu 10 Dec` |
| `weekdayOnly(v)` | weekday short | `Thu` |
| `dayLong(v)` | weekday long, day, month long, year | `Thursday, 10 December 2026` |
| `dateTime(v)` | date + hour:minute, 24h | `10 Dec 2026, 14:05` |
| `dateTimeShort(v)` | day, month, 24h time | `10 Dec, 14:05` |
| `time(v)` | 24h `HH:mm` | `14:05` |
| `month(v)` | month short | `Dec` |
| `monthYear(v)` | month short + year | `Dec 2026` |
| `monthLong(v)` | month long + year | `December 2026` |
| `range(a, b, empty="Dates not set")` | — | both: `10 Dec – 18 Jan 2027` (first part drops the year only when both are in the same year: `10 Dec – 18 Dec 2026`); only start: `from 10 Dec 2026`; only end: `until 18 Jan 2027`; neither: `Dates not set`. Separator is an en dash with spaces. |
| `relative(days, late="late")` | — | 0 → `today`; 1 → `tomorrow`; −1 → `1 day late` (or `yesterday` when `late` ≠ "late"); n>1 → `in n days`; n<−1 → `n days late` (or `n days <late>`, e.g. "overdue") |
| `ago(v)` | — | < 1 min `just now`; < 60 min `N min ago`; < 24 h `N h ago` (rounded); else `dateShort` (`10 Dec`); invalid `—` |
| `days(n)` | — | `1 day`, `5 days`, `-1 day` (singular when abs = 1) |
| `lib/plan.ts fmt(s)` | `date(s.slice(0,10))` | `10 Dec 2026`; null → `—` |

Date inputs (DatePicker) always *display* the value as `date()` format (`10 Dec 2026`); placeholder **"Select a date"**. Values sent to the API are ISO `YYYY-MM-DD`.

#### 9.7.2 Numbers

| Kind | Rule |
|---|---|
| All numbers | tabular numerals (global). |
| Counts | integers as-is; plural words handled in text (`1 record` / `5 records`, `row`/`rows`). |
| Percent | `Math.round(x)` + `%` (e.g. `72%`); progress bars/rings clamp to 0–100. Confidence from 0–1 shown as `Math.round(c*100)%`. Signed change `+5%` / `-9%`. |
| Man-days | `md(v)` → rounded to 1 decimal (`12.5`), null → `–`; displayed with suffix ` md`. Portfolio screens use `toLocaleString("en-GB", {maximumFractionDigits: 1})` and `n/a` for null. |
| Ratios | 2 decimals (`0.87`), null → `n/a`. |
| Count-up KPIs | animate from 0 to value over 700–800ms with ease-out-cubic (`1-(1-p)^3`); `CountUp` (legacy) accepts strings like `"12%"`; any non-numeric string (`n/a`) is shown as-is; new `CountUp` uses `toLocaleString(undefined, {min/maxFractionDigits: decimals})` (thousand separators). |
| Badge counters | `9+` when more than 9 (bells). |
| Day slip | `+3d` / `−2d` (Unicode minus) badge: amber when later (positive), green when earlier. |
| File sizes | `< 1 KB → "N B"`, `KB` integer, `MB` 1 decimal (`2.4 MB`). |

#### 9.7.3 Empty-value conventions

| Situation | Text |
|---|---|
| Empty date, number or cell value in a table/detail | `—` (em dash; man-days helper uses `–` en dash) |
| Empty dropdown option / unset choice | **"Not set"** (first option of optional selects; value `""` or a sentinel like `__none`) |
| Unset date in the date-journey strip | **"not set"** (lower case, faded) |
| Missing date range | **"Dates not set"** |
| No metric value | `n/a` |
| Select placeholder | **"Select…"**; combobox search placeholder **"Search…"**; no-match text **"No match"** |
| Unset go-live in report header | "Not set" |

#### 9.7.4 Wording conventions (use these exact words everywhere)

| Concept | Codes → Labels |
|---|---|
| Project health | `green` → **On track**, `amber` → **At risk**, `red` → **Off track** |
| Task state (derived, charts/Gantt/timelines) | `done` → **Done**, `in_progress` → **In progress**, `overdue` → **Overdue**, `upcoming` → **Not started**, `blocked` → **Blocked** |
| Record status (status chip) | `not_started` **Not started**, `in_progress` **In progress**, `on_hold` **On hold**, `blocked` **Blocked**, `completed` **Completed**, `cancelled` **Cancelled** |
| Phase / milestone / stage state | `done` **Done**, `in_progress` **In progress**, `pending` **Pending**, `not_started` **Not started**, `overdue` **Overdue** |
| Account types | `admin` **Admin**, `internal` **Internal user**, `customer` **Customer user**, `partner` **Partner** |
| Date commitment | **Original (baseline)** → **Current** / **Current (approved)** (when moved) → **Actual**; unchanged current shows "unchanged" |
| Sentence case for all labels and buttons; "…" (single ellipsis char) for in-progress actions and menu items that open a dialog ("Delete…", "Trying…", "Quick add…"). |

#### 9.7.5 Single colour maps

`lib/status-colors.ts` — the one place for derived task-state and health colours (charts, Gantt, timelines, reports):

| Key | Colour | Label |
|---|---|---|
| `done` | `#3e7a5c` | Done |
| `in_progress` | `#2f5a7a` | In progress |
| `overdue` | `#a8403c` | Overdue |
| `upcoming` | `#94a3b8` | Not started |
| `blocked` | `#5d5683` | Blocked |
| Track / "no data" fill (`TRACK_COLOR`) | `#e2e8f0` | — |
| Health colours `HEALTH_COLOR` | green `#3e7a5c`, amber `#b0843a`, red `#a8403c` | On track / At risk / Off track |
| Health soft fills `HEALTH_SOFT` | green `rgba(62,122,92,.12)`, amber `rgba(176,132,58,.14)`, red `rgba(168,64,60,.12)` | — |

`stateColor(s)`: unknown or null → `upcoming` colour. These hexes are fixed (they do **not** change in dark mode, unlike the `--health-*` tokens).

`lib/phase-state.ts` (phase/milestone/stage colour language, legend order Done, In progress, Pending, Not started, Overdue):

| State | Colour | Chip classes | Left edge |
|---|---|---|---|
| done | `#3e7a5c` | success-soft / success | `border-l-success` |
| in_progress | `#2f5a7a` | info-soft / primary | `#2f5a7a` |
| pending | `#b0843a` | warning-soft / warning | `border-l-warning` |
| not_started | `#7a8090` | surface-2 / fg-muted | `border-l-line-strong` |
| overdue | `#a8403c` | danger-soft / danger | `border-l-danger` |

```
phaseState(total, done, {late, current}):
  total>0 && done>=total → done
  late>0                 → overdue
  done>0                 → in_progress
  current                → pending
  else                   → not_started
```
`PhaseLegend`: a wrap list (caption, fg-muted) of 10×10 rounded squares + label, aria-label "Colour key".

#### 9.7.6 Project colour (`lib/project-color.ts`)

A project keeps one colour forever, derived from its id:
```
h = 0; for each char c of id: h = (h*31 + charCode(c)) mod 2^32 (unsigned)
colour = HUES[h % 12]
HUES = #1f2a44, #3e6b5c, #4a6488, #5d5683, #7a3b3b, #2f5a7a, #5a6b3e, #6b4a5e, #3c5a6e, #56657d, #4a5568, #2e5e5a
```

#### 9.7.7 Avatar initials and tint

Initials: first letter of the first two words, upper-case; empty → `?`. Tint: `sum(charCodes(name)) % 6` picks one of: brand-soft/brand-fg, success-soft/success, warning-soft/warning, info-soft/info, danger-soft/danger, surface-2/fg-muted. Photo URLs starting with `/api/` are prefixed with the API base URL.

#### 9.7.8 `cn()` (class joining)

Joins class lists and lets the last conflicting utility win; it is configured to know the custom font-size names (`display, h1…h4, body, small, caption`) so they are not mistaken for colours. Angular: use `[ngClass]`/`clsx` + `tailwind-merge` with the same extension if Tailwind is used.

---

### 9.8 Validation helpers (`lib/validation.ts`)

| Helper | Rule / message |
|---|---|
| `emailField(label="Email")` | required, trimmed, valid e-mail. Messages: `"<Label> is required"`, `"Enter a valid <label lower-case>"` |
| `schemaFor(fields)` | builds a schema from a master's field list (see §4): `email` fields → emailField (optional email allows `""`/null); required `text`/`select`/`ref` → non-empty trimmed string, message `"<Label> is required"`; unknown keys pass through |
| `fieldErrors(result)` | first message per top-level field → `{field: message}` for display under inputs |
| `ACCOUNT_TYPES` | admin "Admin", internal "Internal user", customer "Customer user", partner "Partner" |
| `FULL_ACCESS_DESIGNATIONS` | COO, VP, AVP, AM, Dev VP, Dev AVP, Dev AM, QA VP, QA AVP, QA AM, Management / Executive, Product specialist |
| `DESIGNATIONS` | the above + PM, Product manager, Product owner, SR. Consultant, Consultant, Lead Business analyst, Business analyst, Associate Business analyst, Customer contact |
| `userSchema` | email (emailField), full_name trimmed 1–150 ("Name is required"), password min 10 ("At least 10 characters"), account_type enum, role_code?, designation?, whatsapp_number? trimmed ≤ 40, customer_id?, is_customer_admin?; if account_type = customer and no customer_id → error on `customer_id`: **"Choose the customer this user belongs to"** (user rules in full: see §3) |

Form error display convention: message appears under the field in caption size, danger colour, with a 360ms shake, `role="alert"`.

---

### 9.9 UI primitives

Two generations coexist. **Legacy** (`components/ui.tsx`) is used by most older screens; **new** (`components/ui/*`) by newer screens. In Angular, build one library: the new set, plus the legacy-only helpers (Pager, ErrorBox, Slip, DateJourney, Loading, Label, Empty). Visual descriptions below use the token names from §9.3.

#### 9.9.1 Legacy primitives (`components/ui.tsx`)

| Component | Props | Look and behaviour |
|---|---|---|
| `Button` | `variant: primary (default) | ghost | danger` + native button props | radius btn (10px), padding 14px × 7px, text-small, weight 500, colour transition 150ms; disabled: 50% opacity, not-allowed cursor. **primary**: brand fill, white text, small shadow, hover 90% opacity, active 80%. **ghost**: 1.5px line-strong border, surface fill, fg text, hover surface-2. **danger**: 1.5px danger/40 border, surface fill, danger text, hover danger-soft. |
| `Input`, `Select` (native) | native props | full width, radius ctl, **1.5px line-strong border**, surface-2 fill, padding 10.5px × 7px, text-small, placeholder fg-subtle; focus: brand border, surface fill, 2px brand/20 ring, no outline |
| `Label` | `text`, children | block label, text-xs, weight 500, fg-muted; text above the control with 3.5px gap |
| `PageHeader` | `title`, `subtitle?`, `actions?` | flex row wrapping, bottom-aligned, 21px gap below; 1.5px `--line` rule along the bottom (drawn with a background gradient); title is a RevealTitle `h1` (text-h1 semibold); subtitle text-body fg-muted max-width 42rem; actions right, wrapped, 7px gap; enters with `.wfx-enter` |
| `ErrorBox` | `message | null` | nothing when null; else `role="alert"` box: radius ctl, danger/30 border, danger-soft fill, padding 10.5×7px, text-sm danger, margin-bottom |
| `Empty` | children | dashed 1.5px line-strong border, radius card, surface-2/70 fill, padding 21×42px, centred text-body fg-muted, with the `EmptyArt` illustration above |
| `Pager` | `page, size, total, onPage` | left: `N record(s)`; right: ghost **Prev** button, `Page X / Y`, ghost **Next** button; Prev disabled on page 1, Next disabled on last; pages = max(1, ceil(total/size)) |
| `Badge` | `tone: green | amber | red | blue | slate` | pill (rounded-full), padding 7×1.75px, text-xs 500, 1px inset ring. green: success-soft/success/ring success 30%; amber: warning; red: danger; blue: info-soft fill + primary (brand) text + brand/20 ring; slate: surface-2/fg/line ring |
| `Slip` | `days` | nothing when 0/null; pill `+Nd` amber (warning-soft) when later, `−Nd` green when earlier, 11px, tooltip "N day(s) later/earlier than the original date" |
| `DateJourney` | `original, current, actual?, days?, originalLabel="Original (baseline)"` | three boxes joined by "→": Original (surface-2, fg-muted); Current — label "Current (approved)" with amber warning-soft box + Slip badge when moved, else "Current" in info-soft with "unchanged"; Actual (success-soft when set, dashed surface box when not). Box label 10px uppercase, value text-sm semibold; empty value "not set". aria-label "Date commitment: original, current and actual" |
| `Skeleton` | `className` | `.wfx-shimmer` block, radius ctl, surface-3 |
| `Loading` | `rows=5, compact=false` | `role="status"` aria-label "Loading": a header bar (1/3 width) + N rows each of three skeleton bars (1/4, flex, 1/6 hidden on mobile) entering 70ms apart; sr-only "Loading…" |
| `CountUp` | `value: number | string, ms=700` | count-up (see §9.7.2) |

#### 9.9.2 Button (`ui/button.tsx`)

Base: inline-flex centred, gap 7px, no wrap, radius btn (10px), weight 500, transition (transform, colours, shadow, filter) 200ms `--ease-out`; **hover lifts 1px**, active returns and scales .98; focus-visible: no outline, glow shadow; disabled: no pointer events, 50% opacity; `aria-busy` → progress cursor. Reduced motion: no transform.

| Variant | Look |
|---|---|
| `primary` (default) | brand fill, white text, soft shadow; hover brightness 110% + `--sh-btn` |
| `gradient` | brand gradient fill, white text; same hover |
| `secondary` | surface-2 fill, fg text; **hover turns brand fill with white text** + `--sh-btn` |
| `ghost` | transparent, fg-muted text; hover brand 7% tint, fg text |
| `danger` | `--danger-solid` fill, white text, soft shadow; hover brightness 110% |

| Size | Height × padding, text |
|---|---|
| `sm` | 28px tall (h-8), padding-x 14px, text-small |
| `md` (default) | 35px (h-10), padding-x 17.5px, text-body |
| `lg` | 42px (h-12), padding-x 21px, text-body |
| `icon` | 35×35 circle |
| `icon-sm` | 28×28 circle |

Props: `loading` (shows a 14px spinning loader icon before the label, disables the button, keeps width, sets `aria-busy`), default `type="button"`.

#### 9.9.3 Form controls (`ui/form.tsx`)

Shared control look: full width, radius ctl, **1.5px border line-strong**, surface-2 fill, padding-x 14px, text-body fg, placeholder fg-subtle; hover border fg-subtle; focus-visible: border `--focus`, glow; disabled: not-allowed, fg-subtle text, 70% opacity; **invalid** (`aria-invalid=true`): danger border, focus glow `0 0 0 4px` danger 25%.

| Component | Props | Details |
|---|---|---|
| `Input` | native input props | height 35px (h-10). **`type="date"` automatically renders `DatePicker`.** |
| `Textarea` | native, `rows=3` | min height 84px, vertical resize, padding-y 10.5px |
| `FormField` | `label, helper?, error?, required?, htmlFor?, className, children` (single control child) | vertical stack 5px gap. Label: text-small 500 fg-muted, tied to control id (auto-generated if missing); required shows a red `*` (aria-hidden) and sets `aria-required`. Helper: caption fg-subtle, id `<id>-help`. Error replaces helper: caption 500 danger, id `<id>-err`, `role="alert"`, shake animation re-runs when the message changes; control gets `aria-describedby` and `aria-invalid`. |
| `EmailInput` | input props | `type=email`, inputMode email, autocomplete email, no spellcheck; right icon after typing: green check-circle "Valid email" or red x-circle "Invalid email"; invalid sets aria-invalid |
| `Select` (Radix) | `value, onValueChange, options: {value,label,disabled?}[], placeholder="Select…", disabled, invalid, id, aria-label` | trigger: control look, 35px, label left, chevron-down right (fg-subtle); placeholder in fg-subtle. Popup: portalled, z modal, max-height 252px, min-width = trigger width, radius pop, 1px line border, elevated fill, 3.5px padding, `--sh-pop`, pop-in/out animation, 6px below trigger. Option: padding 8.75×5px, radius 6px, text-body; highlighted brand-soft/brand-fg; disabled 40%; selected shows a check on the right. Keyboard: arrows, type-ahead, Enter, Esc. |
| `Combobox` (Popover + cmdk) | `value, onValueChange, options, placeholder="Select…", searchPlaceholder="Search…", emptyText="No match", disabled, invalid, id` | trigger `role="combobox"` + `aria-expanded`, height 31.5px (h-9), shows selected label (truncated) or placeholder in fg-subtle, up-down chevron icon. Popup width = trigger; search input at top (35px, bottom border); list max-height 210px; filtering matches option **labels**; empty text centred; active item brand-soft/brand-fg; check on selected; picking closes. |
| `MultiCombobox` | `values[], onValuesChange, options, placeholder, searchPlaceholder, emptyText, disabled, id, showChips` | same trigger; label shows **"N selected"** or placeholder; popup stays open while ticking; each item has a 14px checkbox square (brand fill + check when on); z-index 90; with `showChips`, chosen values listed below as pills (surface-2, caption) each with a "×" remove button (aria-label "Remove", hover danger), list aria-label "Chosen" |
| `Checkbox` (Radix) | Radix checkbox props + `label?` | 18×18, radius 5px, line-strong border, surface, soft shadow; hover border fg-subtle; press scales .9; checked/indeterminate: brand fill+border, white 12px check (stroke 3); label text-body fg, clickable |
| `RadioGroup` (Radix) | `options`, Radix props | vertical grid gap 7px; item 18×18 circle; checked: brand border + 7px brand dot popping in; label clickable |
| `Switch` (Radix) | Radix props + `label?` | track 35×17.5 (w-9 h-5), rounded, off line-strong, on brand; thumb 14px white circle with soft shadow, slides 2px → 18px with `--ease-out` 200ms |
| `DatePicker` | input props | native `<input type=date>` (browser calendar + keyboard entry) whose own text is made transparent; an overlay shows the value formatted `10 Dec 2026` (or placeholder "Select a date" in fg-subtle); while focused the native text shows so typing works; a calendar icon sits right; the whole box opens the picker (indicator stretched invisible over the input) |

#### 9.9.4 Display (`ui/display.tsx`)

| Component | Props | Look |
|---|---|---|
| `Badge` | `tone: neutral (default) | brand | success | warning | danger | info` | inline, radius chip (8px), 1px border, padding 8.75×1.75px, caption 500. neutral: lavender-soft fill, primary (brand) text, no border colour; brand: brand-soft/brand-fg; success/warning/danger/info: `-soft` fill, `-line` border, base text colour |
| `StatusChip` | `status? (StatusKey) | health? | label?` | pill: 1px line border, surface fill, padding 8.75×1.75px, caption 500 fg text, **8px coloured dot** (aria-hidden) + label. Status dots: `--st-*`; health dots: `--health-*`. Default when nothing given: Not started. Colour is never the only signal — the words are always shown. |
| `Avatar` | `name, src?, size: sm | md (default) | lg | xl` | circle with 2.5px white ring; sizes sm 24.5px/11px text, md 31.5px/text-small, lg 42px/text-body, xl 70px/text-h2. Image fallback to initials (delay 300ms when a photo is given); `title` = name |
| `AvatarGroup` | `people[], max=4, size` | overlapping (−7px), extra shown as `+N` circle (surface-2, fg-muted); `role="group"` aria-label "N people" |
| `Card` | `variant: default | glass | elevated | flat`, `interactive?: boolean` | radius card (16px), 1.5px border, fg text. default: card-edge border, surface, `--sh-card`; glass: `.glass` + card shadow; elevated: card-edge, elevated fill, `--sh-raised`; flat: card-edge, surface-2. Interactive: hover lifts 3.5px with `--sh-hover`, focus glow |
| `CardHeader` | div | flex, space-between, padding 21px (≥640px: 30px) top/sides |
| `CardTitle` | h3 | text-h3 semibold fg |
| `CardDescription` | p | text-small fg-muted, 1.75px top margin |
| `CardContent` | div | padding-x 21px (30px ≥640), top 14px, bottom 21px (30px) |

#### 9.9.5 Navigation primitives (`ui/navigation.tsx`)

| Component | Details |
|---|---|
| `Tabs` / `TabsList` / `TabsTrigger` / `TabsContent` | Controlled or uncontrolled (`value`, `onValueChange`, `defaultValue`). List: inline-flex pill track, surface-2 fill, 3.5px padding, 3.5px gap, `aria-label` passed through. **Sliding indicator**: a brand-filled pill with `--sh-btn` that moves to the active tab using transform (x + scaleX) with spring snappy; recomputed on value change and window resize. Trigger: pill, padding 14×5px, text-small 500, fg-muted, hover fg, active text brand-on (white), disabled 50%. Content: 14px top margin, fades up (300ms) when activated. Keyboard: arrows move between tabs (Radix). |
| `Tooltip` | `content, side="top", shortcut?`. Dark chip: fg background, app-colour text, caption 500, radius pop, padding 8.75×5px, `--sh-pop`, 8px offset, z tooltip, pop-in 150ms. Optional `<kbd>` shortcut chip inside (10px mono, 20% tint). Global delay 250ms, skip-delay 120ms. |
| `Popover` / `PopoverContent` | default align end, 8px offset, width 252px (w-72), radius pop, 1px line, elevated, padding 14px, `--sh-pop`, z modal, pop animations |
| `DropdownMenu` + `Content` / `Item` / `Label` / `Separator` / `CheckboxItem` | Content: min width 182px (min-w-52), align end, offset 8px, radius pop, line border, elevated, 3.5px padding, `--sh-pop`, z modal. Item: flex gap 7px, padding 8.75×5px, radius 6px, text-body; highlighted brand-soft/brand-fg; disabled 40%; `destructive` → danger text, highlighted danger-soft. Label: caption 500 uppercase wide-tracked fg-subtle. Separator: 1px line full width. CheckboxItem: left check indicator, indent 28px. |
| `Breadcrumbs` | `items: {label, href?}[]`. `<nav aria-label="Breadcrumb"><ol>`; text-small fg-subtle; separator chevron-right 12px in line-strong; non-last items with href are links (max width 140px, truncated, hover surface-2 + fg); last item `aria-current="page"`, 500 weight, fg, max width 196px, truncated |

#### 9.9.6 Overlays (`ui/overlays.tsx`)

| Component | Props | Behaviour / look |
|---|---|---|
| `Dialog`, `DialogTrigger`, `DialogClose`, `DialogContent` | content: `title, description?, className, children, hideClose?` | Backdrop: fixed, z overlay, `--overlay` colour + 4px blur, fade 200/150ms. Panel: centred, z modal, width `100vw − 2rem` max 448px (max-w-lg), max height `100dvh − 2rem`, flex column, radius sheet (18px), 1.5px card-edge border, elevated fill, padding 21px (30px ≥640), `--sh-modal`, `dialog-in` 300ms / out 150ms. Title text-h2 semibold (right padding for the close button); description text-body fg-muted (if absent, an sr-only description = title). Body scrolls (overscroll contained). Close button top-right: 31.5px circle, X icon, aria-label **"Close"**. Focus trapped and restored; Esc and backdrop click close. |
| `Drawer` | `open, onOpenChange, title, description?, side="right"|"left", width="max-w-md", children, footer?` | Full-height side sheet (z modal), full width up to 448px default, elevated fill, `--sh-modal`, border on the inner edge. Opens with a spring-shaped curve (`linear(0,.35,.78,1.03,1.05,1.02,1)` 380ms, slight overshoot), closes 160ms. Header: padding 17.5×14px, bottom border, title text-h3 semibold, description text-small fg-muted. Body scrolls, padding 17.5×14px. Footer (optional): right-aligned buttons, top border. Close X top-right. |
| `ConfirmDialog` | `open, onOpenChange, title, description, confirmLabel="Confirm", cancelLabel="Cancel", destructive?, onConfirm (may be async)` | Dialog max-width 392px, no close X. Row: 35px circular icon (alert-triangle; danger-soft/danger when destructive, else warning-soft/warning) + description. Buttons right: ghost Cancel, then primary (or danger) Confirm with spinner while `onConfirm` runs; closing is blocked while busy; closes on success. |
| `BodyPortal` (`ui/portal.tsx`) | children | renders children into `document.body` after mount (so `fixed inset-0` pop-ups are positioned against the screen, not an animated ancestor). Angular: CDK `Overlay`/portal. |

#### 9.9.7 Progress and KPIs (`ui/progress.tsx`)

| Component | Props | Look |
|---|---|---|
| `ProgressBar` | `value, tone: brand | success | warning | danger, label?, showValue?` | optional header row (label fg-muted left, `NN%` right 500); track 7px tall, rounded, surface-2; fill rounded, grows with `scaleX(v/100)` 700ms; tone colours: brand, health-green, health-amber, health-red. `aria-label` = label or "Progress". |
| `ProgressRing` | `value, size=72, stroke=7, tone, children?` | SVG ring rotated −90°, track surface-2, arc in tone colour with round caps, draws to value over 1s; centre text text-small semibold (`NN%` or children); `role="progressbar"` with aria-valuenow/min/max |
| `CountUp` | `value, decimals=0, suffix="", ms=800` | counts from previous value to new value (ease-out-cubic); instant when reduced motion |
| `KpiCard` | `label, value, decimals?, suffix?, trend?, good="up"|"down", hint?, icon?` | Card padding 17.5px; top row label (text-small fg-muted) + icon (fg-subtle); value text-display semibold with CountUp; trend pill: arrow up-right / down-right + `abs(trend)%`; **green (success-soft) when the direction is good** (`up === (good==="up")`), else red; sr-only "Up"/"Down"; hint caption fg-subtle |
| `MetricInfo` (`ui/metric-info.tsx`) | `k` (metric key, see §7) | 12px info icon, focusable (`tabIndex=0`), `role="img"`, aria-label "<label>: <help>", native tooltip = help text |

#### 9.9.8 Skeletons and states

| Component | Details |
|---|---|
| `Skeleton` (new) | rounded 6px, surface-2 block with a sliding `--line` highlight (1.4s infinite; hidden under reduced motion); aria-hidden |
| `SkeletonText` | `lines=3`; 12.25px bars, last one 2/3 width; `role="status"` aria-label "Loading" |
| `SkeletonCard` | card with a 35px circle + two bars, then SkeletonText |
| `SkeletonTable` | `rows=6, cols=4`; header strip (surface-2) + rows of bars |
| `SkeletonChart` | title bar + 7 bars at heights 40, 65, 50, 80, 55, 90, 70% |
| `EmptyState` | `title, description?, actionLabel?, onAction?` — centred, padding 21×42px; 56px brand-soft circle with an inbox icon (28px) and a soft halo, both floating gently; title text-h3 semibold; description text-body fg-muted max 24rem; optional primary button. `role="status"` |
| `ErrorState` | defaults: title **"Something went wrong"**, description **"We could not load this. Check your connection and try again."**; danger tint, octagon-alert icon; secondary button **"Try again"** with refresh icon when `onRetry`; wrapper `role="alert"` |
| `PermissionDenied` | defaults: title **"You do not have access to this"**, description **"Your permission set does not include this page. If you need it, ask an Admin."**; warning tint; lock icon that "closes" on appear; secondary button **"Request access"** |

#### 9.9.9 DataTable (`ui/data-table.tsx`)

Props: `columns: {key, header, cell?(row), sortValue?(row), align?: left|right, width?}[]`, `rows`, `rowKey(row)`, `label` (table aria-label), `selectable?`, `selected?: Set`, `onSelectedChange?`, `loading?`, `pageSize=0` (0 = no paging), `emptyTitle="Nothing to show"`, `emptyDescription?`, `className`, `maxHeight="28rem"`.

1. Container: radius card, 1.5px card-edge, surface, `--sh-card`, overflow hidden.
2. Toolbar: left `N rows` / `1 row` (or `N selected` when rows are selected; live region); right a ghost sm toggle **"Compact"** / **"Comfortable"** (rows icons; `aria-pressed`; aria-label "Switch to compact rows" / "Switch to comfortable rows").
3. Scroll area with `maxHeight`; header sticky (surface-2 with a 1px line shadow); header cells text-small 500 fg-subtle, padding 17.5×10.5px.
4. Sortable columns (those with `sortValue`): header is a button; click cycles **ascending → descending → unsorted**; icons arrow-up / arrow-down / faded up-down; `aria-sort` set. Sorting is in-browser.
5. Selection: first column checkbox; header checkbox "Select all rows on this page" (checked / indeterminate / unchecked); row checkbox "Select row"; selected row brand-soft; `aria-selected`.
6. Row padding: comfortable `17.5px × 18px` (≈56px rows), compact `10.5px × 5px`. Row hover brand 4%; 1.5px line divider. Right-aligned cells use tabular numerals. Default cell = `String(row[key] ?? "")`.
7. Loading: `pageSize || 5` skeleton rows; `aria-busy`.
8. Empty: one row spanning all columns with `EmptyState(emptyTitle, emptyDescription)`.
9. Paging (when `pageSize > 0`, not loading, rows exist): footer left `a–b of N`; right icon-sm ghost prev/next (aria "Previous page"/"Next page") around `Page X / Y`.

#### 9.9.10 Page layout (`ui/page-container.tsx`)

| Component | Behaviour |
|---|---|
| `PageContainer` | `title, description?, actions?, breadcrumbs?, children, className`. Centred, max width **1400px**. Header (21px bottom margin): breadcrumbs shown **only on phones** (`<640px`; the top bar shows them from 640px up), RevealTitle h1 (text-h1 semibold), description (text-body fg-muted, max 42rem); actions on the right (wrap, gap 7px). Header and content enter with fadeSlide, staggered 50ms. |
| `PageShell` | same props + `embedded?`: when embedded (two pages shown under tabs on one screen) it drops the title and renders actions (right-aligned) + description + content only |
| `Stagger` / `StaggerItem` | list/grid whose children fade-slide in one after another (default 40ms gap) |

---

### 9.10 App-wide services

#### 9.10.1 Toasts (`ui/toast.tsx`; `components/Toast.tsx` re-exports it)

| Item | Behaviour |
|---|---|
| API | `success(text, {action?, duration?})`, `error(...)`, `warning(...)`, `info(...)`; legacy aliases `ok(text, undoAction?)` (= success) and `err(text)` (= error). Action = `{label, onClick}` (e.g. **Undo**). |
| Durations | success 5000ms, info 5000ms, warning 8000ms, **error 0 = stays until dismissed**; any non-error toast with an action lasts 8000ms; explicit `duration` overrides |
| Stack | max 4 visible (new toast drops the oldest beyond 4), bottom-centre, 24px from the bottom, width `min(28rem, 100vw − 2rem)`, gap 7px, z toast, hidden in print. Region `aria-live="polite"`. |
| Look | radius 28px, **brand (teal) fill**, `--sh-raised`, padding 12.25×10.5px; coloured icon left (success check-circle `#8fe3b3`, error x-circle `#ffa5a0`, warning alert-triangle `#ffc4ab`, info `#a9cdf2`); text text-body white; action button text-small semibold white (hover white/15); dismiss X (aria "Dismiss", white 70% → 100%); a 2px countdown bar at the bottom in the icon colour shrinking over the duration; enter `.wfx-toast` |
| Roles | error → `role="alert"`, others `role="status"` |
| Clicking the action | runs it and dismisses the toast |

#### 9.10.2 Unsaved-changes guard (`components/Unsaved.tsx`)

- A registry of "dirty" forms. Forms call `useDirtyGuard(isDirty)`; it registers while dirty and unregisters on unmount.
- While anything is dirty: the browser's own "leave site?" prompt on tab close/reload (`beforeunload`); a captured click on any internal link (`href` starting with `/`, left click, no modifier, not `_blank`) asks `window.confirm("You have unsaved changes. Leave without saving?")` and cancels navigation if declined.
- `confirmLeave(message?)` for programmatic checks (e.g. switching tabs) returns true when nothing is dirty or the user confirms.
- Angular: a `DirtyStateService` + `CanDeactivate` guard + `beforeunload` HostListener + same confirm text.

#### 9.10.3 Loading screens (`components/BrandLoader.tsx`)

Three modes of one component:

| Mode | When | Look |
|---|---|---|
| **Full welcome** (`full`) | once right after sign-in (flag `sessionStorage["wfx.just-signed-in"]="1"` set by the sign-in page; read-and-cleared by the shell), shown 1.5s or until any pointer-down/key-down | full-screen (z 60) page-colour background with a faint 96px + 24px grid, vignette, two drifting colour glows (teal, accent), 14 rising motes. A 260px **dial**: slowly turning bezel with degree labels (N, 30…330), face with 72 ticks (every 6th major), sweeping conic highlight, counter-turning dashed ring, a teal arc with a bright head spinning (2.2s), three orbiting dots, ripples, and a centre disc with the WFX mark (breathing, shine sweep). Below: greeting in teal caps (`Good morning, <first name>` — `Working late` before 05:00, `Good morning` <12, `Good afternoon` <17, `Good evening` otherwise; `Welcome` when unknown), title **WFX FLOW** (30px, 800, letter-spaced, letters bounce in turn), a rotating status line every 1.8s, a progress line 260px wide with percentage (starts 4%, steps up quickly then slower, never past 96%), and a "who" pill: avatar, full name, `<designation> · <role>`, and a "SECURE" live dot (green pulsing). |
| **Compact** | default for app start while the session loads (with `delayed`: fades in only after 300ms) and during slow navigation (NavLoader) | only the dial (scaled .62, fewer ticks, no bezel/orbits) over the **content area only** (sidebar and top bar stay sharp), page behind softly blurred 5px, 20% page tint, top-left corner rounded 24px |
| **Inline** (`inline delayed`) | route-level loading (`app/(app)/loading.tsx`) | the compact dial inside the page, min height 55vh, no blur, appears only if loading takes > 300ms |

Status lines: not signed in → "Starting WFX Flow…", "Checking your sign-in…", "Preparing your workspace…"; customer accounts → "Gathering your project updates…", "Checking what WFX delivered this week…", "Getting your milestones ready…"; admins → "Syncing every project and customer…", "Checking delays and escalations…", "Lining up your dashboards…"; others → "Loading your tasks…", "Checking what is due today…", "Bringing in your projects…". When navigating, the first line is `Opening <place>…`.

Role text: customer → "Customer"; product-team member → "Product team · full access"; admin account → "Administrator · full access"; other full-access → "Full access"; else "Team member".

`placeOf(path)` (first path segment → words): `dashboard` "your dashboard", `projects` "Projects" / "the project" (with id) / "a new project" (`/projects/new`), `customers` "the Customer Hub", `my-tasks` "My tasks", `masters`/`master` "Masters", `reports` "Reports", `notifications` "Notifications", `settings` "your settings", `admin` "Administration", `portal` "your portal", `guide` "the guide", `design-system` "the design system", `excel-intelligence` "Excel intelligence", root "your dashboard", otherwise none. Accessibility: `role="status"`, `aria-live="polite"`, aria-label "Opening <place>" or "Loading".

#### 9.10.4 Navigation loader (`components/NavLoader.tsx`)

1. Listens (capture phase) to left clicks on internal links (same origin, different pathname, not `/api/`, not `_blank`/download, no modifier keys) and to a custom `wfx:navigate` event (fired by clickable rows).
2. If the clicked element sits inside a `[data-grow]` card, that card visually **swells** into the content area (380ms `cubic-bezier(.7,0,.2,1)`, tinted with the `data-grow` colour mixed 22% into surface), then fades (280ms). Skipped for reduced motion.
3. Shows the compact BrandLoader over the content area only if the new page has not arrived within **300ms**; once shown it stays at least **250ms**; gives up after **10s**.
4. Hides when the route path changes.

#### 9.10.5 Providers (`components/Providers.tsx`)

Theme → motion (lazy feature loading, reduced motion honoured) → tooltip provider. (Angular: root `ThemeService`, `provideAnimations()`, a global tooltip config via `MAT_TOOLTIP_DEFAULT_OPTIONS` or CDK equivalent.)

#### 9.10.6 Draggable table columns (`components/shell/TableColumns.tsx`) — applies to every table

- On every page, every `<table>` gets draggable column headings (re-scanned with a MutationObserver, 150ms debounce).
- Eligible tables: a header row exists (`thead` first row, or a row of only `th`), no `colspan` in the header, at least two movable columns, not opted out (`data-colorder="off"` on the table or a `[data-no-colorder]` ancestor), and the table does not already handle its own draggable headers.
- Movable columns: headings with non-empty, unique text (or `data-label`) and no input/select inside. Unlabelled columns (checkbox, action buttons) stay fixed.
- Dragging: grab cursor; dragged header 45% opacity; drop target shows a 3px brand bar on its left or right half; dropping reorders cells in every row whose cell count matches the header.
- **Persistence per user**: preference key `cols.<pageKey>.<hash>` where `pageKey` = pathname with UUIDs replaced by `_` and non-alphanumerics by `-`, plus the `?tab=` value, truncated to 60 chars; `hash` = djb2 hash (base 36) of the original movable labels joined by `|`. Read with `GET /prefs/{key}` → `{value: string[] | null}`; saved with `PUT /prefs/{key}` body `{value: [labels…]}`. **Shift + double-click** a heading restores the original order (saves `null`). Heading tooltip: "Drag to move this column. Shift + double-click to restore the original order."
- Angular: implement as a directive (`appReorderableColumns`) on tables, or use CDK `DragDrop` with `cdkDropListOrientation="horizontal"` on header rows, persisting through a `PreferencesService` (same endpoints; see §1/§7 for the prefs API).

---

### 9.11 Icons and illustrations

**Icon library:** lucide icons (24px grid, 1.75–2 stroke, round caps). Standard sizes: 16px (`size-4`) in buttons/menus, 18px in the sidebar, 20px in the top bar menu button, 28px in empty states. Decorative icons are `aria-hidden`.

**Custom inline icon set** (`components/icons.tsx`, `<Icon name size=18>`; 24-viewBox, stroke currentColor 1.75, round caps/joins, aria-hidden). Names: `home, projects, customers, products, locations, departments, resources, status, import, users, flex, audit, chevron, panel, menu, close, logout, slash, overview, dashboards, plan, delivery, pending, uat, reports, trackers, archive, alert, flag, box`. (Shapes: home = house; projects = board with columns; customers = two people; products = 3-D box; locations = map pin; departments = building; resources = person; status = checklist; import = file with down-arrow; users = shield with tick; flex = sliders; audit = document lines; chevron = down chevron; panel = sidebar panel; menu = hamburger; close = X; logout = door arrow; slash = right chevron; overview = 2×2 grid; dashboards = bar chart; plan = calendar; delivery = truck; pending = clock; uat = flask; reports = document with bars; trackers = target; archive = archive box; alert = warning triangle; flag = flag; box = cube.)

**Lucide icons used by the shell and primitives:** LayoutDashboard (Home), ListChecks (My tasks, Drafts, Templates), FolderKanban (Projects), Building2 (Customer Hub, Customers), Database (Masters), Package (Products), MapPin (Locations & calendars), Network (Departments, Hierarchy), Tags (Status words), FileSpreadsheet (Import), BarChart3 (Reports), Bell (Notifications), ShieldCheck (Administration, Security), Users (Users and access), SlidersHorizontal (Flex fields), MessagesSquare (Project chats), ScrollText (Audit log), BookOpen (How it works), CalendarDays (date picker), Check, CheckCircle2, XCircle, ChevronDown, ChevronsUpDown, ChevronRight, ChevronLeft, X, AlertTriangle, AlertOctagon, Inbox, Lock, RefreshCw, Info, Loader2 (spinner), ArrowUp/ArrowDown/ArrowUpDown (sort), ArrowUpRight/ArrowDownRight (trend, row pill), Rows3/Rows4 (density), Menu, Plus, Search, LogOut, Monitor, Sun, Moon, Clock, CornerDownLeft, CheckCheck, PanelLeftClose/PanelLeftOpen. Angular: `lucide-angular`.

**Illustrations** (`components/illustrations.tsx`):
- `EmptyArt`: 64×52 SVG, a tray with a card in it (card blue-50 fill/blue-200 stroke, three blue-300 lines; tray white/slate-300), centred above empty text.
- `ErpFlow({dark})`: five-stage pipeline **Import → Plan → Deliver → Test → Go-live** (icons import, plan, delivery, uat, flag) in 44px circles joined by growing lines (staggered 140ms); light variant white circles with blue-200 ring, dark variant white/10 with white text. `role="img"` aria-label "ERP implementation pipeline: import, plan, deliver, test, go-live". Used on hero areas.

---

### 9.12 App shell

#### 9.12.1 Shell lifecycle (`components/AppShell.tsx`, wraps every signed-in route via `app/(app)/layout.tsx`)

1. Read auth state (`me, loading, offline, gate, endReason, can, reload`; see §3).
2. **Server unreachable**: not loading, no user, `offline` true → show the ServerUnreachable screen (§9.12.2).
3. **Not signed in** (not loading, no user, not offline) → redirect to `/login`, adding `?reason=<endReason>` when the session ended for a reason other than a manual logout, and `returnTo=<current path + query>` (unless logout or path is `/`).
4. **Gates** (signed in): if `must_change_password` or gate `password_change_required` → force `/change-password`; else if `mfa.must_enroll` or gate `mfa_enrollment_required` → force `/settings/security?enroll=1` (see §3).
5. While loading or no user: show BrandLoader (full welcome if just signed in, else compact delayed).
6. Signed in: render the layout below; after sign-in, the full welcome overlays for 1.5s (skippable by click/key).
7. Route permission check before drawing a page (§9.12.10): if denied, render `PermissionDenied` with the rule's title/description instead of the page.

Layout (desktop): `flex min-h-screen bg-app`:
- A visually hidden **"Skip to content"** link (becomes visible on focus at top-left, brand fill, z toast) targeting `#main`.
- 2px brand-gradient progress bar at the very top (re-runs per navigation).
- **Sidebar** (left, ≥1024px).
- Right column: **Top bar** then `<main id="main" tabIndex=-1>` with padding 10.5px sides (21px ≥1024), top 14px, bottom 21px; inside, a `.rise` wrapper (min-height full, horizontal scroll allowed, padding 3.5–7px) holding the page with PageTransition.
- Mounted once: TableColumns, NavLoader, MotionEffects, Command palette (loaded the first time it opens), Shortcuts modal, SessionGuard (idle/session expiry, §3), Toast/Unsaved/QuickAdd providers.
- Sidebar collapsed preference: `localStorage["wfx_nav_collapsed"]` = `"1"`/`"0"`.
- A route change closes the mobile drawer.

#### 9.12.2 ServerUnreachable screen

Centred on the app background, `role="alert"`, max width 448px: eyebrow **WFX FLOW** (caption semibold uppercase brand-fg); heading **"We can't reach the server"** (text-h2); text **"It may be starting up, or your connection dropped. Your work is safe. Try again in a few seconds."**; buttons: primary **"Try again"** (calls reload; shows **"Trying…"** and is disabled for 1.5s) and outline link **"Go to sign-in"** (`/login`).

#### 9.12.3 Navigation config (`components/shell/nav-config.ts`) — single source for sidebar, palette, breadcrumbs and G-shortcuts

`perm` only decides what is **shown**; the backend enforces every permission (permission codes: see §3). Items without `perm` are visible to everyone signed in.

| Group | Item label | Route (`href`) | Icon | Permission | Active when | Shortcut | Palette keywords |
|---|---|---|---|---|---|---|---|
| Overview | **Home** | `/` | LayoutDashboard | — | path is exactly `/`, `/dashboard`, `/admin/dashboard` or `/portal` | G D | dashboard, overview, kpi, portal |
| Work | **My tasks** | `/my-tasks` | ListChecks | `projects:read` | `/my-tasks` or below | G T | inbox, assigned, overdue, due today, my work |
| Work | **Projects** | `/projects` | FolderKanban | `projects:read` | `/projects…` | G P | plan, gantt, tracker |
| Work | **Customer Hub** | `/customers` | Building2 | `master:read` | `/customers…` | G C | support, implementation, allocation, workload, departments, support tasks |
| Data | **Masters** (parent, expandable) | `/masters` | Database | `master:read` | any path starting `/master` | G M | master data, customers, products, locations, item master |
| Data › Masters | Customers | `/masters` | Building2 | `master:read` | exact/below `/masters` (most specific child wins) | — | mapping, contacts |
| Data › Masters | Products | `/masters/products` | Package | `master:read` | | — | item master, colors, sizes, variants, sku |
| Data › Masters | Locations & calendars | `/masters/locations` | MapPin | `master:read` | | — | calendar, calendars, holidays, working days, weekly off, sites |
| Data › Masters | Drafts to review | `/masters/drafts` | ListChecks | `master:read` | | — | draft, approve, review, import, new masters |
| Data › Masters | Milestone templates | `/masters/templates` | ListChecks | `master:read` | | — | template, milestones, stages, project plan |
| Data › Masters | Departments | `/master/departments` | Network | `master:read` | | — | — |
| Data › Masters | Status words | `/master/status-configs` | Tags | `master:read` | | — | — |
| Data | **Import** | `/excel-intelligence` | FileSpreadsheet | `imports:read` | `/excel-intelligence…` | G I | excel, upload, smart import, workbook |
| Insight | **Reports** | `/reports` | BarChart3 | `projects:read` | `/reports…` | G R | export, print, status report, portfolio, health |
| Insight | **Notifications** | `/notifications` | Bell | — | `/notifications…` | — | escalation, delay, digest, email |
| Administration | **Administration** (parent, expandable) | `/admin/users` | ShieldCheck | `users:read` | any path starting `/admin` | — | settings, access |
| Administration › | Users and access | `/admin/users` | Users | `users:read` | | — | permissions, roles, permission sets |
| Administration › | Hierarchy | `/admin/hierarchy` | Network | `users:read` | | — | escalation, levels, org chart, reporting |
| Administration › | Flex fields | `/admin/flex-fields` | SlidersHorizontal | `custom_fields:write` | | — | custom fields |
| Administration › | Project chats | `/admin/chats` | MessagesSquare | `audit:read` | | — | chat, messages, conversations, team |
| Administration › | Audit log | `/admin/audit` | ScrollText | `audit:read` | | — | history, changes |
| Account (palette only) | Security and sessions | `/settings/security` | ShieldCheck | — | | — | password, mfa, two-step, devices, sign-in history, sign out |
| Help (palette only) | How it works | `/guide` | BookOpen | — | | — | guide, help, stages |

Rules:
- Group hidden when none of its items is visible. A parent is hidden if its own `perm` fails; children are filtered individually.
- `isActive(item, path)`: if `matchAny` → exact match in the list; else base = `match ?? href`; base `/` matches only `/`; otherwise `path === base` or `path` starts with `base + "/"`.
- `flatNav(can)`: every real destination in order (parents with children are replaced by their visible children, each tagged with `group` and `parent` label); `soon` items excluded. Used by the palette and G-shortcuts.
- An item may be flagged `soon` (shown disabled with a **SOON** tag; tooltip "<label> (soon)" on the rail). No item currently uses it.
- Account-type landing pages (`/dashboard`, `/admin/dashboard`, `/portal`) all light up **Home** (see §7 for what each shows).

#### 9.12.4 Breadcrumb rules (`crumbsFor(path)`)

1. `/`, `/dashboard`, `/admin/dashboard` → `[Home]`; `/portal` → `[Portal]`.
2. Walk the nav config in order. For a parent with children: pick the **most specific** child whose href equals the path or is a prefix (`href + "/"`); return `[Parent label (link to parent href), Child label (link only if deeper), "Details" if deeper]`.
3. For a leaf item that is active: `[Label (link if deeper), "Details" if deeper]`. Example `/projects/123` → `Projects › Details`.
4. A parent active without a matching child: `[Parent label, Details]`.
5. Fallback: first path segment with dashes → spaces, first letter upper-cased (e.g. `/design-system` → "Design system"), plus "Details" if there are more segments.
6. Breadcrumbs show in the top bar from 640px up; on phones `PageContainer` shows them above the title.

#### 9.12.5 Sidebar (`components/shell/Sidebar.tsx`) — desktop ≥1024px

| Aspect | Behaviour |
|---|---|
| Widths | expanded **248px**; collapsed rail **72px**; width animates with spring gentle |
| Surface | sticky full height, `--bg-shell` glass + 18px blur, right border 1.5px card-edge, z sidebar (40); hidden in print |
| Brand block | 56px tall link to `/` (aria "WFX Flow home"): expanded = logo image + "FLOW" caption; collapsed = mark image |
| Hover-expand | when collapsed, hovering or focusing inside the rail expands it to 248px over the page (with card shadow) and collapses again on leave/blur |
| Group heading | expanded: caption 500 uppercase wide-tracked fg-subtle; collapsed: a 1px divider line instead |
| Row | 31.5px tall, radius ctl, gap 10.5px, text-body 500, 18px icon. Inactive: fg-muted, hover fg + brand 7% tint. **Active: full pill (rounded-full), brand fill, white text, `--sh-btn`.** Parent of the active child (expanded) shows fg text, not filled. Children: indented 35px, normal weight, no icon. `aria-current="page"` on the active link. |
| Shortcut hint | expanded, top-level items show their shortcut (`G D`…) as a small mono `<kbd>` only on hover |
| Expand/collapse groups | a 21px chevron button on parent rows (aria "Expand <label>"/"Collapse <label>", `aria-expanded`), rotates 180° when open; default open state = parent is active; user toggle remembered for the session (not persisted) |
| Collapsed rail | icons only, centred in a 35px square; each wrapped in a right-side tooltip with the label and shortcut |
| Footer | top border; button **"Collapse"** with PanelLeftClose icon (collapsed: PanelLeftOpen icon only); aria-label "Collapse sidebar"/"Expand sidebar"; tooltip shows shortcut `[` |

#### 9.12.6 Mobile navigation (<1024px)

The sidebar is hidden; the top bar shows a **hamburger** (aria "Open navigation", 31.5px). It opens a left **Drawer** titled **"Navigation"**, max width 18rem, containing the same list fully expanded (never compact). Tapping an item navigates and closes the drawer; any route change also closes it.

#### 9.12.7 Top bar (`components/shell/Topbar.tsx`)

A floating **glass pill**: sticky at top 10.5px, side margin 10.5px (21px ≥1024), height 56px, fully rounded (60px radius), padding-x 14px (21px ≥1024), `--sh-card`, z header (30), hidden in print. Contents left → right:

1. Hamburger (only <1024px).
2. Breadcrumbs (≥640px, takes remaining width).
3. **Search trigger** button (aria "Search or open the command palette"): a 38.5px circle on phones (search icon only), from 640px a 224px (256px ≥768) rounded field with search icon, text **"Search or jump to…"** and a `Ctrl K` kbd chip; surface-2 fill, fg-subtle text; **hover turns brand fill with white text**. Opens the command palette.
4. **Notifications bell** (§9.12.8).
5. **Alerts bell** (only with `projects:read`).
6. **Theme toggle** (§9.5).
7. **Quick add**: shown with `projects:write` or `projects:read`; 38.5px brand-gradient circle with a plus icon, white, card shadow, hover brightness, press scale .95; tooltip **"Quick add"** + `Alt Q`; opens the Quick Add chooser (forms: see §6/§7).
8. **User menu**: avatar (md, hover scale 1.05) button aria "Account menu" opening a 224px dropdown:
   - Header: large avatar with photo edit (upload/replace own photo via `/users/{id}/photo`, see §8), full name (body semibold), e-mail (small, subtle), `<Account type label> · <designation>` (caption).
   - Separator; **Users and access** (only with `users:read`) → `/admin/users`; **Security and sessions** → `/settings/security`.
   - Separator; **Sign out** (logout); **Sign out everywhere** (destructive red; ends all sessions; see §3).

#### 9.12.8 Bells

**Notifications bell** (all users):
- Hidden until the first unread count loads (or if it fails). Polls `GET /notifications/unread-count` → `{unread}` every **30s** (when open, reloads the list instead). Also refreshes on the window event `wfx:notifications-read`.
- Button 38.5px circle, bell icon 17px; aria-label `Notifications: N unread` or `Notifications`; badge top-right: min 14px pill, **`--orange` fill**, primary text, 10px semibold, `9+` above 9.
- Click toggles a pop-up (role dialog, aria "Notifications", right-aligned, width `min(26rem, 92vw)`, radius card, elevated, `--sh-modal`): header **"Notifications"** + `N unread` and a **"Mark all read"** button (check-check icon; disabled when 0; calls `POST /notifications/read-all`). Body (max 60vh, scroll): "Loading…" / **"You have no notifications."** / list from `GET /notifications?size=15` → `{items, unread}`. Each item: dot (brand when unread, line-strong when read), title (semibold when unread), body (2 lines max), `<ago> · unread|read`; unread rows tinted brand-soft/50. Clicking marks it read (`POST /notifications/{id}/read`, optimistic) and navigates to `link` if present. Footer link **"See all notifications"** → `/notifications`. Closes on outside click or Esc.

**Alerts bell** (users with `projects:read`): risk-radar signals across projects (meaning: see §7).
- Loads `GET /insights/alerts` → `{count, items[], red, amber}` on mount and every **5 minutes**; hidden if it fails.
- "Read" state is kept **in the browser**: `localStorage["wfx_alerts_seen"]` = array (last 400) of keys `<project_id>:<id>:<count>` — an alert whose number changes becomes unread again.
- Icon: custom `alert` triangle; badge `--danger-solid` fill, white; aria `Alerts: N unread`.
- Pop-up: header **"Alerts"** + `N unread`, sub-line `<red> off track · <amber> at risk`, **"Mark all read"**. Empty: **"All clear. No alerts."** Item: severity tag (`high` danger-soft, `medium` warning-soft, `low` info-soft; 10px uppercase), title, `<project> · <detail>`, `read|unread`; unread rows danger-soft/40 with a danger dot. Clicking marks read and navigates to the alert's target (see §7).

#### 9.12.9 Command palette (`components/shell/CommandPalette.tsx`)

- Opens with **Ctrl/⌘ + K** or the search trigger; loaded on first open.
- Modal (z palette 80): backdrop overlay + small blur; panel at 14vh from top, width `100vw − 2rem` max 576px, radius sheet, elevated, `--sh-modal`; sr-only title "Command palette".
- Input row: search icon, input (48px tall) placeholder **"Search tasks, projects, people, or type a page or command…"**, `Esc` chip. Keyboard navigation loops.
- **Record search**: when the text has ≥ 2 characters, after 250ms debounce call `GET /search?q=<text>` → `{projects:[{id,code,name}], tasks:[{id,title,project_id,project,done}], people:[{id,name,email}], customers:[{id,code,name}]}`. Groups (always shown when present): **Tasks** (title, struck through when done; project name right) → `/projects/{project_id}?tab=Plan&task={id}`; **Projects** (name; code right) → `/projects/{id}`; **People** (name; e-mail right) → `/admin/users`; **Customers** (name; code right) → `/masters`.
- **Recent**: last 5 visited palette destinations (`localStorage["wfx_recent_nav"]`, most recent first, deduplicated), with clock icon and parent label.
- **Go to**: every `flatNav` destination (icon, label, parent label in caption, shortcut keys as kbd chips); matching uses label, parent, group and keywords.
- **Create** (needs `projects:write`): **Quick add…** (`Alt Q`), **New task**, **New milestone**, **New pending item** (open Quick Add preset to task / milestone / dependency). Without permission one disabled row: **"Create (needs permission to edit projects)"**.
- **Theme**: **Light theme**, **Dark theme**, **Match my system**.
- **Search records**: one disabled row "Search tasks, projects and items" with a **SOON** tag (legacy placeholder; record search above already works).
- Empty: **"Nothing matches. Try another word."**
- Footer (surface-2): `↑ ↓ move`, `↵ open`, and "Press `?` for all shortcuts".
- Items: radius ctl, padding 10.5×7px, fg-muted; selected brand-soft/brand-fg; disabled 50%. Choosing a page records it in Recent, closes, navigates.

#### 9.12.10 Keyboard shortcuts (`components/shell/Shortcuts.tsx`)

| Keys | Action |
|---|---|
| Ctrl/⌘ + K | Command palette (works even while typing) |
| `?` | Shortcuts cheat sheet |
| `[` | Collapse / expand the sidebar |
| Alt + Q | Quick add (handled by Quick Add; needs projects:read/write) |
| Esc | Close a dialog, menu or palette |
| G then D / T / P / C / M / I / R | Home, My tasks, Projects, Customer Hub, Masters, Import, Reports (second key within **1.2s**; only destinations the user can see) |

No shortcut (except Ctrl/⌘ K) fires while focus is in an input, textarea, select, contenteditable or `role="combobox"`, or while Ctrl/Alt/⌘ is held.

Cheat-sheet dialog: title **"Keyboard shortcuts"**, description **"Shortcuts pause while you are typing in a field."**; group **General** (Ctrl / ⌘ K "Open the command palette"; ? "Show this list"; [ "Collapse or expand the sidebar"; Alt Q "Quick add"; Esc "Close a dialog, menu or palette") and **Go to (press G, then the letter)** (G D "Dashboard", G P "Projects", G I "Import" — the list shows only these three; the other G-shortcuts work too). Keys rendered as kbd chips (surface-2, mono caption, soft shadow), "then" between sequence keys.

#### 9.12.11 Route permission screen (`lib/route-access.ts`)

Checked by the shell before rendering a page (the backend still enforces everything):

| Path prefix | Needs | Name in the message |
|---|---|---|
| `/admin/users` | `users:read` | Users and access |
| `/admin/hierarchy` | `users:read` | Hierarchy |
| `/admin/flex-fields` | `custom_fields:write` | Flex fields |
| `/admin/audit` | `audit:read` | The audit log |
| `/admin/dashboard` | account type `admin` | The admin dashboard |
| `/admin/chats` | account type `admin` | Project chats |
| `/masters` | `master:read` | Masters |
| `/master/…` | `master:read` | Masters |
| `/excel-intelligence` | `imports:read` | Import |
| `/projects/new` | `projects:create` | Creating a project |
| `/projects/{id}/edit` | `projects:write` | (special) |

Messages: permission rule → title **"You do not have access to <name lower-cased>"**, description **"Your permission set does not include this page. If you need it, ask an Admin to add it to your access."**; account-type rule → **"<Name> is for admin accounts"**, **"Your account type does not include this page. If you need it, ask an Admin."**; project edit → **"You cannot edit this project"**, **"Editing a project needs the Project Manager permission. Ask an Admin or the project manager."** Rendered with `PermissionDenied` (which also shows the "Request access" button). Note: the sidebar shows "Project chats" to `audit:read` holders, while the route rule requires an admin account — keep both rules as they are or align them deliberately.

Angular: implement as `CanActivate`/`CanMatch` guards that, instead of redirecting, route to a `PermissionDeniedComponent` with the message (or render it in place via a resolver flag).

#### 9.12.12 404 and route loading

- `app/not-found.tsx` (any unknown address): full-screen centred on app background: eyebrow **"WFX Flow · 404"**, heading **"This page doesn't exist"**, text **"The link may be old, or the item was moved or deleted. Search with Ctrl K once you're back in the app."**, buttons **"Go to Home"** (primary, `/`) and **"Open Projects"** (outline, `/projects`).
- `app/(app)/loading.tsx`: inline delayed BrandLoader (§9.10.3).

---

### 9.13 Developer and help pages

#### 9.13.1 `/design-system` (developer only)

- In production returns the 404 page unless env `NEXT_PUBLIC_SHOW_DESIGN_SYSTEM=1` (Angular: a build-time flag / `environment.showDesignSystem`). Mock data only; nothing hits the API.
- PageContainer: title **"Design system"**, description "Every component in every state. Theme now: <light|dark> (from your system). Developer page: hidden in production.", breadcrumbs Developer › Design system. Actions: Tabs **Current theme** / **Light and dark** (side-by-side panels forced light and dark) and a **Toggle theme** button.
- Sections (each an `h2` + note over a bordered app-coloured panel): **Tokens** (swatches: Brand — brand, brand-2, brand-soft, gradient; Surfaces — app, surface, surface-2, elevated, glass; Semantic — success, warning, danger, info; Health — green, amber, red; Status — six; type scale specimens with "1,234.50"; radius ctl/pop/card/sheet/full; shadows soft/card/pop/modal/glow; motion bars for each duration and spring (click to replay); z-index list), **Buttons** (all variants, states, sizes, icon), **Form controls** (input, disabled, error with shake, email live check, textarea, select of statuses, combobox of customers Aurora Apparel Pvt Ltd / Nordic Knitwear AB / Tegra / Shahi, date, disabled select, checkboxes incl. indeterminate, radio Daily/Weekly/Off(disabled), switches), **Badges, status, avatars**, **Cards** (default, glass on gradient, elevated, interactive), **Tabs, breadcrumbs, overlays** (dialog "Rename project", drawer "Task details", confirm "Delete this task?" / "It moves to the trash and can be restored for 30 days.", tooltip, popover "Only late items", menu Export / Show completed / Delete), **Toasts** ("Project saved", "Could not save. The server did not answer.", "3 tasks have no owner", "A new import is ready to review", "Task archived" + Undo → "Restored"), **Skeleton loaders** (+ full loading screen demo for 6s), **Data table** (12 demo tasks T-101…T-112, 5 per page, selectable, loading/empty toggles; empty text "No tasks match" / "Try clearing a filter."), **Empty, error and permission states** ("No projects yet" / "Create a project or import a workbook to get started." / "New project"), **Progress and KPIs** (rings 72/38/12, bars On track/At risk/Off track, six KPI cards: Active projects 14 (+8%), Overall progress 68% (+5%), Late items 176 (+12%, down is good), Milestones this month 9 (−3%), Avg. delay 4.6 d (−9%, down is good), Customer pending 36 (0%)).

#### 9.13.2 `/guide` — "How WFX Flow works" (read-only guide)

- Legacy PageHeader: title **"How WFX Flow works"**, subtitle "A read-only guide in nine stages, using screens from the live application", action link **"Open Projects"**.
- Sticky stage navigator (pills numbered 1–9 with the first three words of each title, anchor links `#stage-N`).
- Each stage: numbered navy gradient circle, title, `<where> · covers requirement(s) …`, lead paragraph, numbered step cards (grid 1/2/4 columns), optional amber "Not built yet." note, and a framed screenshot (fake browser chrome with "WFX Flow" address chip) with "What to look at" numbered notes. Stage 8 adds a diagram **Original (Baseline, never changes) → Revised (Latest approved; reason + requester + approver) → Actual (Finished on; recorded at completion) = Deviation (Days vs original; shown as a +Nd badge)**.

| # | Stage title | Where | Screenshot |
|---|---|---|---|
| 1 | Bring the Excel in | Smart Import | `/guide/import.png` |
| 2 | Everything lands in one connected project | Projects | `/guide/overview.png` |
| 3 | Plan the work and watch it move | Project → Plan | `/guide/plan.png` |
| 4 | Trace requirements through to delivery | Project → Delivery, UAT, Reports & integrations | `/guide/integrations.png` |
| 5 | Know what each side owes | Project → Pending | `/guide/pending.png` |
| 6 | Keep discussions and scope with the record | Side panels | `/guide/plan-drawer.png` |
| 7 | Look at the week ahead | Project → Dashboards → Week plan (note: a daily/weekly work-breakdown board is not built yet) | `/guide/weekplan.png` |
| 8 | Never lose the original date | Every date in the app | `/guide/pending-drawer.png` |
| 9 | Read it on the dashboards | Project → Dashboards | `/guide/dashboard.png` |

- **Requirements coverage** table (10 rows; columns #, Requirement, Where in the app, How you use it, What the app does, What management gains): 1 Project plan, customer and product wise; 2 Project tracker for the same customer; 3 Pending activities with the customer; 4 Pending activities with WFX; 5 UAT scenarios with status; 6 Reports, prints and integrations tracker; 7 Delay dashboard across plan, trackers, pending and development; 8 Tasks due this week and next week; 9 Original and revised target dates preserved; 10 Excel import and export. Footer: "Not built yet: daily or weekly work-breakdown board, notifications, global search, team workload view." (this sentence is stale — notifications and search now exist; update the copy in the rebuild). Copy the stage step texts and table cells verbatim from `frontend/src/app/(app)/guide/page.tsx` when building the page; they are static content.

---

### 9.14 Accessibility conventions

- **Focus**: always visible — 2px `--focus` outline, 2px offset + `--focus-glow`; custom controls use the glow shadow. Never remove focus without a replacement.
- **Skip link** "Skip to content" → `#main` (`main` is focusable, `tabIndex=-1`).
- **Landmarks**: `<aside aria-label="Sidebar">`, `<nav aria-label="Main">`, `<nav aria-label="Breadcrumb">`, `<header>`, `<main id="main">`.
- **Current page**: `aria-current="page"` on active nav link and last breadcrumb.
- **Icon-only buttons** always have `aria-label` (Close, Dismiss, Open navigation, Account menu, Quick add, Theme, Previous/Next page, Expand/Collapse <group>, Remove); decorative icons `aria-hidden`.
- **Forms**: label tied to control; helper/error via `aria-describedby`; `aria-invalid`, `aria-required`; error messages `role="alert"`; required marker `*` is aria-hidden.
- **Live regions**: toasts (`aria-live="polite"`, errors `role="alert"`), DataTable row/selection count, loaders `role="status"`.
- **Dialogs/drawers/palette**: focus trap and return, Esc closes, a title always present (sr-only description fallback).
- **Menus/selects/comboboxes/tabs**: full keyboard support (arrows, Home/End, type-ahead, Enter, Esc) as in WAI-ARIA patterns; combobox triggers carry `role="combobox"` + `aria-expanded`; bell buttons `aria-haspopup="dialog"` + `aria-expanded`.
- **Tables**: `aria-label`, `scope="col"`, `aria-sort`, `aria-selected`, `aria-busy`.
- **Progress**: `role="progressbar"` with values; KPI trend direction has sr-only "Up"/"Down".
- **Colour is never the only signal**: status chips always show words; slip badges show +/−; severity tags show text.
- **Contrast**: every token pair passes WCAG AA in both themes (checked by `npm run contrast`); keep this check in the Angular project.
- **Reduced motion** honoured everywhere (§9.4.5). Animated headings expose plain text via `aria-label`.
- **Avatars** have `title`/`alt` = name.

### 9.15 Responsive behaviour

Breakpoints are Tailwind defaults (in CSS px, independent of the 14px root): `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536.

| Width | Behaviour |
|---|---|
| < 640 | Search trigger is an icon circle; breadcrumbs move from top bar into the page header; card padding 21px; dialogs/drawers full width minus 2rem; toasts `100vw − 2rem` |
| ≥ 640 | Top-bar breadcrumbs and full search field (224px; 256px ≥768); card/dialog padding 30px |
| < 1024 | Sidebar hidden; hamburger + left drawer navigation; main padding 10.5px; top bar margin 10.5px |
| ≥ 1024 | Sidebar (248 / 72 rail), main padding 21px |
| All | Page content max width 1400px (PageContainer); wide tables scroll horizontally inside the page wrapper; tested for no horizontal page scroll at 360, 768, 1024, 1440px |
| Touch devices (`hover: none`) | no card tilt; row pill irrelevant; tap targets: top-bar buttons 38.5px, nav rows 31.5px |

### 9.16 Angular mapping

#### 9.16.1 Tokens and styling

1. Copy `tokens.css` verbatim into `src/styles/tokens.css` (`:root, .light` and `.dark` blocks + spacing/radius/motion/z-index block). Import it first in `styles.scss`.
2. Set `html { font-size: 87.5%; scrollbar-gutter: stable }`; load **Inter** (400/500/600/700/800) and **Geist Mono** (e.g. `@fontsource/inter`, `@fontsource/geist-mono`) and define `--font-ui` / `--font-geist-mono` on `:root`.
3. **Preferred: Tailwind CSS 4 in Angular** (supported via PostCSS). Copy the `@theme` / `@theme inline` blocks, `@utility` definitions and `@custom-variant dark` from `globals.css` so the same class names (`bg-surface`, `text-fg-muted`, `rounded-card`, `shadow-pop`, `text-h1`, …) work in Angular templates; this lets other sections' class references be reused 1:1. Port the rest of `globals.css` (tables, animations, reduced-motion, print, loader, ticker, org tree) as global CSS.
4. **Alternative: SCSS** — create maps/mixins named after the utilities (`@include text('h1')`, `radius(card)`, `shadow(pop)`), and use `var(--…)` directly in component styles. Keep the global table rules global (`ViewEncapsulation.None` stylesheet), since they apply to every table.
5. Do not port the legacy colour-scale re-pointing (§9.3.12/13) unless reusing old markup; use semantic tokens only.
6. `cn()` → `clsx` + `tailwind-merge` (`extendTailwindMerge` with the same font-size group) in a small `cn` util, or Angular `[ngClass]`.

#### 9.16.2 Services

| React piece | Angular equivalent |
|---|---|
| `ThemeProvider` / `useTheme` | `ThemeService` (signals `mode`, `resolved`; `setMode`; `matchMedia` listener; `setCustomerBrand`). Keep the inline no-flash script in `index.html`. |
| Toast context | `ToastService` + a `ToastHostComponent` placed once in the shell (or `ngx-sonner`/Material `MatSnackBar` customised: but the stack of 4, per-kind durations, sticky errors, action button and countdown bar must match §9.10.1) |
| Unsaved provider | `DirtyStateService` + `CanDeactivate` guard + `beforeunload` listener |
| QuickAdd provider | `QuickAddService` (open(type?), context: projectId/productId) — see §6/§7 |
| Auth `can()` | `AuthService.can(perm)` + `*appCan="'projects:read'"` structural directive (§3) |
| NavLoader | listen to `Router` events (`NavigationStart` → 300ms timer → show compact loader over `#main`; `NavigationEnd/Cancel/Error` → hide after ≥250ms; give up 10s) |
| PageTransition / motion | `@angular/animations` route animation (`:enter` opacity 0, translateY 10px → 0, 300ms `cubic-bezier(0.22,1,0.36,1)`) or plain CSS `.wfx-enter` on the routed component host; respect `prefers-reduced-motion` |
| Springs (sidebar width, tab indicator, theme icon) | CSS transitions with `--ease-out`/`linear()` spring approximation, or the Web Animations API |
| MotionEffects | one `MotionEffectsDirective`/service on the shell doing tilt, row pill, `tr[data-href]` click → `router.navigateByUrl`, IntersectionObserver reveal |
| TableColumns | `ReorderableColumnsDirective` + `PreferencesService` (`GET/PUT /prefs/{key}`) |
| CountUp | small component using `requestAnimationFrame` |

#### 9.16.3 Primitive equivalents (Radix → Angular)

Use **Angular CDK** (headless, closest to Radix) and style with the tokens; Angular Material is acceptable only if fully re-themed to match (radii, colours, sizes above).

| Primitive | Angular recommendation |
|---|---|
| Dialog, ConfirmDialog, Drawer | CDK `Dialog` (`@angular/cdk/dialog`) with custom panel classes and backdrop `--overlay` + 4px blur; drawer = dialog positioned right/left with slide animation; or Material `MatDialog`/`MatSidenav` restyled |
| Popover, Tooltip, DropdownMenu | CDK `Overlay` + `cdkConnectedOverlay`; CDK `Menu` (`cdkMenuTriggerFor`, `cdkMenuItem`, `cdkMenuItemCheckbox`, `cdkMenuItemRadio`) for menus incl. the theme radio menu; tooltip via `MatTooltip` restyled or a small CDK overlay directive (250ms delay) |
| Select | CDK `Listbox` inside an overlay, or `MatSelect` restyled; keyboard + type-ahead required |
| Combobox / MultiCombobox (cmdk) | input + CDK `Listbox` (or `MatAutocomplete`) with label filtering; multi version keeps the panel open and renders checkboxes; chips via `MatChips` or custom |
| Command palette (cmdk) | CDK `Dialog` + text input + grouped CDK `Listbox`/`ActiveDescendantKeyManager` with fuzzy filter on label + keywords (e.g. `fuse.js` or a simple contains/score), groups, disabled items, loop navigation |
| Tabs (sliding indicator) | CDK-free custom tablist with `FocusKeyManager`/`aria-selected`, or `MatTabGroup` with a custom pill indicator; indicator moves with transform |
| Checkbox, RadioGroup, Switch | native inputs styled, or `MatCheckbox`/`MatRadioGroup`/`MatSlideToggle` restyled; must support indeterminate |
| Progress | `MatProgressBar` restyled or simple div/SVG components |
| Avatar | small component with image fallback to initials (tint rule §9.7.7) |
| DatePicker | `MatDatepicker` with a custom `DateAdapter` / display format `DD MMM YYYY` (e.g. `10 Dec 2026`), ISO value in forms; or keep the native date input with the overlay technique |
| DataTable | CDK `Table` (`cdk-table`) + `MatSort`-like header buttons + `SelectionModel`; or a custom table component with the same toolbar, density toggle, paging |
| Toasts | custom `ToastService` + host (preferred, to match exactly) |
| Icons | `lucide-angular` + a small `<app-icon name>` component holding the 30 custom paths |
| Forms | Reactive Forms; validators mirroring `emailField`, `schemaFor`, `userSchema`; a `FormFieldComponent` projecting the control and wiring ids/`aria-describedby`/error shake |

#### 9.16.4 Shell structure (suggested components)

`AppShellComponent` (layout, gates, welcome loader) → `SidebarComponent` (+ `NavListComponent`, reads `NAV` config constant and `AuthService.can`), `MobileNavComponent` (drawer), `TopbarComponent` (`BreadcrumbsComponent` fed by a `crumbsFor(url)` pure function, search trigger, `NotificationsBellComponent`, `AlertsBellComponent`, `ThemeToggleComponent`, Quick-add button, `UserMenuComponent`), `CommandPaletteComponent` (lazy loaded), `ShortcutsService` (global keydown HostListener with the G-sequence timer) + `ShortcutsDialogComponent`, `BrandLoaderComponent` (inputs: `full`, `inline`, `delayed`, `area`, `to`), `ServerUnreachableComponent`, `PermissionDeniedComponent`, `NotFoundComponent` (wildcard route `**`). Keep `NAV` as a typed constant identical to §9.12.3 so sidebar, palette, breadcrumbs and shortcuts stay in sync.

### 9.17 Known inconsistencies to resolve deliberately in the rebuild

1. Two button/badge/input families (legacy and new) with different paddings and borders; the rebuild should use the new family everywhere.
2. Source comments for `rounded-ctl`/`rounded-btn` (14px/22px) are stale; actual 10px.
3. `--r-card` is referenced by the ticker but not defined (falls back to 14px).
4. `status-colors.ts` uses fixed hexes (no dark variant) while `--health-*` tokens change in dark mode.
5. "Project chats": sidebar visible with `audit:read`, route rule requires an admin account.
6. The shortcuts cheat sheet lists only G D / G P / G I although G T / G C / G M / G R also work.
7. The palette's "Search records — Soon" row and the guide's "not built yet" footer are stale (search and notifications exist).
8. Legacy global CSS restyles old markup by class pattern (cards to 28px radius, dialog animations by `.fixed.inset-0.z-50…`); do not replicate pattern-based styling — use components.

---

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

