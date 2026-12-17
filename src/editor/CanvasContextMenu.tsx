import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { en } from "../i18n/en";
import type { Slide } from "../model/types";
import type { EditorStore } from "./store";

type CanvasContextMenuProps = {
  store: EditorStore;
  slide: Slide;
  elementId: string | null;
  x: number;
  y: number;
  onClose: () => void;
  onEditText: (id: string) => void;
};

type MenuItem = {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  action: () => void;
};

export function CanvasContextMenu({
  store,
  slide,
  elementId,
  x,
  y,
  onClose,
  onEditText,
}: CanvasContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const element = elementId
    ? slide.elements.find((item) => item.id === elementId)
    : undefined;

  useEffect(() => {
    menuRef.current?.focus();
    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const items: MenuItem[] = [];
  if (element) {
    const isText = element.type === "text" && element.preset !== "page";
    if (isText) {
      items.push({
        label: en.editor.editText,
        shortcut: "Enter",
        action: () => onEditText(element.id),
      });
    }
    items.push({
      label: en.editor.duplicateElement,
      shortcut: "Ctrl+D",
      action: () => store.duplicateSelected(),
    });
    items.push({
      label: en.editor.copy,
      shortcut: "Ctrl+C",
      action: () => store.copySelection(),
    });
    items.push({
      label: en.editor.deleteElement,
      shortcut: "Del",
      danger: true,
      action: () => store.deleteSelected(),
    });
    items.push({
      label: en.editor.bringForward,
      shortcut: "Ctrl+]",
      separatorBefore: true,
      action: () => store.reorderElement(element.id, "forward"),
    });
    items.push({
      label: en.editor.sendBackward,
      shortcut: "Ctrl+[",
      action: () => store.reorderElement(element.id, "backward"),
    });
    items.push({
      label: en.editor.centerH,
      separatorBefore: true,
      action: () => store.centerSelected("h"),
    });
    items.push({
      label: en.editor.centerV,
      action: () => store.centerSelected("v"),
    });
    items.push({
      label: element.locked ? en.editor.unlockElement : en.editor.lockElement,
      separatorBefore: true,
      action: () => store.toggleLock(element.id),
    });
  } else {
    items.push({
      label: en.editor.paste,
      shortcut: "Ctrl+V",
      disabled: !store.hasClipboard(),
      action: () => store.pasteClipboard(),
    });
    items.push({
      label: en.editor.selectAll,
      shortcut: "Ctrl+A",
      action: () => store.selectAllElements(),
    });
    items.push({
      label: en.editor.addText,
      separatorBefore: true,
      action: () => store.addText("title"),
    });
    items.push({
      label: en.editor.addBodyText,
      action: () => store.addText("body"),
    });
    items.push({
      label: en.editor.addShape,
      action: () => store.addShape(),
    });
    items.push({
      label: en.editor.addChart,
      action: () => store.addChart(),
    });
  }

  const menuWidth = 220;
  const left = Math.min(x, window.innerWidth - menuWidth - 8);
  const estimatedHeight = items.length * 34 + 16;
  const top = Math.min(y, Math.max(8, window.innerHeight - estimatedHeight - 8));

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      tabIndex={-1}
      style={{ left: Math.max(8, left), top }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) => (
        <div key={item.label}>
          {item.separatorBefore ? <div className="context-menu-sep" role="separator" /> : null}
          <button
            type="button"
            role="menuitem"
            className={`context-menu-item${item.danger ? " danger" : ""}`}
            disabled={item.disabled}
            onClick={() => {
              item.action();
              onClose();
            }}
          >
            <span>{item.label}</span>
            {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
