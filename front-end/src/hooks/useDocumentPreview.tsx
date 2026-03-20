import { useState, useCallback } from 'react';
import { renderAsync } from 'docx-preview';
import { SourceDocument, DocumentProcessingState } from '../types/document';
import { documentApiService } from '../services/documentApi';
import { useLanguageContext } from '../context/LanguageContext';
import { useAuthContext } from '../context/authContext';

type PreviewRequest = {
  sourceDocument: SourceDocument;
  outputName: string;
  placeholderData: Record<string, string>;
  projectId?: string;
  parentId?: string;
  title: string;
  loadingDocumentId?: string | null;
  alertOnMissingUser?: boolean;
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
      });
  
      try {
        const sourceFile = await getSourceDocument(sourceDocument);
  
        const blob = await documentApiService.createDocument({
          document_name: `${outputName}-preview`,
          file: sourceFile,
          data: placeholderData || {},
          userId: user.id,
          projectId,
          parentId,
          previewOnly: true,
        });
  
        await renderAsync(blob, container, undefined, { inWrapper: false });
        setPreviewState((prev) => ({ ...prev, html: container.innerHTML }));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : t("DocumentsPage.preview_modal.error_generic");
        setPreviewState((prev) => ({ ...prev, error: message }));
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
        projectId: selected.formData.projectId,
        parentId: selected.formData.parentId,
        title: selected.document.fileName,
        loadingDocumentId: documentId,
        alertOnMissingUser: false,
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
        projectId: currentDocument.formData.projectId,
        parentId: currentDocument.formData.parentId,
        title: currentDocument.document.fileName,
        alertOnMissingUser: true,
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
