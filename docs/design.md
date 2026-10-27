# CloudClass: Design Specification

> **AI MEMORY PROTOCOL:** Read `memory.md` first at every session start. After any session that changes the UI, tokens, motion, or design decisions, update this file and `memory.md` (§4 ledger, §5 decisions, §9 log). If `memory.md` is missing, create it per `Rules.md`. Never claim a screen was built, checked, or accessible-tested unless it was actually run and observed.

| Field | Value |
|---|---|
| Version | 0.1 · 2026-10-27 |
| Status | **Draft specification. No UI has been built or visually verified** |
| Author | AI-assisted draft using the design-intelligence workflow (spec-only mode) |
| In scope | Sign in · Student dashboard · Assignment detail and submit · Receipt · Student results · Teacher dashboard · Submissions review and grading · Admin (users, courses, audit) |
| Out of scope | Marketing landing page, native mobile apps, analytics dashboards, notification email design, dark-mode-only branding pages |

---

## 1. Project overview and design objectives

**Purpose.** CloudClass lets teachers publish assignments, students submit work securely, and teachers grade and publish feedback (see `PRD.md`). The interface must make deadlines, files, and grades feel **verifiable and trustworthy**.

**Primary success action.** Student: submit a file and see the receipt. Teacher: grade and publish.

**Design objectives (observable)**
1. A student finds the next due assignment and its deadline within 5 seconds of opening the dashboard (above the fold at 1280×720 and 390×844).
2. A submission can be completed in ≤ 4 interactions after opening the assignment (select file, confirm, receive receipt).
3. Every status (submitted, late, graded, published) is distinguishable without colour alone.
4. Teachers can move from one submission to the next in grading without returning to the list (keyboard shortcut support).
5. All screens meet WCAG 2.2 AA and respect reduced-motion preferences.

**Constraints.** React + TypeScript; team of 2–3; 2–3 weeks; free or open-source libraries only; performance budgets in §15.

**Assumptions (flagged)**
- A-D1: Tailwind CSS is the styling system (no repository exists to inspect). `[UNVERIFIED]`
- A-D2: Accessible primitives from Radix UI (via shadcn/ui pattern) are acceptable. `[UNVERIFIED]`
- A-D3: IBM Plex fonts are available under an open licence and via Fontsource. `[UNVERIFIED]`
- A-D4: Light theme is primary; dark theme is a designed secondary theme.

## 2. Audience and core user journeys

| Segment | Context | Device mix | Expertise |
|---|---|---|---|
| Students | Often close to a deadline, possibly stressed | Phone and laptop (assume mixed, often mobile) | Everyday web users |
| Teachers | Reviewing many submissions in sessions | Laptop/desktop | Comfortable with forms and tables |
| Administrators | Occasional setup and audit | Desktop | Technical-comfortable |

**Journey J1: Student submits (critical path)**
1. Sign in → 2. Dashboard (next due) → 3. Assignment detail → 4. Choose or drop file → 5. Client validation → 6. Confirm upload → 7. Progress → 8. **Receipt (signature moment)** → 9. Status shows "Submitted".

**Journey J2: Teacher grades (critical path)**
1. Teacher dashboard → 2. Assignment → 3. Submissions table → 4. Review panel (download, marks, feedback) → 5. Save draft → 6. Next submission → 7. Publish grades.

**Journey J3: Student views result.** Dashboard badge "Grade published" → Results screen → marks + feedback.

**Journey J4: Admin setup.** Users → Courses → Enrollments → Audit.

**Accessibility/localisation.** WCAG 2.2 AA; English UI with text expansion headroom of 30%; dates shown with timezone; no text in images.

## 3. Research findings and selected references

No external reference sites were visited or fetched in this session. The table lists candidates to inspect before implementation. Treat every API or licence statement as unverified.

| Source | Status | Pattern to learn | Decision | Where used | Licence/cost |
|---|---|---|---|---|---|
| Motion (motion.dev, React API) | `[UNVERIFIED]` | Mount/unmount, layout transitions, `useReducedMotion` | Adopt (verify docs) | Toasts, dialogs, receipt, route fade | Check at install |
| Radix UI / shadcn/ui pattern | `[UNVERIFIED]` | Accessible dialog, tabs, select, toast primitives | Adopt (verify) | Component layer | Check at install |
| Tailwind CSS | `[UNVERIFIED]` | Token-driven utility styling | Adopt (verify version) | Styling | Check at install |
| Motion Primitives, 21st.dev, Skiper UI | `[UNVERIFIED]` | Prebuilt animated components | Learn only; not adopted (avoid dependency bloat and a marketing-site look in a utility app) | None | n/a |
| GSAP + ScrollTrigger | `[UNVERIFIED]` | Scroll-pinned timelines | **Reject** for MVP: no scroll storytelling in an operational app; avoids a second animation engine | None | n/a |
| Three.js / WebGL | n/a | 3D/shaders | **Reject**: fails the purpose test for this product | None | n/a |

