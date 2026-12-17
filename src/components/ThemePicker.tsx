import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { en } from "../i18n/en";
import type { ThemeId } from "../model/types";
import { THEME_LIST, THEMES } from "../themes/themes";
import { Icon } from "./Icon";

type ThemePickerProps = {
  value: ThemeId;
  onChange: (themeId: ThemeId) => void;
};

export function ThemePicker({ value, onChange }: ThemePickerProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 310 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const current = THEMES[value];

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(310, window.innerWidth - 16);
    const height = popover?.offsetHeight ?? 360;
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 6);
    }
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    setPosition({ top, left, width });
  }, []);

  const openPicker = useCallback(() => {
    const index = THEME_LIST.findIndex((theme) => theme.id === value);
    setActiveIndex(index >= 0 ? index : 0);
    setOpen(true);
  }, [value]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const option = optionRefs.current[activeIndex];
    option?.focus();
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    }
    function handleViewportChange() {
      updatePosition();
    }
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, activeIndex, updatePosition, close]);

  function moveActive(nextIndex: number) {
    const count = THEME_LIST.length;
    const next = ((nextIndex % count) + count) % count;
    setActiveIndex(next);
    optionRefs.current[next]?.focus();
  }

  function applyTheme(index: number) {
    const theme = THEME_LIST[index];
    if (!theme) return;
    onChange(theme.id);
    close(true);
  }

  function handleListKeyDown(event: ReactKeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(activeIndex - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveActive(THEME_LIST.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      applyTheme(activeIndex);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    }
  }

  return (
    <div className="theme-picker">
      <button
        ref={triggerRef}
        type="button"
        className="theme-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (open) close(false);
          else openPicker();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            if (!open) {
              event.preventDefault();
              openPicker();
            }
          }
        }}
      >
        <span className="theme-trigger-stack" aria-hidden="true">
          {current.swatches.map((swatch) => (
            <i key={swatch} style={{ background: swatch }} />
          ))}
        </span>
        <span className="theme-trigger-text">
          <strong>{current.name}</strong>
          <small>{current.description}</small>
        </span>
        <Icon name="chevronDown" size={14} />
      </button>

      {open
        ? createPortal(
            <div
              ref={popoverRef}
              id={listboxId}
              className="theme-popover"
              role="listbox"
              aria-label={en.editor.themeLabel}
              style={{ top: position.top, left: position.left, width: position.width }}
              onKeyDown={handleListKeyDown}
            >
              <div className="theme-popover-head">
                <span>{en.editor.themeLabel}</span>
                <span>{THEME_LIST.length} themes</span>
              </div>
              {THEME_LIST.map((theme, index) => {
                const selected = theme.id === value;
                return (
                  <button
                    key={theme.id}
                    ref={(node) => {
                      optionRefs.current[index] = node;
                    }}
                    type="button"
                    className="theme-option"
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => applyTheme(index)}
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
                    <span className="theme-option-text">
                      <strong>{theme.name}</strong>
                      <small>{theme.description}</small>
                      <span className="theme-option-swatches" aria-hidden="true">
                        {theme.swatches.map((swatch) => (
                          <i key={swatch} style={{ background: swatch }} />
                        ))}
                      </span>
                    </span>
                    <Icon
                      name="check"
                      size={14}
                      className="theme-option-check"
                    />
                  </button>
                );
              })}
              <div className="theme-popover-foot">{en.editor.themeHint}</div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
