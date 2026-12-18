import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { en } from "../i18n/en";

export type PaletteCommand = {
  id: string;
  group: string;
  label: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
};

export function CommandPalette({ open, commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter((command) => {
      const haystack = `${command.group} ${command.label} ${command.keywords ?? ""}`.toLowerCase();
      return needle.split(/\s+/).every((part) => haystack.includes(part));
    });
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    setQuery("");
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const active = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  if (!open) return null;

  const groups: Array<{ group: string; items: Array<{ command: PaletteCommand; index: number }> }> =
    [];
  filtered.forEach((command, index) => {
    const existing = groups.find((item) => item.group === command.group);
    if (existing) existing.items.push({ command, index });
    else groups.push({ group: command.group, items: [{ command, index }] });
  });

  function runAt(index: number) {
    const command = filtered[index];
    if (!command) return;
    onClose();
    command.run();
  }

  return createPortal(
    <div
      className="palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label={en.editor.commandPalette}
      >
        <div className="palette-input-row">
          <span className="palette-search-icon" aria-hidden="true">
            ⌘
          </span>
          <input
            ref={inputRef}
            className="palette-input"
            value={query}
            placeholder="Search or run a command…"
            aria-label="Search commands"
            aria-controls="command-palette-list"
            aria-activedescendant={
              filtered[activeIndex] ? `palette-item-${filtered[activeIndex]?.id}` : undefined
            }
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (filtered.length > 0) setActiveIndex((current) => (current + 1) % filtered.length);
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (filtered.length > 0) {
                  setActiveIndex((current) => (current - 1 + filtered.length) % filtered.length);
                }
              } else if (event.key === "Enter") {
                event.preventDefault();
                runAt(activeIndex);
              } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              } else if (event.key === "Tab") {
                event.preventDefault();
              }
            }}
          />
          <kbd className="palette-esc">Esc</kbd>
        </div>
        <div
          className="palette-list"
          id="command-palette-list"
          ref={listRef}
          role="listbox"
          aria-label="Commands"
        >
          {filtered.length === 0 ? (
            <p className="palette-empty">No commands match “{query}”.</p>
          ) : (
            groups.map((group) => (
              <div key={group.group} className="palette-group">
                <p className="palette-group-label">{group.group}</p>
                {group.items.map(({ command, index }) => (
                  <button
                    key={command.id}
                    id={`palette-item-${command.id}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={index === activeIndex}
                    data-active={index === activeIndex}
                    className="palette-item"
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runAt(index)}
                  >
                    <span>{command.label}</span>
                    {command.shortcut ? <kbd>{command.shortcut}</kbd> : null}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
        <div className="palette-foot">
          <span>↑↓ navigate</span>
          <span>↵ run</span>
          <span>Esc close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
