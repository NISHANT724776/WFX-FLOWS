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
