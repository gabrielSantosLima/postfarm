# Postfarm — Architecture and MVP freeze

Status: M3 approved and closed. This document freezes the application stack,
module boundaries, data model, `.postfarm` v1 format and export pipeline before
M4. Unsplash is confirmed deferred to post-MVP; the MVP uses user uploads only.

Related documents:

- [`PLAN.md`](../PLAN.md) — milestones and product scope.
- [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) — Proposal A, Quiet Rail, Inter, scroll,
  theme picker and accessibility.
- [`design-system-preview.html`](./design-system-preview.html) — visual reference.
- [`postfarm-v1.schema.json`](./postfarm-v1.schema.json) — manifest schema.
- [`../mock/`](../mock/) — validated M2 prototype.

## 1. Frozen decisions

| Area | Decision |
| --- | --- |
| Stack | React + Vite + TypeScript |
| Package manager | npm with committed lockfile |
| Styling | Custom CSS and CSS variables; no UI framework or component library |
| UI direction | Proposal A — Quiet Studio with Quiet Rail |
| Fonts | Inter (self-hosted UI), Fraunces (Editorial display), IBM Plex Mono (metadata); OFL |
| Icons | Inline Material Design SVG paths; no icon font or CDN |
| State | One editor store with imperative commands and snapshot undo/redo; no external state library |
| Persistence | Native IndexedDB through a thin internal adapter; localStorage only for UI preferences |
| Charts | Custom SVG renderers for bar, line, donut and stat |
| `.postfarm` | ZIP v1 with `manifest.json` and `assets/` |
| ZIP library | `fflate` 0.8.3 (MIT) |
| PNG capture | `html-to-image` 1.11.13 (MIT) first; Canvas 2D fallback if fidelity is unstable |
| Image source | User uploads only in the MVP; Unsplash deferred to post-MVP |
| Canvas | Ask at deck creation: 1080 × 1350 (4:5) or 1080 × 1080 (1:1) |
| Export | PNG 1× and 2×; current slide or all slides; all-slides archive via `fflate` |
| Backend | None for the MVP; no accounts, cloud sync, collaboration or analytics |
| UI language | English first, with an i18n-ready string layer |
| Mobile | Desktop-first editing; library and preview on small screens |

## 2. Module boundaries

```text
src/
  app/            routing, shell, library screen, global dialogs
  components/     design-system components (buttons, fields, tabs, dialog, toast)
  editor/         editor store, selection, drag/resize, guides, history, keyboard
  slides/         slide data operations, layout presets, slide renderer
  themes/         theme tokens and theme metadata
  charts/         chart data validation and SVG renderers
  images/         upload pipeline, asset metadata, simulated Unsplash provider
  persistence/    IndexedDB adapter, autosave, migrations, thumbnails
  files/          .postfarm ZIP read/write and validation
  export/         offscreen slide renderer, PNG capture, download packaging
  i18n/           English strings and future locale boundary
  lib/            ids, geometry, dates, cloning and small shared helpers
```

Rules:

- `app/` owns navigation and shell composition, not element editing.
- `editor/` owns interaction state and commands; it does not read IndexedDB
  directly.
- `slides/` and `themes/` are pure data/render functions where possible.
- `persistence/` is the only module that opens IndexedDB.
- `files/` is the only module that reads or writes ZIP archives.
- `export/` is the only module that captures PNGs.
- Components consume semantic tokens; they never hardcode a slide theme.

## 3. State and history

```ts
type EditorState = {
  deckId: string;
  activeSlideId: string;
  selectedElementIds: string[];
  inspectorTab: "design" | "theme" | "layers";
  zoom: number;
  pan: { x: number; y: number };
  saveStatus: "saved" | "saving" | "error";
  history: { past: Deck[]; future: Deck[] };
};
```

- Deck content is the authoritative document.
- Selection, inspector tab, zoom and pan are editor UI state and are never
  exported.
- Commands: add/remove/duplicate/move/resize/edit element, apply layout, change
  theme, add/reorder/duplicate/delete slide, rename deck.
- Drag/resize coalesce into one history entry on pointer-up.
- History cap: 50 entries.
- Autosave debounce: 500–800 ms; flush before export, import and navigation.
- The store exposes commands, not raw deck mutation, to React components.

## 4. Data model

Coordinates are normalized percentages of the slide canvas (`0–100`). Font sizes
are fractions of canvas width, so 4:5 and 1:1 decks share element definitions.
The last element in `elements` is the topmost layer.

