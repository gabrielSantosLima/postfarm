# Postfarm — Design System

Status: M1 in review. This document and the visual previews are the
design-system deliverables; no application code or mock has been implemented.

## 0. Proposal status

Direction selected: **A — Quiet Studio**. Proposals B and C are retained as
exploration artifacts, not as active directions.

| Proposal | Name | Preview | Status |
| --- | --- | --- | --- |
| A | Quiet Studio | [`design-system-preview.html`](./design-system-preview.html) | **Selected** |
| B | Atlas | [`design-system-atlas.html`](./design-system-atlas.html) | Alternative, not selected |
| C | Paper Cut | [`design-system-paper-cut.html`](./design-system-paper-cut.html) | Alternative, not selected |

The detailed specification below describes Proposal A. The six deck themes and
the product constraints are shared across all proposals.

Visual reference: [`design-system-preview.html`](./design-system-preview.html)

## 1. Design principles

1. **Theme first.** The deck theme controls color, type and chart palettes. The
   app chrome stays neutral so slide content carries the expression.
2. **One idea per slide.** Layout presets encourage short headlines, one proof
   point and a clear next step.
3. **Quiet chrome, loud content.** The editor borrows the familiar three-pane
   model of Slides, Canva and PowerPoint, but removes decoration, secondary
   panels and competing actions.
4. **Familiar over clever.** Users should recognize the slide rail, canvas,
   inspector and export flow without a tutorial.
5. **Accessible by default.** Contrast, focus states, labels and alt text are
   part of the theme contract, not a later pass.
6. **Local-first.** A deck and its uploaded images live in the browser. Export
   must work without an application backend.

## 2. Brand foundations

The approved V3 Carousel Arc mark is the product mark. It appears in the app
header and may appear as a small slide mark; it is never stretched, recolored
outside a theme or placed on a low-contrast background.

| Token | Hex | Role |
| --- | --- | --- |
| Ink | `#101418` | Primary text, dark surfaces |
| Field | `#146B5A` | Primary actions, light-theme accent |
| Ripe | `#E0A64B` | Secondary accent, highlight |
| Mist | `#D9E4DF` | Support surface, borders |
| Paper | `#F7F5F0` | Warm light background |
| Night | `#0B0F0E` | Dark background |

The mark itself uses Field for the front card, Ripe for the right card, Mist for
the left card and a Ripe dot. The dark variant uses `#5FD3B4` and `#F0BE72` for
contrast against Night.

## 3. App UI tokens

The UI uses semantic names, never raw hex values inside components.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--ui-bg` | `#F3F2EE` | `#0B0F0E` | Workspace background |
| `--ui-surface` | `#FFFFFF` | `#121816` | Panels, bars, cards |
| `--ui-surface-2` | `#FAFAF7` | `#17201D` | Nested surfaces |
| `--ui-surface-3` | `#F0EFEA` | `#1E2A26` | Hover, muted fills |
| `--ui-text` | `#101418` | `#F2EFE8` | Primary text |
| `--ui-muted` | `#5E665F` | `#9AA29C` | Secondary text |
| `--ui-subtle` | `#7A827B` | `#6E7872` | Placeholder, tertiary |
| `--ui-border` | `#DDE2DD` | `#2A332F` | Dividers, inputs |
| `--ui-border-strong` | `#C6CEC7` | `#3A4640` | Hover borders |
| `--ui-accent` | `#146B5A` | `#5FD3B4` | Primary action |
| `--ui-accent-hover` | `#0F5648` | `#7BE0C6` | Primary hover |
| `--ui-accent-soft` | `#E2EEE9` | `#1E3A33` | Selected state |
| `--ui-on-accent` | `#FFFFFF` | `#0B0F0E` | Text on accent |
| `--ui-danger` | `#B42318` | `#FF9C8F` | Destructive |
| `--ui-warning` | `#B45309` | `#F0BE72` | Warning |
| `--ui-focus` | `#2F8F79` | `#5FD3B4` | Focus ring |

Rules:

- Use `--ui-accent` for one primary action per surface.
- Use `--ui-danger` only for destructive actions, never for decoration.
- Never place text on `--ui-accent` without checking `--ui-on-accent` contrast.
- Focus rings are always visible; never remove them with `outline: none` alone.

## 4. Typography

### 4.1 Families

