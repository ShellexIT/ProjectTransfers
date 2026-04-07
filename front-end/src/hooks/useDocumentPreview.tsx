import { useState, useCallback } from 'react';
import { renderAsync } from 'docx-preview';
import { SourceDocument, DocumentProcessingState } from '../types/document';
import { documentApiService } from '../services/documentApi';
import { useLanguageContext } from '../context/LanguageContext';
import { useAuthContext } from '../context/authContext';

export type PreviewAnchor = {
  id: string;
  key: string;
  label: string;
  occurrence: number;
  displayText: string;
};

type PreviewRequest = {
  sourceDocument: SourceDocument;
  outputName: string;
  placeholderData: Record<string, string>;
  placeholderOrder: string[];
  placeholderLabels?: Record<string, string>;
  projectId?: string;
  parentId?: string;
  title: string;
  loadingDocumentId?: string | null;
  
};

const PREVIEW_TOKEN_START = "__SDA_PH_START__";
const PREVIEW_TOKEN_END = "__SDA_PH_END__";
const PREVIEW_TOKEN_SEPARATOR = "|||";

const formatPlaceholderLabel = (placeholder: string): string =>
  placeholder
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

const buildPreviewToken = (key: string, label: string, displayText: string): string =>
  `${PREVIEW_TOKEN_START}${encodeURIComponent(key)}${PREVIEW_TOKEN_SEPARATOR}${encodeURIComponent(label)}${PREVIEW_TOKEN_SEPARATOR}${encodeURIComponent(displayText)}${PREVIEW_TOKEN_END}`;

const decoratePreviewContainer = (container: HTMLDivElement): PreviewAnchor[] => {
  const anchors: PreviewAnchor[] = [];
  const occurrenceByKey = new Map<string, number>();
  const pattern = new RegExp(
    `${PREVIEW_TOKEN_START}(.*?)\\|\\|\\|(.*?)\\|\\|\\|(.*?)${PREVIEW_TOKEN_END}`,
    "g"
  );

  const textNodes: Text[] = [];
  const walker = globalThis.document.createTreeWalker(container, NodeFilter.SHOW_TEXT);

  while (walker.nextNode()) {
    textNodes.push(walker.currentNode as Text);
  }

  textNodes.forEach((node) => {
    const text = node.textContent ?? "";
    pattern.lastIndex = 0;

    if (!pattern.test(text)) {
      return;
    }

    pattern.lastIndex = 0;
    const fragment = globalThis.document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null = null;

    while ((match = pattern.exec(text)) !== null) {
      const [fullMatch, rawKey, rawLabel, rawDisplayText] = match;
      const matchIndex = match.index;

      if (matchIndex > lastIndex) {
        fragment.appendChild(
          globalThis.document.createTextNode(text.slice(lastIndex, matchIndex))
        );
      }

      const key = decodeURIComponent(rawKey);
      const label = decodeURIComponent(rawLabel);
      const displayText = decodeURIComponent(rawDisplayText);
      const occurrence = (occurrenceByKey.get(key) ?? 0) + 1;
      occurrenceByKey.set(key, occurrence);

      const anchorId = `preview-anchor-${anchors.length + 1}`;
      const marker = globalThis.document.createElement("span");
      marker.className =
        "preview-placeholder inline-flex items-center rounded border border-amber-400/70 bg-amber-200/80 px-1.5 py-0.5 font-medium text-amber-950 shadow-sm";
      marker.dataset.previewAnchor = "true";
      marker.dataset.previewAnchorId = anchorId;
      marker.dataset.placeholderKey = key;
      marker.dataset.placeholderLabel = label;
      marker.dataset.placeholderOccurrence = String(occurrence);
      marker.textContent = displayText;
      marker.title = `${label}${occurrence > 1 ? ` (${occurrence})` : ""}`;

      fragment.appendChild(marker);
      anchors.push({
        id: anchorId,
        key,
        label,
        occurrence,
        displayText,
      });

      lastIndex = matchIndex + fullMatch.length;
    }

    if (lastIndex < text.length) {
      fragment.appendChild(globalThis.document.createTextNode(text.slice(lastIndex)));
    }

    node.parentNode?.replaceChild(fragment, node);
  });

  return anchors;
};

