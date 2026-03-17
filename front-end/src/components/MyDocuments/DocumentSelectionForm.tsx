import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { useTemplates } from "../../hooks/useTemplates";
import { useDocumentStates } from "../../hooks/useDocumentStates";
import { useExistingFileNames } from "../../hooks/useExistingFileNames";
import { useNamingConflicts } from "../../hooks/useNamingConflicts";
import { useFormGeneration } from "../../hooks/useFormGeneration";
import { useAuthContext } from "../../context/authContext";
import { useLanguageContext } from "../../context/LanguageContext";
import { ChevronLeft } from "lucide-react";
import { renderAsync } from "docx-preview";
import DocumentPreviewModal from "./DocumentPreviewModal";
import { documentApiService } from "../../services/documentApi";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "../ui/table";
import { Draft, draftApiService } from "../../services/draftService";
import {
  templateApiService,
} from "../../services/dataFetchingApi";
import DynamicPlaceholderForm from "./DynamicPlaceholderForm";
import ConsolidatedPlaceholderForm from "./ConsolidatedPlaceholderForm";
import type {
  DocumentSelectionFormProps,
  SourceDocument,
  DocumentFormData,
  Project,
  RepeatedFieldsState,
  DocumentProcessingState,
} from "../../types/document";




interface DocumentSelectionFormPropsExtended extends DocumentSelectionFormProps {
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
  // eslint-disable-next-line no-unused-vars
  getFolderIdForProject?: (projectId: string) => string | undefined;
  resumeDraft?: Draft | null;
  onNextMultiple?: (
    // eslint-disable-next-line no-unused-vars
    documents: Array<{
      sourceDocument: SourceDocument;
      formData: DocumentFormData;
      placeholderData: Record<string, string>;
    }>
  ) => Promise<void>;
}

type FolderNode = {
  name: string;
  children: Record<string, FolderNode>;
  files: SourceDocument[];
};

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