| Role | Target family | Preview fallback | Notes |
| --- | --- | --- | --- |
| UI and body | Inter | system-ui | Self-host woff2 in production; OFL license in `mock/fonts/OFL.txt` |
| Editorial display | Fraunces | Georgia | Only the Editorial theme uses a serif display |
| Data labels | IBM Plex Mono | ui-monospace | Charts, slide numbers, measurements |

The preview uses a system fallback; the interactive mock self-hosts Inter from
`mock/fonts/InterVariable.woff2`. Production must self-host the selected files and
must not depend on a visitor’s installed fonts.

### 4.2 Scale

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| Display | 40 / 1.0 | 800 | Hero and large slide statements |
| H1 | 32 / 1.05 | 800 | Slide cover titles |
| H2 | 24 / 1.1 | 750 | Section titles |
| H3 | 20 / 1.2 | 700 | Inspector and card titles |
| Body | 16 / 1.5 | 400 | App copy |
| Small | 14 / 1.4 | 500 | Supporting copy |
| Caption | 12 / 1.3 | 700 | Labels and metadata |

Slide themes may override display and body families, but not the app UI scale.

## 5. Space, radius, elevation and motion

- Spacing rhythm: 4, 8, 12, 16, 24, 32, 48, 64 px.
- Radii: 4, 8, 12, 16, 24, pill.
- Shadows:
  - Level 1 for controls and small cards.
  - Level 2 for the canvas, dialogs and floating menus.
- Motion: 120–200 ms, ease-out. No bounce, no looping animation.
- Respect `prefers-reduced-motion` and remove transforms/transitions when set.

## 6. Component inventory

| Component | Required states / notes |
| --- | --- |
| Button | primary, secondary, ghost, danger, disabled, focus-visible, loading |
| Icon button | Material Design icon, 32–34 px target, tooltip, visible focus |
| Text input | default, hover, focus, error, disabled, placeholder |
| Select | default, open, focus, disabled |
| Textarea | resize vertical, error, character guidance |
| Tabs | selected, hover, focus, keyboard arrows |
| Switch | on, off, focus, disabled; `role="switch"` |
| Slider | focus, value label, keyboard arrows |
| Checkbox / radio | checked, unchecked, focus, disabled |
| Badge | neutral, accent, warning, danger |
| Toast | success, error, dismiss, polite live region |
| Dialog | title, body, cancel, confirm, focus trap, Escape |
| Empty state | icon, title, one action |
| Theme card | preview, name, description, swatches, selected state |
| Theme picker | trigger with swatches, listbox, previews, keyboard navigation |
| Slide thumbnail | 4:5 preview, number, label, current state |
| Image search | query, results, loading, empty, attribution |
| Chart card | title, subtitle, data, empty state, labels |
| Selection box | handles, size label, alignment guides |
| Inspector section | label, control group, reset action |

Components use the semantic tokens in section 3. No component hardcodes a theme
palette.

## 7. Editor shell

The shell is intentionally close to familiar presentation editors:

```text
┌──────────────────────────────────────────────────────────────┐
│ Back · Deck name · Saved · Undo/Redo · Preview · Export      │
├──────────────┬───────────────────────────────┬───────────────┤
│ Slide rail   │ Canvas stage                  │ Inspector     │
│ thumbnails   │ 4:5 or 1:1 slide              │ Design/Theme/ │
│ + add slide  │ zoom, guides, selection       │ Layers        │
├──────────────┴───────────────────────────────┴───────────────┤
│ Canvas size · Theme · Selection · Autosave                   │
└──────────────────────────────────────────────────────────────┘
```

Behavior:

- The left rail is the deck outline; reorder is drag-based.
- The canvas is the only expressive area; surrounding chrome is neutral.
- The inspector has three tabs: Design, Theme and Layers.
- The top bar has one primary action: Export.
- Preview and Export are always visible; destructive actions live in menus or
  dialogs.
- At narrow widths the rail and inspector collapse; editing remains
  desktop-first.
- Center guides appear within 8 px of the slide center while moving an element;
  the element snaps to center and the inspector exposes Center H / Center V
  actions.

The interactive mock uses the selected **Quiet Rail** direction: a white 224 px
rail with larger thumbnails and sentence-case labels, an active thumb with a soft
green fill and a 3 px inset accent bar, and a 324 px inspector with sentence-case
section labels.

### 7.1 Theme picker

