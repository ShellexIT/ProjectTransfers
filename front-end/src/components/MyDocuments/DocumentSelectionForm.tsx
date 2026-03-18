import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { useTemplates } from "../../hooks/useTemplates";
import { useDocumentStates } from "../../hooks/useDocumentStates";
import { useExistingFileNames } from "../../hooks/useExistingFileNames";
import { useNamingConflicts } from "../../hooks/useNamingConflicts";
import { useFormGeneration } from "../../hooks/useFormGeneration";
import { useAuthContext } from "../../context/authContext";
import { useLanguageContext } from "../../context/LanguageContext";
import DocumentPreviewModal from "./DocumentPreviewModal";
import { Draft, draftApiService } from "../../services/draftService";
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
import { useFolderTree } from "../../hooks/useFolderTree";
import { useDraftResumer } from "../../hooks/useDraftResumer";
import { useDocumentPreview } from "../../hooks/useDocumentPreview";
import DocumentSelectionView from "./DocumentSelectionView";
import RepeatedFieldsModal from "./RepeatedFieldsModal";
import { useUniqueFileName } from "../../hooks/useUniqueFileName";


interface DocumentSelectionFormPropsExtended extends DocumentSelectionFormProps {
  projects: Project[];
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
  const [repeatedFieldsState, setRepeatedFieldsState] = useState<RepeatedFieldsState>({
    hasRepeatedFields: false,
    fields: [],
    showCommonForm: false,
    commonData: {},
    userChoice: null,
  });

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
    detectRepeatedFields,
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
  
  const shouldShowFormSequence = currentFormIndex >= 0;
  const currentDocument = shouldShowFormSequence
    ? getSelectedDocuments()[currentFormIndex] || null
    : null;

  const {
    previewState,
    previewingDocumentId,
    closePreview,
    handleConsolidatedPreview,
    handlePreview
  } = useDocumentPreview(currentDocument, getSelectedDocuments);

  const progress = {
    current: currentFormIndex + 1,
    total: getSelectedDocuments().length,
  };

  const generateUniqueFileName = useUniqueFileName(existingFileNames, documentsProcessingState);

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
            onClick={() => globalThis.location.reload()}
            className="mt-4 px-4 py-2 bg-[#9B9A30] text-white rounded hover:opacity-90"
          >
            {t('DocumentsPage.selection_form.retry_button')}
          </button>
        </div>
      </div>
    );
  }

  const getHeaderContent = () => {
    if (shouldShowFormSequence) {
      return {
        title: t("DocumentsPage.selection_form.header.fill_template_data", { current: String(progress.current), total: String(progress.total) }),
        subtitle: (
          <span className="font-medium">
            {t("DocumentsPage.selection_form.header.document_progress", { current: String(progress.current), total: String(progress.total) })}
          </span>
        )
      };
    }
    
    if (isCheckingRepeatedFields) {
      return {
        title: t("DocumentsPage.selection_form.header.checking_fields"),
        subtitle: <span className="font-medium">{t("DocumentsPage.selection_form.header.extracting_placeholders")}</span>
      };
    }

    let title = t("DocumentsPage.selection_form.header.select_template");
    if (selectedCount > 0) {
      title += ` ${t("DocumentsPage.selection_form.header.selected_count", { count: String(selectedCount) })}`;
    }

    return {
      title,
      subtitle: <>{t("DocumentsPage.selection_form.header.showing_templates", { count: String(filteredDocumentStates.length) })}</>
    };
  };

  const { title, subtitle } = getHeaderContent();
  const showSubheaderFolder = currentFolderName && !shouldShowFormSequence && !isCheckingRepeatedFields;

  return (
    <div className="w-full max-w-6xl mx-auto bg-card border border-border rounded-lg shadow-xl">
      {/* Header */}
      <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-foreground">
            {title}
          </h1>
          {showSubheaderFolder && (
            <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">
              {t("DocumentsPage.selection_form.header.creating_in")} {currentFolderName}
            </span>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          {subtitle}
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
          <RepeatedFieldsModal
            repeatedFieldsState={repeatedFieldsState}
            onCancel={handleCommonFormCancel}
            onFillSeparately={() => {
              setRepeatedFieldsState((prev) => ({
                ...prev,
                showCommonForm: false,
                userChoice: "separate",
              }));
              setCurrentFormIndex(0);
              setIsProcessingCompletion(false);
            }}
            onFillOnce={() => {
              setRepeatedFieldsState((prev) => ({
                ...prev,
                showCommonForm: true,
              }));
            }}
          />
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
          <DocumentSelectionView
            selectedFolder={selectedFolder}
            setSelectedFolder={setSelectedFolder}
            setCurrentPath={setCurrentPath}
            folders={folders}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedCount={selectedCount}
            bulkDestinationFolder={bulkDestinationFolder}
            setBulkDestinationFolder={setBulkDestinationFolder}
            projects={projects}
            handleBulkDestinationApply={handleBulkDestinationApply}
            rootFolders={rootFolders}
            currentPath={currentPath}
            getDocumentState={getDocumentState}
            handleSelectAllInFolder={handleSelectAllInFolder}
            handleDocumentSelect={handleDocumentSelect}
            handleDocumentSettingChange={handleDocumentSettingChange}
            namingConflicts={namingConflicts}
            onCancel={onCancel}
            handleGenerateForms={handleGenerateForms}
            isCheckingRepeatedFields={isCheckingRepeatedFields}
          />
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
