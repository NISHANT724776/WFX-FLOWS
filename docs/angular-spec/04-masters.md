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