The theme control is not a native `<select>`. It is an app-specific picker that
makes the deck theme feel like a visual choice rather than a form field.

**Trigger**

- Three overlapping swatches from the active theme.
- Theme name and a short descriptor.
- Chevron affordance.
- The selected theme is also reflected in the status bar and theme cards.

**Popover**

- Header: “Deck theme” and the number of themes.
- One row per theme: a miniature 4:5 slide, theme name, short description,
  palette dots and a checkmark.
- Footer: “Applies to every slide in this deck.”
- Fixed-position overlay so it is not clipped by the inspector scroll area.
- Repositions on scroll and resize.

**Behavior**

- Click, Enter, Space or ArrowDown opens the listbox.
- ArrowUp/ArrowDown move between options; Home/End jump to the ends.
- Enter or Space applies the focused theme and closes.
- Escape and Tab close; clicking outside closes.
- Selecting a theme updates every slide, the editor canvas, the live preview,
  the trigger and the theme cards.
- Keyboard focus is visible on options.

**Accessibility**

- Trigger: `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls`.
- Popover: `role="listbox"`, `aria-label="Deck theme"`.
- Options: `role="option"`, `aria-selected`, `tabindex="-1"`.
- Not a native select, so the keyboard model is part of the component contract.

**Proposal treatments**

- **A — Quiet Studio:** rounded trigger, soft shadow, airy rows.
- **B — Atlas:** compact square trigger, monospace metadata, thin rules.
- **C — Paper Cut:** thick border, offset shadow, serif theme names.

### 7.2 App scroll contract

Scroll is part of the editor layout, not an incidental browser behavior. The
desktop shell owns the viewport and each panel scrolls independently.

**Regions**

| Region | Scroll behavior |
| --- | --- |
| App shell | Fixed to `100dvh`; the page behind it does not scroll while the editor is open |
| Top bar | Sticky/fixed; never scrolls away |
| Slide rail | Vertical scroll; its header stays visible |
| Canvas stage | No page scroll; zoom is explicit, pan uses Space + drag when zoomed in |
| Inspector | Vertical scroll; its tab bar stays visible |
| Status bar | Fixed at the bottom of the shell |
| Library | Document scroll with a sticky top bar; deck grid scrolls naturally |
| Theme picker / menus | Fixed overlay with its own scroll; never clipped by the inspector |
| Dialogs | Lock background scroll and restore the previous position on close |

**Behavior rules**

- Use `overscroll-behavior: contain` on rail, inspector, menus and dialogs so
  scrolling inside one region does not chain to the page.
- Use `overscroll-behavior: none` on the canvas stage; wheel and trackpad
  gestures over the stage must not move the page.
- Never hijack wheel scrolling. Zoom uses pinch or Ctrl/Cmd + wheel only.
- Selecting or adding a slide scrolls the rail just enough to reveal it; it does
  not jump the page or the inspector.
- Focus movement scrolls the focused control into view. Do not hide focused
  content behind sticky bars.
- Smooth scrolling is allowed only for explicit navigation and only when
  `prefers-reduced-motion: no-preference`.
- Preserve the library scroll position when returning from the editor during the
  same session. The editor restores the selected slide and its rail position.
- On mobile, the document scrolls normally; the shell is not fixed. Avoid nested
  vertical scroll areas except the inspector sheet.

**Scrollbars**

- Thin, high-contrast, always reachable.
- Thumb: `--ui-border-strong`; track: transparent.
- At least 10 px of hit area on desktop; overlay scrollbars are acceptable only
  if the thumb remains visible on hover, focus and drag.
- Never hide a scrollbar when content is scrollable and the region has no other
  affordance.
- Contrast of the thumb against the track must meet 3:1.

**Canvas**

- The canvas fits the stage on open.
- Ctrl/Cmd + wheel and trackpad pinch zoom around the pointer.
- Space + drag or middle-drag pans when zoom is above fit.
- Zoom controls are always available; the current zoom is visible in the status
  bar.
- Resizing the window re-fits the canvas only when the user has not manually
  zoomed.

**Keyboard**

- `PageUp` / `PageDown`: scroll the focused region.
- `Home` / `End`: first/last item in a list or rail.
- `Escape`: close menus and dialogs, not scroll.
- Arrow keys: move selection inside lists; focus scrolls with selection.

## 8. Slide themes

Every theme is a complete token set. The same slide content must render with the
same hierarchy in all six.