const isDocxPreviewable = (fileName?: string, fileType?: string): boolean => {
  const normalizedFileName = (fileName || "").toLowerCase();
  const normalizedFileType = (fileType || "").toLowerCase();

  return (
    normalizedFileName.endsWith(".docx") ||
    normalizedFileType === "docx" ||
    normalizedFileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
};

type SelectedDocumentSubmission = {
  sourceDocument: SourceDocument;
  formData: DocumentFormData;
  placeholderData: Record<string, string>;
};

type DraftTemplate = {
  id: string;
  name: string;
  formData?: DocumentFormData;
};

const mergeFormData = (
  fallback: DocumentFormData,
  incoming?: Partial<DocumentFormData>
): DocumentFormData => ({
  ...fallback,
  ...(incoming || {}),
});

const DocumentSelectionForm: React.FC<DocumentSelectionFormPropsExtended> = ({
  onNext,
  onNextMultiple,
  onCancel,
  formData: initialFormData,
  setFormData,
  projects = [],
  getFolderIdForProject,
  currentFolderName,
  resumeDraft,
}) => {
  const { user } = useAuthContext();
  const { t } = useLanguageContext();
  const { templates: documents, folders, isLoading, error } = useTemplates();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [currentFormIndex, setCurrentFormIndex] = useState(-1);
  const [isProcessingCompletion, setIsProcessingCompletion] = useState(false);
  const [isCheckingRepeatedFields, setIsCheckingRepeatedFields] = useState(false);
  const [bulkDestinationFolder, setBulkDestinationFolder] = useState("");
  const [previewingDocumentId, setPreviewingDocumentId] = useState<string | null>(null);
  const [repeatedFieldsState, setRepeatedFieldsState] = useState<RepeatedFieldsState>({
    hasRepeatedFields: false,
    fields: [],
    showCommonForm: false,
    commonData: {},
    userChoice: null,
  });
  const [previewState, setPreviewState] = useState({
    isOpen: false,
    isLoading: false,
    error: null as string | null,
    title: "",
    html: "",
  })

  const closePreview = () => {
    setPreviewState((prev) => ({...prev, isOpen: false}));
  }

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

  

  

  // Refs to prevent infinite loops
  const isExtractingRef = useRef(false);

  // Custom hooks
  const {
    documentsProcessingState,
    getDocumentState,
    updateDocumentState,
    getSelectedDocuments,
    filteredDocumentStates,
    toggleSelectAllInCurrentFolder,
  } = useDocumentStates(documents, initialFormData, searchTerm, selectedFolder);

  const existingFileNames = useExistingFileNames();
  const namingConflicts = useNamingConflicts(documentsProcessingState, existingFileNames);

  // Track the active draft ID (either resumed or newly created)
  const [activeDraftId, setActiveDraftId] = useState<number | null>(resumeDraft?.id ?? null);
  const activeDraftIdRef = useRef<number | null>(resumeDraft?.id ?? null);

  // Sync ref with state
  useEffect(() => {
    activeDraftIdRef.current = activeDraftId;
  }, [activeDraftId]);

  // Callback for child components to report new draft creation
  const handleDraftChange = useCallback((id: number) => {
    console.log("Active draft ID updated:", id);
    setActiveDraftId(id);
  }, []);

  // Wrapped submission handlers to include draft deletion
  const wrappedOnNext = useCallback(async (sourceDocument: SourceDocument, placeholderData?: Record<string, string>, formData?: DocumentFormData) => {
    await onNext(sourceDocument, placeholderData, formData);
    const draftIdToDelete = activeDraftIdRef.current;
    if (draftIdToDelete) {
      console.log("Deleting active draft after individual completion:", draftIdToDelete);
      draftApiService.deleteDraft(draftIdToDelete).catch(err => console.error("Failed to delete draft:", err));
    }
  }, [onNext]);

  const wrappedOnNextMultiple = useCallback(async (docs: SelectedDocumentSubmission[]) => {
    if (onNextMultiple) {
      await onNextMultiple(docs);
    }
    const draftIdToDelete = activeDraftIdRef.current;
    if (draftIdToDelete) {
      console.log("Deleting active draft after multiple completion:", draftIdToDelete);
      draftApiService.deleteDraft(draftIdToDelete).catch(err => console.error("Failed to delete draft:", err));
    }
  }, [onNextMultiple]);

  const {
    handleGenerateForms,
    handleExtractPlaceholders,
    handleConsolidatedFormSubmit,
    handleCommonFormCancel,
    handleDynamicFormSubmit,
    handleDynamicFormCancel,
    processCompletedDocuments,
    detectRepeatedFields, // Exposed from hook
  } = useFormGeneration({
    documentsProcessingState,
    getSelectedDocuments,
    updateDocumentState,
    setCurrentFormIndex,
    setIsProcessingCompletion,
    setIsCheckingRepeatedFields,
    setRepeatedFieldsState,
    currentFormIndex,
    isProcessingCompletion,
    onNext: wrappedOnNext,
    onNextMultiple: wrappedOnNextMultiple,
    setFormData,
  });

  // Handle resuming a draft
  const hasAttemptedResumeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!resumeDraft || documents.length === 0 || documentsProcessingState.length === 0) return;

    if (hasAttemptedResumeRef.current === resumeDraft.id) return;
    hasAttemptedResumeRef.current = resumeDraft.id;

    console.log('Resuming draft into hooks:', resumeDraft);
    const { formData: draftData } = resumeDraft;
    const type = draftData.type || 'single';

    if (type === 'single') {
      const templateName = draftData.templateName;
      if (!templateName) return;

      const matchingDoc = documents.find((d) => d.fileName === templateName);
      if (!matchingDoc) return;
      const existing = getDocumentState(matchingDoc.id);
      if (existing) {
        updateDocumentState(matchingDoc.id, {
          isSelected: true,
          formData: mergeFormData(
            existing.formData,
            draftData.selectedDocumentFormData as Partial<DocumentFormData> | undefined
          ),
          initialData: draftData.data,
        });
        setCurrentFormIndex(0);
      }
    } else if (type === 'consolidated' || type === 'batch-separate') {
      const templates = draftData.templates as DraftTemplate[];
      if (templates && templates.length > 0) {
        const templateDataMap = new Map(templates.map(t => [t.name, t]));
        const templateNames = new Set(templates.map(t => t.name));

        documents.forEach(doc => {
          const draftTemplate = templateDataMap.get(doc.fileName);
          const docState = getDocumentState(doc.id);
          if (draftTemplate && docState) {
            updateDocumentState(doc.id, {
              isSelected: true,
              formData: mergeFormData(
                docState.formData,
                draftTemplate.formData as Partial<DocumentFormData> | undefined
              )
            });
          }
        });

        if (type === 'consolidated') {
          // Trigger placeholder fetch for batch
          const docsToFetch = documents.filter(d => templateNames.has(d.fileName));
          if (docsToFetch.length > 0) {
            (async () => {
              setIsCheckingRepeatedFields(true);
              try {
                const results = await Promise.all(docsToFetch.map(d =>
                  templateApiService.getPlaceholdersForTemplate(d.fileName, d.language)
                ));

                // Construct temp doc states for detection
                const tempDocStates = docsToFetch.map((doc, idx) => ({
                  document: doc,
                  placeholders: results[idx].placeholders || [],
                  formData: {}, // Placeholder
                  placeholderData: {},
                  isSelected: true,
                  isCompleted: false,
                  showForm: false,
                  isExtracting: false
                } as DocumentProcessingState));

                // Detect repeated fields using fresh placeholders
                const repeatedFields = detectRepeatedFields(tempDocStates);

                // Update document states in UI
                docsToFetch.forEach((doc, idx) => {
                  updateDocumentState(doc.id, {
                    placeholders: results[idx].placeholders,
                    showForm: true,
                  });
                });

                // Remap initialData.documents keys from saved IDs to current IDs
                // because document IDs might have changed or be different in the current session
                const remappedData = { ...draftData.data };
                if (remappedData && remappedData.documents) {
                  const remappedDocuments: Record<string, any> = {};
                  const savedTemplates = draftData.templates as { id: string, name: string }[] || [];
                  const savedIdToNameMap = new Map(savedTemplates.map(t => [t.id, t.name]));

                  Object.entries(remappedData.documents).forEach(([savedId, data]) => {
                    const templateName = savedIdToNameMap.get(savedId);
                    if (templateName) {
                      // Find current document with this name
                      const currentDoc = docsToFetch.find(d => d.fileName === templateName);
                      if (currentDoc) {
                        remappedDocuments[currentDoc.id] = data;
                      }
                    } else {
                      // Fallback: if savedId is somehow the name itself or we can't find map
                      // Try to find if savedId corresponds to a current ID directly (unlikely if IDs changed)
                      remappedDocuments[savedId] = data;
                    }
                  });
                  remappedData.documents = remappedDocuments;
                }

                // Set repeated fields state with detected fields and restored data
                setRepeatedFieldsState(prev => ({
                  ...prev,
                  hasRepeatedFields: true,
                  fields: repeatedFields, // Set the detected fields
                  initialData: remappedData, // Use remapped data
                  userChoice: 'consolidate',
                  showCommonForm: true,
                }));

              } finally {
                setIsCheckingRepeatedFields(false);
              }
            })();
          }
        } else {
          // batch-separate
          const savedIndex = draftData.currentIndex || 0;

          // Extract placeholders for all selected templates to prevent stuck state
          const docsToFetch = documents.filter(d => templateNames.has(d.fileName));

          if (docsToFetch.length > 0) {
            (async () => {
              try {
                const results = await Promise.all(docsToFetch.map(d =>
                  templateApiService.getPlaceholdersForTemplate(d.fileName, d.language)
                ));

                docsToFetch.forEach((doc, idx) => {
                  const templateIndex = templates.findIndex(t => t.name === doc.fileName);
                  updateDocumentState(doc.id, {
                    placeholders: results[idx].placeholders,
                    showForm: templateIndex === savedIndex,  // Only show form for current template
                    isCompleted: templateIndex < savedIndex,  // Mark previous templates as completed
                    placeholderData: draftData.data?.[templateIndex] || {},  // Set saved data
                    initialData: draftData.data?.[templateIndex],  // Set initial data for form
                  });
                });

                // Set the current form index to resume where user left off
                setCurrentFormIndex(savedIndex);
              } catch (err) {
                console.error(t('DocumentsPage.errors.resume_failed'), err);
              }
            })();
          }
        }
      }
    }
  }, [resumeDraft, documents, documentsProcessingState.length, updateDocumentState, setRepeatedFieldsState, t]);

  const selectedCount = getSelectedDocuments().length;

  // Build a nested folder tree from template paths
  const rootFolders = useMemo(() => {
    const makeNode = (name: string): FolderNode => ({ name, children: {}, files: [] });
    const root: Record<string, FolderNode> = {};
    const list = filteredDocumentStates.map((d) => d.document);

    for (const t of list) {
      const rawPath = (t.filePath as string) || "";
      const parts = rawPath.split(/\\|\//).filter(Boolean);
      const normalizedParts =
        parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
          ? parts.slice(1)
          : parts;

      let folderParts = normalizedParts.slice();
      if (folderParts.length > 0) {
        const lastPart = folderParts[folderParts.length - 1] || "";
        const fileName = (t.fileName || "").toLowerCase();
        const lastLower = lastPart.toLowerCase();
        if (
          fileName &&
          (lastLower === fileName ||
            lastLower.endsWith(fileName) ||
            fileName.endsWith(lastLower))
        ) {
          folderParts = folderParts.slice(0, -1);
        }
      }

      if (folderParts.length === 0) {
        if (!root["root"]) root["root"] = makeNode("root");
        root["root"].files.push(t);
        continue;
      }

      let currentLevel: Record<string, FolderNode> = root;
      for (let i = 0; i < folderParts.length; i++) {
        const part = folderParts[i];
        if (!currentLevel[part]) currentLevel[part] = makeNode(part);

        if (i === folderParts.length - 1) {
          currentLevel[part].files.push(t);
        } else {
          currentLevel = currentLevel[part].children;
        }
      }
    }

    const sortTree = (nodes: Record<string, FolderNode>) => {
      Object.values(nodes).forEach((node) => {
        node.files.sort((a, b) => (a.fileName || "").localeCompare(b.fileName || ""));
        if (Object.keys(node.children).length > 0) sortTree(node.children);
      });
    };

    sortTree(root);
    return root;
  }, [filteredDocumentStates]);

  const normalizeFileName = (name: string) =>
    name.trim().toLowerCase();

  const generateUniqueFileName = useCallback(
    (baseName: string, excludeDocumentId?: string): string => {
      const baseNormalized = normalizeFileName(baseName);
      const allExistingNames = new Set<string>();

      existingFileNames.forEach((name) => {
        allExistingNames.add(normalizeFileName(name));
      });

      documentsProcessingState.forEach((docState) => {
        if (docState.document.id !== excludeDocumentId) {
          allExistingNames.add(normalizeFileName(docState.formData.fileName));
        }
      });

      if (!allExistingNames.has(baseNormalized)) {
        return baseNormalized;
      }

      let counter = 1;
      while (true) {
        const candidateName = `${baseNormalized} (${counter})`;
        if (!allExistingNames.has(candidateName)) {
          return candidateName;
        }
        counter++;
      }
    },
    [documentsProcessingState, existingFileNames]
  );

  const handleDocumentSelect = useCallback(
    (sourceDocument: SourceDocument): void => {
      const currentState = getDocumentState(sourceDocument.id);
      if (currentState) {
        const isSelecting = !currentState.isSelected;
        let updates: Partial<DocumentProcessingState> = {
          isSelected: isSelecting,
        };

        if (isSelecting) {
          const baseFileName = sourceDocument.fileName.replace(/\.[^.]+$/, "");
          const uniqueFileName = generateUniqueFileName(
            baseFileName,
            sourceDocument.id
          );
          updates.formData = {
            ...currentState.formData,
            fileName: uniqueFileName,
          };
        }

        updateDocumentState(sourceDocument.id, updates);
      }
    },
    [getDocumentState, updateDocumentState, generateUniqueFileName]
  );

  const handleSelectAllInFolder = useCallback(
    (filesInCurrentFolder: SourceDocument[]): void => {
      const fileIds = filesInCurrentFolder.map(f => f.id);
      const allSelected = fileIds.every(id => {
        const state = getDocumentState(id);
        return state?.isSelected;
      });

      toggleSelectAllInCurrentFolder(fileIds, !allSelected, generateUniqueFileName);
    },
    [getDocumentState, toggleSelectAllInCurrentFolder, generateUniqueFileName]
  );

  const handleDocumentSettingChange = useCallback(
    (documentId: string, field: keyof DocumentFormData, value: string) => {
      const currentState = getDocumentState(documentId);
      if (!currentState) return;

      const updatedFormData = {
        ...currentState.formData,
        [field]: value,
      };

      if (field === "projectId" && getFolderIdForProject) {
        const folderId = getFolderIdForProject(value);
        updatedFormData.parentId = folderId;
      }

      updateDocumentState(documentId, { formData: updatedFormData });
    },
    [getDocumentState, updateDocumentState, getFolderIdForProject]
  );

  const handleBulkDestinationApply = useCallback(
    () => {
      if (!bulkDestinationFolder) return;

      const selectedDocuments = getSelectedDocuments();
      selectedDocuments.forEach((docState) => {
        handleDocumentSettingChange(docState.document.id, "projectId", bulkDestinationFolder);
      });

      // Reset the bulk dropdown after applying
      setBulkDestinationFolder("");
    },
    [bulkDestinationFolder, getSelectedDocuments, handleDocumentSettingChange]
  );

  // Watch for completion
  useEffect(() => {
    if (currentFormIndex < 0 || isProcessingCompletion) return;

    const selectedDocuments = getSelectedDocuments();
    if (
      selectedDocuments.length > 0 &&
      selectedDocuments.every((doc) => doc.isCompleted)
    ) {
      processCompletedDocuments(selectedDocuments);
    }
  }, [currentFormIndex, isProcessingCompletion, documentsProcessingState, getSelectedDocuments, processCompletedDocuments]);

  // Auto-extract placeholders
  useEffect(() => {
    if (currentFormIndex < 0 || isExtractingRef.current) return;

    const selectedDocuments = getSelectedDocuments();
    const docState = selectedDocuments[currentFormIndex];
    if (docState && !docState.showForm && !docState.isCompleted && !docState.isExtracting) {
      isExtractingRef.current = true;
      handleExtractPlaceholders(docState.document).finally(() => {
        isExtractingRef.current = false;
      });
    }
  }, [currentFormIndex, documentsProcessingState, getSelectedDocuments, handleExtractPlaceholders]);

  const shouldShowFormSequence = currentFormIndex >= 0;
  const currentDocument = shouldShowFormSequence
    ? getSelectedDocuments()[currentFormIndex] || null
    : null;

  const progress = {
    current: currentFormIndex + 1,
    total: getSelectedDocuments().length,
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
    alertOnMissingUser = false,
  }: PreviewRequest) => {
    if (!user?.id) {
      if (alertOnMissingUser) {
        alert(t("DocumentsPage.errors.user_not_authenticated"));
      }
      return;
    }

    if (loadingDocumentId) {
      setPreviewingDocumentId(loadingDocumentId);
    }

    if (!isDocxPreviewable(sourceDocument.fileName, sourceDocument.fileType)) {
      setPreviewState({
        isOpen: true,
        isLoading: false,
        error: t("DocumentsPage.preview_modal.unsupported_download"),
        title,
        html: "",
      });
      if (loadingDocumentId) {
        setPreviewingDocumentId(null);
      }
      return;
    }

    const container = window.document.createElement("div");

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
  // Loading state
  if (isLoading) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
          <span className="ml-4 text-muted-foreground">
            {t('DocumentsPage.selection_form.loading_templates')}
          </span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl p-6">
        <div className="text-center text-destructive py-12">
          <p className="text-lg font-semibold">
            {t('DocumentsPage.selection_form.error_loading_templates')}
          </p>
          <p className="mt-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-[#9B9A30] text-white rounded hover:opacity-90"
          >
            {t('DocumentsPage.selection_form.retry_button')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto bg-card border border-border rounded-lg shadow-xl">
      {/* Header */}
      <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-foreground">
            {shouldShowFormSequence
              ? t("DocumentsPage.selection_form.header.fill_template_data", { current: String(progress.current), total: String(progress.total) })
              : isCheckingRepeatedFields
                ? t("DocumentsPage.selection_form.header.checking_fields")
                : `${t("DocumentsPage.selection_form.header.select_template")}${selectedCount > 0 ? ` ${t("DocumentsPage.selection_form.header.selected_count", { count: String(selectedCount) })}` : ""}`}
          </h1>
          {currentFolderName && !shouldShowFormSequence && !isCheckingRepeatedFields && (
            <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">
              {t("DocumentsPage.selection_form.header.creating_in")} {currentFolderName}
            </span>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          {shouldShowFormSequence ? (
            <span className="font-medium">
              {t("DocumentsPage.selection_form.header.document_progress", { current: String(progress.current), total: String(progress.total) })}
            </span>
          ) : isCheckingRepeatedFields ? (
            <span className="font-medium">{t("DocumentsPage.selection_form.header.extracting_placeholders")}</span>
          ) : (
            <>{t("DocumentsPage.selection_form.header.showing_templates", { count: String(filteredDocumentStates.length) })}</>
          )}
        </div>
      </div>

      {/* Loading state for repeated fields check */}
      {isCheckingRepeatedFields && (
        <div className="p-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4" />
            <p className="text-muted-foreground">
              {t("DocumentsPage.selection_form.loading.extracting_and_checking")}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {t("DocumentsPage.selection_form.loading.analyzing_templates", { count: String(selectedCount) })}
            </p>
          </div>
        </div>
      )}

      {/* Consolidated form view */}
      {!isCheckingRepeatedFields && repeatedFieldsState.showCommonForm && !shouldShowFormSequence && (
        <div className="p-6">
          <ConsolidatedPlaceholderForm
            commonFields={repeatedFieldsState.fields}
            documents={getSelectedDocuments().map((docState) => {
              const commonPlaceholderSet = new Set(
                repeatedFieldsState.fields.map((f) => f.placeholder)
              );
              const uniquePlaceholders = docState.placeholders.filter(
                (p) => !commonPlaceholderSet.has(p)
              );

              return {
                documentId: docState.document.id,
                documentName: docState.document.fileName,
                placeholders: docState.placeholders,
                placeholderMeta: docState.placeholderMeta || null,
                uniquePlaceholders,
                formData: docState.formData,
              };
            })}
            onSubmit={handleConsolidatedFormSubmit}
            onCancel={handleCommonFormCancel}
            currentUserName={user?.username || ""}
            initialData={repeatedFieldsState.initialData}
            draftId={resumeDraft?.id}
            enableAutoSave={true}
            onDraftChange={handleDraftChange}
            onPreviewDocument={handleConsolidatedPreview}
            isPreviewingDocumentId={previewingDocumentId}
          />
        </div>
      )}

      {/* Repeated fields modal */}
      {!isCheckingRepeatedFields &&
        repeatedFieldsState.hasRepeatedFields &&
        repeatedFieldsState.userChoice === null &&
        !repeatedFieldsState.showCommonForm &&
        !shouldShowFormSequence && (
          <div className="p-6 border-b border-border">
            <div className="mb-6 bg-card border border-border rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-foreground mb-3 text-lg">
                {t("DocumentsPage.selection_form.common_fields.title")}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {t("DocumentsPage.selection_form.common_fields.description", { count: String(repeatedFieldsState.fields.length) })}
              </p>

              <div className="bg-muted/50 rounded-lg border border-border p-4 mb-6">
                <h4 className="font-medium text-foreground mb-3">{t("DocumentsPage.selection_form.common_fields.section_title")}</h4>
                <ul className="text-sm text-muted-foreground space-y-2">
                  {repeatedFieldsState.fields.map((field) => (
                    <li key={field.placeholder} className="flex items-start">
                      <code className="bg-muted dark:bg-foreground/10 px-2 py-1 rounded mr-3 font-mono text-xs text-foreground">
                        {"${" + field.placeholder + "}"}
                      </code>
                      <span className="text-muted-foreground">
                        {t("DocumentsPage.selection_form.common_fields.appears_in", { count: String(field.templates.length) })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 justify-end">
                <button
                  onClick={handleCommonFormCancel}
                  className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
                >
                  {t("DocumentsPage.selection_form.common_fields.cancel")}
                </button>
                <button
                  onClick={() => {
                    setRepeatedFieldsState((prev) => ({
                      ...prev,
                      showCommonForm: false,
                      userChoice: "separate",
                    }));
                    setCurrentFormIndex(0);
                    setIsProcessingCompletion(false);
                  }}
                  className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
                >
                  {t("DocumentsPage.selection_form.common_fields.fill_separately")}
                </button>
                <button
                  onClick={() => {
                    setRepeatedFieldsState((prev) => ({
                      ...prev,
                      showCommonForm: true,
                    }));
                  }}
                  className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors"
                >
                  {t("DocumentsPage.selection_form.common_fields.fill_once")}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Form sequence view */}
      {!isCheckingRepeatedFields && shouldShowFormSequence && currentDocument && (
        <div className="p-6">
          <div className="mb-6 bg-muted/50 border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-foreground">
                {t("DocumentsPage.selection_form.progress.processing")} {currentDocument.document.fileName}
              </h3>
              <span className="text-sm bg-[#9B9A30] text-white px-3 py-1 rounded-full font-medium">
                {progress.current} of {progress.total}
              </span>
            </div>

            <div className="w-full bg-muted dark:bg-background rounded-full h-2 mb-3 border border-border">
              <div
                className="bg-[#9B9A30] h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${(progress.total > 0 ? progress.current / progress.total : 0) * 100}%`,
                }}
              ></div>
            </div>

            {currentDocument.showForm && currentDocument.placeholders.length !== 0 && (
              <p className="text-sm text-muted-foreground">
                {t("DocumentsPage.selection_form.progress.instruction")}
              </p>
            )}

          </div>

          {/* {currentDocument.showForm && currentDocument.placeholders.length > 0 ? ( */}
          {currentDocument.showForm ? (
            <DynamicPlaceholderForm
              placeholders={currentDocument.placeholders}
              placeholderMeta={currentDocument.placeholderMeta || null}
              onSubmit={(data) => handleDynamicFormSubmit(currentDocument.document.id, data)}
              onCancel={() => handleDynamicFormCancel(currentDocument.document.id)}
              onPreview= {handlePreview}
              isPreviewing={previewState.isOpen && previewState.isLoading}
              templateName={currentDocument.document.fileName}
              isSubmitting={isLoading}
              currentUserName={user?.username || ""}
              language={currentDocument.document.language}
              initialData={currentDocument.initialData}
              selectedDocumentFormData={currentDocument.formData}
              initialDraftId={resumeDraft?.id}
              enableAutoSave={true}
              onDraftChange={handleDraftChange}
              batchContext={selectedCount > 1 ? {
                templates: getSelectedDocuments().map(doc => ({
                  id: doc.document.id,
                  name: doc.document.fileName,
                  formData: doc.formData
                })),
                currentIndex: currentFormIndex,
                allData: resumeDraft?.formData?.data || {}
              } : undefined}
            />
          ) : (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                {t('DocumentsPage.selection_form.extracting_placeholders_from', { fileName: currentDocument.document.fileName })}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Document selection view */}
      {!isCheckingRepeatedFields &&
        !repeatedFieldsState.showCommonForm &&
        !shouldShowFormSequence && (
          <>
            {/* Search & Filter */}
            <div className="w-full py-6 px-6 border-b border-border">
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="w-full sm:w-48">
                  <select
                    value={selectedFolder}
                    onChange={(e) => {
                      setSelectedFolder(e.target.value);
                      setCurrentPath([]);
                    }}
                    className="w-full h-10 rounded-lg border border-border bg-card px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="all">{t("DocumentsPage.selection_form.table.all_folders")}</option>
                    {folders.map((folder) => (
                      <option key={folder} value={folder}>
                        {folder || t("DocumentsPage.selection_form.table.root")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1">
                  <input
                    type="text"
                    placeholder={t("DocumentsPage.selection_form.table.search_placeholder")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-10 rounded-lg border border-border bg-card px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
            </div>

            {/* Document Table */}
            <div className="p-6">
              <form onSubmit={(e) => e.preventDefault()}>
                <div className="mb-8 ">
                  <h2 className="text-lg font-semibold text-foreground mb-4 ">
                    {t("DocumentsPage.selection_form.table.available_templates")} {selectedCount > 0 && `${t("DocumentsPage.selection_form.header.selected_count", { count: String(selectedCount) })}`}
                  </h2>

                  {/* Bulk Destination Folder Control */}
                  {selectedCount > 0 && (
                    <div className="mb-4 p-4 rounded-lg bg-foreground/10">
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <label className="text-sm font-medium text-foreground whitespace-nowrap">
                          {t("DocumentsPage.selection_form.table.set_destination", { count: String(selectedCount) })}
                        </label>
                        <div className="flex flex-col sm:flex-row gap-3 flex-1 w-full sm:w-auto">
                          <select
                            value={bulkDestinationFolder}
                            onChange={(e) => setBulkDestinationFolder(e.target.value)}
                            className="flex-1 h-9 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card/10 text-foreground text-sm"
                          >
                            <option value="">{t("DocumentsPage.selection_form.table.select_destination_placeholder")}</option>
                            {projects.map((project) => (
                              <option key={project.id} value={project.id}>
                                {project.name}{" "}
                                {project.id === "default" ? t("DocumentsPage.selection_form.settings.general_suffix") : ""}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleBulkDestinationApply}
                            disabled={!bulkDestinationFolder}
                            className="h-9 px-4 bg-[#9B9A30] text-white rounded-md font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {t("DocumentsPage.selection_form.table.apply_to_selected")}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {Object.keys(rootFolders).length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      {t("DocumentsPage.selection_form.table.no_templates")}
                    </div>
                  ) : (
                    <div className="max-h-[48vh]  border border-border rounded-lg overflow-y-auto">
                      <Table >
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[5%]"></TableHead>
                            <TableHead className="w-[35%]">{t("DocumentsPage.selection_form.table.name")}</TableHead>
                            <TableHead className="w-[10%]">{t("DocumentsPage.selection_form.table.type")}</TableHead>
                            <TableHead className="w-[10%]">{t("DocumentsPage.selection_form.table.size")}</TableHead>
                            <TableHead className="w-[20%]">{t("DocumentsPage.selection_form.table.last_modified")}</TableHead>
                            <TableHead className="w-[20%]">{t("DocumentsPage.selection_form.table.language")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(() => {
                            const elems: React.ReactNode[] = [];

                            const getNodeAtPath = (path: string[]) => {
                              if (!path || path.length === 0)
                                return { name: "root", children: rootFolders, files: [] };
                              let children = rootFolders;
                              let node: any;
                              for (let i = 0; i < path.length; i++) {
                                node = children[path[i]];
                                if (!node) return null;
                                children = node.children;
                              }
                              return node || null;
                            };

                            const node = getNodeAtPath(currentPath);
                            if (!node) {
                              elems.push(
                                <TableRow key="no-node">
                                  <TableCell colSpan={6}>{t("DocumentsPage.selection_form.table.no_templates_error")}</TableCell>
                                </TableRow>
                              );
                              return elems;
                            }

                            // Calculate select all state
                            const filesInCurrentFolder = node.files;
                            const allFilesSelected = filesInCurrentFolder.length > 0 &&
                              filesInCurrentFolder.every((f: SourceDocument) => getDocumentState(f.id)?.isSelected);
                            const someFilesSelected = filesInCurrentFolder.some((f: SourceDocument) => getDocumentState(f.id)?.isSelected);
                            const isIndeterminate = someFilesSelected && !allFilesSelected;

                            // Breadcrumb row with select all checkbox
                            elems.push(
                              <TableRow key={`breadcrumb-${currentPath.join("/")}`} className="bg-muted/10">
                                <TableCell className="pl-4">
                                  {filesInCurrentFolder.length > 0 && (
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${allFilesSelected
                                          ? "bg-[#9B9A30] border-[#9B9A30]"
                                          : isIndeterminate
                                            ? "bg-[#9B9A30]/50 border-[#9B9A30]"
                                            : "bg-card border-border"
                                        }`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectAllInFolder(filesInCurrentFolder);
                                      }}
                                    >
                                      {allFilesSelected && (
                                        <svg
                                          className="w-3 h-3 text-white"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={3}
                                            d="M5 13l4 4L19 7"
                                          />
                                        </svg>
                                      )}
                                      {isIndeterminate && (
                                        <div className="w-2 h-0.5 bg-white rounded" />
                                      )}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell colSpan={5} className="font-medium">
                                  {currentPath.length > 0 && (
                                    <span
                                      role="button"
                                      onClick={() => setCurrentPath(currentPath.slice(0, -1))}
                                      className="inline-flex items-center cursor-pointer"
                                    >
                                      <ChevronLeft className="w-4 h-4 mr-2" />
                                      <span>{currentPath.join(" / ")}</span>
                                    </span>
                                  )}
                                </TableCell>
                              </TableRow>
                            );

                            // Child folders
                            Object.keys(node.children)
                              .sort()
                              .forEach((ck) => {
                                const child = node.children[ck];
                                elems.push(
                                  <TableRow
                                    key={`child-${ck}`}
                                    className="cursor-pointer"
                                    onClick={() => setCurrentPath([...currentPath, ck])}
                                  >
                                    <TableCell></TableCell>
                                    <TableCell colSpan={5} className="font-semibold">
                                      <span style={{ paddingLeft: `16px` }}>{ck}</span>
                                      <span className="text-muted-foreground ml-2">
                                        ({t("DocumentsPage.selection_form.table.folders_count", { count: String(Object.keys(child.children).length) })}, {t("DocumentsPage.selection_form.table.files_count", { count: String(child.files.length) })})
                                      </span>
                                    </TableCell>
                                  </TableRow>
                                );
                              });

                            // Files
                            node.files.forEach((row: any, i: number) => {
                              const docState = getDocumentState(row.id);
                              const isSelected = !!docState?.isSelected;

                              elems.push(
                                <React.Fragment key={`file-${row.id || i}`}>
                                  <TableRow
                                    className={`bg-card cursor-pointer ${isSelected ? "border-[#9B9A30] bg-[#9B9A30]/" : ""
                                      }`}
                                    onClick={() => handleDocumentSelect(row)}
                                  >
                                    <TableCell className="pl-4">
                                      <div
                                        className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected
                                          ? "bg-[#9B9A30] border-[#9B9A30]"
                                          : "bg-card border-border"
                                          }`}
                                      >
                                        {isSelected && (
                                          <svg
                                            className="w-3 h-3 text-white"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                          >
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={3}
                                              d="M5 13l4 4L19 7"
                                            />
                                          </svg>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell style={{ paddingLeft: `16px` }}>
                                      <span>{row.fileName}</span>
                                    </TableCell>
                                    <TableCell>{row.fileType || "docx"}</TableCell>
                                    <TableCell>{row.sizeFormatted}</TableCell>
                                    <TableCell>
                                      {row.lastModified
                                        ? new Date(row.lastModified).toLocaleDateString()
                                        : "Unknown"}
                                    </TableCell>
                                    <TableCell>{row.language}</TableCell>
                                  </TableRow>

                                  {isSelected && docState && (
                                    <TableRow className="bg-accent/10 border-b border-accent/20 dark:bg-accent/20">
                                      <TableCell colSpan={6} className="p-4">
                                        <div className="bg-card dark:bg-background/50 rounded-lg border border-border p-4">
                                          <h4 className="font-medium text-foreground mb-3">
                                            {t("DocumentsPage.selection_form.settings.title", { fileName: row.fileName })}
                                          </h4>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                              <label className="block text-sm font-medium text-foreground mb-1">
                                                {t("DocumentsPage.selection_form.settings.output_file_name")}
                                              </label>
                                              <input
                                                type="text"
                                                value={docState.formData.fileName.replace(/\.(docx?|csv|xlsx?)$/i, "")}
                                                onChange={(e) => {
                                                  const ext = row.fileName.match(/\.[^.]+$/)?.[0].toLowerCase() ?? '.docx';
                                                  handleDocumentSettingChange(
                                                    row.id,
                                                    "fileName",
                                                    e.target.value + ext
                                                  );
                                                }}
                                                className={`w-full h-9 px-3 border rounded-md focus:outline-none focus:ring-2  dark:bg-background/40 focus:ring-ring bg-card text-foreground text-sm ${namingConflicts[row.id]
                                                  ? "border-destructive focus:ring-destructive"
                                                  : "border-border"
                                                  }`}
                                                placeholder={t("DocumentsPage.selection_form.settings.file_name_placeholder")}
                                                required
                                              />
                                              {namingConflicts[row.id] && (
                                                <p className="text-sm text-destructive mt-2">
                                                  {namingConflicts[row.id]}
                                                </p>
                                              )}
                                            </div>

                                            <div>
                                              <label className="block text-sm font-medium text-foreground mb-1">
                                                {t("DocumentsPage.selection_form.settings.destination_folder")}
                                              </label>
                                              <select
                                                value={docState.formData.projectId}
                                                onChange={(e) =>
                                                  handleDocumentSettingChange(
                                                    row.id,
                                                    "projectId",
                                                    e.target.value
                                                  )
                                                }
                                                className="w-full h-9 px-3 border border-border dark:bg-background/40 rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground text-sm"
                                                required
                                              >
                                                <option value="">{t("DocumentsPage.selection_form.settings.destination_placeholder")}</option>
                                                {projects.map((project) => (
                                                  <option key={project.id} value={project.id}>
                                                    {project.name}{" "}
                                                    {project.id === "default" ? t("DocumentsPage.selection_form.settings.general_suffix") : ""}
                                                  </option>
                                                ))}
                                              </select>
                                            </div>
                                          </div>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                  )}
                                </React.Fragment>
                              );
                            });
                            return elems;
                          })()}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-end">
                  <button
                    type="button"
                    onClick={onCancel}
                    className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
                  >
                    {t("DocumentsPage.selection_form.actions.cancel")}
                  </button>

                  {selectedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleGenerateForms}
                      disabled={isCheckingRepeatedFields || Object.keys(namingConflicts).length > 0}
                      className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isCheckingRepeatedFields ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          {t("DocumentsPage.selection_form.actions.checking")}
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                          </svg>
                          {t("DocumentsPage.selection_form.actions.generate_forms", { count: String(selectedCount) })}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </>
        )}
        <DocumentPreviewModal
            isOpen={previewState.isOpen}
            title={previewState.title}
            html={previewState.html}
            isLoading={previewState.isLoading}
            error={previewState.error}
            onClose={closePreview}
                />
    </div>
  );
};

export default DocumentSelectionForm;
