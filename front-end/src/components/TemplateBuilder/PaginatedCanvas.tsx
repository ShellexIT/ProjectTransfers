/* eslint-disable no-undef */
// components/TemplateBuilder/PaginatedCanvas.tsx
//
// Header/footer zones redesigned to work like Microsoft Word:
//  - Collapsed: clean read-only strip with label, always shows content preview
//  - Active:    full editor panel open, parent toolbar switches to target it
//  - Pages 2+:  always read-only HTML mirror, no interaction
//
// Removed: renderMiniToolbar (replaced by onHeaderClick / onFooterClick callbacks)

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { PageSettings } from "./pageSettings";
import { getEffectiveDimensions } from "./pageSettings";

interface PaginatedCanvasProps {
  editor: Editor | null;
  headerEditor: Editor | null;
  footerEditor: Editor | null;
  firstPageHeaderEditor?: Editor | null;
  firstPageFooterEditor?: Editor | null;
  firstPageDifferent: boolean;
  pageSettings: PageSettings;
  zoom: number;
  canvasStyle: React.CSSProperties;
  // eslint-disable-next-line no-unused-vars
  onPageCountChange?: (count: number) => void;
  /** Which zone is currently being edited — controlled by parent */
  activeZone: "header" | "footer" | null;
  /** Called when user clicks a header zone on page 1 */
  onHeaderClick: () => void;
  /** Called when user clicks a footer zone on page 1 */
  onFooterClick: () => void;
  /** Called when user clicks Close inside an active zone */
  onZoneClose: () => void;
}

const PPI = 96;
const ZONE_COLLAPSED_PX = 38;
const ZONE_ACTIVE_PX = 96;

export default function PaginatedCanvas({
  editor,
  headerEditor,
  footerEditor,
  firstPageHeaderEditor,
  firstPageFooterEditor,
  firstPageDifferent,
  pageSettings,
  zoom,
  canvasStyle,
  onPageCountChange,
  activeZone,
  onHeaderClick,
  onFooterClick,
  onZoneClose,
}: PaginatedCanvasProps) {
  const [pageCount, setPageCount] = useState(1);
  const observerRef = useRef<ResizeObserver | null>(null);
  const rafRef = useRef<number>(0);

  const headerZonePx = activeZone === "header" ? ZONE_ACTIVE_PX : ZONE_COLLAPSED_PX;
  const footerZonePx = activeZone === "footer" ? ZONE_ACTIVE_PX : ZONE_COLLAPSED_PX;

  const pageMetrics = useMemo(() => {
    const dims = getEffectiveDimensions(pageSettings);
    const pageHeightPx = dims.heightIn * PPI;
    const marginTopPx = pageSettings.margins.top * PPI;
    const marginBottomPx = pageSettings.margins.bottom * PPI;
    const contentHeightPx =
      pageHeightPx - marginTopPx - marginBottomPx - headerZonePx - footerZonePx;
    return {
      pageHeightPx,
      contentHeightPx: Math.max(contentHeightPx, 200),
    };
  }, [pageSettings, canvasStyle.width, headerZonePx, footerZonePx]);

  useEffect(() => {
    if (!editor?.view?.dom) return;
    const dom = editor.view.dom;

    const measure = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const pages = Math.max(1, Math.ceil(dom.scrollHeight / pageMetrics.contentHeightPx));
        setPageCount((prev) => {
          if (prev !== pages) { onPageCountChange?.(pages); return pages; }
          return prev;
        });
      });
    };

    observerRef.current = new ResizeObserver(measure);
    observerRef.current.observe(dom);
    editor.on("update", measure);
    measure();

    return () => {
      observerRef.current?.disconnect();
      editor.off("update", measure);
      cancelAnimationFrame(rafRef.current);
    };
  }, [editor, pageMetrics.contentHeightPx, onPageCountChange]);

  const pages = useMemo(() => Array.from({ length: pageCount }, (_, i) => i), [pageCount]);

  const getHeaderEditor = useCallback(
    (idx: number) => firstPageDifferent && idx === 0 ? (firstPageHeaderEditor || null) : headerEditor,
    [firstPageDifferent, firstPageHeaderEditor, headerEditor]
  );
  const getFooterEditor = useCallback(
    (idx: number) => firstPageDifferent && idx === 0 ? (firstPageFooterEditor || null) : footerEditor,
    [firstPageDifferent, firstPageFooterEditor, footerEditor]
  );

  const getHeaderLabel = (idx: number) =>
    firstPageDifferent && idx === 0 ? "First Page Header" : "Header";
  const getFooterLabel = (idx: number) =>
    firstPageDifferent && idx === 0 ? "First Page Footer" : "Footer";

  return (
    <div className="paginated-canvas-container">
      {pages.map((pageIndex) => {
        const isFirstPage = pageIndex === 0;
        const contentOffset = pageIndex * pageMetrics.contentHeightPx;
        const hEditor = getHeaderEditor(pageIndex);
        const fEditor = getFooterEditor(pageIndex);

        return (
          <div
            key={pageIndex}
            className="paginated-page"
            style={{
              width: canvasStyle.width,
              minHeight: `${pageMetrics.pageHeightPx}px`,
              transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
              transformOrigin: "top center",
            }}
          >
            <div className="paginated-page-number">{pageIndex + 1}</div>

            {/* ── Header ── */}
            <HeaderFooterZone
              zone="header"
              label={getHeaderLabel(pageIndex)}
              editor={hEditor}
              isFirstPage={isFirstPage}
              isActive={isFirstPage && activeZone === "header"}
              onClick={onHeaderClick}
              onClose={onZoneClose}
            />

            {/* ── Body ── */}
            <div
              className="paginated-content-viewport"
              style={{ height: `${pageMetrics.contentHeightPx}px` }}
            >
              {isFirstPage ? (
                <div className="paginated-editor-host">
                  <EditorContent editor={editor} />
                </div>
              ) : (
                <ContentMirror
                  editor={editor}
                  offset={contentOffset}
                  viewportHeight={pageMetrics.contentHeightPx}
                />
              )}
            </div>

            {/* ── Footer ── */}
            <HeaderFooterZone
              zone="footer"
              label={getFooterLabel(pageIndex)}
              editor={fEditor}
              isFirstPage={isFirstPage}
              isActive={isFirstPage && activeZone === "footer"}
              onClick={onFooterClick}
              onClose={onZoneClose}
            />
          </div>
        );
      })}
    </div>
  );
}

