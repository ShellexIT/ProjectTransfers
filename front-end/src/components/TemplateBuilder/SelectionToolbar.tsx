// components/TemplateBuilder/SelectionToolbar.tsx
//
// FIX #2 — Toolbar hidden/clipped on left-edge selections:
//   The original component used `position: absolute` inside the
//   scrollable preview container with z-30. That z-index is
//   scoped to the container's stacking context, so the toolbar
//   was clipped by the right panel and header siblings.
//
//   Fix: render via ReactDOM.createPortal into document.body
//   and use `position: fixed` with raw viewport coordinates.
//   The position calculation already used getBoundingClientRect
//   so the switch to fixed + viewport coords is minimal.

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ScanSearch, X } from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";

interface SelectionToolbarProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  selectedText: string;
  isBlocked?: boolean;
  onCreateField: () => void;
  onClearSelection: () => void;
}

export default function SelectionToolbar({
  containerRef,
  selectedText,
  isBlocked = false,
  onCreateField,
  onClearSelection,
}: SelectionToolbarProps) {
  const { t } = useLanguageContext();
  const toolbarRef = useRef<HTMLDivElement>(null);

  // FIX #2 — positions are now viewport-relative (for `fixed`)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [adjustedLeft, setAdjustedLeft] = useState<number | null>(null);

  // Safe translation fallback
  const tSafe = (key: string, fallback: string): string => {
    const result = t(key);
    if (!result || result === key || result.startsWith("HighFidelityImport.") || result.startsWith("TemplateBuilder.")) {
      return fallback;
    }
    return result;
  };

  // FIX #2 — Calculate viewport-relative position from selection range
  useEffect(() => {
    if (!selectedText || !containerRef.current) {
      setPosition(null);
      setAdjustedLeft(null);
      return;
    }

    const sel = globalThis.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setPosition(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    if (rect.width === 0 && rect.height === 0) {
      setPosition(null);
      return;
    }

    // FIX #2 — Use viewport-relative coords (rect already is viewport-relative).
    // Position toolbar ~56px above the selection, centered horizontally.
    // Add window.scrollY/X in case the page is scrolled (fixed ignores scroll
    // but we keep the math correct for future ref).
    const TOOLBAR_OFFSET_ABOVE = 56;
    const top = rect.top - TOOLBAR_OFFSET_ABOVE;
    const left = rect.left + rect.width / 2;

    setPosition({
      top: Math.max(8, top),
      left,
    });
    setAdjustedLeft(null);
  }, [selectedText, containerRef]);

  // After render, clamp toolbar to viewport edges (not container edges now)
  useLayoutEffect(() => {
    if (!position || !toolbarRef.current) return;

    const toolbarWidth = toolbarRef.current.offsetWidth;
    const viewportWidth = window.innerWidth;
    const halfToolbar = toolbarWidth / 2;
    const padding = 12;

    let clamped = position.left;

    if (clamped - halfToolbar < padding) {
      clamped = halfToolbar + padding;
    }
    if (clamped + halfToolbar > viewportWidth - padding) {
      clamped = viewportWidth - halfToolbar - padding;
    }

    if (Math.abs(clamped - position.left) > 1) {
      setAdjustedLeft(clamped);
    }
  }, [position]);

  if (isBlocked || !selectedText || !position) return null;

  const displayText =
    selectedText.length > 30
      ? `${selectedText.slice(0, 27)}…`
      : selectedText;

  const finalLeft = adjustedLeft ?? position.left;

  // FIX #2 — Render into document.body via portal so the toolbar
  // escapes all ancestor stacking contexts and sits above everything.
  const toolbar = (
    <div
      ref={toolbarRef}
      // FIX #2 — `fixed` + high z-index ensures visibility above all panels
      className="fixed z-[9999] pointer-events-auto"
      style={{
        top: `${position.top}px`,
        left: `${finalLeft}px`,
        transform: "translateX(-50%)",
      }}
    >
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-card border border-border shadow-xl backdrop-blur-md selection-toolbar-animate">
        {/* Selected text pill */}
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-xs font-medium text-primary max-w-[180px]">
          <span className="selection-pulse-dot" />
          <span className="truncate">{displayText}</span>
        </span>

        {/* Create field button */}
        <button
          onClick={onCreateField}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                     bg-primary text-primary-foreground hover:bg-primary/90
                     transition-all duration-150 hover:shadow-md active:scale-95
                     whitespace-nowrap"
        >
          <ScanSearch className="w-3.5 h-3.5" />
          {tSafe("HighFidelityImport.actions.create_from_selection", "Create Field")}
        </button>

        {/* Dismiss */}
        <button
          onClick={onClearSelection}
          className="p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          aria-label={tSafe("HighFidelityImport.actions.clear_selection", "Clear selection")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Arrow pointer */}
      <div className="flex justify-center">
        <div className="w-3 h-3 bg-card border-r border-b border-border rotate-45 -mt-1.5" />
      </div>
    </div>
  );

  // FIX #2 — Portal to body; escapes all stacking contexts
  return createPortal(toolbar, document.body);
}
