import React from "react";

interface DocumentPreviewModalProps {
  isOpen: boolean;
  title: string;
  html: string;
  isLoading?: boolean;
  error?: string | null;
  onClose: () => void;
}

const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  title,
  html,
  isLoading = false,
  error = null,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      onClick={onClose}
    >
      <div
        className="bg-card rounded-lg shadow-xl w-full max-w-4xl border border-border flex flex-col max-h-[85vh] text-muted-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground truncate" title={title}>
            {title}
          </h3>
          <button
            onClick={onClose}
            className="px-3 py-1 text-sm rounded-md bg-muted text-foreground hover:bg-muted/80 transition-colors"
          >
            Close
          </button>
        </div>
        <div className="p-5 overflow-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <span className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-3" />
              Loading preview...
            </div>
          )}
          {!isLoading && error && (
            <div className="text-sm text-destructive">
              {error}
            </div>
          )}
          {!isLoading && !error && (
            <div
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