```ts
type ThemeId = "field-notes" | "ripe" | "mint" | "night" | "editorial" | "signal";

type Deck = {
  id: string;
  name: string;
  canvas: { width: 1080; height: 1080 | 1350 };
  themeId: ThemeId;
  createdAt: string;
  updatedAt: string;
  slides: Slide[];
};

type Slide = {
  id: string;
  elements: SlideElement[];
};

type BaseElement = {
  id: string;
  x: number; // 0–100
  y: number; // 0–100
  w: number; // 0–100
  h: number; // 0–100
  rotation?: number; // degrees
  opacity?: number; // 0–1
  locked?: boolean;
  visible?: boolean;
};

type TextElement = BaseElement & {
  type: "text";
  preset: "kicker" | "title" | "subtitle" | "body" | "quote" | "caption" | "stat" | "page" | "pill";
  text: string;
  fontSize: number; // fraction of canvas width, e.g. 0.075
  align: "left" | "center" | "right";
  color?: "text" | "accent" | "accent2" | "muted" | string;
};

type ImageElement = BaseElement & {
  type: "image";
  assetId: string;
  source: "upload" | "unsplash";
  fit: "cover" | "contain";
  focalPoint?: { x: number; y: number };
  radius?: number;
  alt: string;
  attribution?: { name: string; url: string };
};

type ChartElement = BaseElement & {
  type: "chart";
  chart: "bar" | "line" | "donut" | "stat";
  title: string;
  labels: string[];
  values: number[];
  colorMode?: "theme" | "custom";
  colors?: string[];
};

type ShapeElement = BaseElement & {
  type: "shape";
  shape: "rect" | "circle";
  fill: "accent" | "accent2" | "mist" | "ink" | string;
  radius?: number;
};

type SlideElement = TextElement | ImageElement | ChartElement | ShapeElement;
```

Rules:

- `fontSize` values in the mock (`0.014`–`0.08`) are the same unit; new decks use
  the calibrated values in `mock/data.js`.
- Page numbers (`preset: "page"`) are derived from slide position and total, not
  from stored text.
- Image assets live in IndexedDB; elements reference `assetId`, never a base64
  string, in the in-memory model.
- Text colors are theme roles where possible; custom hex values remain allowed
  for future overrides.

## 5. `.postfarm` v1

A `.postfarm` file is a ZIP archive containing:

```text
<name>.postfarm
  manifest.json
  assets/
    <asset-id>.<png|jpg|webp>
```

`manifest.json`:

```json
{
  "format": "postfarm",
  "version": 1,
  "exportedAt": "2026-12-17T00:00:00.000Z",
  "generator": { "name": "Postfarm", "version": "0.1.0" },
  "deck": {
    "id": "deck_...",
    "name": "Launch carousel",
    "canvas": { "width": 1080, "height": 1350 },
    "themeId": "field-notes",
    "createdAt": "2026-12-17T00:00:00.000Z",
    "updatedAt": "2026-12-17T00:00:00.000Z",
    "slides": [{ "id": "slide_...", "elements": [] }]
  },
  "assets": [
    {
      "id": "asset_...",
      "path": "assets/asset_....jpg",
      "name": "photo.jpg",
      "mime": "image/jpeg",
      "size": 123456,
      "sha256": "optional-hex-digest"
    }
  ]
}
```

Validation contract:

- Read the archive in memory; reject invalid ZIP, missing `manifest.json`,
  malformed JSON, unknown `format`, or `version` newer than 1.
- Validate `manifest.json` against `docs/postfarm-v1.schema.json`.
- Reject duplicate deck, slide, element or asset IDs.
- Reject asset paths outside `assets/` or containing traversal segments.
- Reject missing asset files, MIME types outside `image/png`, `image/jpeg` and
  `image/webp`, and assets whose actual bytes disagree with their declared type.
- Reject image elements whose `assetId` is absent from `assets`.
- Import creates a new deck ID if an ID collides; internal slide/element IDs may
  be preserved. Never overwrite an existing deck without confirmation.
- Never partially import a deck.
- Unknown newer versions fail with a clear message. Older versions are migrated
  by an explicit migration function when they exist.
- The ZIP must not contain executable files, symlinks or unexpected top-level
  entries. Ignore unknown non-asset entries with a warning or reject them.

Export contract:

- Include only assets referenced by the exported deck.
- Store the original file bytes; do not re-encode images.
- Write manifest paths as `assets/<assetId>.<ext>`.
- Export is single-deck per `.postfarm` file.
- Exporting does not mutate the deck or its assets.

## 6. Persistence

Database: IndexedDB `postfarm`, versioned with `onupgradeneeded`.

| Store | Key | Value |
| --- | --- | --- |
| `decks` | `deck.id` | Deck JSON |
| `assets` | `assetId` | `{ id, name, mime, size, blob }` |
| `settings` | setting key | UI preferences |
| `thumbnails` | `deckId:slideId` | Cached preview Blob/data URL (non-authoritative) |

Rules:

- Assets are stored as `Blob`, not base64.
- Deck content never stores base64 image data.
- Thumbnails are derived; deletion or corruption of thumbnails never affects a
  deck.