| Theme | Background | Surface | Text | Accent | Accent alt | Type | Radius | Pattern |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Field Notes | `#F7F5F0` | `#FFFFFF` | `#101418` | `#146B5A` | `#E0A64B` | Inter | 12 | none |
| Ripe | `#F0C77E` | `#E0A64B` | `#101418` | `#146B5A` | `#7A4B12` | Inter | 4 | none |
| Mint Grid | `#D9E4DF` | `#F2F7F4` | `#101418` | `#146B5A` | `#E0A64B` | Inter | 8 | 18 px grid |
| Night Field | `#0B0F0E` | `#121816` | `#F2EFE8` | `#5FD3B4` | `#F0BE72` | Inter | 16 | none |
| Editorial | `#F7F5F0` | `#FFFFFF` | `#101418` | `#101418` | `#146B5A` | Fraunces + Inter | 0 | none |
| Signal | `#FFFFFF` | `#F7F8F7` | `#101418` | `#146B5A` | `#E0A64B` | Inter | 10 | none |

### 8.1 Chart palettes

| Theme | Series colors |
| --- | --- |
| Field Notes | `#146B5A`, `#E0A64B`, `#7FA99B`, `#C9B79C`, `#101418` |
| Ripe | `#146B5A`, `#7A4B12`, `#101418`, `#F7F5F0`, `#5B421F` |
| Mint Grid | `#146B5A`, `#E0A64B`, `#4F5F58`, `#F2F7F4`, `#101418` |
| Night Field | `#5FD3B4`, `#F0BE72`, `#9AA29C`, `#3A4A45`, `#F2EFE8` |
| Editorial | `#101418`, `#146B5A`, `#A89F91`, `#E0A64B`, `#5E665F` |
| Signal | `#146B5A`, `#E0A64B`, `#5B6172`, `#9AC7B7`, `#101418` |

Rules:

- Default all series to the theme palette.
- Allow per-series overrides, but warn when contrast drops.
- Always show category labels or direct values.
- Never encode a category with color alone.

### 8.2 Theme usage

- **Field Notes** is the default for first-time decks.
- **Ripe** is for bold, high-energy posts with short copy.
- **Mint Grid** is for systems, frameworks and technical explainers.
- **Night Field** is for high-contrast, premium or evening content.
- **Editorial** is for essays, interviews and quote-led carousels.
- **Signal** is for data-heavy posts and comparisons.

## 9. Slide layouts

Initial presets:

1. **Cover** — kicker, big title, short subtitle, handle.
2. **Statement** — one large sentence and generous whitespace.
3. **Bullets** — title plus three numbered points.
4. **Image + text** — one image area, one claim and one supporting line.
5. **Chart** — title, chart, one-sentence insight.
6. **Quote** — oversized quote mark, quote and attribution.
7. **CTA** — headline, one action and the handle.

Layout rules:

- Keep a consistent safe area: 64 px at 1080 × 1350 and 56 px at 1080 × 1080.
- Title should fit in 2–3 lines at the chosen theme size.
- Body copy stays under roughly 35 words per slide; this is editorial guidance,
  not a platform limit.
- Maximum two type scales per slide.
- Images are cropped by focal point, never stretched.
- Do not put critical text over a busy image without an overlay or safe area.

## 10. Charts

MVP types: bar, line, donut and stat.

- Charts inherit theme typography and palette.
- Data entry uses a compact table in the inspector.
- Labels sit close to the data; avoid legends when direct labels are possible.
- Empty, single-series and long-label states are designed.
- Chart values are text, not an image, so accessibility and export stay reliable.
- A chart is a slide element with position and size, not a full data-analysis
  tool.

## 11. Accessibility

Measured palette pairs:

| Pair | Ratio | Result |
| --- | --- | --- |
| Ink on Paper | 16.98:1 | AAA |
| White on Field | 6.40:1 | AA |
| Ink on Ripe | 8.57:1 | AAA |
| Ink on Mist | 14.19:1 | AAA |
| Paper on Night | 16.79:1 | AAA |
| Muted on Paper | 5.44:1 | AA |
| Muted on Ripe background | 5.87:1 | AA |
| Muted on Mist | 5.18:1 | AA |
| Muted on Night | 7.37:1 | AAA |

Requirements:

