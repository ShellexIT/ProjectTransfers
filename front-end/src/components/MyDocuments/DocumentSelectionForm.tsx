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
import { ChevronLeft } from "lucide-react";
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

  const wrappedOnNextMultiple = useCallback(async (docs: any[]) => {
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

      const matchingDoc = documents.find(d => d.fileName === templateName);
      if (matchingDoc) {
        updateDocumentState(matchingDoc.id, {
          isSelected: true,
          formData: draftData.selectedDocumentFormData || {},
          initialData: draftData.data,
        });
        setCurrentFormIndex(0);
      }
    } else if (type === 'consolidated' || type === 'batch-separate') {
      const templates = draftData.templates as { id: string, name: string, formData?: any }[];
      if (templates && templates.length > 0) {
        const templateDataMap = new Map(templates.map(t => [t.name, t]));
        const templateNames = new Set(templates.map(t => t.name));

        documents.forEach(doc => {
          const draftTemplate = templateDataMap.get(doc.fileName);
          if (draftTemplate) {
            updateDocumentState(doc.id, {
              isSelected: true,
              formData: draftTemplate.formData || {},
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
                console.error('Failed to extract placeholders during batch-separate resume:', err);
              }
            })();
          }
        }
      }
    }
  }, [resumeDraft, documents, documentsProcessingState.length, updateDocumentState, setRepeatedFieldsState]);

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

  // Loading state
  if (isLoading) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
          <span className="ml-4 text-muted-foreground">Loading templates...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl p-6">
        <div className="text-center text-destructive py-12">
          <p className="text-lg font-semibold">Error loading templates</p>
          <p className="mt-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-[#9B9A30] text-white rounded hover:opacity-90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl">
      {/* Header */}
      <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-foreground">
            {shouldShowFormSequence
              ? `Fill Template Data (${progress.current} of ${progress.total})`
              : isCheckingRepeatedFields
                ? "Checking for Common Fields..."
                : `Select Template${selectedCount > 0 ? ` (${selectedCount} selected)` : ""}`}
          </h1>
          {currentFolderName && !shouldShowFormSequence && !isCheckingRepeatedFields && (
            <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">
              Creating in: {currentFolderName}
            </span>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          {shouldShowFormSequence ? (
            <span className="font-medium">
              Document {progress.current} of {progress.total}
            </span>
          ) : isCheckingRepeatedFields ? (
            <span className="font-medium">Extracting placeholders...</span>
          ) : (
            <>Showing {filteredDocumentStates.length} templates</>
          )}
        </div>
      </div>

      {/* Loading state for repeated fields check */}
      {isCheckingRepeatedFields && (
        <div className="p-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4" />
            <p className="text-muted-foreground">
              Extracting placeholders and checking for common fields...
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Analyzing {selectedCount} selected templates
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
                Common Fields Detected
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                We found {repeatedFieldsState.fields.length} field
                {repeatedFieldsState.fields.length !== 1 ? "s" : ""} that appear
                in multiple templates. Would you like to fill them once for all templates?
              </p>

              <div className="bg-muted/50 rounded-lg border border-border p-4 mb-6">
                <h4 className="font-medium text-foreground mb-3">Common Fields Found:</h4>
                <ul className="text-sm text-muted-foreground space-y-2">
                  {repeatedFieldsState.fields.map((field) => (
                    <li key={field.placeholder} className="flex items-start">
                      <code className="bg-muted px-2 py-1 rounded mr-3 font-mono text-xs text-foreground">
                        {"${" + field.placeholder + "}"}
                      </code>
                      <span className="text-muted-foreground">
                        appears in {field.templates.length} template
                        {field.templates.length !== 1 ? "s" : ""}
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
                  Cancel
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
                  Fill All Separately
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
                  Fill Once For All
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
                Processing: {currentDocument.document.fileName}
              </h3>
              <span className="text-sm bg-[#9B9A30] text-white px-3 py-1 rounded-full font-medium">
                {progress.current} of {progress.total}
              </span>
            </div>

            <div className="w-full bg-muted rounded-full h-2 mb-3">
              <div
                className="bg-[#9B9A30] h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${(progress.total > 0 ? progress.current / progress.total : 0) * 100}%`,
                }}
              ></div>
            </div>
          
          {currentDocument.showForm && currentDocument.placeholders.length !== 0 && (
            <p className="text-sm text-muted-foreground">
              Please fill in the form data for this template. You'll proceed to
              the next document after submitting.
            </p>
          )}
            
          </div>

          {/* {currentDocument.showForm && currentDocument.placeholders.length > 0 ? ( */}
          {currentDocument.showForm ? (
            <DynamicPlaceholderForm
              placeholders={currentDocument.placeholders}
              onSubmit={(data) => handleDynamicFormSubmit(currentDocument.document.id, data)}
              onCancel={() => handleDynamicFormCancel(currentDocument.document.id)}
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
                Extracting placeholders from {currentDocument.document.fileName}...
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
                    <option value="all">All Folders</option>
                    {folders.map((folder) => (
                      <option key={folder} value={folder}>
                        {folder || "Root"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Search templates by name or description..."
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
                <div className="mb-8">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    Available Templates {selectedCount > 0 && `(${selectedCount} selected)`}
                  </h2>

                  {/* Bulk Destination Folder Control */}
                  {selectedCount > 0 && (
                    <div className="mb-4 p-4 border border-border rounded-lg bg-card">
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <label className="text-sm font-medium text-foreground whitespace-nowrap">
                          Set destination for {selectedCount} selected document{selectedCount > 1 ? 's' : ''}:
                        </label>
                        <div className="flex flex-col sm:flex-row gap-3 flex-1 w-full sm:w-auto">
                          <select
                            value={bulkDestinationFolder}
                            onChange={(e) => setBulkDestinationFolder(e.target.value)}
                            className="flex-1 h-9 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground text-sm"
                          >
                            <option value="">Select destination folder</option>
                            {projects.map((project) => (
                              <option key={project.id} value={project.id}>
                                {project.name}{" "}
                                {project.id === "default" ? "(General)" : ""}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleBulkDestinationApply}
                            disabled={!bulkDestinationFolder}
                            className="h-9 px-4 bg-[#9B9A30] text-white rounded-md font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Apply to All Selected
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {Object.keys(rootFolders).length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      No templates found. Try a different search or filter.
                    </div>
                  ) : (
                    <div className="max-h-[48vh] overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[5%]"></TableHead>
                            <TableHead className="w-[35%]">Name</TableHead>
                            <TableHead className="w-[10%]">Type</TableHead>
                            <TableHead className="w-[10%]">Size</TableHead>
                            <TableHead className="w-[20%]">Last Modified</TableHead>
                            <TableHead className="w-[20%]">Language</TableHead>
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
                                  <TableCell colSpan={6}>No templates found</TableCell>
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
                                      className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                        allFilesSelected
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
                                        ({Object.keys(child.children).length} folders, {child.files.length} files)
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
                                    className={`bg-card cursor-pointer ${isSelected ? "border-[#9B9A30] bg-[#9B9A30]/5" : ""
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
                                    <TableRow className="bg-[#9B9A30]/5 border-b border-[#9B9A30]/20">
                                      <TableCell colSpan={6} className="p-4">
                                        <div className="bg-card rounded-lg border border-border p-4">
                                          <h4 className="font-medium text-foreground mb-3">
                                            Settings for {row.fileName}
                                          </h4>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                              <label className="block text-sm font-medium text-foreground mb-1">
                                                Output File Name *
                                              </label>
                                              <input
                                                type="text"
                                                value={docState.formData.fileName.replace(".docx", "")}
                                                onChange={(e) =>
                                                  handleDocumentSettingChange(
                                                    row.id,
                                                    "fileName",
                                                    e.target.value + ".docx"
                                                  )
                                                }
                                                className={`w-full h-9 px-3 border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground text-sm ${namingConflicts[row.id]
                                                  ? "border-destructive focus:ring-destructive"
                                                  : "border-border"
                                                  }`}
                                                placeholder="Enter file name"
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
                                                Destination Folder *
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
                                                className="w-full h-9 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground text-sm"
                                                required
                                              >
                                                <option value="">Select destination</option>
                                                {projects.map((project) => (
                                                  <option key={project.id} value={project.id}>
                                                    {project.name}{" "}
                                                    {project.id === "default" ? "(General)" : ""}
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
                    Cancel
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
                          Checking...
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
                          Generate Forms ({selectedCount})
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </>
        )}
    </div>
  );
};

export default DocumentSelectionForm;