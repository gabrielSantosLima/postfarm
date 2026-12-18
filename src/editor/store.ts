import { useSyncExternalStore } from "react";
import { clamp } from "../lib/geometry";
import { uid } from "../lib/id";
import { renameDeck as renameDeckModel, touchDeck } from "../model/decks";
import type {
  ChartElement,
  Deck,
  ImageElement,
  ShapeElement,
  Slide,
  SlideElement,
  TextElement,
} from "../model/types";
import { createLayoutElements, createSlideFromLayout, type LayoutId } from "../slides/layouts";

const HISTORY_LIMIT = 50;
const COALESCE_MS = 700;

export type SaveStatus = "saved" | "saving" | "error";

export type EditorState = {
  deck: Deck;
  activeSlideId: string;
  selectedElementIds: string[];
  inspectorTab: "design" | "theme" | "layers";
  zoom: number;
  saveStatus: SaveStatus;
  saveError: string | null;
  history: { past: Deck[]; future: Deck[] };
};

type CommandOptions = { coalesceKey?: string };

export type EditorStore = ReturnType<typeof createEditorStore>;

function initialSlideId(deck: Deck): string {
  return deck.slides[0]?.id ?? "";
}

function cloneElementWithOffset(element: SlideElement, offset: number): SlideElement {
  const copy = structuredClone(element);
  copy.id = uid("el");
  copy.x = clamp(copy.x + offset, 0, 100 - copy.w);
  copy.y = clamp(copy.y + offset, 0, 100 - copy.h);
  return copy;
}

function createDefaultText(preset: TextElement["preset"]): TextElement {
  const base = {
    id: uid("el"),
    type: "text" as const,
    preset,
    x: 12,
    y: 30,
    w: 76,
    h: 16,
    text: "Your headline here",
    fontSize: 0.06,
    align: "left" as const,
  };
  if (preset === "kicker") {
    return { ...base, y: 12, h: 5, text: "KICKER", fontSize: 0.017 };
  }
  if (preset === "body") {
    return { ...base, h: 20, text: "Your body text here", fontSize: 0.03 };
  }
  if (preset === "caption") {
    return { ...base, h: 8, text: "Caption", fontSize: 0.02 };
  }
  return base;
}

function createDefaultShape(): ShapeElement {
  return {
    id: uid("el"),
    type: "shape",
    shape: "rect",
    x: 12,
    y: 20,
    w: 30,
    h: 20,
    fill: "accent",
    radius: 4,
  };
}

function createDefaultChart(): ChartElement {
  return {
    id: uid("el"),
    type: "chart",
    chart: "bar",
    x: 8,
    y: 24,
    w: 84,
    h: 50,
    title: "Saves by week",
    labels: ["W1", "W2", "W3", "W4"],
    values: [24, 38, 32, 52],
  };
}

