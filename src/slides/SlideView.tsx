import type { CSSProperties } from "react";
import { Icon } from "../components/Icon";
import type { Deck, Slide, SlideElement, TextElement } from "../model/types";
import { ChartGraphic } from "./ChartGraphic";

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

type SlideViewProps = {
  deck: Deck;
  slide: Slide;
  slideIndex: number;
  assetUrls: Record<string, string>;
  width?: number;
  height?: number;
  className?: string;
};

function renderElement(
  element: SlideElement,
  deck: Deck,
  slideIndex: number,
  slideCount: number,
  assetUrls: Record<string, string>,
) {
  if (element.visible === false) return null;
  const baseStyle: CSSProperties = {
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    opacity: element.opacity ?? 1,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
  };

  if (element.type === "text") {
    const text = displayText(element, slideIndex, slideCount);
    const color = element.color ? resolveColor(element.color) : defaultTextColor(element.preset);
    const textStyle: CSSProperties = {
      color,
      textAlign: element.align,
      fontSize:
        element.preset === "kicker" || element.preset === "page"
          ? `max(calc(${element.fontSize} * 100cqw), 12px)`
          : `calc(${element.fontSize} * 100cqw)`,
    };
    return (
      <div
        key={element.id}
        className={`stage-el stage-el-text preset-${element.preset}`}
        style={baseStyle}
      >
        <div className="stage-el-text-inner" style={textStyle}>
          {text}
        </div>
      </div>
    );
  }

  if (element.type === "shape") {
    return (
      <div key={element.id} className="stage-el stage-el-shape" style={baseStyle}>
        <div
          className="stage-el-shape"
          style={{
            background: resolveFill(element.fill),
            borderRadius: element.shape === "circle" ? "50%" : `${element.radius ?? 0}px`,
          }}
        />
      </div>
    );
  }

  if (element.type === "chart") {
    return (
      <div key={element.id} className="stage-el stage-el-chart-wrap" style={baseStyle}>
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
      </div>
    );
  }

  const url = assetUrls[element.assetId];
  if (!url) {
    return (
      <div key={element.id} className="stage-el" style={baseStyle}>
        <div className="stage-el-image">
          <Icon name="image" size={22} />
          <span>Image</span>
        </div>
      </div>
    );
  }

  const focalX = element.focalPoint ? element.focalPoint.x * 100 : 50;
  const focalY = element.focalPoint ? element.focalPoint.y * 100 : 50;
  return (
    <div key={element.id} className="stage-el stage-el-image-wrap" style={baseStyle}>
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
    </div>
  );
}

export function SlideView({
  deck,
  slide,
  slideIndex,
  assetUrls,
  width,
  height,
  className,
}: SlideViewProps) {
  const style: CSSProperties = {
    aspectRatio: width && height ? undefined : `${deck.canvas.width} / ${deck.canvas.height}`,
    width: width ? `${width}px` : "100%",
    height: height ? `${height}px` : undefined,
  };
  return (
    <div
      className={`slide-view theme-${deck.themeId}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {slide.elements.map((element) =>
        renderElement(element, deck, slideIndex, deck.slides.length, assetUrls),
      )}
    </div>
  );
}
