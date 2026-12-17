/* Postfarm M2 mock — pure HTML/CSS/JS. No frameworks, no external requests. */
(function () {
  "use strict";

  const DATA = window.POSTFARM;
  const STORAGE_KEY = "postfarm.mock.v1";
  const app = document.getElementById("app");
  const importInput = document.getElementById("importInput");
  const newDeckDialog = document.getElementById("newDeckDialog");
  const newDeckForm = document.getElementById("newDeckForm");
  const exportDialog = document.getElementById("exportDialog");
  const exportForm = document.getElementById("exportForm");
  const exportProgress = document.getElementById("exportProgress");
  const previewDialog = document.getElementById("previewDialog");
  const previewStage = document.getElementById("previewStage");
  const previewTitle = document.getElementById("previewTitle");
  const previewCounter = document.getElementById("previewCounter");
  const previewPrev = document.getElementById("previewPrev");
  const previewNext = document.getElementById("previewNext");
  const toastHost = document.getElementById("toastHost");

  const LAYOUT_NAMES = {
    cover: "Cover",
    statement: "Statement",
    bullets: "Bullets",
    image: "Image + text",
    chart: "Chart",
    quote: "Quote",
    cta: "CTA"
  };

  const ICONS = {
    slides: '<path d="M10 8v8l5-4-5-4zm9-5H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z"/>',
    add: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>',
    tune: '<path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/>',
    palette: '<path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5S18.33 12 17.5 12z"/>',
    layers: '<path d="M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z"/>',
    text: '<path d="M5 4v3h5.5v12h3V7H19V4z"/>',
    image: '<path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>',
    chart: '<path d="M5 9.2h3V19H5V9.2zM10.6 5h2.8v14h-2.8V5zm5.6 8H19v6h-2.8v-6z"/>',
    shape: '<path d="M3 3h18v18H3V3zm2 2v14h14V5H5z"/>',
    duplicate: '<path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>',
    delete: '<path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>',
    forward: '<path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm2 4v-2H3c0 1.1.9 2 2 2zM3 9h2V7H3v2zm12 12h2v-2h-2v2zm4-18H9c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 12H9V5h10v10zm-8 6h2v-2h-2v2zm-4 0h2v-2H7v2z"/>',
    backward: '<path d="M9 7H7v2h2V7zm0 4H7v2h2v-2zm0-8c-1.1 0-2 .9-2 2h2V3zm4 12h-2v2h2v-2zm6-12v2h2c0-1.1-.9-2-2-2zm-6 0h-2v2h2V3zM7 17v-2H5c0 1.1.9 2 2 2zm6 0h-2v2h2v-2zm4-8h2V7h-2v2zm2 10c1.1 0 2-.9 2-2h-2v2zm-2-4h2v-2h-2v2zm-4 4h2v-2h-2v2zm-2-8h2V7h-2v2z"/>',
    centerH: '<path d="M7 15v2h10v-2H7zm-4 6h18v-2H3v2zm0-8h18v-2H3v2zm4-6v2h10V7H7zM3 3v2h18V3H3z"/>',
    centerV: '<path d="M3 4h18v2H3V4zm7 3h4v10h-4V7zM3 18h18v2H3v-2z"/>',
    layoutCover: '<path d="M17 3H7c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H7V5h10v14z"/>',
    layoutStatement: '<path d="M4 9h16v2H4V9zm0 4h10v2H4v-2z"/>',
    layoutBullets: '<path d="M4 10.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5zm0-6c-.83 0-1.5.67-1.5 1.5S3.17 7.5 4 7.5 5.5 6.83 5.5 6 4.83 4.5 4 4.5zm0 12c-.83 0-1.5.68-1.5 1.5s.68 1.5 1.5 1.5 1.5-.68 1.5-1.5-.67-1.5-1.5-1.5zM7 19h14v-2H7v2zm0-6h14v-2H7v2zm0-8v2h14V5H7z"/>',
    layoutQuote: '<path d="M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z"/>',
    layoutCta: '<path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/>',
    eye: '<path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>',
    eyeOff: '<path d="M12 6.5c2.76 0 5 2.24 5 5 0 .51-.1 1-.24 1.46l3.06 3.06c1.39-1.23 2.49-2.77 3.18-4.53C21.27 7.61 17 4.5 12 4.5c-1.27 0-2.49.2-3.64.57l2.17 2.17c.47-.14.96-.24 1.47-.24zM2.71 3.16L1.39 4.47l2.17 2.17C2.49 7.85 1.39 9.39.7 11.15 2.73 15.54 7 18.65 12 18.65c1.5 0 2.94-.28 4.27-.78l2.7 2.7 1.41-1.41L2.71 3.16zM12 15.5c-2.76 0-5-2.24-5-5 0-.77.18-1.5.49-2.14l1.57 1.57c-.03.19-.06.38-.06.57 0 1.66 1.34 3 3 3 .19 0 .38-.03.57-.06l1.57 1.57c-.64.31-1.37.49-2.14.49z"/>',
    preview: '<path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>',
    download: '<path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>'
  };

  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' + (ICONS[name] || "") + "</svg>";
  }

  const state = {
    decks: [],
    currentDeckId: null,
    currentSlideId: null,
    selectedElementId: null,
    inspectorTab: "design",
    zoom: 1,
    history: { past: [], future: [] },
    drag: null,
    dragSlideId: null,
    previewIndex: 0,
    saveTimer: null
  };

  let idCounter = 0;

  function uid(prefix) {
    idCounter += 1;
    return prefix + "-" + Date.now().toString(36) + "-" + idCounter;
  }

  function now() {
    return new Date().toISOString();
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/\n/g, "&#10;");
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function themeById(id) {
    return DATA.themes.find((theme) => theme.id === id) || DATA.themes[0];
  }

  function defaultZoom(deck) {
    const compact = window.innerWidth <= 1050;
    const rail = window.innerWidth > 860 ? (compact ? 190 : 224) : 0;
    const inspector = window.innerWidth > 860 ? (compact ? 300 : 324) : 0;
    const stageWidth = Math.max(320, window.innerWidth - rail - inspector - 48);
    const stageHeight = Math.max(320, window.innerHeight - 54 - 28 - 34 - 32 - 48);
    const aspect = deck.canvas.height / deck.canvas.width;
    const byWidth = stageWidth / 700;
    const byHeight = stageHeight / (700 * aspect);
    return Math.min(1.1, Math.max(0.5, Math.min(byWidth, byHeight)));
  }

  function currentDeck() {
    return state.decks.find((deck) => deck.id === state.currentDeckId) || null;
  }

  function currentSlide() {
    const deck = currentDeck();
    if (!deck) return null;
    return deck.slides.find((slide) => slide.id === state.currentSlideId) || deck.slides[0] || null;
  }

  function selectedElement() {
    const slide = currentSlide();
    if (!slide) return null;
    return slide.elements.find((element) => element.id === state.selectedElementId) || null;
  }

  function withIds(elements) {
    return elements.map((element) => Object.assign({}, element, { id: uid("el") }));
  }

  function makeSlide(layoutId) {
    const factory = DATA.layouts[layoutId] || DATA.layouts.cover;
    return { id: uid("slide"), elements: withIds(factory()) };
  }

  function seedDeck() {
    return {
      id: uid("deck"),
      name: "Launch carousel",
      canvas: { width: 1080, height: 1350 },
      themeId: "field-notes",
      updatedAt: now(),
      slides: [
        makeSlide("cover"),
        makeSlide("statement"),
        makeSlide("bullets"),
        makeSlide("chart"),
        makeSlide("cta")
      ]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.decks)) {
          state.decks = parsed.decks;
          return;
        }
      }
    } catch (error) {
      state.decks = [];
    }
    state.decks = [seedDeck()];
    persistNow();
  }

  function persistNow() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, decks: state.decks }));
      updateSaveStatus("Saved");
    } catch (error) {
      updateSaveStatus("Save failed");
      showToast("Could not save locally. Remove large images and try again.");
    }
  }

  function save() {
    const deck = currentDeck();
    if (deck) deck.updatedAt = now();
    updateSaveStatus("Saving…");
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(persistNow, 300);
  }

  function updateSaveStatus(text) {
    const node = document.getElementById("saveStatus");
    if (!node) return;
    node.innerHTML = '<span class="badge-dot"></span> ' + escapeHtml(text);
    node.setAttribute("aria-label", text);
  }

  function showToast(message) {
    if (!toastHost) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    toastHost.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 200);
    }, 2600);
  }

  function formatDate(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "just now";
    return date.toLocaleDateString("en", { month: "short", day: "numeric" });
  }

  function slugify(value) {
    return String(value || "postfarm")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "postfarm";
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render() {
    const hash = location.hash || "#/library";
    if (hash.indexOf("#/editor/") === 0) {
      const id = decodeURIComponent(hash.slice("#/editor/".length));
      const deck = state.decks.find((item) => item.id === id);
      if (!deck) {
        location.hash = "#/library";
        return;
      }
      if (state.currentDeckId !== deck.id) {
        state.currentDeckId = deck.id;
        state.selectedElementId = null;
        state.history = { past: [], future: [] };
        state.zoom = defaultZoom(deck);
      }
      if (!deck.slides.some((slide) => slide.id === state.currentSlideId)) {
        state.currentSlideId = deck.slides[0] ? deck.slides[0].id : null;
      }
      renderEditor();
    } else {
      state.currentDeckId = null;
      renderLibrary();
    }
  }

  function renderLibrary() {
    document.title = "Postfarm — M2 mock";
    const cards = state.decks.map((deck) => {
      const first = deck.slides[0];
      const thumb = first ? renderSlideHTML(deck, first, { thumb: true }) : "";
      return (
        '<article class="deck-card">' +
          '<button class="deck-open" type="button" data-deck-id="' + escapeAttr(deck.id) + '">' +
            '<div class="deck-thumb" style="aspect-ratio:' + deck.canvas.width + "/" + deck.canvas.height + '">' + thumb + "</div>" +
            '<div class="deck-meta"><strong>' + escapeHtml(deck.name) + "</strong>" +
            "<span>" + deck.slides.length + " slides · edited " + formatDate(deck.updatedAt) + "</span></div>" +
          "</button>" +
          '<button class="icon-btn deck-delete" type="button" data-delete-deck="' + escapeAttr(deck.id) + '" aria-label="Delete ' + escapeAttr(deck.name) + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>' +
          "</button>" +
        "</article>"
      );
    }).join("");

    const empty =
      '<div class="empty-state">' +
        '<div>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/></svg>' +
          "<strong>No decks yet</strong><span>Create a deck or import a mock .postfarm file.</span>" +
          '<button class="btn btn-primary" type="button" data-action="new-deck">New deck</button>' +
        "</div>" +
      "</div>";

    app.innerHTML =
      '<div class="app-shell">' +
        '<header class="topbar">' +
          '<a class="brand" href="#/library" aria-label="Postfarm home">' +
            logoMark(27) +
            "<span>Postfarm</span>" +
            '<span class="brand-sub">M2 mock</span>' +
          "</a>" +
          '<div class="topbar-spacer"></div>' +
          '<div class="topbar-actions">' +
            '<span class="badge">Prototype</span>' +
            '<button class="btn btn-secondary" type="button" data-action="import">Import</button>' +
            '<button class="btn btn-primary" type="button" data-action="new-deck">New deck</button>' +
          "</div>" +
        "</header>" +
        '<main class="library-scroll">' +
          '<div class="library-inner">' +
            '<div class="library-head">' +
              "<div><h1>Your decks</h1><p>Create a carousel, pick a theme, and export a mock manifest. Everything is saved in this browser.</p></div>" +
              '<div class="library-actions"><span class="badge badge-accent">' + state.decks.length + ' saved</span><button class="btn btn-ghost" type="button" data-action="reset-mock">Reset mock</button></div>' +
            "</div>" +
            (state.decks.length ? '<div class="deck-grid">' + cards + "</div>" : empty) +
          "</div>" +
        "</main>" +
      "</div>";
  }

  function renderEditor() {
    const deck = currentDeck();
    const slide = currentSlide();
    if (!deck || !slide) {
      location.hash = "#/library";
      return;
    }
    document.title = deck.name + " — Postfarm M2";
    const slideIndex = deck.slides.findIndex((item) => item.id === slide.id);

    app.innerHTML =
      '<div class="editor-shell">' +
        '<header class="topbar editor-topbar">' +
          '<button class="icon-btn" type="button" data-action="back" aria-label="Back to library">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>' +
          "</button>" +
          '<input class="deck-name-input" data-field="deck-name" value="' + escapeAttr(deck.name) + '" aria-label="Deck name" maxlength="80">' +
          '<span class="badge badge-accent" id="saveStatus" aria-label="Saved"><span class="badge-dot"></span> Saved</span>' +
          '<div class="topbar-spacer"></div>' +
          '<div class="topbar-actions">' +
            '<button class="icon-btn" type="button" data-action="undo" aria-label="Undo" ' + (state.history.past.length ? "" : "disabled") + ">" +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>' +
            "</button>" +
            '<button class="icon-btn" type="button" data-action="redo" aria-label="Redo" ' + (state.history.future.length ? "" : "disabled") + ">" +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>' +
            "</button>" +
            '<button class="btn btn-secondary" type="button" data-action="preview">' + icon("preview") + 'Preview</button>' +
            '<button class="btn btn-primary" type="button" data-action="export">' + icon("download") + 'Export</button>' +
          "</div>" +
        "</header>" +
        '<div class="editor-body">' +
          '<aside class="rail" aria-label="Slides">' +
            '<div class="rail-head"><span>' + icon("slides") + ' Slides</span><button class="icon-btn" type="button" data-action="add-slide" aria-label="Add slide">' + icon("add") + '</button></div>' +
            '<div class="rail-list" id="railList"></div>' +
          "</aside>" +
          '<section class="stage-area">' +
            '<div class="stage-toolbar"><span>Slide ' + (slideIndex + 1) + " of " + deck.slides.length + "</span><span>·</span><span>" + deck.canvas.width + " × " + deck.canvas.height + '</span><div class="spacer"></div><label class="caption" for="zoomRange">Zoom</label><input id="zoomRange" class="zoom-range" type="range" min="0.35" max="1.15" step="0.05" value="' + state.zoom + '" data-field="zoom"><span id="zoomLabel" class="caption">' + Math.round(state.zoom * 100) + "%</span><span class=\"badge\" title=\"Drag an element near the center to snap\">Center guides</span></div>" +
            '<div class="stage" id="stage"></div>' +
            '<div class="stage-footer"><span id="slideCounter">' + (slideIndex + 1) + " / " + deck.slides.length + '</span><span>·</span><span>' + getThemeName(deck) + '</span><div class="spacer"></div><span>Autosaved locally</span></div>' +
          "</section>" +
          '<aside class="inspector" id="inspector" aria-label="Inspector"></aside>' +
        "</div>" +
        '<footer class="statusbar"><span id="statusCanvas">' + deck.canvas.width + " × " + deck.canvas.height + '</span><span>Theme: <strong id="statusTheme">' + escapeHtml(getThemeName(deck)) + '</strong></span><span id="statusSelection">No selection</span></footer>' +
      "</div>";

    renderRail();
    renderStage();
    renderInspector();
    renderStatus();
    scrollSelectedSlideIntoView();
  }

  function logoMark(size) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<g transform="rotate(-18 32 36)"><rect x="4" y="20" width="17" height="27" rx="4" fill="#D9E4DF"/></g>' +
      '<g transform="rotate(18 32 36)"><rect x="43" y="20" width="17" height="27" rx="4" fill="#E0A64B"/></g>' +
      '<rect x="21" y="13" width="22" height="32" rx="4" fill="#146B5A"/>' +
      '<rect x="27" y="20" width="10" height="3" rx="1.5" fill="#F7F5F0"/>' +
      '<circle cx="32" cy="7" r="2.5" fill="#E0A64B"/></svg>';
  }

  function getThemeName(deck) {
    return themeById(deck.themeId).name;
  }

  function slideLabel(slide) {
    const kicker = slide.elements.find((element) => element.type === "text" && element.preset === "kicker");
    const key = kicker ? String(kicker.text || "").toUpperCase() : "";
    const labels = {
      "LINKEDIN CAROUSEL": "Cover",
      "THE PROBLEM": "Statement",
      "THE SYSTEM": "Bullets",
      "THE DATA": "Chart",
      "NEXT STEP": "CTA",
      "A QUIET IDEA": "Quote",
      "THE EVIDENCE": "Image + text"
    };
    if (labels[key]) return labels[key];
    if (slide.elements.some((element) => element.type === "chart")) return "Chart";
    if (slide.elements.some((element) => element.type === "image")) return "Image + text";
    if (slide.elements.some((element) => element.type === "text" && element.preset === "quote")) return "Quote";
    if (slide.elements.some((element) => element.type === "text" && element.preset === "pill")) return "CTA";
    return "Slide";
  }

  function renderRail() {
    const deck = currentDeck();
    const rail = document.getElementById("railList");
    if (!deck || !rail) return;
    rail.innerHTML = deck.slides.map((slide, index) => {
      return '<button class="thumb" type="button" draggable="true" data-slide-id="' + escapeAttr(slide.id) + '" aria-current="' + (slide.id === state.currentSlideId) + '">' +
        renderSlideHTML(deck, slide, { thumb: true }) +
        '<span class="thumb-index"><span class="thumb-label">' + escapeHtml(slideLabel(slide)) + '</span><span class="thumb-number">' + String(index + 1).padStart(2, "0") + "</span></span>" +
      "</button>";
    }).join("");
  }

  function renderStage() {
    const deck = currentDeck();
    const slide = currentSlide();
    const stage = document.getElementById("stage");
    if (!stage) return;
    if (!deck || !slide) {
      stage.innerHTML = '<div class="empty-state"><div><strong>No slide</strong><span>Add a slide from the rail.</span></div></div>';
      return;
    }
    stage.innerHTML = renderSlideHTML(deck, slide, { selectedId: state.selectedElementId });
  }

  function renderSlideHTML(deck, slide, options) {
    const opts = options || {};
    const selectedId = opts.selectedId || null;
    const theme = themeById(deck.themeId);
    const className = "slide-canvas theme-" + theme.id + (opts.thumb ? " thumb-slide" : "");
    const style = "aspect-ratio:" + deck.canvas.width + "/" + deck.canvas.height + ";" +
      (opts.thumb ? "" : "--zoom:" + state.zoom + ";");
    const slideIndex = deck.slides.findIndex((item) => item.id === slide.id);
    const elements = slide.elements.map((element) => renderElement(element, opts.thumb, selectedId, slideIndex, deck.slides.length)).join("");
    const guides = opts.thumb ? "" : '<div class="guides" aria-hidden="true"><span class="guide guide-v"></span><span class="guide guide-h"></span><span class="guide-center"></span></div>';
    return '<div class="' + className + '" style="' + style + '" data-slide-id="' + escapeAttr(slide.id) + '">' + elements + guides + "</div>";
  }

  function colorValue(role) {
    return {
      text: "var(--s-text)",
      accent: "var(--s-accent)",
      accent2: "var(--s-accent-2)",
      muted: "var(--s-muted)"
    }[role] || "";
  }

  function fillValue(role) {
    return {
      accent: "var(--s-accent)",
      accent2: "var(--s-accent-2)",
      mist: "var(--s-border)",
      ink: "var(--s-text)"
    }[role] || "var(--s-accent)";
  }

  function renderElement(element, thumb, selectedId, slideIndex, slideCount) {
    if (element.visible === false) return "";
    const selected = !thumb && element.id === selectedId;
    const common = "left:" + element.x + "%;top:" + element.y + "%;width:" + element.w + "%;height:" + element.h + "%;";
    const handle = selected ? '<span class="handle" data-handle="se"></span>' : "";

    if (element.type === "text") {
      const color = element.color ? "color:" + colorValue(element.color) + ";" : "";
      const pageText = element.preset === "page" && slideIndex >= 0
        ? String(slideIndex + 1).padStart(2, "0") + " / " + String(slideCount).padStart(2, "0")
        : element.text;
      return '<div class="el el-text preset-' + escapeAttr(element.preset) + (selected ? " selected" : "") + '" data-element-id="' + escapeAttr(element.id) + '" style="' + common + "--fs:" + element.fontSize + ";text-align:" + escapeAttr(element.align || "left") + ";" + color + '">' +
        '<div class="el-text-inner">' + escapeHtml(pageText) + "</div>" + handle +
      "</div>";
    }

    if (element.type === "image") {
      const image = element.src ? "background-image:url('" + element.src.replace(/'/g, "%27") + "');background-size:" + (element.fit === "contain" ? "contain" : "cover") + ";" : "";
      return '<div class="el el-image' + (selected ? " selected" : "") + '" data-element-id="' + escapeAttr(element.id) + '" style="' + common + image + "border-radius:" + (element.radius || 0) + 'px;">' +
        (element.src ? "" : "<span>Image</span>") + handle +
      "</div>";
    }

    if (element.type === "chart") {
      const labels = element.chart === "stat" ? "" : '<div class="chart-labels">' + (element.labels || []).map((label) => "<span>" + escapeHtml(label) + "</span>").join("") + "</div>";
      return '<div class="el el-chart' + (selected ? " selected" : "") + '" data-element-id="' + escapeAttr(element.id) + '" style="' + common + '">' +
        '<div class="chart-title">' + escapeHtml(element.title || "") + "</div>" +
        renderChartBody(element) + labels + handle +
      "</div>";
    }

    if (element.type === "shape") {
      const radius = element.shape === "circle" ? "50%" : (element.radius || 0) + "px";
      return '<div class="el el-shape' + (selected ? " selected" : "") + '" data-element-id="' + escapeAttr(element.id) + '" style="' + common + "background:" + fillValue(element.fill) + ";border-radius:" + radius + ';">' + handle + "</div>";
    }

    return "";
  }

  function renderChartBody(element) {
    const values = Array.isArray(element.values) ? element.values.map(Number).filter((value) => Number.isFinite(value)) : [];
    const labels = Array.isArray(element.labels) ? element.labels : [];
    if (element.chart === "stat") {
      return '<div class="chart-stat">' + escapeHtml(values[0] == null ? "0" : values[0]) + '%<div class="chart-stat-label">' + escapeHtml(labels[0] || "") + "</div></div>";
    }
    const max = Math.max.apply(null, values.concat([1]));
    if (element.chart === "line") {
      const points = values.map((value, index) => {
        const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
        const y = 50 - (value / max) * 40;
        return x + "," + y;
      }).join(" ");
      return '<svg class="chart-svg" viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="Line chart">' +
        '<line class="grid" x1="0" y1="50" x2="100" y2="50" stroke-width=".6"/>' +
        '<polyline points="' + points + '" fill="none" stroke="var(--s-chart-1)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        values.map((value, index) => {
          const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
          const y = 50 - (value / max) * 40;
          return '<circle cx="' + x + '" cy="' + y + '" r="1.6" fill="var(--s-chart-2)"/>';
        }).join("") +
      "</svg>";
    }
    if (element.chart === "donut") {
      const total = values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
      const first = Math.max(0, values[0] || 0);
      const circumference = 2 * Math.PI * 20;
      const dash = (first / total) * circumference;
      return '<svg class="chart-svg" viewBox="0 0 100 60" role="img" aria-label="Donut chart">' +
        '<circle cx="50" cy="30" r="20" fill="none" stroke="var(--s-border)" stroke-width="11"/>' +
        '<circle cx="50" cy="30" r="20" fill="none" stroke="var(--s-chart-1)" stroke-width="11" stroke-dasharray="' + dash + " " + (circumference - dash) + '" transform="rotate(-90 50 30)"/>' +
        '<text x="50" y="34" text-anchor="middle" font-size="11" font-weight="800">' + Math.round((first / total) * 100) + "%</text>" +
      "</svg>";
    }
    const count = values.length || 1;
    const barWidth = 100 / count;
    const bars = values.map((value, index) => {
      const height = (value / max) * 40;
      return '<rect x="' + (index * barWidth + 2) + '" y="' + (50 - height) + '" width="' + Math.max(barWidth - 4, 1) + '" height="' + height + '" fill="var(--s-chart-' + ((index % 5) + 1) + ')"/>';
    }).join("");
    return '<svg class="chart-svg" viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="Bar chart">' +
      '<line class="grid" x1="0" y1="50" x2="100" y2="50" stroke-width=".6"/>' + bars +
    "</svg>";
  }

  function renderInspector() {
    const deck = currentDeck();
    const slide = currentSlide();
    const inspector = document.getElementById("inspector");
    if (!deck || !slide || !inspector) return;
    const tabs = [["design", "Design", "tune"], ["theme", "Theme", "palette"], ["layers", "Layers", "layers"]];
    let body = "";
    if (state.inspectorTab === "theme") body = renderThemeTab(deck);
    else if (state.inspectorTab === "layers") body = renderLayersTab(slide);
    else body = renderDesignTab(deck, slide);

    inspector.innerHTML =
      '<div class="insp-tabs" role="tablist" aria-label="Inspector sections">' +
        tabs.map((tab) => '<button class="insp-tab" type="button" role="tab" data-insp-tab="' + tab[0] + '" aria-selected="' + (state.inspectorTab === tab[0]) + '">' + icon(tab[2]) + "<span>" + tab[1] + "</span></button>").join("") +
      "</div>" +
      '<div class="insp-body">' + body + "</div>";
  }

  function renderDesignTab(deck, slide) {
    const selected = selectedElement();
    const theme = themeById(deck.themeId);
    let html = '<div class="insp-section"><p class="insp-title">Theme</p>' + renderThemePicker(deck) + "</div>";

    if (selected) html += '<div class="insp-section"><p class="insp-title">Selection</p>' + renderElementControls(selected, theme) + "</div>";

    html += '<div class="insp-section"><p class="insp-title">Layout presets</p><div class="layout-grid">' +
      Object.keys(LAYOUT_NAMES).map((id) => {
        const layoutIcons = { cover: "layoutCover", statement: "layoutStatement", bullets: "layoutBullets", image: "image", chart: "chart", quote: "layoutQuote", cta: "layoutCta" };
        return '<button class="layout-btn" type="button" data-action="apply-layout" data-layout="' + id + '">' + icon(layoutIcons[id]) + "<span>" + LAYOUT_NAMES[id] + "</span></button>";
      }).join("") +
      "</div></div>";

    html += '<div class="insp-section"><p class="insp-title">Add element</p><div class="add-grid">' +
      addButton("text", "Text", "text") +
      addButton("image", "Image", "image") +
      addButton("chart", "Chart", "chart") +
      addButton("shape", "Shape", "shape") +
      "</div></div>";

    html += '<div class="insp-section"><p class="insp-title">Slide</p><div class="action-row">' +
      '<button class="icon-action" type="button" data-action="duplicate-slide" title="Duplicate slide" aria-label="Duplicate slide">' + icon("duplicate") + "</button>" +
      '<button class="icon-action danger" type="button" data-action="delete-slide" title="Delete slide" aria-label="Delete slide">' + icon("delete") + "</button>" +
      "</div></div>";

    return html;
  }

  function addButton(type, label, iconName) {
    return '<button class="add-btn" type="button" data-action="add-element" data-element="' + type + '" title="Add ' + label + '" aria-label="Add ' + label + '">' + icon(iconName) + "</button>";
  }

  function renderThemePicker(deck) {
    const current = themeById(deck.themeId);
    return '<div class="theme-picker" data-theme-picker>' +
      '<button class="theme-trigger" type="button" data-action="toggle-theme-picker" aria-haspopup="listbox" aria-expanded="false" aria-controls="themePopover">' +
        '<span class="theme-trigger-stack" aria-hidden="true">' + current.swatches.map((color) => '<i style="background:' + color + '"></i>').join("") + "</span>" +
        '<span class="theme-trigger-text"><strong>' + escapeHtml(current.name) + "</strong><small>" + escapeHtml(current.desc) + "</small></span>" +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
      "</button>" +
      '<div class="theme-popover" id="themePopover" role="listbox" aria-label="Deck theme" hidden>' +
        '<div class="theme-popover-head"><span>Deck theme</span><span>6 themes</span></div>' +
        DATA.themes.map((theme) => renderThemeOption(theme, theme.id === current.id)).join("") +
        '<div class="theme-popover-foot">Applies to every slide in this deck.</div>' +
      "</div>" +
    "</div>";
  }

  function renderThemeOption(theme, selected) {
    return '<button class="theme-option" type="button" role="option" tabindex="-1" data-theme-option="' + theme.id + '" aria-selected="' + selected + '">' +
      themePreview(theme) +
      '<span class="theme-option-text"><strong>' + escapeHtml(theme.name) + "</strong><small>" + escapeHtml(theme.desc) + "</small>" +
        '<span class="theme-option-swatches">' + theme.swatches.map((color) => '<i style="background:' + color + '"></i>').join("") + "</span>" +
      "</span>" +
      '<svg class="theme-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>' +
    "</button>";
  }

  function themePreview(theme) {
    return '<span class="theme-option-preview theme-' + theme.id + '" aria-hidden="true"><span class="mini-kicker">CAROUSEL</span><span class="mini-title">' + escapeHtml(theme.name) + '</span><span class="mini-bar"></span></span>';
  }

  function renderThemeTab(deck) {
    return '<div class="insp-section"><p class="insp-title">Deck theme</p><div class="theme-card-grid">' +
      DATA.themes.map((theme) => '<button class="theme-card-row' + (theme.id === deck.themeId ? " selected" : "") + '" type="button" data-theme-card="' + theme.id + '" aria-pressed="' + (theme.id === deck.themeId) + '">' +
        themePreview(theme) +
        "<span><strong>" + escapeHtml(theme.name) + "</strong><small>" + escapeHtml(theme.desc) + "</small></span>" +
      "</button>").join("") +
    "</div></div>";
  }

  function renderLayersTab(slide) {
    if (!slide.elements.length) return '<div class="insp-section"><p class="insp-title">Layers</p><p class="caption">No elements yet.</p></div>';
    return '<div class="insp-section"><p class="insp-title">Layers</p><div class="layer-list">' +
      slide.elements.slice().reverse().map((element) => {
        const name = element.type === "text" ? (element.text || "Text") : element.type === "chart" ? (element.title || "Chart") : element.type;
        return '<div class="layer-item" role="button" tabindex="0" data-layer-id="' + escapeAttr(element.id) + '" aria-current="' + (element.id === state.selectedElementId) + '">' +
          '<span class="layer-icon">' + layerIcon(element.type) + "</span>" +
          '<span class="layer-name">' + escapeHtml(name) + "</span>" +
          '<button class="layer-action" type="button" data-layer-visible="' + escapeAttr(element.id) + '" aria-label="Toggle visibility">' + eyeIcon(element.visible !== false) + "</button>" +
          '<button class="layer-action" type="button" data-layer-delete="' + escapeAttr(element.id) + '" aria-label="Delete layer">' + icon("delete") + "</button>" +
        "</div>";
      }).join("") +
    "</div></div>";
  }

  function layerIcon(type) {
    if (type === "text") return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h10M4 17h7"/></svg>';
    if (type === "image") return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/></svg>';
    if (type === "chart") return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16"/></svg>';
  }

  function eyeIcon(visible) {
    return icon(visible ? "eye" : "eyeOff");
  }

  function renderElementControls(element, theme) {
    let html = '<div class="two-col">' +
      '<input class="mini-input" data-field="element-x" value="' + Math.round(element.x) + '" aria-label="X">' +
      '<input class="mini-input" data-field="element-y" value="' + Math.round(element.y) + '" aria-label="Y">' +
      '<input class="mini-input" data-field="element-w" value="' + Math.round(element.w) + '" aria-label="Width">' +
      '<input class="mini-input" data-field="element-h" value="' + Math.round(element.h) + '" aria-label="Height">' +
    "</div>";

    if (element.type === "text") {
      html += '<div class="field" style="margin-top:8px"><span class="label">Text</span><textarea class="input textarea" data-field="text-content" rows="3">' + escapeHtml(element.text) + "</textarea></div>";
      html += '<div class="two-col" style="margin-top:6px"><label class="field"><span class="label">Size</span><input class="mini-input" type="range" min="0.02" max="0.12" step="0.002" value="' + element.fontSize + '" data-field="font-size"></label><label class="field"><span class="label">Align</span><select class="mini-input" data-field="text-align"><option value="left"' + (element.align === "left" ? " selected" : "") + '>Left</option><option value="center"' + (element.align === "center" ? " selected" : "") + '>Center</option><option value="right"' + (element.align === "right" ? " selected" : "") + '>Right</option></select></label></div>';
      html += '<div class="color-row" style="margin-top:7px">' +
        '<button class="swatch-btn" type="button" data-action="text-color" data-color="" style="background:linear-gradient(135deg,#F7F5F0,#146B5A)" aria-label="Theme color"></button>' +
        theme.swatches.map((color, index) => '<button class="swatch-btn" type="button" data-action="text-color" data-color="' + ["accent", "text", "accent2"][index] + '" style="background:' + color + '" aria-label="Color ' + (index + 1) + '"></button>').join("") +
      "</div>";
    }

    if (element.type === "image") {
      html += '<div class="field" style="margin-top:8px"><span class="label">Image</span><input class="input" type="file" accept="image/*" data-field="image-upload"></div>';
      html += '<div class="two-col" style="margin-top:6px"><label class="field"><span class="label">Fit</span><select class="mini-input" data-field="image-fit"><option value="cover"' + (element.fit === "cover" ? " selected" : "") + '>Cover</option><option value="contain"' + (element.fit === "contain" ? " selected" : "") + '>Contain</option></select></label><label class="field"><span class="label">Radius</span><input class="mini-input" type="range" min="0" max="40" step="1" value="' + (element.radius || 0) + '" data-field="image-radius"></label></div>';
      html += '<label class="field" style="margin-top:6px"><span class="label">Alt text</span><input class="mini-input" data-field="image-alt" value="' + escapeAttr(element.alt || "") + '" placeholder="Describe the image"></label>';
    }

    if (element.type === "chart") {
      html += '<div class="two-col" style="margin-top:8px"><label class="field"><span class="label">Type</span><select class="mini-input" data-field="chart-type">' +
        ["bar", "line", "donut", "stat"].map((type) => '<option value="' + type + '"' + (element.chart === type ? " selected" : "") + ">" + type[0].toUpperCase() + type.slice(1) + "</option>").join("") +
        '</select></label><label class="field"><span class="label">Title</span><input class="mini-input" data-field="chart-title" value="' + escapeAttr(element.title || "") + '"></label></div>';
      html += '<label class="field" style="margin-top:6px"><span class="label">Labels · one per line</span><textarea class="input textarea" data-field="chart-labels" rows="3">' + escapeHtml((element.labels || []).join("\n")) + "</textarea></label>";
      html += '<label class="field" style="margin-top:6px"><span class="label">Values · one per line</span><textarea class="input textarea" data-field="chart-values" rows="3">' + escapeHtml((element.values || []).join("\n")) + "</textarea></label>";
    }

    if (element.type === "shape") {
      html += '<div class="two-col" style="margin-top:8px"><label class="field"><span class="label">Fill</span><select class="mini-input" data-field="shape-fill"><option value="accent"' + (element.fill === "accent" ? " selected" : "") + '>Accent</option><option value="accent2"' + (element.fill === "accent2" ? " selected" : "") + '>Accent 2</option><option value="mist"' + (element.fill === "mist" ? " selected" : "") + '>Mist</option><option value="ink"' + (element.fill === "ink" ? " selected" : "") + '>Ink</option></select></label><label class="field"><span class="label">Radius</span><input class="mini-input" type="range" min="0" max="50" step="1" value="' + (element.radius || 0) + '" data-field="shape-radius"></label></div>';
    }

    html += '<div class="action-row" style="margin-top:8px">' +
      '<button class="icon-action" type="button" data-action="center-h" title="Center horizontally" aria-label="Center horizontally">' + icon("centerH") + "</button>" +
      '<button class="icon-action" type="button" data-action="center-v" title="Center vertically" aria-label="Center vertically">' + icon("centerV") + "</button>" +
    "</div>";

    html += '<div class="action-row" style="margin-top:8px">' +
      '<button class="icon-action" type="button" data-action="duplicate-element" title="Duplicate element" aria-label="Duplicate element">' + icon("duplicate") + "</button>" +
      '<button class="icon-action" type="button" data-action="bring-forward" title="Bring forward" aria-label="Bring forward">' + icon("forward") + "</button>" +
      '<button class="icon-action" type="button" data-action="send-backward" title="Send backward" aria-label="Send backward">' + icon("backward") + "</button>" +
      '<button class="icon-action danger" type="button" data-action="delete-element" title="Delete element" aria-label="Delete element">' + icon("delete") + "</button>" +
    "</div>";

    return html;
  }

  function renderStatus() {
    const deck = currentDeck();
    const slide = currentSlide();
    if (!deck) return;
    const canvas = document.getElementById("statusCanvas");
    const theme = document.getElementById("statusTheme");
    const selection = document.getElementById("statusSelection");
    const counter = document.getElementById("slideCounter");
    const slideIndex = deck.slides.findIndex((item) => item.id === state.currentSlideId);
    if (canvas) canvas.textContent = deck.canvas.width + " × " + deck.canvas.height;
    if (theme) theme.textContent = getThemeName(deck);
    if (selection) selection.textContent = selectedElement() ? "1 element selected" : "No selection";
    if (counter) counter.textContent = (slideIndex + 1) + " / " + deck.slides.length;
  }

  function scrollSelectedSlideIntoView() {
    requestAnimationFrame(() => {
      const thumb = document.querySelector('.thumb[aria-current="true"]');
      if (thumb) thumb.scrollIntoView({ block: "nearest" });
    });
  }

  function pushHistory() {
    const deck = currentDeck();
    if (!deck) return;
    state.history.past.push(clone(deck));
    if (state.history.past.length > 50) state.history.past.shift();
    state.history.future = [];
    updateUndoButtons();
  }

  function updateUndoButtons() {
    const undo = document.querySelector('[data-action="undo"]');
    const redo = document.querySelector('[data-action="redo"]');
    if (undo) undo.disabled = state.history.past.length === 0;
    if (redo) redo.disabled = state.history.future.length === 0;
  }

  function undo() {
    const deck = currentDeck();
    if (!deck || !state.history.past.length) return;
    state.history.future.push(clone(deck));
    const previous = state.history.past.pop();
    replaceDeck(previous);
    save();
    renderEditor();
  }

  function redo() {
    const deck = currentDeck();
    if (!deck || !state.history.future.length) return;
    state.history.past.push(clone(deck));
    const next = state.history.future.pop();
    replaceDeck(next);
    save();
    renderEditor();
  }

  function replaceDeck(deck) {
    const index = state.decks.findIndex((item) => item.id === deck.id);
    if (index === -1) return;
    state.decks[index] = deck;
    state.currentDeckId = deck.id;
    if (!deck.slides.some((slide) => slide.id === state.currentSlideId)) {
      state.currentSlideId = deck.slides[0] ? deck.slides[0].id : null;
    }
    state.selectedElementId = null;
  }

  function selectSlide(id) {
    state.currentSlideId = id;
    state.selectedElementId = null;
    state.inspectorTab = "design";
    renderEditor();
  }

  function setSelectedElement(id) {
    state.selectedElementId = id;
    document.querySelectorAll(".slide-canvas:not(.thumb-slide) .el").forEach((node) => {
      node.classList.toggle("selected", node.dataset.elementId === id);
    });
    renderInspector();
    renderStatus();
  }

  function applyTheme(themeId) {
    const deck = currentDeck();
    if (!deck) return;
    pushHistory();
    deck.themeId = themeId;
    save();
    closeThemePicker();
    renderEditor();
    showToast("Theme applied: " + themeById(themeId).name);
  }

  function applyLayout(layoutId) {
    const slide = currentSlide();
    if (!slide) return;
    pushHistory();
    slide.elements = withIds((DATA.layouts[layoutId] || DATA.layouts.cover)());
    state.selectedElementId = null;
    save();
    renderStage();
    renderRail();
    renderInspector();
    renderStatus();
    showToast("Layout applied: " + (LAYOUT_NAMES[layoutId] || layoutId));
  }

  function addSlide() {
    const deck = currentDeck();
    if (!deck) return;
    pushHistory();
    const slide = makeSlide("cover");
    const index = deck.slides.findIndex((item) => item.id === state.currentSlideId);
    deck.slides.splice(index + 1, 0, slide);
    state.currentSlideId = slide.id;
    state.selectedElementId = null;
    save();
    renderEditor();
  }

  function duplicateSlide() {
    const deck = currentDeck();
    const slide = currentSlide();
    if (!deck || !slide) return;
    pushHistory();
    const copy = { id: uid("slide"), elements: withIds(slide.elements) };
    const index = deck.slides.findIndex((item) => item.id === slide.id);
    deck.slides.splice(index + 1, 0, copy);
    state.currentSlideId = copy.id;
    state.selectedElementId = null;
    save();
    renderEditor();
  }

  function deleteSlide() {
    const deck = currentDeck();
    const slide = currentSlide();
    if (!deck || !slide) return;
    if (deck.slides.length === 1) {
      showToast("A deck needs at least one slide.");
      return;
    }
    if (!window.confirm("Delete this slide?")) return;
    pushHistory();
    const index = deck.slides.findIndex((item) => item.id === slide.id);
    deck.slides.splice(index, 1);
    state.currentSlideId = deck.slides[Math.max(0, index - 1)].id;
    state.selectedElementId = null;
    save();
    renderEditor();
  }

  function reorderSlides(sourceId, targetId) {
    const deck = currentDeck();
    if (!deck || sourceId === targetId) return;
    const from = deck.slides.findIndex((slide) => slide.id === sourceId);
    const to = deck.slides.findIndex((slide) => slide.id === targetId);
    if (from === -1 || to === -1) return;
    pushHistory();
    const moved = deck.slides.splice(from, 1)[0];
    deck.slides.splice(to, 0, moved);
    save();
    renderEditor();
  }

  function addElement(type) {
    const slide = currentSlide();
    if (!slide) return;
    pushHistory();
    const element = {
      text: { type: "text", preset: "title", x: 12, y: 30, w: 76, h: 18, text: "Your headline here", fontSize: 0.06, align: "left" },
      image: { type: "image", x: 12, y: 20, w: 76, h: 40, src: "", fit: "cover", radius: 8, alt: "" },
      chart: { type: "chart", x: 8, y: 24, w: 84, h: 50, chart: "bar", title: "Saves by week", labels: ["W1", "W2", "W3", "W4"], values: [24, 38, 32, 52] },
      shape: { type: "shape", shape: "rect", x: 12, y: 20, w: 30, h: 20, fill: "accent", radius: 4 }
    }[type];
    if (!element) return;
    element.id = uid("el");
    slide.elements.push(element);
    state.selectedElementId = element.id;
    state.inspectorTab = "design";
    save();
    renderEditor();
  }

  function deleteElement() {
    const slide = currentSlide();
    const element = selectedElement();
    if (!slide || !element) return;
    pushHistory();
    slide.elements = slide.elements.filter((item) => item.id !== element.id);
    state.selectedElementId = null;
    save();
    renderEditor();
  }

  function duplicateElement() {
    const slide = currentSlide();
    const element = selectedElement();
    if (!slide || !element) return;
    pushHistory();
    const copy = clone(element);
    copy.id = uid("el");
    copy.x = clamp(copy.x + 3, 0, 100 - copy.w);
    copy.y = clamp(copy.y + 3, 0, 100 - copy.h);
    slide.elements.push(copy);
    state.selectedElementId = copy.id;
    save();
    renderEditor();
  }

  function centerElement(axis) {
    const element = selectedElement();
    if (!element) return;
    pushHistory();
    if (axis === "h" || axis === "both") element.x = 50 - element.w / 2;
    if (axis === "v" || axis === "both") element.y = 50 - element.h / 2;
    save();
    updateElementDom(element);
    renderInspector();
    renderRail();
    showToast(axis === "h" ? "Centered horizontally." : "Centered vertically.");
  }

  function moveLayer(direction) {
    const slide = currentSlide();
    const element = selectedElement();
    if (!slide || !element) return;
    const index = slide.elements.findIndex((item) => item.id === element.id);
    const next = direction === "forward" ? index + 1 : index - 1;
    if (next < 0 || next >= slide.elements.length) return;
    pushHistory();
    slide.elements.splice(index, 1);
    slide.elements.splice(next, 0, element);
    save();
    renderStage();
    renderInspector();
  }

  function toggleLayerVisibility(id) {
    const slide = currentSlide();
    if (!slide) return;
    const element = slide.elements.find((item) => item.id === id);
    if (!element) return;
    pushHistory();
    element.visible = element.visible === false;
    save();
    renderStage();
    renderRailsafe();
    renderInspector();
  }

  function renderRailsafe() {
    renderRail();
  }

  function updateElementDom(element) {
    if (!element) return;
    const node = document.querySelector('.slide-canvas:not(.thumb-slide) .el[data-element-id="' + element.id + '"]');
    if (!node) return;
    node.style.left = element.x + "%";
    node.style.top = element.y + "%";
    node.style.width = element.w + "%";
    node.style.height = element.h + "%";
    if (element.type === "text") {
      node.style.setProperty("--fs", element.fontSize);
      node.style.textAlign = element.align || "left";
      node.style.color = element.color ? colorValue(element.color) : "";
    }
    if (element.type === "image") {
      node.style.backgroundSize = element.fit === "contain" ? "contain" : "cover";
      node.style.borderRadius = (element.radius || 0) + "px";
      if (element.src) node.style.backgroundImage = "url('" + element.src.replace(/'/g, "%27") + "')";
      else node.style.backgroundImage = "";
    }
    if (element.type === "shape") {
      node.style.background = fillValue(element.fill);
      node.style.borderRadius = element.shape === "circle" ? "50%" : (element.radius || 0) + "px";
    }
  }

  function updateSelectedField(field, value) {
    const element = selectedElement();
    if (!element) return;
    if (field === "text-content") element.text = value;
    if (field === "font-size") element.fontSize = parseFloat(value) || 0.03;
    if (field === "text-align") element.align = value;
    if (field === "image-alt") element.alt = value;
    if (field === "image-fit") element.fit = value;
    if (field === "image-radius") element.radius = parseFloat(value) || 0;
    if (field === "chart-type") element.chart = value;
    if (field === "chart-title") element.title = value;
    if (field === "chart-labels") element.labels = value.split("\n").map((item) => item.trim()).filter(Boolean);
    if (field === "chart-values") element.values = value.split("\n").map((item) => Number(item.trim())).filter((item) => Number.isFinite(item));
    if (field === "shape-fill") element.fill = value;
    if (field === "shape-radius") element.radius = parseFloat(value) || 0;
    if (field === "element-x") element.x = clamp(parseFloat(value) || 0, 0, 100 - element.w);
    if (field === "element-y") element.y = clamp(parseFloat(value) || 0, 0, 100 - element.h);
    if (field === "element-w") element.w = clamp(parseFloat(value) || 5, 5, 100 - element.x);
    if (field === "element-h") element.h = clamp(parseFloat(value) || 5, 5, 100 - element.y);
  }

  function onInput(event) {
    const field = event.target.dataset.field;
    if (!field) return;
    const deck = currentDeck();
    if (!deck) return;

    if (field === "deck-name") {
      deck.name = event.target.value;
      save();
      return;
    }
    if (field === "zoom") {
      state.zoom = parseFloat(event.target.value) || 1;
      const canvas = document.querySelector(".slide-canvas:not(.thumb-slide)");
      if (canvas) canvas.style.setProperty("--zoom", state.zoom);
      const label = document.getElementById("zoomLabel");
      if (label) label.textContent = Math.round(state.zoom * 100) + "%";
      return;
    }

    const element = selectedElement();
    if (!element) return;
    updateSelectedField(field, event.target.value);
    if (field === "text-content") {
      const inner = document.querySelector('.slide-canvas:not(.thumb-slide) .el[data-element-id="' + element.id + '"] .el-text-inner');
      if (inner) inner.textContent = element.text;
    } else if (field === "chart-type" || field === "chart-title" || field === "chart-labels" || field === "chart-values") {
      renderStage();
      renderRail();
    } else {
      updateElementDom(element);
      if (field === "image-radius" || field === "text-align" || field === "shape-radius") renderStage();
    }
    save();
  }

  function onChange(event) {
    const field = event.target.dataset.field;
    if (field === "image-upload") {
      const file = event.target.files && event.target.files[0];
      const element = selectedElement();
      if (!file || !element) return;
      if (file.size > 2 * 1024 * 1024) {
        showToast("Mock limit: use an image under 2 MB.");
        event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        element.src = String(reader.result);
        element.alt = element.alt || file.name;
        save();
        renderStage();
        renderRail();
        renderInspector();
      };
      reader.readAsDataURL(file);
      return;
    }
    if (!field) return;
    const element = selectedElement();
    if (!element) return;
    updateSelectedField(field, event.target.value);
    if (field === "chart-type" || field === "image-fit" || field === "shape-fill") {
      renderStage();
      renderRail();
    }
    save();
  }

  function setCenterGuides(activeX, activeY) {
    const canvas = document.querySelector(".slide-canvas:not(.thumb-slide)");
    if (!canvas) return;
    canvas.classList.add("is-dragging");
    const vertical = canvas.querySelector(".guide-v");
    const horizontal = canvas.querySelector(".guide-h");
    const center = canvas.querySelector(".guide-center");
    if (vertical) vertical.classList.toggle("active", activeX);
    if (horizontal) horizontal.classList.toggle("active", activeY);
    if (center) center.classList.toggle("active", activeX && activeY);
  }

  function clearCenterGuides() {
    const canvas = document.querySelector(".slide-canvas:not(.thumb-slide)");
    if (!canvas) return;
    canvas.classList.remove("is-dragging");
    canvas.querySelectorAll(".guide").forEach((guide) => guide.classList.remove("active"));
  }

  function onPointerDown(event) {
    if (!currentDeck()) return;
    const target = event.target;
    if (target.closest(".theme-picker") || target.closest("button") || target.closest("input") || target.closest("select") || target.closest("textarea")) return;
    const canvas = target.closest(".slide-canvas:not(.thumb-slide)");
    if (!canvas) return;
    const handle = target.closest(".handle");
    const elementNode = target.closest(".el");
    if (target.isContentEditable) return;

    if (handle && state.selectedElementId) {
      const element = selectedElement();
      if (!element) return;
      state.drag = {
        mode: "resize",
        elementId: element.id,
        startX: event.clientX,
        startY: event.clientY,
        origin: { x: element.x, y: element.y, w: element.w, h: element.h },
        rect: canvas.getBoundingClientRect(),
        pushed: false
      };
      event.preventDefault();
      return;
    }

    if (elementNode) {
      const id = elementNode.dataset.elementId;
      if (id !== state.selectedElementId) setSelectedElement(id);
      const element = selectedElement();
      if (!element) return;
      state.drag = {
        mode: "move",
        elementId: element.id,
        startX: event.clientX,
        startY: event.clientY,
        origin: { x: element.x, y: element.y, w: element.w, h: element.h },
        rect: canvas.getBoundingClientRect(),
        pushed: false
      };
      event.preventDefault();
      return;
    }

    state.selectedElementId = null;
    document.querySelectorAll(".slide-canvas:not(.thumb-slide) .el").forEach((node) => node.classList.remove("selected"));
    renderInspector();
    renderStatus();
  }

  function onPointerMove(event) {
    if (!state.drag) return;
    const drag = state.drag;
    const element = selectedElement();
    if (!element || element.id !== drag.elementId) return;
    const dx = ((event.clientX - drag.startX) / drag.rect.width) * 100;
    const dy = ((event.clientY - drag.startY) / drag.rect.height) * 100;
    if (!drag.pushed && (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2)) {
      pushHistory();
      drag.pushed = true;
    }
    if (drag.mode === "move") {
      element.x = clamp(drag.origin.x + dx, 0, 100 - element.w);
      element.y = clamp(drag.origin.y + dy, 0, 100 - element.h);
      const thresholdX = (8 / drag.rect.width) * 100;
      const thresholdY = (8 / drag.rect.height) * 100;
      const centerX = element.x + element.w / 2;
      const centerY = element.y + element.h / 2;
      const snapX = Math.abs(centerX - 50) <= thresholdX;
      const snapY = Math.abs(centerY - 50) <= thresholdY;
      if (snapX) element.x = 50 - element.w / 2;
      if (snapY) element.y = 50 - element.h / 2;
      setCenterGuides(snapX, snapY);
    } else {
      element.w = clamp(drag.origin.w + dx, 5, 100 - element.x);
      element.h = clamp(drag.origin.h + dy, 5, 100 - element.y);
      clearCenterGuides();
    }
    updateElementDom(element);
  }

  function onPointerUp() {
    if (!state.drag) return;
    const moved = state.drag.pushed;
    state.drag = null;
    clearCenterGuides();
    if (moved) {
      save();
      renderRail();
      renderInspector();
      renderStatus();
    }
  }

  function onDoubleClick(event) {
    const node = event.target.closest(".el-text");
    if (!node) return;
    const id = node.dataset.elementId;
    setSelectedElement(id);
    const inner = node.querySelector(".el-text-inner");
    if (!inner) return;
    inner.setAttribute("contenteditable", "true");
    node.classList.add("is-editing");
    inner.focus();
    const range = document.createRange();
    range.selectNodeContents(inner);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    event.preventDefault();
  }

  function onFocusOut(event) {
    const inner = event.target.closest('[contenteditable="true"]');
    if (!inner) return;
    const node = inner.closest(".el-text");
    if (!node) return;
    const element = selectedElement();
    if (element && node.dataset.elementId === element.id) {
      element.text = inner.innerText.replace(/\n+$/, "");
      save();
      renderRail();
      renderInspector();
    }
    inner.removeAttribute("contenteditable");
    node.classList.remove("is-editing");
  }

  function onKeyDown(event) {
    const popover = document.querySelector(".theme-popover:not([hidden])");
    if (popover) {
      const option = document.activeElement && document.activeElement.closest ? document.activeElement.closest("[data-theme-option]") : null;
      if (option) {
        const options = Array.from(popover.querySelectorAll("[data-theme-option]"));
        const index = options.indexOf(option);
        if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
          options[next].focus();
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          applyTheme(option.dataset.themeOption);
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          closeThemePicker();
          return;
        }
        if (event.key === "Tab") {
          closeThemePicker();
        }
      }
    }

    const target = event.target;
    if (target.closest("input") || target.closest("textarea") || target.closest("select")) return;
    if (target.isContentEditable) {
      if (event.key === "Escape") target.blur();
      return;
    }

    if (!currentDeck()) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && event.key.toLowerCase() === "d") {
      event.preventDefault();
      duplicateElement();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      if (state.selectedElementId) {
        event.preventDefault();
        deleteElement();
      }
      return;
    }
    if (event.key === "Escape") {
      state.selectedElementId = null;
      renderStage();
      renderInspector();
      renderStatus();
      return;
    }
    const element = selectedElement();
    if (!element) return;
    const step = event.shiftKey ? 2 : 0.5;
    let dx = 0;
    let dy = 0;
    if (event.key === "ArrowLeft") dx = -step;
    if (event.key === "ArrowRight") dx = step;
    if (event.key === "ArrowUp") dy = -step;
    if (event.key === "ArrowDown") dy = step;
    if (dx || dy) {
      event.preventDefault();
      element.x = clamp(element.x + dx, 0, 100 - element.w);
      element.y = clamp(element.y + dy, 0, 100 - element.h);
      updateElementDom(element);
      save();
    }
  }

  function openThemePicker(trigger) {
    closeThemePicker();
    const picker = trigger.closest(".theme-picker");
    const popover = picker ? picker.querySelector(".theme-popover") : null;
    if (!popover) return;
    popover.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    positionThemePicker(popover, trigger);
    const selected = popover.querySelector('[data-theme-option][aria-selected="true"]') || popover.querySelector("[data-theme-option]");
    if (selected) selected.focus();
  }

  function closeThemePicker() {
    document.querySelectorAll(".theme-popover").forEach((popover) => { popover.hidden = true; });
    document.querySelectorAll('[data-action="toggle-theme-picker"]').forEach((trigger) => trigger.setAttribute("aria-expanded", "false"));
  }

  function positionThemePicker(popover, trigger) {
    if (!popover || popover.hidden) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(310, window.innerWidth - 16);
    const height = Math.min(popover.scrollHeight || 380, 380);
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const below = window.innerHeight - rect.bottom;
    const top = below < height + 12 && rect.top > height + 12 ? rect.top - height - 6 : rect.bottom + 6;
    popover.style.width = width + "px";
    popover.style.left = left + "px";
    popover.style.top = Math.max(8, top) + "px";
  }

  function positionOpenThemePicker() {
    const popover = document.querySelector(".theme-popover:not([hidden])");
    if (!popover) return;
    const trigger = popover.closest(".theme-picker").querySelector(".theme-trigger");
    if (trigger) positionThemePicker(popover, trigger);
  }

  function onClick(event) {
    const close = event.target.closest("[data-close-dialog]");
    if (close) {
      const dialog = close.closest("dialog");
      if (dialog) dialog.close();
      return;
    }

    const option = event.target.closest("[data-theme-option]");
    if (option) {
      applyTheme(option.dataset.themeOption);
      return;
    }
    const themeCard = event.target.closest("[data-theme-card]");
    if (themeCard) {
      applyTheme(themeCard.dataset.themeCard);
      return;
    }
    const themeTrigger = event.target.closest('[data-action="toggle-theme-picker"]');
    if (themeTrigger) {
      const popover = themeTrigger.closest(".theme-picker").querySelector(".theme-popover");
      if (popover.hidden) openThemePicker(themeTrigger);
      else closeThemePicker();
      return;
    }
    if (!event.target.closest(".theme-picker")) closeThemePicker();

    const deckOpen = event.target.closest("[data-deck-id]");
    if (deckOpen) {
      location.hash = "#/editor/" + encodeURIComponent(deckOpen.dataset.deckId);
      return;
    }
    const deleteDeck = event.target.closest("[data-delete-deck]");
    if (deleteDeck) {
      const deck = state.decks.find((item) => item.id === deleteDeck.dataset.deleteDeck);
      if (deck && window.confirm('Delete "' + deck.name + '"?')) {
        state.decks = state.decks.filter((item) => item.id !== deck.id);
        persistNow();
        renderLibrary();
      }
      return;
    }

    const layerVisible = event.target.closest("[data-layer-visible]");
    if (layerVisible) {
      event.stopPropagation();
      toggleLayerVisibility(layerVisible.dataset.layerVisible);
      return;
    }
    const layerDelete = event.target.closest("[data-layer-delete]");
    if (layerDelete) {
      event.stopPropagation();
      state.selectedElementId = layerDelete.dataset.layerDelete;
      deleteElement();
      return;
    }
    const layerItem = event.target.closest("[data-layer-id]");
    if (layerItem) {
      setSelectedElement(layerItem.dataset.layerId);
      return;
    }

    const tab = event.target.closest("[data-insp-tab]");
    if (tab) {
      state.inspectorTab = tab.dataset.inspTab;
      renderInspector();
      return;
    }

    const action = event.target.closest("[data-action]");
    if (!action) return;
    const name = action.dataset.action;
    if (name === "new-deck") {
      newDeckForm.reset();
      const nameInput = newDeckForm.querySelector('input[name="name"]');
      if (nameInput) nameInput.value = "Untitled carousel";
      newDeckDialog.showModal();
    } else if (name === "reset-mock") {
      if (window.confirm("Reset all mock decks?")) {
        state.decks = [seedDeck()];
        state.currentDeckId = null;
        state.currentSlideId = null;
        state.selectedElementId = null;
        state.history = { past: [], future: [] };
        localStorage.removeItem(STORAGE_KEY);
        persistNow();
        renderLibrary();
        showToast("Mock reset.");
      }
    } else if (name === "import") {
      importInput.click();
    } else if (name === "back") {
      location.hash = "#/library";
    } else if (name === "add-slide") {
      addSlide();
    } else if (name === "undo") {
      undo();
    } else if (name === "redo") {
      redo();
    } else if (name === "preview") {
      openPreview();
    } else if (name === "export") {
      exportProgress.hidden = true;
      exportDialog.showModal();
    } else if (name === "apply-layout") {
      applyLayout(action.dataset.layout);
    } else if (name === "add-element") {
      addElement(action.dataset.element);
    } else if (name === "duplicate-slide") {
      duplicateSlide();
    } else if (name === "delete-slide") {
      deleteSlide();
    } else if (name === "duplicate-element") {
      duplicateElement();
    } else if (name === "center-h") {
      centerElement("h");
    } else if (name === "center-v") {
      centerElement("v");
    } else if (name === "delete-element") {
      deleteElement();
    } else if (name === "bring-forward") {
      moveLayer("forward");
    } else if (name === "send-backward") {
      moveLayer("backward");
    } else if (name === "text-color") {
      const element = selectedElement();
      if (element) {
        element.color = action.dataset.color;
        save();
        updateElementDom(element);
        renderInspector();
      }
    }
  }

  function onDragStart(event) {
    const thumb = event.target.closest(".thumb");
    if (!thumb) return;
    state.dragSlideId = thumb.dataset.slideId;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.dragSlideId);
  }

  function onDragOver(event) {
    if (event.target.closest(".thumb") || event.target.closest(".rail-list")) event.preventDefault();
  }

  function onDrop(event) {
    const target = event.target.closest(".thumb");
    if (!target || !state.dragSlideId) return;
    event.preventDefault();
    reorderSlides(state.dragSlideId, target.dataset.slideId);
    state.dragSlideId = null;
  }

  function onImportFile() {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || data.format !== "postfarm-mock" || data.version !== 1) throw new Error("Not a Postfarm mock file.");
        const incoming = Array.isArray(data.decks) ? data.decks : data.deck ? [data.deck] : [];
        if (!incoming.length) throw new Error("No decks found.");
        const decks = incoming.map(normalizeDeck);
        state.decks = decks.concat(state.decks);
        persistNow();
        showToast("Imported " + decks.length + " deck" + (decks.length === 1 ? "" : "s") + ".");
        location.hash = "#/editor/" + encodeURIComponent(decks[0].id);
      } catch (error) {
        showToast("Could not import: " + error.message);
      } finally {
        importInput.value = "";
      }
    };
    reader.readAsText(file);
  }

  function normalizeDeck(input) {
    const theme = DATA.themes.some((item) => item.id === input.themeId) ? input.themeId : "field-notes";
    const canvas = input.canvas || {};
    const slides = Array.isArray(input.slides) && input.slides.length
      ? input.slides.map((slide) => ({
          id: uid("slide"),
          elements: Array.isArray(slide.elements) ? slide.elements.map((element) => Object.assign({}, element, { id: uid("el") })) : []
        }))
      : [makeSlide("cover")];
    return {
      id: uid("deck"),
      name: String(input.name || "Imported deck").slice(0, 80),
      canvas: {
        width: Number(canvas.width) === 1080 && Number(canvas.height) === 1080 ? 1080 : 1080,
        height: Number(canvas.height) === 1080 ? 1080 : 1350
      },
      themeId: theme,
      updatedAt: now(),
      slides
    };
  }

  function onNewDeck(event) {
    event.preventDefault();
    const data = new FormData(newDeckForm);
    const name = String(data.get("name") || "").trim() || "Untitled carousel";
    const ratio = data.get("canvas") === "1:1" ? { width: 1080, height: 1080 } : { width: 1080, height: 1350 };
    const deck = {
      id: uid("deck"),
      name: name.slice(0, 80),
      canvas: ratio,
      themeId: "field-notes",
      updatedAt: now(),
      slides: [makeSlide("cover")]
    };
    state.decks.unshift(deck);
    persistNow();
    newDeckDialog.close();
    location.hash = "#/editor/" + encodeURIComponent(deck.id);
  }

  function onExport(event) {
    event.preventDefault();
    const deck = currentDeck();
    if (!deck) return;
    const data = new FormData(exportForm);
    const scope = data.get("scope") || "current";
    const scale = data.get("scale") || "1x";
    exportProgress.hidden = false;
    const bar = exportProgress.querySelector("span");
    if (bar) bar.style.width = "12%";
    setTimeout(() => { if (bar) bar.style.width = "100%"; }, 120);
    setTimeout(() => {
      const source = scope === "current" ? [currentSlide()] : deck.slides;
      const payload = {
        format: "postfarm-mock",
        version: 1,
        exportedAt: now(),
        scale,
        deck: Object.assign({}, clone(deck), { slides: clone(source) })
      };
      download(slugify(deck.name) + ".postfarm.json", JSON.stringify(payload, null, 2));
      exportDialog.close();
      exportProgress.hidden = true;
      if (bar) bar.style.width = "0";
      showToast("Mock export downloaded. Final app will render PNGs.");
    }, 900);
  }

  function openPreview() {
    const deck = currentDeck();
    if (!deck) return;
    const index = deck.slides.findIndex((slide) => slide.id === state.currentSlideId);
    state.previewIndex = index < 0 ? 0 : index;
    renderPreview();
    previewDialog.showModal();
  }

  function movePreview(direction) {
    const deck = currentDeck();
    if (!deck) return;
    state.previewIndex = (state.previewIndex + direction + deck.slides.length) % deck.slides.length;
    renderPreview();
  }

  function renderPreview() {
    const deck = currentDeck();
    if (!deck) return;
    const slide = deck.slides[state.previewIndex] || deck.slides[0];
    previewTitle.textContent = deck.name;
    previewCounter.textContent = (state.previewIndex + 1) + " / " + deck.slides.length;
    previewStage.innerHTML = slide ? renderSlideHTML(deck, slide, {}) : "";
  }

  function addEventListeners() {
    window.addEventListener("hashchange", render);
    document.addEventListener("click", onClick);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("dblclick", onDoubleClick);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    window.addEventListener("resize", positionOpenThemePicker);
    window.addEventListener("scroll", positionOpenThemePicker, true);
    window.addEventListener("beforeunload", persistNow);
    importInput.addEventListener("change", onImportFile);
    newDeckForm.addEventListener("submit", onNewDeck);
    exportForm.addEventListener("submit", onExport);
    previewPrev.addEventListener("click", () => movePreview(-1));
    previewNext.addEventListener("click", () => movePreview(1));
    document.querySelectorAll("dialog").forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
  }

  function init() {
    load();
    if (!location.hash) history.replaceState(null, "", "#/library");
    addEventListeners();
    render();
  }

  init();
})();