// ─── HeaderFooterZone ─────────────────────────────────────────────────────────

interface ZoneProps {
  zone: "header" | "footer";
  label: string;
  editor: Editor | null;
  isFirstPage: boolean;
  isActive: boolean;
  onClick: () => void;
  onClose: () => void;
}

function HeaderFooterZone({ zone, label, editor, isFirstPage, isActive, onClick, onClose }: ZoneProps) {
  const isHeader = zone === "header";
  const borderClass = isHeader ? "hf-zone--header" : "hf-zone--footer";

  // Pages 2+: always read-only mirror, never interactive
  if (!isFirstPage) {
    return (
      <div className={`hf-zone hf-zone--mirror ${borderClass}`}>
        <span className="hf-zone__label hf-zone__label--mirror">{label}</span>
        <StaticMirror editor={editor} />
      </div>
    );
  }

  // Page 1 — collapsed: click-to-edit strip
  if (!isActive) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`hf-zone hf-zone--collapsed ${borderClass}`}
        title={`Click to edit ${label}`}
      >
        <span className="hf-zone__label">{label}</span>
        <div className="hf-zone__preview">
          <ZonePreview editor={editor} />
        </div>
        <span className="hf-zone__click-hint">Click to edit</span>
      </button>
    );
  }

  // Page 1 — active: full editor with info bar
  return (
    <div className={`hf-zone hf-zone--active ${borderClass}`}>
      {/* Info bar */}
      <div className="hf-zone__bar">
        <div className="hf-zone__bar-left">
          <span className={`hf-zone__indicator ${isHeader ? "hf-zone__indicator--header" : "hf-zone__indicator--footer"}`} />
          <span className="hf-zone__bar-label">{label}</span>
          <span className="hf-zone__bar-hint">Use the toolbar above to format</span>
        </div>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="hf-zone__close-btn"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
          Close
        </button>
      </div>

      {/* Editor area */}
      <div className="hf-zone__editor">
        {editor?.view
          ? <EditorContent editor={editor} />
          : <span className="hf-zone__empty">Empty — start typing</span>
        }
      </div>
    </div>
  );
}

// ─── ZonePreview — static snapshot for the collapsed strip ───────────────────

function ZonePreview({ editor }: { editor: Editor | null }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || !ref.current) return;
    const update = () => {
      if (!ref.current) return;
      const html = editor.getHTML();
      const isEmpty = !html || html === "<p></p>" || html === "<p><br></p>";
      ref.current.innerHTML = isEmpty
        ? '<span style="opacity:0.35;font-style:italic">Empty</span>'
        : html;
    };
    update();
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);

  return <div ref={ref} className="hf-zone__preview-inner" aria-hidden="true" />;
}

// ─── StaticMirror — read-only mirror for pages 2+ ────────────────────────────

function StaticMirror({ editor }: { editor: Editor | null }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || !ref.current) return;
    const update = () => { if (ref.current) ref.current.innerHTML = editor.getHTML(); };
    update();
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);

  return <div ref={ref} className="hf-zone__mirror-content" aria-hidden="true" />;
}

// ─── ContentMirror — body content for pages 2+ ───────────────────────────────
// Uses transform (not marginTop) so nodes at page boundaries aren't clipped.

function ContentMirror({
  editor,
  offset,
  viewportHeight,
}: {
  editor: Editor | null;
  offset: number;
  viewportHeight: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || !ref.current) return;
    const update = () => { if (ref.current) ref.current.innerHTML = editor.getHTML(); };
    update();
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);

  return (
    <div style={{ height: `${viewportHeight}px`, overflow: "hidden", position: "relative" }}>
      <div
        ref={ref}
        className="prose prose-sm dark:prose-invert max-w-none px-8 py-6 pointer-events-none select-none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(-${offset}px)` }}
        aria-hidden="true"
      />
    </div>
  );
}