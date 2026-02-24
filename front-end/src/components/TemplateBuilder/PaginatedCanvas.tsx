/* eslint-disable no-undef */

import { useState, useEffect, useRef, useMemo } from "react";
import { EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { PageSettings } from "./pageSettings";
import { getEffectiveDimensions } from "./pageSettings";

interface PaginatedCanvasProps {
  /** Main body editor */
  editor: Editor | null;
  /** Header editor to display at top of each page */
  headerEditor: Editor | null;
  /** Footer editor to display at bottom of each page */
  footerEditor: Editor | null;
  /** First page header (if firstPageDifferent) */
  firstPageHeaderEditor?: Editor | null;
  /** First page footer (if firstPageDifferent) */
  firstPageFooterEditor?: Editor | null;
  /** Whether first page has a different header/footer */
  firstPageDifferent: boolean;
  /** Current page settings */
  pageSettings: PageSettings;
  /** Zoom level (50-200) */
  zoom: number;
  /** Canvas style from getEditorCanvasStyle */
  canvasStyle: React.CSSProperties;
  /** Callback when page count changes */
  // eslint-disable-next-line no-unused-vars
  onPageCountChange?: (count: number) => void;
  /** Mini toolbar renderer for header/footer zones */
  // eslint-disable-next-line no-unused-vars
  renderMiniToolbar?: (editor: Editor | null, label: string) => React.ReactNode;
}

/** Pixels-per-inch for our editor canvas (matches 96dpi screen basis) */
const PPI = 96;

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
  renderMiniToolbar,
}: PaginatedCanvasProps) {
  const [pageCount, setPageCount] = useState(1);
  const editorMeasureRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const rafRef = useRef<number>(0);

  // Calculate the usable content height per page in pixels
  const pageMetrics = useMemo(() => {
    const dims = getEffectiveDimensions(pageSettings);
    const pageHeightPx = dims.heightIn * PPI;
    const marginTopPx = pageSettings.margins.top * PPI;
    const marginBottomPx = pageSettings.margins.bottom * PPI;
    // Header/footer zones take ~40px each in the editor
    const headerZoneHeight = 40;
    const footerZoneHeight = 40;
    // Usable content area per page
    const contentHeightPx = pageHeightPx - marginTopPx - marginBottomPx - headerZoneHeight - footerZoneHeight;
    // Page width from canvas style
    const pageWidthPx = parseInt(String(canvasStyle.width) || "816", 10);
    return {
      pageHeightPx,
      contentHeightPx: Math.max(contentHeightPx, 200), // minimum safety
      headerZoneHeight,
      footerZoneHeight,
      marginTopPx,
      marginBottomPx,
      pageWidthPx,
    };
  }, [pageSettings, canvasStyle.width]);

  // Observe editor content height and recalculate page count

  useEffect(() => {
    if (!editor?.view?.dom) return;

    const editorDom = editor.view.dom;

    // We need a wrapper to measure; the editor DOM itself is the best source
    // Store reference for measurement
    const measure = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        if (!editorDom) return;
        const contentHeight = editorDom.scrollHeight;
        const pages = Math.max(1, Math.ceil(contentHeight / pageMetrics.contentHeightPx));
        setPageCount((prev) => {
          if (prev !== pages) {
            onPageCountChange?.(pages);
            return pages;
          }
          return prev;
        });
      });
    };

    observerRef.current = new ResizeObserver(measure);
    observerRef.current.observe(editorDom);

    // Also listen to editor updates for content changes that don't resize
    editor.on("update", measure);
    measure();

    return () => {
      observerRef.current?.disconnect();
      editor.off("update", measure);
      cancelAnimationFrame(rafRef.current);
    };
  }, [editor, pageMetrics.contentHeightPx, onPageCountChange]);

  // Build page array
  const pages = useMemo(() => Array.from({ length: pageCount }, (_, i) => i), [pageCount]);

  // Determine which header/footer to use per page
  const getHeaderEditor = (pageIndex: number) => {
    if (firstPageDifferent && pageIndex === 0) return firstPageHeaderEditor || null;
    return headerEditor;
  };
  const getFooterEditor = (pageIndex: number) => {
    if (firstPageDifferent && pageIndex === 0) return firstPageFooterEditor || null;
    return footerEditor;
  };
  const getHeaderLabel = (pageIndex: number) => {
    if (firstPageDifferent && pageIndex === 0) return "First Page Header";
    return "Header";
  };
  const getFooterLabel = (pageIndex: number) => {
    if (firstPageDifferent && pageIndex === 0) return "First Page Footer";
    return "Footer";
  };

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
            {/* Page number indicator */}
            <div className="paginated-page-number">
              {pageIndex + 1}
            </div>

            {/* Header zone */}
            <div
              className="paginated-header-zone group relative"
              title={getHeaderLabel(pageIndex)}
            >
              <div className="paginated-zone-label">
                {getHeaderLabel(pageIndex)}
              </div>
              {isFirstPage && renderMiniToolbar?.(hEditor, getHeaderLabel(pageIndex))}
              {isFirstPage ? (
                hEditor?.view ? <EditorContent editor={hEditor} /> : null
              ) : (
                <HeaderFooterMirror editor={hEditor} />
              )}
            </div>

            {/* Content viewport — clips into the continuous editor */}
            <div
              className="paginated-content-viewport"
              style={{ height: `${pageMetrics.contentHeightPx}px` }}
            >
              {isFirstPage ? (
                // Page 1: the real editor lives here
                <div ref={editorMeasureRef} className="paginated-editor-host">
                  <EditorContent editor={editor} />
                </div>
              ) : (
                // Pages 2+: show a clipped mirror of the same content
                <div
                  className="paginated-content-mirror"
                  style={{
                    marginTop: `-${contentOffset}px`,
                    height: `${contentOffset + pageMetrics.contentHeightPx}px`,
                    pointerEvents: "none",
                  }}
                >
                  <ContentMirror editor={editor} offset={contentOffset} viewportHeight={pageMetrics.contentHeightPx} />
                </div>
              )}
            </div>

            {/* Footer zone */}
            <div
              className="paginated-footer-zone group relative"
              title={getFooterLabel(pageIndex)}
            >
              <div className="paginated-zone-label">
                {getFooterLabel(pageIndex)}
              </div>
              {isFirstPage && renderMiniToolbar?.(fEditor, getFooterLabel(pageIndex))}
              {isFirstPage ? (
                fEditor?.view ? <EditorContent editor={fEditor} /> : null
              ) : (
                <HeaderFooterMirror editor={fEditor} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Renders a read-only HTML mirror of a header/footer editor for pages 2+.
 * This avoids mounting multiple TipTap instances for the same content.
 */
function HeaderFooterMirror({ editor }: { editor: Editor | null }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || !ref.current) return;

    const updateHTML = () => {
      if (ref.current) {
        ref.current.innerHTML = editor.getHTML();
      }
    };

    updateHTML();
    editor.on("update", updateHTML);
    return () => { editor.off("update", updateHTML); };
  }, [editor]);

  return (
    <div
      ref={ref}
      className="text-xs text-muted-foreground px-2 py-1 min-h-[24px] pointer-events-none"
      aria-hidden="true"
    />
  );
}

/**
 * Renders a visual clone of the editor content for pages 2+.
 * Uses the editor's HTML output positioned with a negative offset
 * so only the relevant "slice" is visible through the viewport.
 */
function ContentMirror({
  editor,
  offset,
}: {
  editor: Editor | null;
  offset: number;
  viewportHeight: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || !ref.current) return;

    const updateHTML = () => {
      if (ref.current) {
        ref.current.innerHTML = editor.getHTML();
      }
    };

    updateHTML();
    editor.on("update", updateHTML);
    return () => { editor.off("update", updateHTML); };
  }, [editor]);

  return (
    <div
      ref={ref}
      className="prose prose-sm dark:prose-invert max-w-none px-8 py-6 pointer-events-none select-none"
      style={{
        position: "relative",
        top: `-${offset}px`,
      }}
      aria-hidden="true"
    />
  );
}