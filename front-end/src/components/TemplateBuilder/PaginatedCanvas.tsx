// components/TemplateBuilder/PaginatedCanvas.tsx
//

import { useState, useEffect, useRef } from "react";
import { EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { PageSettings } from "./pageSettings";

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
  onHeaderClick: () => void;
  onFooterClick: () => void;
  onZoneClose: () => void;
}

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
  // Count pages by observing how many .page-break elements the extension creates
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor?.view?.dom) return;

    const countPages = () => {
      // tiptap-pagination-plus inserts .page-break divs between pages
      const breaks = editor.view.dom.querySelectorAll(".page-break");
      const count = Math.max(1, breaks.length + 1);
      onPageCountChange?.(count);
    };

    // Observe DOM changes to recount pages
    const observer = new MutationObserver(countPages);
    observer.observe(editor.view.dom, { childList: true, subtree: true });
    editor.on("update", countPages);
    countPages();

    return () => {
      observer.disconnect();
      editor.off("update", countPages);
    };
  }, [editor, onPageCountChange]);

  // Pick the correct header/footer editor based on firstPageDifferent setting
  const hEditor = firstPageDifferent ? (firstPageHeaderEditor || headerEditor) : headerEditor;
  const fEditor = firstPageDifferent ? (firstPageFooterEditor || footerEditor) : footerEditor;

  const headerLabel = firstPageDifferent ? "First Page Header" : "Header";
  const footerLabel = firstPageDifferent ? "First Page Footer" : "Footer";

  return (
    <div className="paginated-canvas-container" ref={containerRef}>
      <div
        className="paginated-editor-wrapper"
        style={{
          width: canvasStyle.width,
          transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
          transformOrigin: "top center",
        }}
      >
        {/* ── Header Zone ── */}
        <HeaderFooterZone
          zone="header"
          label={headerLabel}
          editor={hEditor}
          isActive={activeZone === "header"}
          onClick={onHeaderClick}
          onClose={onZoneClose}
        />

        {/* ── Main Body — paginated by tiptap-pagination-plus ── */}
        <div className="paginated-body">
          <EditorContent editor={editor} />
        </div>

        {/* ── Footer Zone ── */}
        <HeaderFooterZone
          zone="footer"
          label={footerLabel}
          editor={fEditor}
          isActive={activeZone === "footer"}
          onClick={onFooterClick}
          onClose={onZoneClose}
        />
      </div>
    </div>
  );
}


interface ZoneProps {
  zone: "header" | "footer";
  label: string;
  editor: Editor | null;
  isActive: boolean;
  onClick: () => void;
  onClose: () => void;
}

function HeaderFooterZone({ zone, label, editor, isActive, onClick, onClose }: ZoneProps) {
  const isHeader = zone === "header";
  const borderClass = isHeader ? "hf-zone--header" : "hf-zone--footer";

  // Collapsed: click-to-edit strip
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

  // Active: full editor with info bar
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
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!editor || !ref.current) return;
    const update = () => {
      if (!ref.current) return;
      const html = editor.getHTML();
      const isEmpty = !html || html === "<p></p>" || html === "<p><br></p>";
      ref.current.innerHTML = isEmpty
        ? '<span style="opacity:0.35;font-style:italic">Empty</span>'
        : html;
      setTick((t) => t + 1);
    };
    update();
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);

  return <div ref={ref} className="hf-zone__preview-inner" aria-hidden="true" />;
}