export function createEditorStore(initialDeck: Deck, initialSlide?: string | null) {
  const resolvedSlideId =
    initialSlide && initialDeck.slides.some((slide) => slide.id === initialSlide)
      ? initialSlide
      : initialSlideId(initialDeck);
  let state: EditorState = {
    deck: initialDeck,
    activeSlideId: resolvedSlideId,
    selectedElementIds: [],
    inspectorTab: "design",
    zoom: 1,
    saveStatus: "saved",
    saveError: null,
    history: { past: [], future: [] },
  };
  let clipboard: SlideElement[] = [];
  let lastCoalesce: { key: string; time: number } | null = null;
  const listeners = new Set<() => void>();

  function setState(next: EditorState): void {
    state = next;
    for (const listener of listeners) listener();
  }

  function command(update: (deck: Deck) => Deck, options?: CommandOptions): void {
    const nextDeck = update(state.deck);
    if (nextDeck === state.deck) return;
    const now = Date.now();
    const coalesceKey = options?.coalesceKey;
    const shouldCoalesce =
      Boolean(coalesceKey) &&
      lastCoalesce !== null &&
      lastCoalesce.key === coalesceKey &&
      now - lastCoalesce.time < COALESCE_MS;
    lastCoalesce = coalesceKey ? { key: coalesceKey, time: now } : null;
    const past = shouldCoalesce
      ? state.history.past
      : [...state.history.past, state.deck].slice(-HISTORY_LIMIT);
    const activeSlideId = nextDeck.slides.some((slide) => slide.id === state.activeSlideId)
      ? state.activeSlideId
      : initialSlideId(nextDeck);
    const activeSlide = nextDeck.slides.find((slide) => slide.id === activeSlideId);
    const validIds = new Set(activeSlide?.elements.map((element) => element.id) ?? []);
    setState({
      ...state,
      deck: nextDeck,
      activeSlideId,
      selectedElementIds: state.selectedElementIds.filter((id) => validIds.has(id)),
      saveStatus: "saving",
      saveError: null,
      history: { past, future: [] },
    });
  }

  function activeSlide(): Slide | undefined {
    return state.deck.slides.find((slide) => slide.id === state.activeSlideId);
  }

  function updateSlideElements(
    slideId: string,
    updater: (elements: SlideElement[]) => SlideElement[],
    options?: CommandOptions,
  ): void {
    command((deck) => {
      let changed = false;
      const slides = deck.slides.map((slide) => {
        if (slide.id !== slideId) return slide;
        const elements = updater(slide.elements);
        if (elements === slide.elements) return slide;
        changed = true;
        return { ...slide, elements };
      });
      if (!changed) return deck;
      return touchDeck({ ...deck, slides });
    }, options);
  }

  function updateActiveElements(
    updater: (elements: SlideElement[]) => SlideElement[],
    options?: CommandOptions,
  ): void {
    updateSlideElements(state.activeSlideId, updater, options);
  }

  function addElementAndSelect(element: SlideElement): void {
    updateActiveElements((elements) => [...elements, element]);
    setState({
      ...state,
      selectedElementIds: [element.id],
      inspectorTab: "design",
    });
  }

  return {
    getState(): EditorState {
      return state;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    renameDeck(name: string): void {
      command((deck) => renameDeckModel(deck, name));
    },
    setTheme(themeId: Deck["themeId"]): void {
      command((deck) => (deck.themeId === themeId ? deck : touchDeck({ ...deck, themeId })));
    },
    setActiveSlide(slideId: string): void {
      if (!state.deck.slides.some((slide) => slide.id === slideId)) return;
      lastCoalesce = null;
      setState({
        ...state,
        activeSlideId: slideId,
        selectedElementIds: [],
        inspectorTab: state.inspectorTab,
      });
    },
    setInspectorTab(tab: EditorState["inspectorTab"]): void {
      setState({ ...state, inspectorTab: tab });
    },
    addSlide(layout: LayoutId = "statement"): void {
      const slide = createSlideFromLayout(layout, uid);
      command((deck) => touchDeck({ ...deck, slides: [...deck.slides, slide] }));
      setState({ ...state, activeSlideId: slide.id, selectedElementIds: [] });
    },
    duplicateSlide(slideId: string): void {
      const sourceIndex = state.deck.slides.findIndex((slide) => slide.id === slideId);
      const source = state.deck.slides[sourceIndex];
      if (!source) return;
      const copy: Slide = {
        id: uid("slide"),
        elements: structuredClone(source.elements).map((element) => ({
          ...element,
          id: uid("el"),
        })),
      };
      command((deck) => {
        const slides = [...deck.slides];
        slides.splice(sourceIndex + 1, 0, copy);
        return touchDeck({ ...deck, slides });
      });
      setState({ ...state, activeSlideId: copy.id, selectedElementIds: [] });
    },
    deleteSlide(slideId: string): void {
      if (state.deck.slides.length <= 1) return;
      command((deck) => touchDeck({ ...deck, slides: deck.slides.filter((slide) => slide.id !== slideId) }));
    },
    deleteSlides(slideIds: string[]): void {
      const removing = new Set(slideIds);
      const remaining = state.deck.slides.filter((slide) => !removing.has(slide.id));
      if (remaining.length === 0 || remaining.length === state.deck.slides.length) return;
      const activeIndex = state.deck.slides.findIndex((slide) => slide.id === state.activeSlideId);
      const activeRemoved = removing.has(state.activeSlideId);
      command((deck) =>
        touchDeck({ ...deck, slides: deck.slides.filter((slide) => !removing.has(slide.id)) }),
      );
      if (activeRemoved) {
        const nextActive = remaining[Math.min(Math.max(activeIndex, 0), remaining.length - 1)];
        if (nextActive) {
          setState({
            ...state,
            activeSlideId: nextActive.id,
            selectedElementIds: [],
          });
        }
      }
    },
    duplicateSlides(slideIds: string[]): string[] {
      const selected = new Set(slideIds);
      const copies: string[] = [];
      const slides: Slide[] = [];
      for (const slide of state.deck.slides) {
        slides.push(slide);
        if (!selected.has(slide.id)) continue;
        const copy: Slide = {
          id: uid("slide"),
          elements: structuredClone(slide.elements).map((element) => ({
            ...element,
            id: uid("el"),
          })),
        };
        copies.push(copy.id);
        slides.push(copy);
      }
      if (copies.length === 0) return [];
      command((deck) => touchDeck({ ...deck, slides }));
      setState({
        ...state,
        activeSlideId: copies[0] ?? state.activeSlideId,
        selectedElementIds: [],
      });
      return copies;
    },
    moveSlide(slideId: string, toIndex: number): void {
      const fromIndex = state.deck.slides.findIndex((slide) => slide.id === slideId);
      if (fromIndex < 0) return;
      const target = clamp(toIndex, 0, state.deck.slides.length - 1);
      if (target === fromIndex) return;
      command((deck) => {
        const slides = [...deck.slides];
        const [moved] = slides.splice(fromIndex, 1);
        if (!moved) return deck;
        slides.splice(target, 0, moved);
        return touchDeck({ ...deck, slides });
      });
    },
    moveSlideBy(slideId: string, delta: number): void {
      const fromIndex = state.deck.slides.findIndex((slide) => slide.id === slideId);
      if (fromIndex < 0) return;
      const target = clamp(fromIndex + delta, 0, state.deck.slides.length - 1);
      if (target === fromIndex) return;
      command((deck) => {
        const slides = [...deck.slides];
        const [moved] = slides.splice(fromIndex, 1);
        if (!moved) return deck;
        slides.splice(target, 0, moved);
        return touchDeck({ ...deck, slides });
      });
    },
    selectElement(elementId: string | null, additive = false): void {
      if (elementId === null) {
        setState({ ...state, selectedElementIds: [] });
        return;
      }
      const slide = activeSlide();
      if (!slide?.elements.some((element) => element.id === elementId)) return;
      if (additive) {
        const exists = state.selectedElementIds.includes(elementId);
        setState({
          ...state,
          selectedElementIds: exists
            ? state.selectedElementIds.filter((id) => id !== elementId)
            : [...state.selectedElementIds, elementId],
        });
      } else if (!state.selectedElementIds.includes(elementId)) {
        setState({ ...state, selectedElementIds: [elementId] });
      }
    },
    setSelectedElements(ids: string[]): void {
      setState({ ...state, selectedElementIds: ids });
    },
    patchElement(
      elementId: string,
      patch: Partial<SlideElement>,
      options?: { coalesce?: boolean },
    ): void {
      const keys = Object.keys(patch).sort().join(",");
      updateActiveElements(
        (elements) => {
          let changed = false;
          const next = elements.map((element) => {
            if (element.id !== elementId) return element;
            changed = true;
            return { ...element, ...patch } as SlideElement;
          });
          return changed ? next : elements;
        },
        options?.coalesce === false
          ? undefined
          : { coalesceKey: `element:${elementId}:${keys}` },
      );
    },
    replaceElements(slideId: string, elements: SlideElement[]): void {
      updateSlideElements(slideId, () => elements);
    },
    addText(preset: TextElement["preset"] = "title"): void {
      addElementAndSelect(createDefaultText(preset));
    },
    addShape(): void {
      addElementAndSelect(createDefaultShape());
    },
    addChart(): void {
      addElementAndSelect(createDefaultChart());
    },
    addImage(assetId: string, alt: string): void {
      const element: ImageElement = {
        id: uid("el"),
        type: "image",
        assetId,
        source: "upload",
        fit: "cover",
        focalPoint: { x: 0.5, y: 0.5 },
        radius: 8,
        x: 12,
        y: 20,
        w: 76,
        h: 40,
        alt,
      };
      addElementAndSelect(element);
    },
    applyLayout(layout: LayoutId): void {
      const elements = createLayoutElements(layout, uid);
      updateActiveElements(() => elements);
      setState({
        ...state,
        selectedElementIds: [],
        inspectorTab: "design",
      });
    },
    deleteElement(elementId: string): void {
      updateActiveElements((elements) => {
        if (!elements.some((element) => element.id === elementId)) return elements;
        return elements.filter((element) => element.id !== elementId);
      });
      setState({
        ...state,
        selectedElementIds: state.selectedElementIds.filter((id) => id !== elementId),
      });
    },
    deleteSelected(): void {
      const selected = new Set(state.selectedElementIds);
      if (selected.size === 0) return;
      updateActiveElements((elements) => elements.filter((element) => !selected.has(element.id)));
      setState({ ...state, selectedElementIds: [] });
    },
    duplicateSelected(): void {
      const selected = new Set(state.selectedElementIds);
      if (selected.size === 0) return;
      const copies: SlideElement[] = [];
      updateActiveElements((elements) => {
        const next = [...elements];
        for (const element of elements) {
          if (!selected.has(element.id)) continue;
          const copy = cloneElementWithOffset(element, 3);
          copies.push(copy);
          next.push(copy);
        }
        return next;
      });
      if (copies.length > 0) {
        setState({ ...state, selectedElementIds: copies.map((copy) => copy.id) });
      }
    },
    copySelection(): boolean {
      const selected = new Set(state.selectedElementIds);
      if (selected.size === 0) return false;
      const slide = activeSlide();
      if (!slide) return false;
      clipboard = slide.elements
        .filter((element) => selected.has(element.id))
        .map((element) => structuredClone(element));
      return clipboard.length > 0;
    },
    pasteClipboard(): void {
      if (clipboard.length === 0) return;
      const pasted = clipboard.map((element) => cloneElementWithOffset(element, 2));
      updateActiveElements((elements) => [...elements, ...pasted]);
      clipboard = pasted.map((element) => structuredClone(element));
      setState({
        ...state,
        selectedElementIds: pasted.map((element) => element.id),
        inspectorTab: "design",
      });
    },
    moveSelectedBy(dx: number, dy: number): void {
      const selected = new Set(state.selectedElementIds);
      if (selected.size === 0) return;
      updateActiveElements(
        (elements) =>
          elements.map((element) => {
            if (!selected.has(element.id)) return element;
            return {
              ...element,
              x: clamp(element.x + dx, 0, 100 - element.w),
              y: clamp(element.y + dy, 0, 100 - element.h),
            } as SlideElement;
          }),
        { coalesceKey: `move:${[...selected].sort().join(",")}` },
      );
    },
    centerSelected(axis: "h" | "v" | "both"): void {
      const selected = new Set(state.selectedElementIds);
      if (selected.size === 0) return;
      updateActiveElements((elements) =>
        elements.map((element) => {
          if (!selected.has(element.id)) return element;
          const next = { ...element };
          if (axis === "h" || axis === "both") next.x = 50 - next.w / 2;
          if (axis === "v" || axis === "both") next.y = 50 - next.h / 2;
          return next as SlideElement;
        }),
      );
    },
    reorderElement(elementId: string, direction: "forward" | "backward"): void {
      updateActiveElements((elements) => {
        const index = elements.findIndex((element) => element.id === elementId);
        if (index < 0) return elements;
        const target = index + (direction === "forward" ? 1 : -1);
        if (target < 0 || target >= elements.length) return elements;
        const next = [...elements];
        const [moved] = next.splice(index, 1);
        if (!moved) return elements;
        next.splice(target, 0, moved);
        return next;
      });
    },
    toggleVisibility(elementId: string): void {
      updateActiveElements((elements) =>
        elements.map((element) =>
          element.id === elementId
            ? ({ ...element, visible: element.visible === false } as SlideElement)
            : element,
        ),
      );
    },
    toggleLock(elementId: string): void {
      updateActiveElements((elements) =>
        elements.map((element) =>
          element.id === elementId
            ? ({ ...element, locked: !element.locked } as SlideElement)
            : element,
        ),
      );
    },
    moveElement(elementId: string, targetId: string): void {
      updateActiveElements((elements) => {
        const fromIndex = elements.findIndex((element) => element.id === elementId);
        const targetIndex = elements.findIndex((element) => element.id === targetId);
        if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return elements;
        const next = [...elements];
        const [moved] = next.splice(fromIndex, 1);
        if (!moved) return elements;
        next.splice(targetIndex, 0, moved);
        return next;
      });
    },
    hasClipboard(): boolean {
      return clipboard.length > 0;
    },
    selectAllElements(): void {
      const slide = activeSlide();
      if (!slide) return;
      setState({ ...state, selectedElementIds: slide.elements.map((element) => element.id) });
    },
    undo(): void {
      const previous = state.history.past[state.history.past.length - 1];
      if (!previous) return;
      lastCoalesce = null;
      const activeSlideId = previous.slides.some((slide) => slide.id === state.activeSlideId)
        ? state.activeSlideId
        : initialSlideId(previous);
      const slide = previous.slides.find((item) => item.id === activeSlideId);
      const validIds = new Set(slide?.elements.map((element) => element.id) ?? []);
      setState({
        ...state,
        deck: previous,
        activeSlideId,
        selectedElementIds: state.selectedElementIds.filter((id) => validIds.has(id)),
        saveStatus: "saving",
        saveError: null,
        history: {
          past: state.history.past.slice(0, -1),
          future: [state.deck, ...state.history.future],
        },
      });
    },
    redo(): void {
      const next = state.history.future[0];
      if (!next) return;
      lastCoalesce = null;
      const activeSlideId = next.slides.some((slide) => slide.id === state.activeSlideId)
        ? state.activeSlideId
        : initialSlideId(next);
      const slide = next.slides.find((item) => item.id === activeSlideId);
      const validIds = new Set(slide?.elements.map((element) => element.id) ?? []);
      setState({
        ...state,
        deck: next,
        activeSlideId,
        selectedElementIds: state.selectedElementIds.filter((id) => validIds.has(id)),
        saveStatus: "saving",
        saveError: null,
        history: {
          past: [...state.history.past, state.deck].slice(-HISTORY_LIMIT),
          future: state.history.future.slice(1),
        },
      });
    },
    setSaveStatus(status: SaveStatus, error: string | null = null): void {
      setState({ ...state, saveStatus: status, saveError: error });
    },
    markSaved(): void {
      setState({ ...state, saveStatus: "saved", saveError: null });
    },
  };
}

export function useEditorStore(store: EditorStore): EditorState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