- Every interactive control has a visible focus state.
- Dialogs trap focus and close on Escape.
- Keyboard covers the core flow: create deck, add slide, add element, edit text,
  export.
- Images require alt text before export.
- Charts expose labels and values, not only color.
- Reduced motion is respected.
- Icon-only actions have accessible names and tooltips.
- Slides are not read as a single unstructured canvas; each slide has a title
  and reading order for the editor preview.

## 12. Content rules for carousels

These are editorial guidelines, not platform limits:

- One idea per slide.
- A cover should promise a specific outcome or tension.
- Prefer concrete verbs and numbers over adjectives.
- Use at most three bullets per slide.
- A chart should have one takeaway, stated in the slide copy.
- End with one clear next step or question.
- Keep the handle and slide number consistent across the deck.

## 13. Unsplash integration — M1 finding

The Unsplash API documentation and guidelines were reviewed on 2026-12-04.

Requirements found:

- Use the hotlinked image URLs returned under `photo.urls`; keep the `ixid`
  parameter.
- When a user selects or “downloads” a photo for use, request
  `photo.links.download_location`.
- Attribute the photographer and Unsplash with links and
  `?utm_source=...&utm_medium=referral`.
- Access and secret keys must remain confidential; a client-side integration may
  require a proxy.
- Demo mode is limited to 50 requests/hour; approved production apps can reach
  1,000 requests/hour. Image CDN requests do not count against the JSON rate
  limit.
- Do not use the Unsplash name directly in the app name or its logo as the app
  icon.
- Do not sell unaltered photos or replicate Unsplash’s core experience.

Consequences for Postfarm:

- A browser-only integration needs a small proxy for key confidentiality and
  download tracking.
- Hotlinking conflicts with caching or embedding Unsplash images as local
  `.postfarm` assets.
- Exporting a deck that uses Unsplash assets requires network access; the
  local-first/offline promise is weaker.
- The design system keeps the image-search component as a concept, but the MVP
  should use user uploads only.

Recommendation: **defer Unsplash to post-MVP**. Revisit it after the editor,
local persistence and PNG export are stable. If it is kept, add a proxy and
document the network requirement explicitly.

Decision needed from the product owner: accept the deferral, or approve a proxy
and the hotlinking/network constraints.

## 14. Technical candidates (no dependencies installed)

These were checked for existence, license and current version. Final selection
belongs to M3.

| Need | Candidate | Version | License | Notes |
| --- | --- | --- | --- | --- |
| ZIP read/write | fflate | 0.8.3 | MIT | ~8 kB, small bundle |
| ZIP read/write | JSZip | 3.10.2 | MIT or GPL-3.0-or-later | Larger, very common |
| DOM → image | html-to-image | 1.11.13 | MIT | Mature, widely used |
| DOM → image | modern-screenshot | 4.7.0 | MIT | Alternative to compare on fidelity and maintenance |

No package was added to the repository in M1.

## 15. M2 handoff

The mock must use this document and the visual preview as its source of truth.

Scope:

- Library, editor shell, theme picker, layout presets, chart editor, export and
  import dialogs.
- Pure HTML, CSS and JavaScript; no frameworks, build step, CDNs or network.
- Six themes and the four chart types.
- LocalStorage for the mock’s state; real IndexedDB belongs to the final app.
- Simulated Unsplash search with local placeholder images; no API calls.
- Simulated `.postfarm` import with validation states; real ZIP parsing belongs
  to the final app.

Exit criteria are in `PLAN.md` section 8.4.

## 16. M1 exit checklist

- [x] Brand foundations documented.
- [x] App UI tokens documented for light and dark.
- [x] Type scale and font targets chosen.
- [x] Spacing, radii, elevation and motion documented.
- [x] Component inventory with states documented.
- [x] Editor shell defined.
- [x] Six themes defined with full token sets.
- [x] Four chart types and theme palettes defined.
- [x] Contrast checks recorded.
- [x] Accessibility rules documented.
- [x] Unsplash terms verified; proxy/hotlinking finding recorded.
- [x] ZIP and DOM-to-image candidates checked.
- [x] Visual previews delivered: A (Quiet Studio), B (Atlas) and C (Paper Cut).
- [x] App-specific theme picker implemented in all three previews.
- [ ] Product owner approval of the design system.
- [x] App scroll contract documented.
- [x] Visual direction selected: A — Quiet Studio.
- [ ] Decision on Unsplash deferral.
