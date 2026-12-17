import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { en } from "../i18n/en";
import { clamp, MIN_ELEMENT_SIZE } from "../lib/geometry";
import type { Deck, Slide, SlideElement, TextElement } from "../model/types";
import { ChartGraphic } from "../slides/ChartGraphic";
import { CanvasContextMenu } from "./CanvasContextMenu";
import type { EditorStore } from "./store";

type Rect = { x: number; y: number; w: number; h: number };
type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const HANDLE_DIRECTIONS: Record<Handle, { sx: -1 | 0 | 1; sy: -1 | 0 | 1 }> = {
  nw: { sx: -1, sy: -1 },
  n: { sx: 0, sy: -1 },
  ne: { sx: 1, sy: -1 },
  e: { sx: 1, sy: 0 },
  se: { sx: 1, sy: 1 },
  s: { sx: 0, sy: 1 },
  sw: { sx: -1, sy: 1 },
  w: { sx: -1, sy: 0 },
};

const SNAP_TARGETS_SLIDE = [0, 50, 100];

type DragState = {
  mode: "move" | "resize";
  primaryId: string;
  elementIds: string[];
  handle: Handle | null;
  origins: Record<string, Rect>;
  otherRects: Rect[];
  startX: number;
  startY: number;
  canvasWidth: number;
  canvasHeight: number;
  moved: boolean;
  wasSelected: boolean;
  previews: Record<string, Rect>;
  guides: { vertical: number[]; horizontal: number[] };
};

type MarqueeState = {
  startX: number;
  startY: number;
  additive: boolean;
  moved: boolean;
  rect: Rect;
};

type SlideStageProps = {
  deck: Deck;
  slide: Slide;
  slideIndex: number;
  store: EditorStore;
  selectedIds: string[];
  editingId: string | null;
  assetUrls: Record<string, string>;
  onEditingChange: (id: string | null) => void;
};

function resolveColor(value: string | undefined, fallback = "var(--s-text)"): string {
  if (!value) return fallback;
  if (value === "text" || value === "ink") return "var(--s-text)";
  if (value === "accent") return "var(--s-accent)";
  if (value === "accent2") return "var(--s-accent-2)";
  if (value === "muted") return "var(--s-muted)";
  if (value === "mist") return "var(--s-border)";
  return value;
}

function resolveFill(value: string | undefined): string {
  if (!value) return "var(--s-accent)";
  if (value === "accent") return "var(--s-accent)";
  if (value === "accent2") return "var(--s-accent-2)";
  if (value === "mist") return "var(--s-border)";
  if (value === "ink" || value === "text") return "var(--s-text)";
  return value;
}

function defaultTextColor(preset: TextElement["preset"]): string {
  if (preset === "pill") return "var(--s-bg)";
  if (preset === "kicker" || preset === "stat") return "var(--s-accent)";
  if (preset === "subtitle" || preset === "caption" || preset === "body" || preset === "page") {
    return "var(--s-muted)";
  }
  return "var(--s-text)";
}

function displayText(element: TextElement, slideIndex: number, slideCount: number): string {
  if (element.preset === "page") {
    return `${String(slideIndex + 1).padStart(2, "0")} / ${String(slideCount).padStart(2, "0")}`;
  }
  return element.text;
}

function snapAxis(
  edges: number[],
  targets: number[],
  threshold: number,
): { delta: number; lines: number[] } {
  let bestDelta = 0;
  let bestDistance = threshold + Number.EPSILON;
  for (const edge of edges) {
    for (const target of targets) {
      const distance = Math.abs(target - edge);
      if (distance <= threshold && distance < bestDistance) {
        bestDistance = distance;
        bestDelta = target - edge;
      }
    }
  }
  if (bestDistance > threshold) return { delta: 0, lines: [] };
  const lines = new Set<number>();
  for (const edge of edges) {
    const moved = edge + bestDelta;
    for (const target of targets) {
      if (Math.abs(moved - target) < 0.02) lines.add(Math.round(target * 100) / 100);
    }
  }
  return { delta: bestDelta, lines: [...lines].sort((a, b) => a - b) };
}

