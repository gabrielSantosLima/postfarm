import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Badge } from "../components/Badge";
import { Button, IconButton } from "../components/Button";
import { Field, Select, TextInput } from "../components/Field";
import { Icon, type IconName } from "../components/Icon";
import { ThemePicker } from "../components/ThemePicker";
import { useToast } from "../components/Toast";
import { en } from "../i18n/en";
import { createImageAsset } from "../images/repository";
import { clamp, elementLabel } from "../lib/geometry";
import type {
  ChartElement,
  ShapeElement,
  SlideElement,
  TextElement,
} from "../model/types";
import { LAYOUT_IDS } from "../slides/layouts";
import { THEME_LIST, THEMES } from "../themes/themes";
import type { EditorState, EditorStore } from "./store";

type InspectorProps = {
  store: EditorStore;
  state: EditorState;
};

const LAYOUT_LABELS = {
  cover: en.editor.layoutCover,
  statement: en.editor.layoutStatement,
  bullets: en.editor.layoutBullets,
  chart: en.editor.layoutChart,
  quote: en.editor.layoutQuote,
  cta: en.editor.layoutCta,
} as const;

const PRESET_LABELS: Record<TextElement["preset"], string> = {
  kicker: en.editor.presetKicker,
  title: en.editor.presetTitle,
  subtitle: en.editor.presetSubtitle,
  body: en.editor.presetBody,
  quote: en.editor.presetQuote,
  caption: en.editor.presetCaption,
  stat: en.editor.presetStat,
  page: en.editor.presetPage,
  pill: en.editor.presetPill,
};

const TEXT_PRESETS = Object.keys(PRESET_LABELS) as TextElement["preset"][];

function NumberInput({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value)));
  useEffect(() => {
    setDraft(String(Math.round(value)));
  }, [value]);
  function commit() {
    const parsed = Number.parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(Math.round(value)));
      return;
    }
    const next = clamp(parsed, min, max);
    setDraft(String(Math.round(next)));
    if (Math.abs(next - value) > 0.001) onCommit(next);
  }
  return (
    <label className="mini-field">
      <span>{label}</span>
      <input
        className="input mini-input"
        type="number"
        aria-label={label}
        value={draft}
        min={min}
        max={max}
        step={1}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function DraftTextarea({
  id,
  label,
  value,
  rows,
  onCommit,
}: {
  id: string;
  label: string;
  value: string;
  rows: number;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  return (
    <Field label={label} htmlFor={id}>
      <textarea
        id={id}
        className="input textarea"
        rows={rows}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== value) onCommit(draft);
        }}
      />
    </Field>
  );
}

