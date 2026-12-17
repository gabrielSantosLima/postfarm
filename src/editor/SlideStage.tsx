import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Icon } from "../components/Icon";
import { clamp, MIN_ELEMENT_SIZE } from "../lib/geometry";
import type {
  ChartElement,
  Deck,
  Slide,
  SlideElement,
  TextElement,
} from "../model/types";
import { THEMES } from "../themes/themes";
import type { EditorStore } from "./store";

type Rect = { x: number; y: number; w: number; h: number };
type Handle = "nw" | "ne" | "sw" | "se";

type DragState = {
  mode: "move" | "resize";
  elementId: string;
  handle: Handle | null;
  origin: Rect;
  startX: number;
  startY: number;
  canvasWidth: number;
  canvasHeight: number;
  moved: boolean;
  preview: Rect;
  guides: { vertical: boolean; horizontal: boolean };
};

type SlideStageProps = {
  deck: Deck;
  slide: Slide;
  slideIndex: number;
  store: EditorStore;
  selectedIds: string[];
  editingId: string | null;
  onEditingChange: (id: string | null) => void;
};

const HANDLE_DIRECTIONS: Record<Handle, { sx: number; sy: number }> = {
  nw: { sx: -1, sy: -1 },
  ne: { sx: 1, sy: -1 },
  sw: { sx: -1, sy: 1 },
  se: { sx: 1, sy: 1 },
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

function ChartView({ element, deck }: { element: ChartElement; deck: Deck }) {
  const theme = THEMES[deck.themeId];
  const values = element.values.map(Number).filter((value) => Number.isFinite(value));
  const labels = element.labels;
  const max = Math.max(...values, 1);

  if (element.chart === "stat") {
    return (
      <div className="stage-chart-stat">
        <span>{values[0] ?? 0}%</span>
        <small>{labels[0] ?? ""}</small>
      </div>
    );
  }

  if (element.chart === "line") {
    const points = values
      .map((value, index) => {
        const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
        const y = 50 - (value / max) * 40;
        return `${x},${y}`;
      })
      .join(" ");
    return (
      <svg className="stage-chart-svg" viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label={element.title || "Line chart"}>
        <line x1="0" y1="50" x2="100" y2="50" stroke={theme.border} strokeWidth="0.6" />
        <polyline points={points} fill="none" stroke={theme.chart[0]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((value, index) => {
          const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
          const y = 50 - (value / max) * 40;
          return <circle key={index} cx={x} cy={y} r="1.6" fill={theme.chart[1]} />;
        })}
      </svg>
    );
  }

  if (element.chart === "donut") {
    const total = values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
    const first = Math.max(0, values[0] ?? 0);
    const circumference = 2 * Math.PI * 20;
    const dash = (first / total) * circumference;
    return (
      <svg className="stage-chart-svg stage-chart-svg-contained" viewBox="0 0 100 60" role="img" aria-label={element.title || "Donut chart"}>
        <circle cx="50" cy="30" r="20" fill="none" stroke={theme.border} strokeWidth="11" />
        <circle
          cx="50"
          cy="30"
          r="20"
          fill="none"
          stroke={theme.chart[0]}
          strokeWidth="11"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform="rotate(-90 50 30)"
        />
        <text x="50" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill={theme.text}>
          {Math.round((first / total) * 100)}%
        </text>
      </svg>
    );
  }

  const count = values.length || 1;
  const barWidth = 100 / count;
  return (
    <svg className="stage-chart-svg" viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label={element.title || "Bar chart"}>
      <line x1="0" y1="50" x2="100" y2="50" stroke={theme.border} strokeWidth="0.6" />
      {values.map((value, index) => {
        const height = (Math.max(0, value) / max) * 40;
        return (
          <rect
            key={index}
            x={index * barWidth + 2}
            y={50 - height}
            width={Math.max(barWidth - 4, 1)}
            height={height}
            fill={theme.chart[index % theme.chart.length] ?? theme.accent}
          />
        );
      })}
    </svg>
  );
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
  onEditingChange,
}: SlideStageProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const onEditingChangeRef = useRef(onEditingChange);
  onEditingChangeRef.current = onEditingChange;
  useEffect(() => {
    onEditingChangeRef.current(null);
  }, [slide.id]);

  function startDrag(
    event: ReactPointerEvent,
    element: SlideElement,
    mode: "move" | "resize",
    handle: Handle | null,
  ) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const origin: Rect = { x: element.x, y: element.y, w: element.w, h: element.h };
    const initial: DragState = {
      mode,
      elementId: element.id,
      handle,
      origin,
      startX: event.clientX,
      startY: event.clientY,
      canvasWidth: rect.width,
      canvasHeight: rect.height,
      moved: false,
      preview: origin,
      guides: { vertical: false, horizontal: false },
    };
    dragRef.current = initial;
    setDrag(initial);

    function handleMove(pointerEvent: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const pixelDx = pointerEvent.clientX - current.startX;
      const pixelDy = pointerEvent.clientY - current.startY;
      if (!current.moved && Math.hypot(pixelDx, pixelDy) < 2) return;
      const dx = (pixelDx / current.canvasWidth) * 100;
      const dy = (pixelDy / current.canvasHeight) * 100;
      const next: DragState = { ...current, moved: true };

      if (current.mode === "move") {
        let x = clamp(current.origin.x + dx, 0, 100 - current.origin.w);
        let y = clamp(current.origin.y + dy, 0, 100 - current.origin.h);
        const thresholdX = (8 / current.canvasWidth) * 100;
        const thresholdY = (8 / current.canvasHeight) * 100;
        const centerX = x + current.origin.w / 2;
        const centerY = y + current.origin.h / 2;
        const snapX = Math.abs(centerX - 50) <= thresholdX;
        const snapY = Math.abs(centerY - 50) <= thresholdY;
        if (snapX) x = 50 - current.origin.w / 2;
        if (snapY) y = 50 - current.origin.h / 2;
        next.preview = { x, y, w: current.origin.w, h: current.origin.h };
        next.guides = { vertical: snapX, horizontal: snapY };
      } else {
        const direction = current.handle ? HANDLE_DIRECTIONS[current.handle] : { sx: 1, sy: 1 };
        let { x, y, w, h } = current.origin;
        if (direction.sx > 0) {
          w = clamp(current.origin.w + dx, MIN_ELEMENT_SIZE, 100 - current.origin.x);
        } else {
          const left = clamp(current.origin.x + dx, 0, current.origin.x + current.origin.w - MIN_ELEMENT_SIZE);
          w = current.origin.x + current.origin.w - left;
          x = left;
        }
        if (direction.sy > 0) {
          h = clamp(current.origin.h + dy, MIN_ELEMENT_SIZE, 100 - current.origin.y);
        } else {
          const top = clamp(current.origin.y + dy, 0, current.origin.y + current.origin.h - MIN_ELEMENT_SIZE);
          h = current.origin.y + current.origin.h - top;
          y = top;
        }
        next.preview = { x, y, w, h };
        next.guides = { vertical: false, horizontal: false };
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
      if (!current?.moved) return;
      const liveSlide = store
        .getState()
        .deck.slides.find((item) => item.id === slide.id);
      if (!liveSlide) return;
      const nextElements = liveSlide.elements.map((item) =>
        item.id === current.elementId
          ? ({ ...item, ...current.preview } as SlideElement)
          : item,
      );
      store.replaceElements(slide.id, nextElements);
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

  function renderElement(element: SlideElement) {
    if (element.visible === false) return null;
    const selected = selectedIds.includes(element.id);
    const editing = editingId === element.id;
    const rect =
      drag && drag.elementId === element.id ? drag.preview : element;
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
            if (text !== element.text) store.patchElement(element.id, { text }, { coalesce: false });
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
          <ChartView element={element} deck={deck} />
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
      body = (
        <div className="stage-el-image">
          <Icon name="image" size={22} />
          <span>Image</span>
        </div>
      );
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
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if (editing) return;
          if (event.shiftKey) {
            store.selectElement(element.id, true);
            return;
          }
          if (!selected) store.selectElement(element.id, false);
          onEditingChange(null);
          startDrag(event, element, "move", null);
        }}
        onDoubleClick={(event) => {
          if (element.type !== "text" || element.preset === "page" || element.locked) return;
          event.preventDefault();
          event.stopPropagation();
          store.selectElement(element.id, false);
          onEditingChange(element.id);
        }}
      >
        {body}
        {selected && !editing && !element.locked ? (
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

  return (
    <div
      ref={canvasRef}
      className={`slide-canvas stage-canvas-interactive theme-${deck.themeId}`}
      style={{ aspectRatio: `${deck.canvas.width} / ${deck.canvas.height}` }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (editingId) return;
        store.selectElement(null);
      }}
    >
      {slide.elements.map(renderElement)}
      <div className={`guides${drag?.moved ? " is-dragging" : ""}`} aria-hidden="true">
        <span className={`guide guide-v${drag?.guides.vertical ? " active" : ""}`} />
        <span className={`guide guide-h${drag?.guides.horizontal ? " active" : ""}`} />
        <span
          className={`guide-center${
            drag?.guides.vertical && drag?.guides.horizontal ? " active" : ""
          }`}
        />
      </div>
    </div>
  );
}