- Autosave writes decks; assets are written on upload before the deck references
  them.
- On startup, missing asset blobs render a visible placeholder and an import
  warning, never a crash.
- localStorage is limited to preferences such as last opened view, zoom and
  locale; decks never live there.

## 7. Export pipeline

1. Snapshot the deck and resolve all referenced assets.
2. Wait for `document.fonts.ready` and image decode.
3. Render each slide in an offscreen container at the deck's logical canvas size
   (not the editor's zoomed preview).
4. Capture with `html-to-image` at `pixelRatio` 1 or 2.
5. Verify output dimensions; report slide and element on failure.
6. Download a single PNG for "current slide" or a ZIP of PNGs for "all slides".
7. If DOM capture fidelity fails, switch to the Canvas 2D renderer reading the
   same deck model. The fallback must cover text wrapping, images, shapes,
   charts, page numbers and theme tokens.

Rules:

- Export uses the deck's theme and resolved fonts, not the editor chrome.
- Export never depends on remote URLs; Unsplash is deferred.
- Filenames use a slug of the deck name plus slide number, e.g.
  `launch-carousel-01.png`.
- PNGs include no editor selection, guides or handles.
- Export errors are actionable and do not silently produce blank slides.

## 8. Dependencies

Only two runtime dependencies are planned for the MVP:

| Package | Version | License | Role |
| --- | --- | --- | --- |
| `fflate` | 0.8.3 | MIT | `.postfarm` ZIP and all-slides archive |
| `html-to-image` | 1.11.13 | MIT | DOM-to-PNG capture (Canvas 2D fallback is internal) |

Everything else is built in the repository: React, Vite, TypeScript, CSS, chart
rendering, state, IndexedDB adapter, validation and icons.

Fonts are static assets:

- Inter Variable — OFL, already in `mock/fonts/`.
- Fraunces — OFL, add to `src/fonts/` with license in M4.
- IBM Plex Mono — OFL, add to `src/fonts/` with license in M4.

Not used in the MVP: state library, UI kit, chart library, ZIP wrapper, icon
font, Unsplash SDK, analytics, backend.

## 9. UI freeze notes

- Proposal A — Quiet Studio.
- Quiet Rail: 224 px left rail, 324 px inspector, sentence-case labels, active
  thumb with soft green fill and 3 px inset accent.
- Inter for UI; Fraunces only for Editorial theme; IBM Plex Mono for metadata.
- Material Design inline SVG icons for rail, tabs, layout and actions; icon-only
  actions have `title` and `aria-label`.
- Scroll contract in `DESIGN_SYSTEM.md` section 7.2.
- Theme Picker in `DESIGN_SYSTEM.md` section 7.1.
- Center guides: 8 px snap threshold, vertical/horizontal guides, center dot,
  Center H / Center V actions.
- Canvas: 700 px base width, auto-fit zoom, 110% default on tall stages.
- Library: 280 px minimum cards, three-column grid on wide screens.

## 10. Security and privacy

- No account, telemetry or remote persistence in the MVP.
- Uploaded images stay in the browser; `.postfarm` embeds only the assets the
  user exports.
- Reject ZIP path traversal and executable content.
- Do not trust imported `manifest.json`; validate every field and cap sizes
  before decoding images.
- No HTML from user text is rendered as markup; text is escaped and rendered as
  text nodes.
- No secrets or API keys are stored in the client for the MVP.
- Unsplash is not part of the MVP; any future integration needs a proxy, access
  key handling, attribution and hotlinking compliance.

## 11. Quality gates for M4–M8

- TypeScript strict mode; lint and typecheck commands added to `.harness.json`.
- Unit tests for data model, validation, layout presets, chart data and
  migrations.
- Integration test for `.postfarm` round-trip and PNG export dimensions.
- Accessibility: keyboard flow, focus, labels and contrast checks.
- Browser matrix: current Chrome, Edge, Firefox and Safari.
- Performance target: 5-slide deck with 5 images opens and becomes interactive
  without jank; editing actions stay responsive with 20-slide decks.
- No console errors in normal flows.

## 12. M3 exit checklist

- [x] Stack and package manager frozen.
- [x] Module boundaries frozen.
- [x] State and history contract frozen.
- [x] Data model frozen.
- [x] `.postfarm` v1 format and validation contract frozen.
- [x] IndexedDB persistence contract frozen.
- [x] Export pipeline frozen.
- [x] Runtime dependencies and licenses recorded.
- [x] UI freeze notes recorded.
- [x] Security and quality gates recorded.
- [x] Product owner sign-off on M3.
- [x] Explicit confirmation that Unsplash stays deferred for the MVP.

Once M3 is signed off, M4 starts with the React + Vite + TypeScript scaffold,
the design-system components and the IndexedDB library.