function DesignTab({ store, state }: InspectorProps) {
  const { deck, activeSlideId, selectedElementIds } = state;
  const { showToast } = useToast();
  const slide = deck.slides.find((item) => item.id === activeSlideId);
  const elements = slide?.elements ?? [];
  const selectedElements = elements.filter((element) => selectedElementIds.includes(element.id));
  const element = selectedElements.length === 1 ? selectedElements[0] : undefined;
  const theme = THEMES[deck.themeId];
  const slideIndex = deck.slides.findIndex((item) => item.id === activeSlideId);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imageModeRef = useRef<"add" | "replace">("add");
  const [imageBusy, setImageBusy] = useState(false);

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageBusy(true);
    try {
      const asset = await createImageAsset(file);
      const fallbackAlt = file.name.replace(/\.[^.]+$/, "");
      if (imageModeRef.current === "replace") {
        const current = store
          .getState()
          .deck.slides.find((item) => item.id === activeSlideId)
          ?.elements.find((item) => item.id === element?.id);
        if (current && current.type === "image") {
          store.patchElement(
            current.id,
            { assetId: asset.id, alt: current.alt || fallbackAlt },
            { coalesce: false },
          );
        } else {
          store.addImage(asset.id, fallbackAlt);
        }
      } else {
        store.addImage(asset.id, fallbackAlt);
      }
      showToast(en.toast.imageAdded, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : en.toast.imageFailed,
        "error",
      );
    } finally {
      setImageBusy(false);
      event.target.value = "";
    }
  }

  return (
    <div className="insp-content">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="visually-hidden"
        aria-label={en.editor.chooseImage}
        onChange={(event) => void handleImageFile(event)}
      />
      {element ? (
        <section className="insp-section" aria-label={en.editor.selection}>
          <div className="insp-section-head">
            <p className="insp-title">{en.editor.selection}</p>
            <Badge>{element.type}</Badge>
          </div>

          <div className="mini-grid">
            <NumberInput
              label={en.editor.x}
              value={element.x}
              min={0}
              max={100 - element.w}
              onCommit={(value) => store.patchElement(element.id, { x: value }, { coalesce: false })}
            />
            <NumberInput
              label={en.editor.y}
              value={element.y}
              min={0}
              max={100 - element.h}
              onCommit={(value) => store.patchElement(element.id, { y: value }, { coalesce: false })}
            />
            <NumberInput
              label={en.editor.width}
              value={element.w}
              min={5}
              max={100 - element.x}
              onCommit={(value) => store.patchElement(element.id, { w: value }, { coalesce: false })}
            />
            <NumberInput
              label={en.editor.height}
              value={element.h}
              min={5}
              max={100 - element.y}
              onCommit={(value) => store.patchElement(element.id, { h: value }, { coalesce: false })}
            />
          </div>

          {element.type === "text" ? (
            <>
              <Field label={en.editor.textLabel} htmlFor="elText">
                <textarea
                  id="elText"
                  className="input textarea"
                  rows={3}
                  value={element.preset === "page" ? "" : element.text}
                  disabled={element.preset === "page"}
                  placeholder={element.preset === "page" ? en.editor.pageTextHint : undefined}
                  onChange={(event) =>
                    store.patchElement(element.id, { text: event.target.value })
                  }
                />
              </Field>
              <div className="insp-row">
                <Field label={en.editor.presetLabel} htmlFor="elPreset">
                  <Select
                    id="elPreset"
                    value={element.preset}
                    onChange={(event) =>
                      store.patchElement(
                        element.id,
                        { preset: event.target.value as TextElement["preset"] },
                        { coalesce: false },
                      )
                    }
                  >
                    {TEXT_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {PRESET_LABELS[preset]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={en.editor.align} htmlFor="elAlign">
                  <Select
                    id="elAlign"
                    value={element.align}
                    onChange={(event) =>
                      store.patchElement(
                        element.id,
                        { align: event.target.value as TextElement["align"] },
                        { coalesce: false },
                      )
                    }
                  >
                    <option value="left">{en.editor.alignLeft}</option>
                    <option value="center">{en.editor.alignCenter}</option>
                    <option value="right">{en.editor.alignRight}</option>
                  </Select>
                </Field>
              </div>
              <label className="range-field">
                <span>
                  {en.editor.fontSize}
                  <strong>{Math.round(element.fontSize * 1000) / 10}%</strong>
                </span>
                <input
                  type="range"
                  min={0.014}
                  max={0.12}
                  step={0.002}
                  value={element.fontSize}
                  onChange={(event) =>
                    store.patchElement(element.id, { fontSize: Number(event.target.value) })
                  }
                />
              </label>
              <div className="insp-field">
                <span className="field-label">{en.editor.color}</span>
                <div className="swatch-row" role="group" aria-label={en.editor.color}>
                  {(
                    [
                      [undefined, en.editor.colorAuto, `linear-gradient(135deg, ${theme.swatches[0]}, ${theme.swatches[1]})`],
                      ["text", en.editor.colorText, theme.text],
                      ["accent", en.editor.colorAccent, theme.accent],
                      ["accent2", en.editor.colorAccent2, theme.accent2],
                      ["muted", en.editor.colorMuted, theme.muted],
                    ] as const
                  ).map(([role, label, color]) => (
                    <button
                      key={label}
                      type="button"
                      className="swatch-btn"
                      style={{ background: color }}
                      aria-label={label}
                      aria-pressed={element.color === role}
                      title={label}
                      onClick={() =>
                        store.patchElement(
                          element.id,
                          { color: role },
                          { coalesce: false },
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {element.type === "shape" ? (
            <>
              <div className="insp-row">
                <Field label={en.editor.shapeType} htmlFor="shapeType">
                  <Select
                    id="shapeType"
                    value={element.shape}
                    onChange={(event) =>
                      store.patchElement(
                        element.id,
                        { shape: event.target.value as ShapeElement["shape"] },
                        { coalesce: false },
                      )
                    }
                  >
                    <option value="rect">{en.editor.shapeRect}</option>
                    <option value="circle">{en.editor.shapeCircle}</option>
                  </Select>
                </Field>
                <Field label={en.editor.fill} htmlFor="shapeFill">
                  <Select
                    id="shapeFill"
                    value={element.fill}
                    onChange={(event) =>
                      store.patchElement(
                        element.id,
                        { fill: event.target.value },
                        { coalesce: false },
                      )
                    }
                  >
                    <option value="accent">{en.editor.fillAccent}</option>
                    <option value="accent2">{en.editor.fillAccent2}</option>
                    <option value="mist">{en.editor.fillMist}</option>
                    <option value="ink">{en.editor.fillInk}</option>
                  </Select>
                </Field>
              </div>
              <label className="range-field">
                <span>
                  {en.editor.radius}
                  <strong>{element.radius ?? 0}</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={element.radius ?? 0}
                  onChange={(event) =>
                    store.patchElement(element.id, { radius: Number(event.target.value) })
                  }
                />
              </label>
            </>
          ) : null}

          {element.type === "chart" ? <ChartControls store={store} element={element} /> : null}

          {element.type === "image" ? (
            <>
              <div className="insp-field">
                <span className="field-label">{en.editor.imageSection}</span>
                <Button
                  variant="secondary"
                  icon="image"
                  disabled={imageBusy}
                  onClick={() => {
                    imageModeRef.current = "replace";
                    imageInputRef.current?.click();
                  }}
                >
                  {imageBusy ? en.editor.imageLoading : en.editor.replaceImage}
                </Button>
              </div>
              <div className="insp-row">
                <Field label={en.editor.imageFit} htmlFor="imageFit">
                  <Select
                    id="imageFit"
                    value={element.fit}
                    onChange={(event) =>
                      store.patchElement(
                        element.id,
                        { fit: event.target.value as "cover" | "contain" },
                        { coalesce: false },
                      )
                    }
                  >
                    <option value="cover">{en.editor.fitCover}</option>
                    <option value="contain">{en.editor.fitContain}</option>
                  </Select>
                </Field>
                <label className="range-field">
                  <span>
                    {en.editor.radius}
                    <strong>{element.radius ?? 0}</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={element.radius ?? 0}
                    onChange={(event) =>
                      store.patchElement(element.id, { radius: Number(event.target.value) })
                    }
                  />
                </label>
              </div>
              <label className="range-field">
                <span>
                  {en.editor.focalX}
                  <strong>{Math.round((element.focalPoint?.x ?? 0.5) * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={element.focalPoint?.x ?? 0.5}
                  onChange={(event) =>
                    store.patchElement(element.id, {
                      focalPoint: {
                        x: Number(event.target.value),
                        y: element.focalPoint?.y ?? 0.5,
                      },
                    })
                  }
                />
              </label>
              <label className="range-field">
                <span>
                  {en.editor.focalY}
                  <strong>{Math.round((element.focalPoint?.y ?? 0.5) * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={element.focalPoint?.y ?? 0.5}
                  onChange={(event) =>
                    store.patchElement(element.id, {
                      focalPoint: {
                        x: element.focalPoint?.x ?? 0.5,
                        y: Number(event.target.value),
                      },
                    })
                  }
                />
              </label>
              <Field label={en.editor.imageAlt} htmlFor="imageAlt">
                <TextInput
                  id="imageAlt"
                  value={element.alt}
                  onChange={(event) =>
                    store.patchElement(element.id, { alt: event.target.value })
                  }
                />
              </Field>
            </>
          ) : null}

          <div className="action-row">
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
            <IconButton
              icon="duplicate"
              label={en.editor.duplicateElement}
              onClick={() => store.duplicateSelected()}
            />
            <IconButton
              icon="forward"
              label={en.editor.bringForward}
              onClick={() => store.reorderElement(element.id, "forward")}
            />
            <IconButton
              icon="backward"
              label={en.editor.sendBackward}
              onClick={() => store.reorderElement(element.id, "backward")}
            />
            <IconButton
              icon="delete"
              label={en.editor.deleteElement}
              tone="danger"
              onClick={() => store.deleteSelected()}
            />
          </div>
        </section>
      ) : selectedElements.length > 1 ? (
        <section className="insp-section" aria-label={en.editor.selection}>
          <div className="insp-section-head">
            <p className="insp-title">{en.editor.selection}</p>
            <Badge>{selectedElements.length}</Badge>
          </div>
          <div className="action-row">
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
            <IconButton
              icon="duplicate"
              label={en.editor.duplicateElement}
              onClick={() => store.duplicateSelected()}
            />
            <IconButton
              icon="delete"
              label={en.editor.deleteElement}
              tone="danger"
              onClick={() => store.deleteSelected()}
            />
          </div>
        </section>
      ) : (
        <p className="muted insp-hint">{en.editor.noSelectionHint}</p>
      )}

      <section className="insp-section" aria-label={en.editor.addElement}>
        <p className="insp-title">{en.editor.addElement}</p>
        <div className="add-grid">
          <button
            type="button"
            className="add-btn"
            title={en.editor.addText}
            aria-label={en.editor.addText}
            onClick={() => store.addText("title")}
          >
            <Icon name="text" />
            <span>{en.editor.addText.replace("Add ", "")}</span>
          </button>
          <button
            type="button"
            className="add-btn"
            title={en.editor.addBodyText}
            aria-label={en.editor.addBodyText}
            onClick={() => store.addText("body")}
          >
            <Icon name="text" />
            <span>Body</span>
          </button>
          <button
            type="button"
            className="add-btn"
            title={en.editor.addImage}
            aria-label={en.editor.addImage}
            disabled={imageBusy}
            onClick={() => {
              imageModeRef.current = "add";
              imageInputRef.current?.click();
            }}
          >
            <Icon name="image" />
            <span>Image</span>
          </button>
          <button
            type="button"
            className="add-btn"
            title={en.editor.addShape}
            aria-label={en.editor.addShape}
            onClick={() => store.addShape()}
          >
            <Icon name="shape" />
            <span>Shape</span>
          </button>
          <button
            type="button"
            className="add-btn"
            title={en.editor.addChart}
            aria-label={en.editor.addChart}
            onClick={() => store.addChart()}
          >
            <Icon name="chart" />
            <span>Chart</span>
          </button>
        </div>
      </section>

      <section className="insp-section" aria-label={en.editor.layoutSection}>
        <p className="insp-title">{en.editor.layoutSection}</p>
        <div className="layout-grid">
          {LAYOUT_IDS.map((layout) => (
            <button
              key={layout}
              type="button"
              className="layout-btn"
              title={en.editor.applyLayout.replace("{layout}", LAYOUT_LABELS[layout])}
              onClick={() => store.applyLayout(layout)}
            >
              {LAYOUT_LABELS[layout]}
            </button>
          ))}
        </div>
        <p className="caption">{en.editor.layoutHint}</p>
      </section>

      <section className="insp-section" aria-label={en.editor.themeLabel}>
        <p className="insp-title">{en.editor.themeLabel}</p>
        <ThemePicker
          value={deck.themeId}
          onChange={(themeId) => store.setTheme(themeId)}
        />
      </section>

      <section className="insp-section" aria-label={en.editor.slideSection}>
        <p className="insp-title">{en.editor.slideSection}</p>
        <div className="action-row">
          <IconButton
            icon="chevronUp"
            label={en.editor.moveSlideEarlier}
            disabled={slideIndex <= 0}
            onClick={() => store.moveSlideBy(activeSlideId, -1)}
          />
          <IconButton
            icon="chevronDown"
            label={en.editor.moveSlideLater}
            disabled={slideIndex >= deck.slides.length - 1}
            onClick={() => store.moveSlideBy(activeSlideId, 1)}
          />
          <IconButton
            icon="duplicate"
            label={en.editor.duplicateSlideShort}
            onClick={() => store.duplicateSlide(activeSlideId)}
          />
          <IconButton
            icon="delete"
            label={en.editor.deleteSlideShort}
            tone="danger"
            disabled={deck.slides.length <= 1}
            onClick={() => store.deleteSlide(activeSlideId)}
          />
        </div>
        <p className="caption">{en.editor.keyboardHint}</p>
      </section>
    </div>
  );
}

function ChartControls({ store, element }: { store: EditorStore; element: ChartElement }) {
  function commitLabels(value: string) {
    const labels = value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    store.patchElement(element.id, { labels }, { coalesce: false });
  }
  function commitValues(value: string) {
    const values = value
      .split("\n")
      .map((line) => Number(line.trim()))
      .filter((value) => Number.isFinite(value));
    store.patchElement(element.id, { values }, { coalesce: false });
  }
  return (
    <>
      <div className="insp-row">
        <Field label={en.editor.chartType} htmlFor="chartType">
          <Select
            id="chartType"
            value={element.chart}
            onChange={(event) =>
              store.patchElement(
                element.id,
                { chart: event.target.value as ChartElement["chart"] },
                { coalesce: false },
              )
            }
          >
            <option value="bar">{en.editor.chartBar}</option>
            <option value="line">{en.editor.chartLine}</option>
            <option value="donut">{en.editor.chartDonut}</option>
            <option value="stat">{en.editor.chartStat}</option>
          </Select>
        </Field>
        <Field label={en.editor.chartTitle} htmlFor="chartTitle">
          <TextInput
            id="chartTitle"
            value={element.title}
            onChange={(event) =>
              store.patchElement(element.id, { title: event.target.value })
            }
          />
        </Field>
      </div>
      <DraftTextarea
        id="chartLabels"
        label={en.editor.chartLabels}
        value={element.labels.join("\n")}
        rows={3}
        onCommit={commitLabels}
      />
      <DraftTextarea
        id="chartValues"
        label={en.editor.chartValues}
        value={element.values.join("\n")}
        rows={3}
        onCommit={commitValues}
      />
    </>
  );
}

function ThemeTab({ store, state }: InspectorProps) {
  return (
    <div className="insp-content">
      <section className="insp-section">
        <p className="insp-title">{en.editor.themeLabel}</p>
        <p className="caption">{en.editor.themeHint}</p>
        <div className="theme-grid" role="group" aria-label={en.editor.themeLabel}>
          {THEME_LIST.map((theme) => {
            const selected = state.deck.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`theme-card${selected ? " selected" : ""}`}
                aria-pressed={selected}
                onClick={() => store.setTheme(theme.id)}
              >
                <span
                  className="theme-mini"
                  style={{ background: theme.bg, color: theme.text }}
                  aria-hidden="true"
                >
                  <span style={{ color: theme.accent }}>CAROUSEL</span>
                  <strong>{theme.name}</strong>
                  <i style={{ background: theme.accent2 }} />
                </span>
                <span className="theme-card-text">
                  <strong>{theme.name}</strong>
                  <small>{theme.description}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function layerIcon(type: SlideElement["type"]): IconName {
  if (type === "text") return "text";
  if (type === "shape") return "shape";
  if (type === "chart") return "chart";
  return "image";
}

function LayersTab({ store, state }: InspectorProps) {
  const slide = state.deck.slides.find((item) => item.id === state.activeSlideId);
  if (!slide || slide.elements.length === 0) {
    return (
      <div className="insp-content">
        <p className="muted insp-hint">{en.editor.elementsEmpty}</p>
      </div>
    );
  }
  return (
    <div className="insp-content">
      <section className="insp-section">
        <p className="insp-title">{en.editor.layersTab}</p>
        <div className="layer-list">
          {[...slide.elements].reverse().map((element) => {
            const selected = state.selectedElementIds.includes(element.id);
            return (
              <div
                key={element.id}
                className={`layer-row${selected ? " selected" : ""}`}
              >
                <button
                  type="button"
                  className="layer-main"
                  aria-pressed={selected}
                  onClick={(event) => store.selectElement(element.id, event.shiftKey)}
                >
                  <Icon name={layerIcon(element.type)} size={14} />
                  <span>{elementLabel(element)}</span>
                </button>
                <IconButton
                  icon={element.visible === false ? "eyeOff" : "eye"}
                  label={en.editor.toggleVisibility}
                  onClick={() => store.toggleVisibility(element.id)}
                />
                <IconButton
                  icon="delete"
                  label={en.editor.deleteLayer}
                  tone="danger"
                  onClick={() => store.deleteElement(element.id)}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function Inspector({ store, state }: InspectorProps) {
  const tabs = [
    ["design", en.editor.designTab, "tune"],
    ["theme", en.editor.themeTab, "palette"],
    ["layers", en.editor.layersTab, "layers"],
  ] as const;

  return (
    <aside className="inspector" aria-label="Inspector">
      <div className="insp-tabs" role="tablist" aria-label="Inspector sections">
        {tabs.map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="insp-tab"
            aria-selected={state.inspectorTab === id}
            onClick={() => store.setInspectorTab(id)}
          >
            <Icon name={icon} size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="insp-body">
        {state.inspectorTab === "design" ? <DesignTab store={store} state={state} /> : null}
        {state.inspectorTab === "theme" ? <ThemeTab store={store} state={state} /> : null}
        {state.inspectorTab === "layers" ? <LayersTab store={store} state={state} /> : null}
      </div>
    </aside>
  );
}