function xTargets(rects: Rect[]): number[] {
  const values = [...SNAP_TARGETS_SLIDE];
  for (const rect of rects) {
    values.push(rect.x, rect.x + rect.w / 2, rect.x + rect.w);
  }
  return values;
}

function yTargets(rects: Rect[]): number[] {
  const values = [...SNAP_TARGETS_SLIDE];
  for (const rect of rects) {
    values.push(rect.y, rect.y + rect.h / 2, rect.y + rect.h);
  }
  return values;
}

function EditableText({
  element,
  text,
  editing,
  style,
  onCommit,
  onCancel,
}: {
  element: TextElement;
  text: string;
  editing: boolean;
  style: CSSProperties;
  onCommit: (text: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!editing) return;
    const node = ref.current;
    if (!node) return;
    cancelledRef.current = false;
    node.textContent = text;
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [editing, text]);

  return (
    <div
      ref={ref}
      className={`stage-el-text-inner preset-${element.preset}`}
      style={style}
      contentEditable={editing && element.preset !== "page"}
      suppressContentEditableWarning
      spellCheck={false}
      onBlur={(event) => {
        if (!editing) return;
        if (cancelledRef.current) return;
        const next = event.currentTarget.innerText.replace(/\n+$/, "");
        onCommit(next);
      }}
      onKeyDown={(event) => {
        if (!editing) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          cancelledRef.current = true;
          event.currentTarget.blur();
          onCancel();
        } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    >
      {editing && element.preset !== "page" ? undefined : text}
    </div>
  );
}

export function SlideStage({
  deck,
  slide,
  slideIndex,
  store,
  selectedIds,
  editingId,
  assetUrls,
  onEditingChange,
}: SlideStageProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; elementId: string | null } | null>(
    null,
  );

  const onEditingChangeRef = useRef(onEditingChange);
  onEditingChangeRef.current = onEditingChange;
  useEffect(() => {
    onEditingChangeRef.current(null);
  }, [slide.id]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  function startDrag(
    event: ReactPointerEvent,
    element: SlideElement,
    mode: "move" | "resize",
    handle: Handle | null,
  ) {
    const canvas = canvasRef.current;
    if (!canvas || element.locked) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const liveSlide = store.getState().deck.slides.find((item) => item.id === slide.id);
    if (!liveSlide) return;
    const liveElement = liveSlide.elements.find((item) => item.id === element.id) ?? element;
    const wasSelected = selectedIds.includes(liveElement.id);
    const targetIds =
      mode === "move" && wasSelected && selectedIds.length > 1
        ? selectedIds.filter((id) => liveSlide.elements.some((item) => item.id === id))
        : [liveElement.id];
    const origins: Record<string, Rect> = {};
    for (const id of targetIds) {
      const item = liveSlide.elements.find((candidate) => candidate.id === id);
      if (item) origins[id] = { x: item.x, y: item.y, w: item.w, h: item.h };
    }
    const otherRects = liveSlide.elements
      .filter(
        (item) =>
          item.visible !== false && !targetIds.includes(item.id),
      )
      .map((item) => ({ x: item.x, y: item.y, w: item.w, h: item.h }));
    const initial: DragState = {
      mode,
      primaryId: liveElement.id,
      elementIds: targetIds,
      handle,
      origins,
      otherRects,
      startX: event.clientX,
      startY: event.clientY,
      canvasWidth: rect.width,
      canvasHeight: rect.height,
      moved: false,
      wasSelected,
      previews: { ...origins },
      guides: { vertical: [], horizontal: [] },
    };
    dragRef.current = initial;
    setDrag(initial);

    function handleMove(pointerEvent: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const pixelDx = pointerEvent.clientX - current.startX;
      const pixelDy = pointerEvent.clientY - current.startY;
      if (!current.moved && Math.hypot(pixelDx, pixelDy) < 2) return;
      let dx = (pixelDx / current.canvasWidth) * 100;
      let dy = (pixelDy / current.canvasHeight) * 100;
      const thresholdX = (8 / current.canvasWidth) * 100;
      const thresholdY = (8 / current.canvasHeight) * 100;
      const next: DragState = { ...current, moved: true };

      if (current.mode === "move") {
        const primary = current.origins[current.primaryId];
        if (!primary) return;
        if (pointerEvent.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        let x = clamp(primary.x + dx, 0, 100 - primary.w);
        let y = clamp(primary.y + dy, 0, 100 - primary.h);
        let vertical: number[] = [];
        let horizontal: number[] = [];
        if (!pointerEvent.altKey) {
          const xSnap = snapAxis(
            [x, x + primary.w / 2, x + primary.w],
            xTargets(current.otherRects),
            thresholdX,
          );
          const ySnap = snapAxis(
            [y, y + primary.h / 2, y + primary.h],
            yTargets(current.otherRects),
            thresholdY,
          );
          x = clamp(x + xSnap.delta, 0, 100 - primary.w);
          y = clamp(y + ySnap.delta, 0, 100 - primary.h);
          vertical = xSnap.lines;
          horizontal = ySnap.lines;
        }
        let actualDx = x - primary.x;
        let actualDy = y - primary.y;
        if (current.elementIds.length > 1) {
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (const id of current.elementIds) {
            const r = current.origins[id];
            if (!r) continue;
            minX = Math.min(minX, r.x);
            maxX = Math.max(maxX, r.x + r.w);
            minY = Math.min(minY, r.y);
            maxY = Math.max(maxY, r.y + r.h);
          }
          actualDx = clamp(actualDx, -minX, 100 - maxX);
          actualDy = clamp(actualDy, -minY, 100 - maxY);
        }
        const previews: Record<string, Rect> = {};
        for (const id of current.elementIds) {
          const origin = current.origins[id];
          if (!origin) continue;
          previews[id] = {
            x: origin.x + actualDx,
            y: origin.y + actualDy,
            w: origin.w,
            h: origin.h,
          };
        }
        next.previews = previews;
        next.guides = { vertical, horizontal };
      } else {
        const origin = current.origins[current.primaryId];
        if (!origin) return;
        const direction = current.handle
          ? HANDLE_DIRECTIONS[current.handle]
          : { sx: 1, sy: 1 };
        let x = origin.x;
        let y = origin.y;
        let w = origin.w;
        let h = origin.h;
        const { sx, sy } = direction;
        if (sx > 0) w = clamp(origin.w + dx, MIN_ELEMENT_SIZE, 100 - origin.x);
        else if (sx < 0) {
          const left = clamp(origin.x + dx, 0, origin.x + origin.w - MIN_ELEMENT_SIZE);
          w = origin.x + origin.w - left;
          x = left;
        }
        if (sy > 0) h = clamp(origin.h + dy, MIN_ELEMENT_SIZE, 100 - origin.y);
        else if (sy < 0) {
          const top = clamp(origin.y + dy, 0, origin.y + origin.h - MIN_ELEMENT_SIZE);
          h = origin.y + origin.h - top;
          y = top;
        }
        if (pointerEvent.shiftKey && sx !== 0 && sy !== 0) {
          const ratio = origin.w / origin.h;
          if (w / origin.w > h / origin.h) h = w / ratio;
          else w = h * ratio;
          const maxW = sx > 0 ? 100 - origin.x : origin.x + origin.w;
          const maxH = sy > 0 ? 100 - origin.y : origin.y + origin.h;
          if (w > maxW) {
            w = maxW;
            h = w / ratio;
          }
          if (h > maxH) {
            h = maxH;
            w = h * ratio;
          }
          if (sx < 0) x = origin.x + origin.w - w;
          if (sy < 0) y = origin.y + origin.h - h;
        }
        let vertical: number[] = [];
        let horizontal: number[] = [];
        if (!pointerEvent.altKey) {
          if (sx !== 0) {
            const edge = sx > 0 ? x + w : x;
            const snap = snapAxis([edge], xTargets(current.otherRects), thresholdX);
            if (snap.delta !== 0) {
              if (sx > 0) w = clamp(w + snap.delta, MIN_ELEMENT_SIZE, 100 - origin.x);
              else {
                const left = clamp(x + snap.delta, 0, origin.x + origin.w - MIN_ELEMENT_SIZE);
                w = origin.x + origin.w - left;
                x = left;
              }
              vertical = snap.lines;
            }
          }
          if (sy !== 0) {
            const edge = sy > 0 ? y + h : y;
            const snap = snapAxis([edge], yTargets(current.otherRects), thresholdY);
            if (snap.delta !== 0) {
              if (sy > 0) h = clamp(h + snap.delta, MIN_ELEMENT_SIZE, 100 - origin.y);
              else {
                const top = clamp(y + snap.delta, 0, origin.y + origin.h - MIN_ELEMENT_SIZE);
                h = origin.y + origin.h - top;
                y = top;
              }
              horizontal = snap.lines;
            }
          }
        }
        next.previews = { [current.primaryId]: { x, y, w, h } };
        next.guides = { vertical, horizontal };
      }
      dragRef.current = next;
      setDrag(next);
    }

    function handleUp() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      cleanupRef.current = null;
      const current = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!current) return;
      if (current.moved) {
        const live = store.getState().deck.slides.find((item) => item.id === slide.id);
        if (!live) return;
        const updated = live.elements.map((item) => {
          const preview = current.previews[item.id];
          return preview ? ({ ...item, ...preview } as SlideElement) : item;
        });
        store.replaceElements(slide.id, updated);
        return;
      }
      if (
        current.mode === "move" &&
        current.wasSelected &&
        current.elementIds.length === 1
      ) {
        const live = store.getState().deck.slides.find((item) => item.id === slide.id);
        const target = live?.elements.find((item) => item.id === current.primaryId);
        if (
          target &&
          target.type === "text" &&
          target.preset !== "page" &&
          !target.locked
        ) {
          onEditingChangeRef.current(target.id);
        }
      }
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      dragRef.current = null;
    };
  }

  function startMarquee(event: ReactPointerEvent<HTMLDivElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const additive = event.shiftKey;
    const initial: MarqueeState = {
      startX: event.clientX,
      startY: event.clientY,
      additive,
      moved: false,
      rect: { x: 0, y: 0, w: 0, h: 0 },
    };
    marqueeRef.current = initial;

    function handleMove(pointerEvent: PointerEvent) {
      const current = marqueeRef.current;
      if (!current) return;
      if (
        !current.moved &&
        Math.hypot(pointerEvent.clientX - current.startX, pointerEvent.clientY - current.startY) <
          3
      ) {
        return;
      }
      const x1 = clamp(((current.startX - rect.left) / rect.width) * 100, 0, 100);
      const y1 = clamp(((current.startY - rect.top) / rect.height) * 100, 0, 100);
      const x2 = clamp(((pointerEvent.clientX - rect.left) / rect.width) * 100, 0, 100);
      const y2 = clamp(((pointerEvent.clientY - rect.top) / rect.height) * 100, 0, 100);
      const next: MarqueeState = {
        ...current,
        moved: true,
        rect: {
          x: Math.min(x1, x2),
          y: Math.min(y1, y2),
          w: Math.abs(x2 - x1),
          h: Math.abs(y2 - y1),
        },
      };
      marqueeRef.current = next;
      setMarquee(next);
    }

    function handleUp() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      cleanupRef.current = null;
      const current = marqueeRef.current;
      marqueeRef.current = null;
      setMarquee(null);
      if (!current) return;
      if (!current.moved) {
        store.selectElement(null);
        return;
      }
      const live = store.getState().deck.slides.find((item) => item.id === slide.id);
      if (!live) return;
      const selection = current.rect;
      const hits = live.elements
        .filter((item) => item.visible !== false)
        .filter(
          (item) =>
            item.x < selection.x + selection.w &&
            item.x + item.w > selection.x &&
            item.y < selection.y + selection.h &&
            item.y + item.h > selection.y,
        )
        .map((item) => item.id);
      const merged = current.additive
        ? Array.from(new Set([...store.getState().selectedElementIds, ...hits]))
        : hits;
      store.setSelectedElements(merged);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      marqueeRef.current = null;
    };
  }

  function renderElement(element: SlideElement) {
    if (element.visible === false) return null;
    const selected = selectedIds.includes(element.id);
    const editing = editingId === element.id;
    const preview = drag?.previews[element.id];
    const rect = preview ?? { x: element.x, y: element.y, w: element.w, h: element.h };
    const style: CSSProperties = {
      left: `${rect.x}%`,
      top: `${rect.y}%`,
      width: `${rect.w}%`,
      height: `${rect.h}%`,
      opacity: element.opacity ?? 1,
      transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    };

    let body: ReactNode = null;
    if (element.type === "text") {
      const content = displayText(element, slideIndex, deck.slides.length);
      const color = element.color ? resolveColor(element.color) : defaultTextColor(element.preset);
      const textStyle: CSSProperties = {
        color,
        textAlign: element.align,
        fontSize:
          element.preset === "kicker" || element.preset === "page"
            ? `max(calc(${element.fontSize} * 100cqw), 12px)`
            : `calc(${element.fontSize} * 100cqw)`,
      };
      body = (
        <EditableText
          element={element}
          text={content}
          editing={editing}
          style={textStyle}
          onCommit={(text) => {
            if (text !== element.text) {
              store.patchElement(element.id, { text }, { coalesce: false });
            }
            onEditingChange(null);
          }}
          onCancel={() => onEditingChange(null)}
        />
      );
    } else if (element.type === "shape") {
      const shapeStyle: CSSProperties = {
        background: resolveFill(element.fill),
        borderRadius: element.shape === "circle" ? "50%" : `${element.radius ?? 0}px`,
      };
      body = <div className="stage-el-shape" style={shapeStyle} />;
    } else if (element.type === "chart") {
      body = (
        <div className="stage-el-chart">
          {element.title ? <div className="stage-chart-title">{element.title}</div> : null}
          <ChartGraphic element={element} deck={deck} />
          {element.chart !== "stat" ? (
            <div className="stage-chart-labels">
              {element.labels.map((label, index) => (
                <span key={index}>{label}</span>
              ))}
            </div>
          ) : null}
        </div>
      );
    } else {
      const url = assetUrls[element.assetId];
      if (url) {
        const focalX = element.focalPoint ? element.focalPoint.x * 100 : 50;
        const focalY = element.focalPoint ? element.focalPoint.y * 100 : 50;
        body = (
          <img
            className="stage-el-image-content"
            src={url}
            alt={element.alt}
            draggable={false}
            style={{
              objectFit: element.fit,
              objectPosition: `${focalX}% ${focalY}%`,
              borderRadius: `${element.radius ?? 0}px`,
            }}
          />
        );
      } else {
        body = (
          <div className="stage-el-image is-missing">
            <Icon name="image" size={22} />
            <span>Image missing</span>
          </div>
        );
      }
    }

    return (
      <div
        key={element.id}
        className={[
          "stage-el",
          `stage-el-${element.type}`,
          `preset-${element.type === "text" ? element.preset : "node"}`,
          selected ? "selected" : "",
          editing ? "is-editing" : "",
          element.locked ? "is-locked" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        data-element-id={element.id}
        style={style}
        role="button"
        tabIndex={selected ? 0 : -1}
        aria-label={element.type === "text" ? element.text || element.preset : element.type}
        aria-pressed={selected}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if (editing) return;
          if (event.shiftKey) {
            store.selectElement(element.id, true);
            return;
          }
          if (!selected) store.selectElement(element.id, false);
          onEditingChange(null);
          if (event.altKey && !element.locked) {
            if (!selected) store.selectElement(element.id, false);
            store.duplicateSelected();
            const state = store.getState();
            const newId = state.selectedElementIds[0];
            const liveSlide = state.deck.slides.find((item) => item.id === slide.id);
            const copy = liveSlide?.elements.find((item) => item.id === newId);
            if (copy) startDrag(event, copy, "move", null);
            return;
          }
          startDrag(event, element, "move", null);
        }}
        onDoubleClick={(event) => {
          if (element.type !== "text" || element.preset === "page" || element.locked) return;
          event.preventDefault();
          event.stopPropagation();
          store.selectElement(element.id, false);
          onEditingChange(element.id);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!selected) store.selectElement(element.id, false);
          setMenu({ x: event.clientX, y: event.clientY, elementId: element.id });
        }}
      >
        {body}
        {selected && !editing && !element.locked && selectedIds.length === 1 ? (
          <>
            {(Object.keys(HANDLE_DIRECTIONS) as Handle[]).map((handle) => (
              <span
                key={handle}
                className={`stage-handle stage-handle-${handle}`}
                data-handle={handle}
                aria-hidden="true"
                onPointerDown={(event) => startDrag(event, element, "resize", handle)}
              />
            ))}
          </>
        ) : null}
      </div>
    );
  }

  const selectedRects: Rect[] = [];
  const liveSlide = store.getState().deck.slides.find((item) => item.id === slide.id);
  for (const id of selectedIds) {
    const preview = drag?.previews[id];
    const element = liveSlide?.elements.find((item) => item.id === id);
    if (preview) selectedRects.push(preview);
    else if (element) {
      selectedRects.push({ x: element.x, y: element.y, w: element.w, h: element.h });
    }
  }
  const toolbarBounds = selectedRects.length
    ? selectedRects.reduce(
        (acc, rect) => ({
          x: Math.min(acc.x, rect.x),
          y: Math.min(acc.y, rect.y),
          right: Math.max(acc.right, rect.x + rect.w),
          bottom: Math.max(acc.bottom, rect.y + rect.h),
        }),
        { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity },
      )
    : null;
  const singleSelected =
    selectedIds.length === 1
      ? liveSlide?.elements.find((item) => item.id === selectedIds[0])
      : undefined;
  const showSelectionToolbar =
    toolbarBounds !== null &&
    !drag?.moved &&
    !marquee?.moved &&
    !editingId &&
    !(singleSelected?.locked ?? false);
  const toolbarBelow = toolbarBounds !== null && toolbarBounds.y < 9;
  const guides = drag?.moved ? drag.guides : { vertical: [], horizontal: [] };
  const primaryPreview = drag?.moved ? drag.previews[drag.primaryId] : undefined;
  const canvasWidthPx = deck.canvas.width;
  const canvasHeightPx = deck.canvas.height;
  const sizeLabel = primaryPreview
    ? drag?.mode === "resize"
      ? `${Math.round((primaryPreview.w / 100) * canvasWidthPx)} × ${Math.round(
          (primaryPreview.h / 100) * canvasHeightPx,
        )}`
      : `${Math.round((primaryPreview.x / 100) * canvasWidthPx)}, ${Math.round(
          (primaryPreview.y / 100) * canvasHeightPx,
        )}`
    : "";

  return (
    <>
      <div
        ref={canvasRef}
        className={[
          "slide-canvas",
          "stage-canvas-interactive",
          `theme-${deck.themeId}`,
          drag?.moved ? "is-dragging-el" : "",
          marquee?.moved ? "is-marqueeing" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={{ aspectRatio: `${deck.canvas.width} / ${deck.canvas.height}` }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if (event.target !== event.currentTarget) return;
          startMarquee(event);
        }}
        onContextMenu={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, elementId: null });
        }}
      >
        {slide.elements.map(renderElement)}
        {slide.elements.length === 0 ? (
          <div className="canvas-empty-hint" aria-hidden="true">
            <Icon name="text" size={20} />
            <span>{en.editor.emptySlideHint}</span>
          </div>
        ) : null}
        {showSelectionToolbar && toolbarBounds ? (
          <div
            className="selection-toolbar"
            role="toolbar"
            aria-label={en.editor.selection}
            style={{
              left: `${(toolbarBounds.x + toolbarBounds.right) / 2}%`,
              top: `${toolbarBelow ? toolbarBounds.bottom : toolbarBounds.y}%`,
              transform: toolbarBelow
                ? "translate(-50%, 8px)"
                : "translate(-50%, calc(-100% - 8px))",
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <IconButton
              icon="duplicate"
              label={en.editor.duplicateElement}
              tooltip={`${en.editor.duplicateElement} (Ctrl+D)`}
              onClick={() => store.duplicateSelected()}
            />
            {singleSelected &&
            singleSelected.type === "text" &&
            singleSelected.preset !== "page" ? (
              <IconButton
                icon="edit"
                label={en.editor.editText}
                tooltip={`${en.editor.editText} (Enter)`}
                onClick={() => onEditingChangeRef.current(singleSelected.id)}
              />
            ) : null}
            <span className="selection-toolbar-sep" aria-hidden="true" />
            <IconButton
              icon="centerH"
              label={en.editor.centerH}
              onClick={() => store.centerSelected("h")}
            />
            <IconButton
              icon="centerV"
              label={en.editor.centerV}
              onClick={() => store.centerSelected("v")}
            />
            {singleSelected ? (
              <>
                <span className="selection-toolbar-sep" aria-hidden="true" />
                <IconButton
                  icon="forward"
                  label={en.editor.bringForward}
                  tooltip={`${en.editor.bringForward} (Ctrl+])`}
                  onClick={() => store.reorderElement(singleSelected.id, "forward")}
                />
                <IconButton
                  icon="backward"
                  label={en.editor.sendBackward}
                  tooltip={`${en.editor.sendBackward} (Ctrl+[)`}
                  onClick={() => store.reorderElement(singleSelected.id, "backward")}
                />
              </>
            ) : null}
            <span className="selection-toolbar-sep" aria-hidden="true" />
            <IconButton
              icon="delete"
              label={en.editor.deleteElement}
              tooltip={`${en.editor.deleteElement} (Del)`}
              tone="danger"
              onClick={() => store.deleteSelected()}
            />
          </div>
        ) : null}
        <div
          className={`guides${drag?.moved ? " is-dragging" : ""}`}
          aria-hidden="true"
        >
          {guides.vertical.map((position) => (
            <span
              key={`v-${position}`}
              className="guide guide-v active"
              style={{ left: `${position}%` }}
            />
          ))}
          {guides.horizontal.map((position) => (
            <span
              key={`h-${position}`}
              className="guide guide-h active"
              style={{ top: `${position}%` }}
            />
          ))}
          {guides.vertical.includes(50) && guides.horizontal.includes(50) ? (
            <span className="guide-center active" />
          ) : null}
        </div>
        {marquee?.moved ? (
          <div
            className="marquee"
            style={{
              left: `${marquee.rect.x}%`,
              top: `${marquee.rect.y}%`,
              width: `${marquee.rect.w}%`,
              height: `${marquee.rect.h}%`,
            }}
            aria-hidden="true"
          />
        ) : null}
        {primaryPreview ? (
          <div
            className="size-badge"
            style={{
              left: `${clamp(primaryPreview.x, 0, 94)}%`,
              top: `${clamp(primaryPreview.y, 0, 94)}%`,
            }}
            aria-hidden="true"
          >
            {sizeLabel}
          </div>
        ) : null}
      </div>
      {menu ? (
        <CanvasContextMenu
          store={store}
          slide={slide}
          elementId={menu.elementId}
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          onEditText={(id) => {
            store.selectElement(id, false);
            onEditingChange(id);
          }}
        />
      ) : null}
    </>
  );
}
