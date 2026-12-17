import { useSyncExternalStore } from "react";
import { renameDeck as renameDeckModel, touchDeck } from "../model/decks";
import type { Deck, Slide } from "../model/types";
import { createSlideFromLayout, type LayoutId } from "../slides/layouts";
import { uid } from "../lib/id";

const HISTORY_LIMIT = 50;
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

export type EditorStore = ReturnType<typeof createEditorStore>;

function initialSlideId(deck: Deck): string {
  return deck.slides[0]?.id ?? "";
}

export function createEditorStore(initialDeck: Deck) {
  let state: EditorState = {
    deck: initialDeck,
    activeSlideId: initialSlideId(initialDeck),
    selectedElementIds: [],
    inspectorTab: "design",
    zoom: 1,
    saveStatus: "saved",
    saveError: null,
    history: { past: [], future: [] },
  };
  const listeners = new Set<() => void>();

  function setState(next: EditorState): void {
    state = next;
    for (const listener of listeners) listener();
  }

  function command(update: (deck: Deck) => Deck): void {
    const nextDeck = update(state.deck);
    if (nextDeck === state.deck) return;
    const past = [...state.history.past, state.deck].slice(-HISTORY_LIMIT);
    const activeSlideId = nextDeck.slides.some((slide) => slide.id === state.activeSlideId)
      ? state.activeSlideId
      : initialSlideId(nextDeck);
    setState({
      ...state,
      deck: nextDeck,
      activeSlideId,
      selectedElementIds: state.selectedElementIds.filter((id) =>
        nextDeck.slides.some((slide) => slide.elements.some((element) => element.id === id)),
      ),
      saveStatus: "saving",
      saveError: null,
      history: { past, future: [] },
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
      setState({ ...state, activeSlideId: slideId, selectedElementIds: [] });
    },
    setInspectorTab(tab: EditorState["inspectorTab"]): void {
      setState({ ...state, inspectorTab: tab });
    },
    addSlide(layout: LayoutId = "statement"): void {
      const slide = createSlideFromLayout(layout, uid);
      command((deck) => touchDeck({ ...deck, slides: [...deck.slides, slide] }));
      setState({ ...state, activeSlideId: slide.id });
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
      setState({ ...state, activeSlideId: copy.id });
    },
    deleteSlide(slideId: string): void {
      if (state.deck.slides.length <= 1) return;
      command((deck) => touchDeck({ ...deck, slides: deck.slides.filter((slide) => slide.id !== slideId) }));
    },
    undo(): void {
      const previous = state.history.past[state.history.past.length - 1];
      if (!previous) return;
      setState({
        ...state,
        deck: previous,
        activeSlideId: previous.slides.some((slide) => slide.id === state.activeSlideId)
          ? state.activeSlideId
          : initialSlideId(previous),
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
      setState({
        ...state,
        deck: next,
        activeSlideId: next.slides.some((slide) => slide.id === state.activeSlideId)
          ? state.activeSlideId
          : initialSlideId(next),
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
