import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { en } from "../i18n/en";
import type { EditorStore } from "./store";

type SlideContextMenuProps = {
  store: EditorStore;
  slideId: string;
  slideIndex: number;
  slideCount: number;
  x: number;
  y: number;
  onClose: () => void;
  onDelete: (slideId: string) => void;
};

export function SlideContextMenu({
  store,
  slideId,
  slideIndex,
  slideCount,
  x,
  y,
  onClose,
  onDelete,
}: SlideContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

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

  const items = [
    {
      label: en.editor.duplicateSlideShort,
      shortcut: "Ctrl+D",
      disabled: false,
      danger: false,
      run: () => store.duplicateSlide(slideId),
    },
    {
      label: en.editor.moveSlideEarlier,
      shortcut: "Alt+↑",
      disabled: slideIndex <= 0,
      danger: false,
      run: () => store.moveSlideBy(slideId, -1),
    },
    {
      label: en.editor.moveSlideLater,
      shortcut: "Alt+↓",
      disabled: slideIndex >= slideCount - 1,
      danger: false,
      run: () => store.moveSlideBy(slideId, 1),
    },
    {
      label: en.editor.deleteSlideShort,
      shortcut: "Del",
      disabled: slideCount <= 1,
      danger: true,
      run: () => onDelete(slideId),
    },
  ];

  const width = 220;
  const left = Math.max(8, Math.min(x, window.innerWidth - width - 8));
  const top = Math.max(8, Math.min(y, window.innerHeight - items.length * 34 - 24));

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      tabIndex={-1}
      style={{ left, top }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          className={`context-menu-item${item.danger ? " danger" : ""}`}
          disabled={item.disabled}
          onClick={() => {
            item.run();
            onClose();
          }}
        >
          <span>{item.label}</span>
          {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
        </button>
      ))}
    </div>,
    document.body,
  );
}