export const useDocumentPreview = (currentDocument: DocumentProcessingState | null, getSelectedDocuments: () => DocumentProcessingState[]) => {
  const { user } = useAuthContext();
  const { t } = useLanguageContext();
  const [previewingDocumentId, setPreviewingDocumentId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState({
    isOpen: false,
    isLoading: false,
    error: null as string | null,
    title: "",
    html: "",
    anchors: [] as PreviewAnchor[],
  });

  const closePreview = () => {
    setPreviewState((prev) => ({ ...prev, isOpen: false }));
  };

  const getSourceDocument = async (sourceDocument: SourceDocument): Promise<File> => {
    const response = await fetch(
      `/api/data-fetching/templates/${encodeURIComponent(sourceDocument.fileName)}`, {
        method: 'GET',
        headers: {
           Accept: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
        credentials: 'include',
      }
    );

    if (!response.ok) throw new Error(`Failed to fetch document for preview: ${response.status}`);
    const blob = await response.blob();

    return new File([blob], sourceDocument.fileName, { 
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  };

  const previewDocument = useCallback(
    async ({
      sourceDocument,
      outputName,
      placeholderData,
      placeholderOrder,
      placeholderLabels,
      projectId,
      parentId,
      title,
      loadingDocumentId = null,
    }: PreviewRequest) => {
      if (!user?.id) {
        setPreviewState({
          isOpen: true,
          isLoading: false,
          error: t("DocumentsPage.errors.user_not_authenticated"),
          title: "Error",
          html: "",
          anchors: [],
        });
        return;
      }
  
      const container = globalThis.document.createElement("div");
  
      if (loadingDocumentId) {
        setPreviewingDocumentId(loadingDocumentId);
      }
  
      setPreviewState({
        isOpen: true,
        isLoading: true,
        error: null,
        title,
        html: "",
        anchors: [],
      });
  
      try {
        const sourceFile = await getSourceDocument(sourceDocument);
        const normalizedData: Record<string, string> = {};

        placeholderOrder.forEach((placeholderKey) => {
          const label = 
            placeholderLabels?.[placeholderKey] || formatPlaceholderLabel(placeholderKey);
          const rawValue = placeholderData?.[placeholderKey] ?? "";
          const displayText = rawValue.trim() ? rawValue : `[${label}]`;

          normalizedData[placeholderKey] = buildPreviewToken(
            placeholderKey,
            label,
            displayText
          );
        });
        
  
        const blob = await documentApiService.createDocument({
          document_name: `${outputName}-preview`,
          file: sourceFile,
          data: normalizedData,
          userId: user.id,
          projectId,
          parentId,
          previewOnly: true,
        });
  
        await renderAsync(blob, container, undefined, { inWrapper: false });
        const anchors = decoratePreviewContainer(container); 
        setPreviewState((prev) => ({ ...prev, html: container.innerHTML, anchors }));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : t("DocumentsPage.preview_modal.error_generic");
        setPreviewState((prev) => ({ ...prev, error: message, anchors: [] }));
      } finally {
        setPreviewState((prev) => ({ ...prev, isLoading: false }));
        if (loadingDocumentId) {
          setPreviewingDocumentId(null);
        }
      }
    },
    [user?.id, t]
  );
  
  const handleConsolidatedPreview = useCallback(
    async (documentId: string, data: Record<string, string>) => {
      const selected = getSelectedDocuments().find((d) => d.document.id === documentId);
      if (!selected) return;
  
      await previewDocument({
        sourceDocument: selected.document,
        outputName: selected.formData.fileName || selected.document.fileName,
        placeholderData: data,
        placeholderOrder: selected.placeholders,
        placeholderLabels: Object.fromEntries(
          (selected.placeholderMeta || []).map((field) => [field.key, field.label])
        ),
        projectId: selected.formData.projectId,
        parentId: selected.formData.parentId,
        title: selected.document.fileName,
        loadingDocumentId: documentId,
      });
    },
    [getSelectedDocuments, previewDocument]
  );
  
  const handlePreview = useCallback(
    async (placeholderData: Record<string, string>) => {
      if (!currentDocument) return;
  
      await previewDocument({
        sourceDocument: currentDocument.document,
        outputName: currentDocument.formData.fileName || currentDocument.document.fileName,
        placeholderData,
        placeholderOrder: currentDocument.placeholders,
        placeholderLabels: Object.fromEntries(
          (currentDocument.placeholderMeta || []).map((field) => [field.key, field.label])
        ),
        projectId: currentDocument.formData.projectId,
        parentId: currentDocument.formData.parentId,
        title: currentDocument.document.fileName,
  
      });
    },
    [currentDocument, previewDocument]
  );

  return {
    previewState,
    setPreviewState,
    previewingDocumentId,
    closePreview,
    handleConsolidatedPreview,
    handlePreview
  };
};
