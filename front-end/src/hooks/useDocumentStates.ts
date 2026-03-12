import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import type { SourceDocument, DocumentFormData, DocumentProcessingState } from "../types/document";

const createInitialDocumentState = (
  doc: SourceDocument,
  initialFormData: DocumentFormData
): DocumentProcessingState => ({
  document: doc,
  isSelected: false,
  placeholders: [],
  placeholderMeta: null, 
  placeholderData: {},
  showForm: false,
  isExtracting: false,
  isCompleted: false,
  formData: {
    ...initialFormData,
    fileName: doc.fileName.replace(/\.[^.]+$/, ""),
    fileType: doc.fileType || initialFormData.fileType,
    documentType: doc.documentType || initialFormData.documentType,
  },
});

export const useDocumentStates = (
  documents: SourceDocument[],
  initialFormData: DocumentFormData,
  searchTerm: string,
  selectedFolder: string
) => {
  const [documentsProcessingState, setDocumentsProcessingState] = useState<DocumentProcessingState[]>([]);
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (documents.length > 0 && !isInitializedRef.current) {
      isInitializedRef.current = true;
      const initialStates = documents.map((doc) =>
        createInitialDocumentState(doc, initialFormData)
      );
      setDocumentsProcessingState(initialStates);
    }
  }, [documents, initialFormData]);

  const getDocumentState = useCallback(
    (documentId: string): DocumentProcessingState | undefined =>
      documentsProcessingState.find((docState) => docState.document.id === documentId),
    [documentsProcessingState]
  );

  const updateDocumentState = useCallback(
    (documentId: string, updates: Partial<DocumentProcessingState>) => {
      setDocumentsProcessingState((prev) =>
        prev.map((docState) =>
          docState.document.id === documentId ? { ...docState, ...updates } : docState
        )
      );
    },
    []
  );

  const getSelectedDocuments = useCallback(
    (): DocumentProcessingState[] => documentsProcessingState.filter((doc) => doc.isSelected),
    [documentsProcessingState]
  );

  const toggleSelectAllInCurrentFolder = useCallback(
    (
      documentIds: string[],
      shouldSelect: boolean,
      // eslint-disable-next-line no-unused-vars
      generateUniqueFileName: (baseName: string, excludeId?: string) => string
    ) => {
      setDocumentsProcessingState((prev) =>
        prev.map((docState) => {
          if (!documentIds.includes(docState.document.id)) {
            return docState;
          }
          
          if (shouldSelect) {
            const baseFileName = docState.document.fileName.replace(/\.[^.]+$/, "");
            const uniqueFileName = generateUniqueFileName(baseFileName, docState.document.id);
            return {
              ...docState,
              isSelected: true,
              formData: {
                ...docState.formData,
                fileName: uniqueFileName,
                projectId: "default", // Auto-fill with default project
              },
            };
          } else {
            return {
              ...docState,
              isSelected: false,
            };
          }
        })
      );
    },
    []
  );

  const filteredDocumentStates = useMemo(() => {
    return documentsProcessingState.filter((docState) => {
      const document = docState.document;
      const matchesSearch =
        document.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (document.description?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesFolder = selectedFolder === "all" || document.folder === selectedFolder;
      return matchesSearch && matchesFolder;
    });
  }, [documentsProcessingState, searchTerm, selectedFolder]);

  return {
    documentsProcessingState,
    getDocumentState,
    updateDocumentState,
    getSelectedDocuments,
    filteredDocumentStates,
    toggleSelectAllInCurrentFolder,
  };
};