`[UNREACHABLE]` sources: none attempted. **Fallback:** official docs of each chosen library, to be opened during Phase 1.

**Rejected patterns and why:** glassmorphism cards (hurts legibility, performance), neon "cloud tech" gradients (generic, not tied to the product's truth), confetti on submit (undermines seriousness; replaced by the receipt seal), auto-playing hero animation (no hero exists).

## 4. Overall creative direction

**One idea.** *A calm academic ledger with the precision of an instrument: every deadline, file, and grade is stamped, timed, and verifiable.*

**Archetypes (max two).** Operational/dense (tables, status, keyboard-first) + Editorial/typographic (a serif for page titles gives a considered, academic voice).

**Visual personality.** Calm · Precise · Trustworthy · Quick.

**It is not:** playful or gamified, glassy, neon, illustration-heavy, or "generic SaaS gradient".

**Mood references (described, not copied).** A well-set exam paper; the date-stamped receipt from a registry office; a clean logbook.

**Signature moment (one).** **The Receipt Seal:** on successful submission, a receipt card slides in, a check mark draws itself inside a ring, and the timestamp and file details set in monospace type. It proves the work was received.

**Restraint rule (one).** Outside the Receipt Seal, no animation exceeds 350 ms, nothing loops except skeleton loading, and no decorative motion appears on dashboards or tables.

## 5. Design principles and anti-patterns

| # | Principle | Testable implication |
|---|---|---|
| P1 | **Deadlines are never ambiguous** | Every deadline shows absolute date, time, timezone, and relative time ("in 2 days") |
| P2 | **State is explicit** | Every item shows a text+icon status badge; colour never carries meaning alone |
| P3 | **Proof, not promises** | After submit, a receipt with ID and timestamp is always shown and re-openable |
| P4 | **Privacy is visible** | Draft grades show "Draft, not visible to student" on the teacher side; students see no placeholders for unpublished grades |
| P5 | **Speed of review** | Grading screen needs no navigation to move to the next submission |
| P6 | **Motion confirms, never decorates** | Each animation in §12 states its purpose (orient/confirm/connect/express) |

**Anti-patterns for this project**
| Avoid | Use instead |
|---|---|
| Generic purple/cyan gradient hero | Flat navy/white surfaces with one accent |
| Fake progress bars | Real upload progress from the browser's upload events |
| Success toasts only for submission | Persistent receipt card |
| Red/green only badges | Badge with icon + label + colour |
| Spinners for long lists | Skeleton rows matching table layout |
| Hover-only actions | Visible actions; hover adds emphasis only |
| Centre-aligned long text | Left-aligned text, 55–75 ch measure |

## 6. Colour tokens and semantic usage

Contrast ratios below were **computed** (WCAG relative luminance) during this session.

### Light theme (default)
| Token | Role | HEX | Usage | Contrast pair → ratio |
|---|---|---|---|---|
| `--color-bg` | Page background | `#F6F8FB` | App canvas | text-primary on bg → **15.53** |
| `--color-surface` | Cards, tables, inputs | `#FFFFFF` | Raised content | text-primary on surface → **16.52** |
| `--color-border` | Decorative dividers | `#D5DDE8` | Hairlines (not for input boundaries) | decorative only |
| `--color-border-strong` | Input/component boundaries | `#76859B` | Inputs, checkboxes, dropzone | on surface → **3.75**, on bg → **3.53** (≥3 ✔) |
| `--color-text-primary` | Main text | `#0B1F3A` | Headings, body | see above |
| `--color-text-secondary` | Supporting text | `#3E4C63` | Descriptions | on bg → **8.16** |
| `--color-text-muted` | Meta text, captions | `#566379` | Timestamps, helper text | on surface → **6.08**, on bg → **5.71** |
| `--color-accent` | Primary action, links, focus | `#1F5FBF` | Buttons, links | on surface → **6.09**; white on accent → **6.09** |
| `--color-on-accent` | Text on accent fill | `#FFFFFF` | Primary button label | ratio 6.09 |
| `--color-signal` | Brand highlight (fills only) | `#22B8E6` | Progress fill, seal ring, active indicators | navy text on signal → **7.13**; **never** use as text on white (2.32) |
| `--color-success` | Success text/icon | `#1B7F55` | Graded, on-time | on surface → **4.98** |
| `--color-success-tint` | Success badge bg | `#E3F4EA` | Badge background with text `#0F5A3A` | **7.23** |
| `--color-danger` | Errors, late | `#B42318` | Error text | on surface → **6.57**; on `#FDECEA` → **5.75** |
| `--color-danger-tint` | Error bg | `#FDECEA` | Alerts, late badge | see above |
| `--color-warning-text` | Warning text | `#8A5300` | Due soon | on `#FFF4DC` → **5.79** |
| `--color-warning-tint` | Warning bg | `#FFF4DC` | Due-soon badge | see above |

### Dark theme (designed, not inverted)
| Token | HEX | Contrast pair → ratio |
|---|---|---|
| `--color-bg` | `#0A1A30` | text-primary on bg → **14.96** |
| `--color-surface` | `#11294A` | text-primary on surface → **12.5** |
| `--color-border` | `#24406A` | decorative only |
| `--color-border-strong` | `#6C84A8` | on surface → **3.82**, on bg → **4.57** |
| `--color-text-primary` | `#E8EEF7` | see above |
| `--color-text-secondary` | `#A9B8CE` | on bg → **8.67**, on surface → **7.25** |
| `--color-text-muted` | `#6C84A8` | on bg → **4.57**. **On surface (3.82) use text-secondary instead** |
| `--color-accent` | `#4DB8F0` | on bg → **7.84**, on surface → **6.55** |
| `--color-on-accent` | `#0A1A30` | on accent → **7.84** |
| `--color-success` | `#5FD39A` | on surface → **7.83** |
| `--color-danger` | `#FF8A80` | on surface → **6.39** |
| `--color-warning-text` | `#F5B544` | on surface → **8.04** |

**State colours.** Hover: accent darkened ~8% (light) / lightened ~8% (dark), verify ratio after choosing exact values. Active: ~14% shift. Focus: 2 px ring in `--color-accent` + 2 px offset (ring vs bg ≥ 3:1 ✔). Disabled: text `#76859B`, reduced contrast allowed (WCAG exempts disabled controls) with `aria-disabled`. Selected row: `--color-accent` at 8% alpha over surface plus a 3 px left bar in accent.

**Gradients/overlays.** No gradients. Overlay scrim: `rgba(11,31,58,0.5)` light, `rgba(0,0,0,0.6)` dark. **Dark-mode policy:** follows `prefers-color-scheme` by default, user override stored in `localStorage` (allowed in the real app, not in claude.ai artifacts).

## 7. Typography system

| Item | Decision |
|---|---|
| Families | **IBM Plex Sans** (UI/body), **IBM Plex Serif** (page titles only), **IBM Plex Mono** (deadlines, IDs, marks, receipts). `[UNVERIFIED]` availability/licence: confirm on Google Fonts/Fontsource before install |
| Delivery | Self-host WOFF2 via Fontsource packages; subset Latin; `font-display: swap`; preload Sans 400/600 |
| Fallbacks | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; serif fallback `Georgia, serif`; mono `ui-monospace, "SFMono-Regular", Menlo, monospace` |
| Weights loaded | Sans 400, 600 · Serif 600 · Mono 500 |
| Scale ratio | 1.25 (application UI) |

| Role | Family | Mobile (<768) | Desktop (≥1024) | Line height | Tracking | Use |
|---|---|---|---|---|---|---|
| Display | Serif 600 | 1.75rem / 28px | 2.25rem / 36px | 1.15 | -0.01em | Sign-in title only |
| Headline | Serif 600 | 1.5rem / 24px | 1.9375rem / 31px | 1.2 | -0.005em | Page titles |
| Title | Sans 600 | 1.125rem / 18px | 1.25rem / 20px | 1.3 | 0 | Card/section titles |
| Body | Sans 400 | 1rem / 16px | 1rem / 16px | 1.55 | 0 | Default text |
| Body-sm | Sans 400 | 0.875rem / 14px | 0.875rem / 14px | 1.5 | 0 | Table cells, helper text |
| Label | Sans 600 | 0.8125rem / 13px | 0.8125rem / 13px | 1.3 | 0.01em | Field labels, badges (sentence case) |
| Caption | Sans 400 | 0.75rem / 12px | 0.75rem / 12px | 1.4 | 0.01em | Timestamps (muted) |
| Data | Mono 500 | 0.875rem / 14px | 0.875rem / 14px | 1.4 | 0 | Deadlines, IDs, marks (`font-variant-numeric: tabular-nums`) |

**Rules.** Headlines use `text-wrap: balance`; paragraphs `text-wrap: pretty` (progressive enhancement). Measure 55–75 ch for descriptions and feedback. Body never below 16 px on mobile. Use real typographic quotes/dashes in copy. Left-align all text blocks.

## 8. Spacing, grid, sizing and layout rules

| Item | Decision |
|---|---|
| Base unit | 4 px |
| Spacing scale | `space-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-7` 32 · `-8` 40 · `-9` 48 · `-10` 64 · `-11` 80 · `-12` 96 |
| Containers | Reading 68 ch (~720 px) · Content max 1200 px · Tables may use full content width |
| Grid | Mobile 4 columns, 16 px margin/gutter · Tablet 8 columns, 24/24 · Desktop 12 columns, 32 px margin, 24 px gutter |
| Section padding | Mobile 24 px · Tablet 32 px · Desktop 40 px (app UI: vertical rhythm of 24–32 px between blocks) |
| Radii | `radius-sm` 4 (inputs, badges) · `radius-md` 8 (cards, buttons) · `radius-full` (avatars, pills) |
| Depth | Hairline borders on cards; one soft shadow `0 8px 24px rgba(11,31,58,0.12)` **only** for dialogs/menus |
| Z-index | base 0 · sticky 10 · dropdown 20 · overlay 30 · modal 40 · toast 50 |
| Touch targets | Min 44×44 px for primary controls (WCAG 2.2 AA minimum 24×24) |
| Aspect ratios | Avatars 1:1; no hero imagery |
| Alignment | Align to the grid; labels above fields; actions bottom-right on desktop, full-width stacked on mobile |

## 9. Component inventory and specifications

| Component | Variants | States | Source | Pages |
|---|---|---|---|---|
| AppShell (topbar + sidebar) | student, teacher, admin | collapsed/expanded | Custom + primitives | All |
| Button | primary, secondary, ghost, danger | default, hover, focus-visible, active, disabled, loading | Custom | All |
| TextField / Textarea / Select | default, error | default, focus, error, disabled | Primitives | Forms |
| DeadlineField | date+time+timezone | as TextField | Custom | Teacher assignment form |
| **FileDropzone** | idle, drag-over, selected, error | default, drag-over, focus, error, disabled | Custom | Assignment detail |
| UploadProgress | determinate | uploading, success, failed | Custom | Assignment detail |
| StatusBadge | not submitted, submitted, late, graded, published, draft, closed | static | Custom | Lists, detail |
| DeadlineLabel | upcoming, due soon (<24 h), overdue | static | Custom | Lists, detail |
| DataTable | sortable, selectable | row hover, selected, loading, empty | Custom/library | Teacher, admin |
| Card | default, interactive | default, hover, focus | Custom | Dashboards |
| ReceiptCard | on-time, late | enter, static | Custom | After submit, history |
| GradeCard | published | reveal | Custom | Results |
| FeedbackEditor | plain textarea with counter | default, focus, saving, saved | Custom | Grading |
| Dialog | confirm, destructive | open/close | Primitive | Publish, delete |
| Toast | success, error, info | enter/exit | Primitive | Global |
| Alert/Banner | info, warning, error | static | Custom | Global |
| EmptyState | per list | static | Custom | Lists |
| Skeleton | row, card | loading | Custom | Lists |

**Key component specs**

**FileDropzone.** Anatomy: dashed border container (`border-strong`, 2 px, radius-md), icon (24 px), instruction text ("Drop your file here or choose a file"), constraints line from assignment rules ("PDF, DOCX, TXT, PNG, JPG, ZIP · up to 10 MB"), "Choose file" button. Min height 160 px. Keyboard: container is not a tab stop; the "Choose file" button is. Drag-over: border solid accent, background accent 8% alpha (ANIM-UPLOAD-1). Error: danger border + inline message with `role="alert"`. Content rules: always show allowed types and max size before selection.

**StatusBadge.** Height 24 px, radius-full, Label type, 16 px icon + text. Mapping: Not submitted (neutral border, circle-dashed icon), Submitted (accent tint, check), Late (danger tint, clock), Graded (neutral, pencil; teacher side), Published (success tint, check-circle), Draft (neutral, eye-off; teacher side "Draft, not visible to student").

**ReceiptCard.** Width ≤ 480 px, surface, 1 px border, radius-md, padding 24 px. Top: ring+check icon (48 px, signal ring, accent check) and title "Submission received". Rows (Data type, label-left/value-right): Submission ID (short), File name, Size, Version, Submitted at (local time + timezone), Status (on time/late). Footer: "Download receipt" (optional, Should), "Back to assignment". `aria-live="polite"` announcement on appearance.

**DataTable.** Row height 48 px (compact 40 px option), header sticky, sort buttons with `aria-sort`, selected row style per §6, horizontal scroll container on mobile with first column sticky, caption/`aria-label` required.

**GradeCard.** Marks in Data/mono 2rem, "of {max}" muted, feedback below as plain text in reading width, published timestamp in caption.

## 10. Page-by-page layouts and section order

**P1 Sign in.** Goal: authenticate with minimal friction. Order: (1) Brand mark + Display title "Sign in to CloudClass" · (2) form (email, password, "Forgot password?") · (3) inline error region. Layout: centred single column, width 400 px on a `--color-bg` canvas; desktop adds a left panel (cols 1–5, navy `#0B1F3A`, with a restrained line-drawn receipt motif in `--color-signal`) and form in cols 7–11. Motion: ANIM-NAV-1 only. Mobile: form only.

**P2 Student dashboard.** Goal: show what to do next. Order: (1) Headline "Your assignments" · (2) "Next due" card (largest, spans 8 cols desktop) with title, course, DeadlineLabel, primary "Open" button · (3) Upcoming list (cards or rows) · (4) "Recently graded" list (published only) · (5) Empty states. Motion: ANIM-LIST-1 on first load.

**P3 Assignment detail + submit (student).** Order: (1) Breadcrumb · (2) Headline + course + DeadlineLabel + StatusBadge · (3) Description (reading width) · (4) Rules card (types, size, late policy in plain words) · (5) Submission panel: FileDropzone → selected-file row → "Submit" button → UploadProgress → ReceiptCard · (6) Version history (table) · (7) Result card if published.

```
Desktop (12 col)
[ breadcrumb ........................................ ]
[ Headline (cols 1-8)            ][ Status + Deadline (9-12) ]
[ Description (1-7)              ][ Rules card (8-12)        ]
[ Submission panel (1-8)         ][ Version history (9-12)   ]
Mobile: single column in the same order.
```

**P4 Student results.** List of published results; GradeCard with ANIM-GRADE-1 on first open.

**P5 Teacher dashboard.** Order: course selector · assignments table (title, deadline, submitted/late/graded counts, status) · "Create assignment" primary button. Create/edit form on its own page (single column, reading width, DeadlineField, rules fields, Save draft / Publish).

**P6 Submissions review and grading.** Two-pane layout on desktop.

```
[ Submissions table (cols 1-5, sticky header)      ][ Review panel (cols 6-12) ]
 student · status · late · marks · published?        file card + Download
                                                      Marks field (max shown)
                                                      Feedback editor
                                                      [Save draft] [Save and next]
Bottom bar: [Publish grades (n ready)]
Mobile: table → full-screen review view with Previous/Next.
```
Shortcuts: `J`/`K` next/previous submission, `Ctrl/Cmd+Enter` save and next (documented via visible hint, never the only way).

**P7 Admin.** Tabs: Users · Courses & enrollments · Audit log (read-only table with filters for actor, action, date). Destructive actions use Dialog confirm.

## 11. Responsive behaviour

| Breakpoint | Min width | Columns | Navigation | Type scale | Imagery | Motion |
|---|---|---|---|---|---|---|
| base | 0 (design from 360) | 4 | Bottom/top bar with menu dialog | Mobile column of §7 | none | Standard; no stagger |
| sm | 640 | 4 | Top bar + menu | Same | none | Standard |
| md | 768 | 8 | Collapsible sidebar (icon rail) | Desktop headline from 768 | none | Standard |
| lg | 1024 | 12 | Persistent sidebar (240 px) | Desktop scale | login side panel appears | Stagger enabled |
| xl | 1280 | 12 (max 1200 content) | Persistent sidebar | Same | same | Same |

**Touch vs pointer.** Hover effects wrapped in `@media (hover: hover)`. Targets ≥ 44 px on touch. File selection uses the native picker on touch (drag-and-drop is an enhancement). **Orientation:** layout reflows on width only; the review panel becomes full-screen under 1024.

## 12. Motion design system and animation specifications

### 12.1 Principles
Motion must **orient, confirm, connect, express, or guide attention**; one signature moment (Receipt Seal); everything else quiet. Animate only `transform` and `opacity` (plus SVG stroke offset). Exits ≈ 65% of entrance duration.

### 12.2 Motion tokens
| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 100 ms | Press feedback |
| `--dur-fast` | 160 ms | Hover, focus, drag-over |
| `--dur-base` | 240 ms | Dialogs, toasts, route fade, cards |
| `--dur-slow` | 480 ms | Receipt and grade reveal |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Layout shifts |
| `--ease-in` | `cubic-bezier(0.64, 0, 0.78, 0)` | Exits |
| `--stagger-base` | 60 ms (max 6 items, cap 360 ms) | Dashboard cards |
| `--distance-sm` / `--distance-md` | 8 px / 16 px | Reveal offsets |
| `--scale-press` | 0.98 | Button press |

Expose as CSS variables and a shared `motion.config.ts` so CSS and Motion read the same values. `dur-cinematic` is **not used**.

### 12.3 Animation register
| ID | Element | Trigger | Start → End | Timing | Purpose | Mobile | Reduced motion | Tool |
|---|---|---|---|---|---|---|---|---|
| ANIM-NAV-1 | Page content | Route change | opacity 0→1, y 8→0 px | 240 ms ease-out | Orient | Same | Remove (instant) | Motion or CSS |
| ANIM-UI-1 | Button | Press | scale 1→0.98 | 100 ms ease-out | Confirm | Same | Remove; colour change only | CSS |
| ANIM-UI-2 | Buttons, links, rows | Hover/focus | colour/border change | 160 ms ease-out | Confirm | Hover disabled on touch | Keep (colour only) | CSS |
| ANIM-LIST-1 | Dashboard cards | First load | opacity 0→1, y 8→0 | 240 ms, stagger 60 ms, max 6 | Connect (groups items) | No stagger (all at once, 160 ms) | Remove | Motion |
| ANIM-UPLOAD-1 | Dropzone | Drag-over | border dashed→solid, bg tint | 160 ms | Guide attention | Not applicable (no drag on touch) | Keep (colour only) | CSS |
| ANIM-UPLOAD-2 | Progress bar | Upload events | width = real % | 100 ms linear | Confirm (real progress) | Same | Keep (informational) | CSS |
| **ANIM-SUB-1** | **Receipt Seal** | Finalize success | See §12.4 | 480 ms + sequence | **Express + Confirm** | Same, shorter distances | Receipt appears instantly; check icon static; still announced | Motion + SVG stroke |
| ANIM-GRADE-1 | GradeCard | First open of a published grade | opacity 0→1, scale 0.98→1 | 480 ms ease-out | Confirm/Express | Same | Remove | Motion |
| ANIM-TOAST-1 | Toast | Show/hide | y 16→0, opacity | 240 ms in, 160 ms out | Orient | Same | Opacity only | Motion |
| ANIM-DIALOG-1 | Dialog + scrim | Open/close | scale 0.98→1, opacity; scrim fade | 240/160 ms | Orient | Same | Opacity only | Motion/Radix |
| ANIM-SKEL-1 | Skeleton | While loading | opacity 1↔0.6 loop | 1.2 s, paused offscreen | Confirm loading | Same | Static | CSS |

### 12.4 Timeline: ANIM-SUB-1 Receipt Seal
| t (ms) | Element | From → To | Duration | Easing |
|---|---|---|---|---|
| 0 | Dropzone + progress block | height/opacity 1→0 (collapse) | 240 | ease-in-out |
| 120 | ReceiptCard | opacity 0→1, y 16→0 | 480 | ease-out |
| 320 | Check ring (SVG circle) | stroke-dashoffset full→0 | 300 | ease-out |
| 440 | Check mark (SVG path) | stroke-dashoffset full→0 | 240 | ease-out |
| 520 | Receipt rows (6) | opacity 0→1, y 8→0 | 240 each, stagger 60 | ease-out |
Total ≈ 1.1 s. Plays once per submission. `aria-live="polite"` announces "Submission received" at t=120. Focus moves to the receipt heading after the sequence, or immediately under reduced motion. **Acceptance:** no layout shift (reserve height); skipping is possible by navigating away; works at 60 fps on a mid-range phone (verify).

### 12.5 Scroll-linked specs
Not applicable: no scroll-linked or pinned animation in this product. Sticky table headers and the review panel are position-based, not animated.

### 12.6 Libraries
CSS transitions for states; **Motion (`motion/react`)** for mount/unmount, layout, and sequences; **no GSAP** (no scroll timelines; avoids two engines on one element). Verify current docs and installed version before coding `[UNVERIFIED]`. Never run two engines against the same element/property.

## 13. Interaction states and microinteractions

| Component | Default | Hover | Focus-visible | Active | Disabled | Loading | Error | Success |
|---|---|---|---|---|---|---|---|---|
| Primary button | accent fill | accent −8% | 2 px ring + 2 px offset | scale 0.98, accent −14% | `#76859B` text, tint bg, `aria-disabled` | spinner replaces icon, label stays, width fixed | n/a | brief check (no motion under reduce) |
| Secondary button | border-strong outline | bg tint | ring | tint darker | as above | as above | n/a | n/a |
| TextField | border-strong | border text-secondary | ring + border accent | n/a | muted bg | n/a | danger border + message with icon and `aria-describedby` | n/a |
| FileDropzone | dashed | tint | ring on "Choose file" | n/a | muted | upload bar | danger border + `role="alert"` message | selected-file row |
| DataTable row | none | bg tint (pointer only) | row ring | selected style | n/a | skeleton rows | inline row error | n/a |
| StatusBadge | static | none | none | none | none | none | none | none |
| Toast | n/a | pause timer on hover/focus | ring on close | n/a | n/a | n/a | danger variant persists until dismissed | auto-dismiss 5 s (pausable) |

**Keyboard.** Tab order follows visual order; Dialog traps focus and restores it on close; Esc closes dialogs/menus; table sort buttons are real buttons; `J/K` and `Ctrl/Cmd+Enter` as enhancements in grading. **Touch equivalents.** Hover content must also be reachable via tap/focus.

**Microcopy rules.** Errors say what happened and what to do ("File is 14 MB. The limit is 10 MB. Choose a smaller file."). Never "Oops". Deadline copy example: "Due Fri 14 Nov, 23:59 IST · in 2 days".

## 14. Accessibility and reduced-motion requirements

- **Target:** WCAG 2.2 AA.
- **Contrast:** use only the verified pairs in §6; re-verify any new colour before use.
- **Focus indicator:** 2 px solid `--color-accent`, 2 px offset, on all interactive elements; never remove outlines without replacement.
- **Structure:** landmarks (`header`, `nav`, `main`), one `h1` per page, logical heading order, skip link "Skip to main content" as first tab stop.
- **Forms:** visible labels, programmatic association, errors linked with `aria-describedby`, error summary for multi-field forms.
- **Status messages:** `role="status"`/`aria-live="polite"` for upload progress milestones and receipt; `role="alert"` for errors.
- **Tables:** `<table>` semantics, `scope`, `aria-sort`, accessible names.
- **Color independence:** badges and errors use icon + text.
- **Time:** deadlines use `<time datetime>`; show timezone.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` plus Motion's `useReducedMotion`; each animation follows the "Reduced motion" column in §12.3. Informational motion (real progress) remains.
- **Motion safety:** nothing flashes; no auto-playing motion over 5 s (skeleton loop ends when content loads).
- **Zoom/reflow:** usable at 200% zoom and 320 px width without horizontal scroll (except tables inside scroll containers).
- **Screen readers:** receipt and grade changes announced; icons decorative with `aria-hidden` unless they carry meaning.

## 15. Performance and implementation constraints

| Budget | Target (proposed; measure, do not claim) |
|---|---|
| LCP | ≤ 2.5 s on a mid-range phone, 4G profile |
| CLS | ≤ 0.1 (reserve space for skeletons, receipt, fonts with metric-adjusted fallbacks) |
| INP | ≤ 200 ms |
| Initial JS | ≤ 200 KB gzip (route-level code splitting; teacher/admin lazy loaded) |
| CSS | ≤ 30 KB gzip |
| Fonts | ≤ 4 WOFF2 files (Sans 400/600, Serif 600, Mono 500), subset |
| Animation | Only `transform`/`opacity`/SVG stroke; no layout-thrashing properties; 60 fps target |
| Images | No raster hero images; SVG icons inline or sprite |
| WebGL | None |

Loading strategy: preload primary fonts; lazy-load routes; skeletons for lists; presigned uploads direct to S3 (no proxy through the app). **Browser support:** latest 2 versions of Chrome, Edge, Firefox, Safari (iOS and desktop). **Device targets:** 360×640 minimum phone to 1920×1080 desktop.

## 16. Recommended libraries and verified component references

All entries `[UNVERIFIED]`: confirm versions, APIs, and licences from official docs/package registries before installing.

| Library | Purpose | Version | Install | Docs | Status | Licence | Alternative |
|---|---|---|---|---|---|---|---|
| React + TypeScript | App | project-chosen | per Vite/CRA | react.dev | `[UNVERIFIED]` | MIT (verify) | none |
| Vite | Build | verify | `npm create vite` | vite.dev | `[UNVERIFIED]` | MIT (verify) | CRA (deprecated) |
| Tailwind CSS | Styling/tokens | verify | npm | tailwindcss.com | `[UNVERIFIED]` | MIT (verify) | CSS Modules |
| Radix UI / shadcn/ui pattern | Accessible primitives | verify | npm / CLI | radix-ui.com, ui.shadcn.com | `[UNVERIFIED]` | MIT (verify) | Headless UI |
| Motion (`motion/react`) | Mount/unmount, sequences | verify | npm | motion.dev | `[UNVERIFIED]` | MIT (verify) | CSS-only |
| lucide-react | Icons (one set, 20 px, 1.5 stroke) | verify | npm | lucide.dev | `[UNVERIFIED]` | ISC (verify) | Phosphor |
| React Router | Routing | verify | npm | reactrouter.com | `[UNVERIFIED]` | MIT (verify) | TanStack Router |
| TanStack Query | Data fetching/cache | verify | npm | tanstack.com/query | `[UNVERIFIED]` | MIT (verify) | SWR |
| Cognito client (AWS Amplify Auth or `amazon-cognito-identity-js`) | Sign-in | verify | npm | AWS docs | `[UNVERIFIED]` | verify | Hosted UI |
| Fontsource IBM Plex packages | Self-hosted fonts | verify | npm | fontsource.org | `[UNVERIFIED]` | OFL (verify) | system fonts |
| Vitest + Testing Library + axe | Tests/a11y | verify | npm | official docs | `[UNVERIFIED]` | verify | Jest |

## 17. File-level implementation guidance

**Not applicable: no repository exists yet and none was inspected.** Detected framework/versions: unknown. Proposed structure (adapt to the real repo when it exists):

```
frontend/src/
  styles/tokens.css          # §6–§8, §12.2 CSS variables (light + dark)
  lib/motion.config.ts       # §12.2 tokens for Motion
  components/ui/             # Button, TextField, StatusBadge, DataTable, Dialog, Toast...
  components/domain/         # FileDropzone, UploadProgress, ReceiptCard, GradeCard, DeadlineLabel
  pages/                     # SignIn, StudentDashboard, AssignmentDetail, Results,
                             # TeacherDashboard, AssignmentForm, Review, Admin
  app/routes.tsx, app/AppShell.tsx
```
**Order of implementation:** tokens → primitives/Button/TextField → AppShell → SignIn → StudentDashboard → AssignmentDetail (Dropzone, Progress, Receipt) → Teacher screens → Admin → polish motion → accessibility pass. **Suggested PR slices:** tokens+shell; auth screens; student flow; teacher flow; admin; motion/accessibility polish. Do not change backend contracts from the UI side without updating `Architecture.md` §7.

## 18. Acceptance criteria and visual quality checklist

| Area | Criterion (testable) |
|---|---|
| Tokens | No hard-coded colours/spacings outside `tokens.css` |
| Contrast | All text/UI pairs meet §6 ratios (verify with axe/Lighthouse and manual checks) |
| P2 | Next-due card with deadline visible above the fold at 1280×720 and 390×844 |
| P3 | Dropzone shows allowed types and max size before selection; invalid file shows the specified error without a network call; progress reflects real upload events |
| ANIM-SUB-1 | Sequence matches §12.4; no layout shift; announced by screen reader; instant under reduced motion |
| ANIM-* | Each register ID has a working reduced-motion alternative |
| P6 | Teacher can grade five submissions using keyboard only |
| Privacy | Students never see draft grades or placeholders for them (verify with network inspector) |
| Responsive | No horizontal page scroll at 320, 360, 768, 1024, 1280 |
| A11y | Axe: 0 critical/serious on all pages; full keyboard pass; visible focus everywhere |
| Perf | Lighthouse (mobile) LCP/CLS/INP within §15 budgets, or deviations logged |

**Viewports/devices to verify:** 360×640, 390×844, 768×1024, 1280×720, 1920×1080; Chrome, Firefox, Safari (iOS). **Tools:** Lighthouse, axe DevTools, OS reduced-motion setting, keyboard-only run, screen reader spot check.
**Definition of done (UI):** acceptance table passes with recorded evidence in `memory.md`.

## Appendix: Assumptions, open questions, risks, change log

**Assumptions:** A-D1 to A-D4 (§1); light theme primary; English only; one signature moment.
**Open questions (≤3):** (1) Does the institution have brand colours/logo to adopt instead of navy/accent? (2) Should students see a downloadable PDF receipt in MVP? (3) Is dark mode required for the demo, or can it be deferred?
**Risks:** font/library details unverified; Receipt Seal timing needs on-device testing; dense teacher tables on small screens.

**Reference status**
| Source | Label |
|---|---|
| design-intelligence skill guides (template, system, motion) | `[INSPECTED]` (read this session) |
| Motion, Radix/shadcn, Tailwind, Fontsource, IBM Plex, other libraries | `[UNVERIFIED]` (not visited) |
| Contrast ratios in §6 | Computed this session |

**Change log**
| Date | Version | Change |
|---|---|---|
| 2026-10-27 | 0.1 | Initial specification (spec-only; no code, no builds, no visual checks) |
