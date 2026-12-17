import { useEffect, useRef } from "react";

export function TooltipLayer() {
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tooltipNode = tooltipRef.current;
    if (!tooltipNode) return;
    const tooltip = tooltipNode;
    let active: HTMLElement | null = null;

    function show(target: HTMLElement) {
      const text = target.dataset.tooltip;
      if (!text) return;
      active = target;
      tooltip.textContent = text;
      tooltip.hidden = false;
      const rect = target.getBoundingClientRect();
      const tipWidth = tooltip.offsetWidth;
      const tipHeight = tooltip.offsetHeight;
      let top = rect.bottom + 8;
      if (top + tipHeight > window.innerHeight - 8) {
        top = Math.max(8, rect.top - tipHeight - 8);
      }
      const left = Math.min(
        Math.max(8, rect.left + rect.width / 2 - tipWidth / 2),
        Math.max(8, window.innerWidth - tipWidth - 8),
      );
      tooltip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }

    function hide() {
      active = null;
      tooltip.hidden = true;
    }

    function findTarget(event: Event): HTMLElement | null {
      const target = event.target;
      if (!(target instanceof Element)) return null;
      return target.closest<HTMLElement>("[data-tooltip]");
    }

    function onPointerOver(event: PointerEvent) {
      const target = findTarget(event);
      if (!target) return;
      if (target !== active) show(target);
    }

    function onPointerOut(event: PointerEvent) {
      if (!active) return;
      const related = event.relatedTarget;
      if (related instanceof Node && active.contains(related)) return;
      hide();
    }

    function onFocusIn(event: FocusEvent) {
      const target = findTarget(event);
      if (target) show(target);
    }

    function onFocusOut() {
      hide();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") hide();
    }

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerout", onPointerOut);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("click", hide, true);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("click", hide, true);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  return <div ref={tooltipRef} className="app-tooltip" role="tooltip" hidden />;
}
