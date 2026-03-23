import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PreviewAnchor } from "../../hooks/useDocumentPreview";

interface DocumentPreviewModalProps {
  isOpen: boolean;
  title: string;
  html: string;
  anchors?: PreviewAnchor[];
  isLoading?: boolean;
  error?: string | null;
  onClose: () => void;
}

const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  title,
  html,
  anchors = [],
  isLoading = false,
  error = null,
  onClose,
}) => {
  const previewBodyRef = useRef<HTMLDivElement | null>(null);
  const [activeAnchorIndex, setActiveAnchorIndex] = useState(0);

  const anchorSummary = useMemo(() => {
    const uniqueKeys = new Set(anchors.map((anchor) => anchor.key));
    return {
      totalAnchors: anchors.length,
      totalFields: uniqueKeys.size,
      activeAnchor: anchors[activeAnchorIndex] ?? null,
    };
  }, [activeAnchorIndex, anchors]);

  useEffect(() => {
    setActiveAnchorIndex(0);
  }, [html, isOpen]);

  useEffect(() => {
    const container = previewBodyRef.current;
    if (!container) return;

    const renderedAnchors = Array.from(
      container.querySelectorAll<HTMLElement>("[data-preview-anchor='true']")
    );

    renderedAnchors.forEach((anchor, index) => {
      const isActive = index === activeAnchorIndex;
      anchor.classList.toggle("ring-2", isActive);
      anchor.classList.toggle("ring-amber-500", isActive);
      anchor.classList.toggle("ring-offset-2", isActive);
      anchor.classList.toggle("ring-offset-white", isActive);

      if (isActive) {
        anchor.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      }
    });
  }, [activeAnchorIndex, html]);

  const handleStep = (direction: "next" | "prev") => {
    if (anchors.length === 0) return;

    setActiveAnchorIndex((currentIndex) => {
      if (direction === "next") {
        return (currentIndex + 1) % anchors.length;
      }

      return (currentIndex - 1 + anchors.length) % anchors.length;
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      onClick={onClose}
    >
      <div
        className="bg-card rounded-lg shadow-xl w-full max-w-4xl border border-border flex flex-col max-h-[85vh] text-muted-foreground"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-foreground truncate" title={title}>
              {title}
            </h3>
            {!isLoading && !error && anchorSummary.totalAnchors > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">
                {anchorSummary.totalFields} field{anchorSummary.totalFields === 1 ? "" : "s"},{" "}
                {anchorSummary.totalAnchors} location{anchorSummary.totalAnchors === 1 ? "" : "s"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isLoading && !error && anchors.length > 0 && (
              <>
                <div className="hidden sm:block text-right mr-2">
                  <div className="text-sm font-medium text-foreground">
                    {activeAnchorIndex + 1} / {anchors.length}
                  </div>
                  <div className="text-xs text-muted-foreground truncate max-w-48">
                    {anchorSummary.activeAnchor?.label}
                    {anchorSummary.activeAnchor && anchorSummary.activeAnchor.occurrence > 1
                      ? ` (${anchorSummary.activeAnchor.occurrence})`
                      : ""}
                  </div>
                </div>

                <button
                  onClick={() => handleStep("prev")}
                  className="px-3 py-1 text-sm rounded-md border border-border bg-card text-foreground hover:bg-muted transition-colors"
                >
                  Previous
                </button>

                <button
                  onClick={() => handleStep("next")}
                  className="px-3 py-1 text-sm rounded-md border border-border bg-card text-foreground hover:bg-muted transition-colors"
                >
                  Next
                </button>
              </>
            )}

            <button
              onClick={onClose}
              className="px-3 py-1 text-sm rounded-md bg-muted text-foreground hover:bg-muted/80 transition-colors"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-5 overflow-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <span className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-3" />
              Loading preview...
            </div>
          )}

          {!isLoading && error && <div className="text-sm text-destructive">{error}</div>}

          {!isLoading && !error && (
            <div
              ref={previewBodyRef}
              className="preview-docx text-sm leading-6 space-y-3"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentPreviewModal;
