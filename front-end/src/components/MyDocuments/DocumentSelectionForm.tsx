import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { useTemplates } from "../../hooks/useTemplates";
import { ChevronLeft } from "lucide-react";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "../ui/table";

import type {
  DocumentSelectionFormProps,
  SourceDocument,
  DocumentFormData,
  Project,
  RepeatedField,
  RepeatedFieldsState,
} from "../../types/document";
import { Draft } from "../../services/draftService";
import {
  templateApiService,
  type PlaceholdersResponse,
} from "../../services/dataFetchingApi";
import { documentApiService } from "../../services/documentApi";
import { draftApiService } from "../../services/draftService";
import DynamicPlaceholderForm from "./DynamicPlaceholderForm";
import { useAuthContext } from "../../context/authContext";
import ConsolidatedPlaceholderForm from "./ConsolidatedPlaceholderForm";

interface DocumentSelectionFormPropsWithProjects
  extends DocumentSelectionFormProps {
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
  // eslint-disable-next-line no-unused-vars
  getFolderIdForProject?: (projectId: string) => string | undefined;
  resumeDraft?: Draft | null;
}

// Interface for tracking individual document states
interface DocumentProcessingState {
  document: SourceDocument;
  isSelected: boolean;
  placeholders: string[];
  placeholderData: Record<string, string>;
  showForm: boolean;
  isExtracting: boolean;
  formData: DocumentFormData;
  isCompleted: boolean;
  initialData?: Record<string, string>;
}

// Extended onNext prop to handle multiple documents
interface ExtendedDocumentSelectionFormProps
  extends DocumentSelectionFormProps {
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

const DocumentSelectionForm: React.FC<
  DocumentSelectionFormPropsWithProjects & ExtendedDocumentSelectionFormProps
> = ({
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
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedFolder, setSelectedFolder] = useState("all");

    const { templates: documents, folders, isLoading, error } = useTemplates();

    const [documentsProcessingState, setDocumentsProcessingState] = useState<
      DocumentProcessingState[]
    >([]);

    // Existing document names fetched from backend to prevent duplicates
    const [existingFileNames, setExistingFileNames] = useState<Set<string>>(
      new Set()
    );
    const [namingConflicts, setNamingConflicts] = useState<
      Record<string, string>
    >({});

    const [currentFormIndex, setCurrentFormIndex] = useState<number>(-1);
    const [isProcessingCompletion, setIsProcessingCompletion] = useState(false);
    const [isCheckingRepeatedFields, setIsCheckingRepeatedFields] =
      useState(false);
    const [repeatedFieldsState, setRepeatedFieldsState] =
      useState<RepeatedFieldsState>({
        hasRepeatedFields: false,
        fields: [],
        showCommonForm: false,
        commonData: {},
        userChoice: null,
        initialData: undefined,
      });

    // Refs to prevent infinite loops
    const isInitializedRef = useRef(false);
    const isExtractingRef = useRef(false);

    // Folder navigation state
    const [currentPath, setCurrentPath] = useState<string[]>([]);

    // Initialize documents state when documents are loaded
    useEffect(() => {
      if (documents.length > 0 && !isInitializedRef.current) {
        isInitializedRef.current = true;
        const initialDocumentsState: DocumentProcessingState[] = documents.map(
          (doc) => ({
            document: doc,
            isSelected: false,
            placeholders: [],
            placeholderData: {},
            showForm: false,
            isExtracting: false,
            isCompleted: false,
            formData: {
              ...initialFormData,
              fileName: doc.fileName,
              fileType: doc.fileType || initialFormData.fileType,
              documentType: doc.documentType || initialFormData.documentType,
            },
            initialData: undefined,
          })
        );
        setDocumentsProcessingState(initialDocumentsState);
      }
    }, [documents, initialFormData]);

    const hasAttemptedResumeRef = useRef<number | null>(null);

    // Handle resuming a draft
    useEffect(() => {
      if (!resumeDraft || documents.length === 0) return;

      // Avoid re-running for the same draft ID
      if (hasAttemptedResumeRef.current === resumeDraft.id) return;
      hasAttemptedResumeRef.current = resumeDraft.id;

      console.log('Resuming draft:', resumeDraft);
      const { formData: draftData } = resumeDraft;
      const type = draftData.type || 'single';

      // Type can be 'single', 'consolidated', OR 'batch-separate'
      if (type === 'single') {
        const templateName = draftData.templateName;
        if (!templateName) return;

        const matchingDoc = documents.find(d => d.fileName === templateName);
        if (matchingDoc) {
          console.log('Found matching document for resume:', matchingDoc.fileName);
          setDocumentsProcessingState(prev => prev.map(docState => {
            if (docState.document.id === matchingDoc.id) {
              return {
                ...docState,
                isSelected: true,
                formData: draftData.selectedDocumentFormData || docState.formData,
                initialData: draftData.data,
              };
            }
            return docState;
          }));
          setCurrentFormIndex(0);
        }
      } else if (type === 'consolidated' || type === 'batch-separate') {
        const templates = draftData.templates as { id: string, name: string, formData?: any }[];
        if (templates && templates.length > 0) {
          const templateDataMap = new Map(templates.map(t => [t.name, t]));
          const templateNames = new Set(templates.map(t => t.name));

          setDocumentsProcessingState(prev => prev.map(docState => {
            const draftTemplate = templateDataMap.get(docState.document.fileName);
            if (draftTemplate) {
              return {
                ...docState,
                isSelected: true,
                formData: draftTemplate.formData || docState.formData,
              };
            }
            return docState;
          }));

          // Construct the documents to fetch directly to avoid stale state issues
          // Use documents list passed as prop which is consistent
          const docsToFetch = documents
            .filter(d => templateNames.has(d.fileName))
            .map(doc => {
              const draftMetadata = templateDataMap.get(doc.fileName);
              return {
                document: doc,
                formData: draftMetadata?.formData || {
                  fileName: doc.fileName.replace(/\.[^.]+$/, ""),
                  projectId: null
                },
                placeholders: [],
                placeholderData: {},
                showForm: false,
                isExtracting: false,
                isCompleted: false,
                isSelected: true
              };
            }) as any[];

          if (type === 'consolidated') {
            setRepeatedFieldsState(prev => ({
              ...prev,
              hasRepeatedFields: true, // MUST BE TRUE TO RENDER FORM
              initialData: draftData.data,
              userChoice: 'consolidate',
            }));

            if (docsToFetch.length > 0) {
              console.log("Resuming consolidated draft: triggering batch fetch for", docsToFetch.length, "docs");
              handleFetchBatchPlaceholders(docsToFetch);
            }
          } else {
            // batch-separate
            const savedIndex = draftData.currentIndex || 0;

            // Handle individual placeholder data restoration
            setDocumentsProcessingState(prev => prev.map(docState => {
              const draftTemplate = templates.find(t => t.name === docState.document.fileName);
              if (draftTemplate) {
                const docIdx = templates.indexOf(draftTemplate);
                if (docIdx <= savedIndex) {
                  return {
                    ...docState,
                    initialData: draftData.data?.[docIdx],
                  };
                }
              }
              return docState;
            }));

            setCurrentFormIndex(savedIndex);

            if (docsToFetch.length > 0) {
              console.log("Resuming separate draft: pre-fetching", docsToFetch.length, "docs");
              handleFetchBatchPlaceholders(docsToFetch, false); // Don't show batch loading UI for separate
            }
          }
        }
      }
    }, [resumeDraft, documents]);

    // Fetch existing user documents to detect name conflicts
    useEffect(() => {
      let mounted = true;
      (async () => {
        try {
          const stored = await documentApiService.getUserDocuments();
          if (!mounted) return;
          const names = new Set<string>();
          stored.forEach((d: any) => {
            if (d.documentName) names.add(String(d.documentName).toLowerCase());
          });
          setExistingFileNames(names);
        } catch (err) {
          console.error(
            "Failed to fetch existing documents for name validation",
            err
          );
        }
      })();
      return () => {
        mounted = false;
      };
    }, []);

    // Validate output file names for conflicts (backend and between selected documents)
    useEffect(() => {
      const conflicts: Record<string, string> = {};

      const normalize = (name: string) =>
        name
          .replace(/\.docx$/i, "")
          .trim()
          .toLowerCase();

      const selected = documentsProcessingState.filter((d) => d.isSelected);

      // Check duplicates among selected
      const seen: Record<string, string[]> = {};
      selected.forEach((s) => {
        const n = normalize(s.formData.fileName || "");
        if (!n) return;
        seen[n] = seen[n] || [];
        seen[n].push(s.document.id);
      });
      Object.entries(seen).forEach(([name, ids]) => {
        if (ids.length > 1) {
          ids.forEach((id) => {
            conflicts[
              id
            ] = `A selected document is already using the name "${name}.docx"`;
          });
        }
      });

      // Check against backend existing names
      selected.forEach((s) => {
        const n = normalize(s.formData.fileName || "");
        if (!n) return;
        if (
          existingFileNames.has(`${n}.docx`.toLowerCase()) ||
          existingFileNames.has(n)
        ) {
          conflicts[
            s.document.id
          ] = `A document named "${n}.docx" already exists. Please choose a different name.`;
        }
      });

      setNamingConflicts(conflicts);
    }, [documentsProcessingState, existingFileNames]);

    // Show folder context in project selection
    useEffect(() => {
      if (currentFolderName) {
        console.log(`Creating document in folder: ${currentFolderName}`);
      }
    }, [currentFolderName]);

    // Helpers on document state
    const getDocumentState = (
      documentId: string
    ): DocumentProcessingState | undefined =>
      documentsProcessingState.find(
        (docState) => docState.document.id === documentId
      );

    const updateDocumentState = (
      documentId: string,
      updates: Partial<DocumentProcessingState>
    ) => {
      setDocumentsProcessingState((prev) =>
        prev.map((docState) =>
          docState.document.id === documentId
            ? { ...docState, ...updates }
            : docState
        )
      );
    };

    // Handle individual document settings change
    const handleDocumentSettingChange = (
      documentId: string,
      field: keyof DocumentFormData,
      value: string
    ) => {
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
    };

    // detection algorithm
    const detectRepeatedFields = useCallback(
      (selectedDocuments: DocumentProcessingState[]): RepeatedField[] => {
        console.log(
          "Starting repeated fields detection for",
          selectedDocuments.length,
          "documents"
        );

        // Filter out documents that don't have placeholders extracted yet
        const documentsWithPlaceholders = selectedDocuments.filter(
          (doc) => doc.placeholders && doc.placeholders.length > 0
        );

        console.log(
          "Documents with placeholders:",
          documentsWithPlaceholders.length
        );

        if (documentsWithPlaceholders.length < 2) {
          console.log(
            "Need at least 2 documents with placeholders to detect repeated fields"
          );
          return [];
        }

        const fieldOccurrences: Record<string, Set<string>> = {};

        // Extract all placeholders from all selected documents
        documentsWithPlaceholders.forEach((docState) => {
          const documentName = docState.document.fileName;
          console.log(
            `Processing document: ${documentName} with ${docState.placeholders.length} placeholders`
          );

          docState.placeholders.forEach((placeholder) => {
            // Initialize set if it doesn't exist
            if (!fieldOccurrences[placeholder]) {
              fieldOccurrences[placeholder] = new Set();
            }

            // Track occurrences
            fieldOccurrences[placeholder].add(documentName);
          });
        });

        console.log(
          "Field occurrences analysis:",
          Object.keys(fieldOccurrences).length,
          "unique fields found"
        );

        // Find fields that appear in more than one document
        const repeatedFields: RepeatedField[] = [];
        Object.entries(fieldOccurrences).forEach(
          ([placeholder, templatesSet]) => {
            const occurrenceCount = templatesSet.size;

            if (occurrenceCount > 1) {
              console.log(
                `Found repeated field: "${placeholder}" in ${occurrenceCount} templates`
              );
              repeatedFields.push({
                placeholder,
                templates: Array.from(templatesSet),
              });
            }
          }
        );

        console.log(
          "Detection complete:",
          repeatedFields.length,
          "repeated fields found"
        );
        repeatedFields.forEach((field) => {
          console.log(
            `   - "${field.placeholder}": ${field.templates.join(", ")}`
          );
        });

        return repeatedFields;
      },
      []
    );

    const getSelectedDocuments = (): DocumentProcessingState[] =>
      documentsProcessingState.filter((doc) => doc.isSelected);

    // Build filtered list for header and folder tree - use useMemo to prevent recalculation
    const filteredDocumentStates = useMemo(() => {
      return documentsProcessingState.filter((docState) => {
        const document = docState.document;
        const matchesSearch =
          document.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (document.description &&
            document.description
              .toLowerCase()
              .includes(searchTerm.toLowerCase()));
        const matchesFolder =
          selectedFolder === "all" || document.folder === selectedFolder;

        return matchesSearch && matchesFolder;
      });
    }, [documentsProcessingState, searchTerm, selectedFolder]);

    const selectedCount = getSelectedDocuments().length;

    // Build a nested folder tree from template paths - use useMemo instead of useEffect
    const rootFolders = useMemo(() => {
      const makeNode = (name: string): FolderNode => ({
        name,
        children: {},
        files: [],
      });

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
            const node = currentLevel[part];
            currentLevel = node.children;
          }
        }
      }

      const sortTree = (nodes: Record<string, FolderNode>) => {
        Object.values(nodes).forEach((node) => {
          node.files.sort((a, b) =>
            (a.fileName || "").localeCompare(b.fileName || "")
          );
          if (Object.keys(node.children).length > 0) sortTree(node.children);
        });
      };

      sortTree(root);
      return root;
    }, [filteredDocumentStates]);

    // Generate a unique filename by appending (1), (2), etc. if needed
    const generateUniqueFileName = (
      baseName: string,
      excludeDocumentId?: string
    ): string => {
      const normalize = (name: string) =>
        name
          .replace(/\.[^.]+$/i, "") // Remove any file extension
          .trim()
          .toLowerCase();

      const baseNormalized = normalize(baseName);
      const allExistingNames = new Set<string>();

      // Add backend existing names
      existingFileNames.forEach((name) => {
        allExistingNames.add(normalize(name));
      });

      // Add other selected documents' filenames
      documentsProcessingState.forEach((docState) => {
        if (docState.document.id !== excludeDocumentId) {
          allExistingNames.add(normalize(docState.formData.fileName));
        }
      });

      // If base name doesn't exist, use it as-is
      if (!allExistingNames.has(baseNormalized)) {
        return baseNormalized;
      }

      // Otherwise, find a unique name with (1), (2), etc.
      let counter = 1;
      while (true) {
        const candidateName = `${baseNormalized} (${counter})`;
        if (!allExistingNames.has(candidateName)) {
          return candidateName;
        }
        counter++;
      }
    };

    const handleDocumentSelect = (sourceDocument: SourceDocument): void => {
      const currentState = getDocumentState(sourceDocument.id);
      if (currentState) {
        const isSelecting = !currentState.isSelected;

        // If selecting, generate a unique filename
        let updates: Partial<DocumentProcessingState> = {
          isSelected: isSelecting,
        };

        if (isSelecting) {
          const baseFileName = sourceDocument.fileName.replace(/\.[^.]+$/, ""); // Remove any file extension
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
    };

    const handleFolderFilter = (folder: string) => {
      setSelectedFolder(folder);
      // when changing filter, reset navigation to root
      setCurrentPath([]);
    };

    // ---- MULTI-DOCUMENT PLACEHOLDER FLOW ----

    // Extract placeholders for a specific document
    const handleExtractPlaceholders = async (
      document: SourceDocument
    ): Promise<void> => {
      const documentState = getDocumentState(document.id);
      if (!documentState) return;

      console.log("Starting placeholder extraction for:", document.fileName);
      updateDocumentState(document.id, { isExtracting: true });

      try {
        const result: PlaceholdersResponse =
          await templateApiService.getPlaceholdersForTemplate(
            document.fileName,
            document.language
          );

        console.log("Placeholders extracted, updating state:", {
          fileName: document.fileName,
          placeholderCount: result.placeholders.length,
          placeholders: result.placeholders,
        });

        updateDocumentState(document.id, {
          placeholders: result.placeholders,
          showForm: true,
          isExtracting: false,
          isCompleted: false,
        });

        console.log("State updated, showForm should be true now");
      } catch (err) {
        console.error("Failed to extract placeholders:", err);
        alert(
          `Failed to extract placeholders from template "${document.fileName}". Please try again.`
        );
        updateDocumentState(document.id, { isExtracting: false });

        const selectedDocuments = getSelectedDocuments();
        const nextIndex = currentFormIndex + 1;

        if (nextIndex < selectedDocuments.length) {
          setCurrentFormIndex(nextIndex);
          const nextDocument = selectedDocuments[nextIndex];
          handleExtractPlaceholders(nextDocument.document);
        } else {
          console.log(
            "Last document failed placeholder extraction - processing completed documents"
          );
          processCompletedDocuments(
            selectedDocuments.filter((doc) => doc.isCompleted)
          );
        }
      }
    };

    // Handler for consolidated form submission
    const handleConsolidatedFormSubmit = (
      allData: Record<string, Record<string, string>>
    ) => {
      console.log("Consolidated form submitted with data:", allData);

      const selectedDocuments = getSelectedDocuments();

      // Apply data to each document and mark as completed
      selectedDocuments.forEach((docState) => {
        const documentData = allData[docState.document.id] || {};

        console.log(
          `Applying data to document ${docState.document.fileName}:`,
          documentData
        );

        updateDocumentState(docState.document.id, {
          placeholderData: documentData,
          showForm: false,
          isCompleted: true,
        });
      });

      // Reset the repeated fields state
      setRepeatedFieldsState({
        hasRepeatedFields: false,
        fields: [],
        showCommonForm: false,
        commonData: {},
        userChoice: null,
      });

      // Process all completed documents immediately
      console.log("All documents filled via consolidated form, processing...");

      // create the data from allData
      const documentsToProcess = selectedDocuments.map((docState) => {
        const documentData = allData[docState.document.id] || {};

        return {
          ...docState,
          placeholderData: documentData,
          isCompleted: true,
        };
      });

      console.log(
        "Processing documents with direct data:",
        documentsToProcess.map((d) => ({
          fileName: d.document.fileName,
          placeholderDataCount: Object.keys(d.placeholderData).length,
        }))
      );

      // Call onNextMultiple if available, if not processCompletedDocuments
      if (onNextMultiple) {
        const documentsForOnNextMultiple = documentsToProcess.map((doc) => ({
          sourceDocument: doc.document,
          formData: doc.formData,
          placeholderData: doc.placeholderData,
        }));

        console.log(
          "Calling onNextMultiple with:",
          documentsForOnNextMultiple.map((d) => ({
            fileName: d.sourceDocument.fileName,
            placeholderData: d.placeholderData,
          }))
        );

        onNextMultiple(documentsForOnNextMultiple);
      } else {
        processCompletedDocuments(documentsToProcess);
      }

      // Delete resumed draft upon completion
      if (resumeDraft?.id) {
        console.log("Deleting resumed draft after consolidated completion:", resumeDraft.id);
        draftApiService.deleteDraft(resumeDraft.id).catch(err => {
          console.error("Failed to delete draft:", err);
        });
      }
    };

    // Handler for when user cancels common fields
    const handleCommonFormCancel = () => {
      console.log("User cancelled consolidated form");

      // Reset repeated fields state
      setRepeatedFieldsState({
        hasRepeatedFields: false,
        fields: [],
        showCommonForm: false,
        commonData: {},
        userChoice: null,
      });

      // Reset form index
      setCurrentFormIndex(-1);
      setIsCheckingRepeatedFields(false);

      // Optionally, deselect all documents if user cancels
      const selectedDocuments = getSelectedDocuments();
      selectedDocuments.forEach((doc) => {
        updateDocumentState(doc.document.id, {
          isSelected: false,
          placeholders: [],
          placeholderData: {},
          showForm: false,
          isExtracting: false,
          isCompleted: false,
        });
      });
    };

    // Handle dynamic form submission for a specific document
    const handleDynamicFormSubmit = (
      documentId: string,
      placeholderData: Record<string, string>
    ) => {
      const selectedDocuments = getSelectedDocuments();
      const isLastDoc = selectedDocuments.findIndex(
        (doc) => doc.document.id === documentId
      ) === selectedDocuments.length - 1;

      updateDocumentState(documentId, {
        placeholderData,
        showForm: isLastDoc, // Keep showing form/loader for last doc until processing starts
        isCompleted: true,
      });
      const currentIndex = selectedDocuments.findIndex(
        (doc) => doc.document.id === documentId
      );

      if (currentIndex + 1 < selectedDocuments.length) {
        setCurrentFormIndex(currentIndex + 1);
      }
    };

    // Prevent duplicate completion processing
    const processCompletedDocuments = async (
      selectedDocuments: DocumentProcessingState[]
    ) => {
      if (isProcessingCompletion) {
        console.log("Already processing completion, skipping duplicate call");
        return;
      }

      setIsProcessingCompletion(true);

      try {
        if (selectedDocuments.length === 0) {
          return;
        }

        if (selectedDocuments.length === 1) {
          const singleDoc = selectedDocuments[0];
          console.log("Processing single document:", {
            fileName: singleDoc.formData.fileName,
            documentName: singleDoc.document.fileName,
            formData: singleDoc.formData,
          });
          setFormData(singleDoc.formData);
          // Pass formData directly to avoid async state issues
          await onNext(
            singleDoc.document,
            singleDoc.placeholderData,
            singleDoc.formData
          );
        } else if (onNextMultiple) {
          const documentsToProcess = selectedDocuments.map((doc) => ({
            sourceDocument: doc.document,
            formData: doc.formData,
            placeholderData: doc.placeholderData,
          }));
          await onNextMultiple(documentsToProcess);
        } else {
          const firstDoc = selectedDocuments[0];
          setFormData(firstDoc.formData);
          await onNext(firstDoc.document, firstDoc.placeholderData);
        }

        // Delete resumed draft upon completion
        if (resumeDraft?.id) {
          console.log("Deleting resumed draft after individual completion:", resumeDraft.id);
          draftApiService.deleteDraft(resumeDraft.id).catch(err => {
            console.error("Failed to delete draft:", err);
          });
        }

        // Reset document states after successful processing to prevent re-triggering
        for (const doc of selectedDocuments) {
          updateDocumentState(doc.document.id, {
            isSelected: false,
            placeholders: [],
            placeholderData: {},
            showForm: false,
            isExtracting: false,
            isCompleted: false,
          });
        }
      } catch (error) {
        console.error("Error processing completed documents:", error);
      } finally {
        setCurrentFormIndex(-1);
        setIsProcessingCompletion(false);
      }
    };

    const handleDynamicFormCancel = (documentId: string) => {
      updateDocumentState(documentId, {
        showForm: false,
        placeholders: [],
        isCompleted: false,
      });
      setCurrentFormIndex(-1);
      setIsProcessingCompletion(false);
    };

    const getCurrentDocument = (): DocumentProcessingState | null => {
      const selectedDocuments = getSelectedDocuments();
      return selectedDocuments[currentFormIndex] || null;
    };

    const getFormProgress = (): { current: number; total: number } => {
      const selectedDocuments = getSelectedDocuments();
      return {
        current: currentFormIndex + 1,
        total: selectedDocuments.length,
      };
    };

    // Watch for all selected documents being completed
    useEffect(() => {
      // Only check if we're in the middle of processing (currentFormIndex >= 0)
      if (currentFormIndex < 0 || isProcessingCompletion) return;

      const selectedDocuments = getSelectedDocuments();

      console.log("Completion check effect:", {
        currentFormIndex,
        isProcessingCompletion,
        selectedDocsCount: selectedDocuments.length,
        completedDocs: selectedDocuments.filter((d) => d.isCompleted).length,
        allCompleted: selectedDocuments.every((doc) => doc.isCompleted),
      });

      if (
        selectedDocuments.length > 0 &&
        selectedDocuments.every((doc) => doc.isCompleted) &&
        !isProcessingCompletion
      ) {
        console.log("All documents completed, processing...");
        processCompletedDocuments(selectedDocuments);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentFormIndex, isProcessingCompletion, documentsProcessingState]);

    // detect when placeholders are updated and check for repeated fields
    useEffect(() => {
      if (isCheckingRepeatedFields) {
        const selectedDocuments = getSelectedDocuments();

        // Wait until documents are actually selected in state
        if (selectedDocuments.length === 0) return;

        // Check if all selected documents are ready (extraction finished)
        const allReady = selectedDocuments.length > 0 && selectedDocuments.every(
          (doc) => doc.placeholders && !doc.isExtracting
        );

        if (allReady) {
          console.log("Extraction complete, analyzing repeated fields for", selectedDocuments.length, "docs");
          const repeatedFields = detectRepeatedFields(selectedDocuments);

          if (repeatedFields.length > 0) {
            console.log("Repeated fields found:", repeatedFields.length);
            // Check both current state and user Choice to determine next screen
            if (repeatedFieldsState.userChoice) {
              console.log("Using existing choice from state:", repeatedFieldsState.userChoice);
              setRepeatedFieldsState((prev) => ({
                ...prev,
                fields: repeatedFields,
                showCommonForm: prev.userChoice === "consolidate",
              }));
              if (repeatedFieldsState.userChoice === "separate" && currentFormIndex === -1) {
                setCurrentFormIndex(0);
              }
            } else {
              console.log("No choice made yet, showing modal");
              setRepeatedFieldsState((prev) => ({
                ...prev,
                hasRepeatedFields: true,
                fields: repeatedFields,
                showCommonForm: false,
                userChoice: null,
              }));
            }
          } else {
            console.log("No repeated fields found, proceeding to individual forms");
            if (currentFormIndex === -1) {
              setCurrentFormIndex(0);
            }
            setIsProcessingCompletion(false);
          }

          setIsCheckingRepeatedFields(false);
        }
      }
    }, [
      documentsProcessingState,
      isCheckingRepeatedFields,
      detectRepeatedFields,
      repeatedFieldsState,
      currentFormIndex,
    ]);

    const handleFetchBatchPlaceholders = async (
      selectedDocs: DocumentProcessingState[],
      showBatchUI: boolean = true
    ) => {
      if (showBatchUI) setIsCheckingRepeatedFields(true);

      // Mark as extracting
      selectedDocs.forEach(d => updateDocumentState(d.document.id, { isExtracting: true }));

      try {
        const extractionPromises = selectedDocs.map((docState) => {
          console.log("Fetching placeholders for batch component:", docState.document.fileName);
          return templateApiService.getPlaceholdersForTemplate(
            docState.document.fileName,
            docState.document.language
          );
        });

        const results = await Promise.all(extractionPromises);

        selectedDocs.forEach((docState, index) => {
          updateDocumentState(docState.document.id, {
            placeholders: results[index].placeholders || [],
            isExtracting: false,
            showForm: true, // Enable form visibility after batch fetch
          });
        });

        return results;
      } catch (err) {
        console.error("Failed to extract placeholders:", err);
        alert("Failed to extract placeholders from some templates. Please try again.");
        if (showBatchUI) setIsCheckingRepeatedFields(false);
        throw err;
      }
    };

    const handleGenerateForms = async () => {
      const selectedDocuments = getSelectedDocuments();
      if (selectedDocuments.length === 0) {
        alert("Please select at least one template first");
        return;
      }

      // Reset states
      selectedDocuments.forEach((doc) => {
        updateDocumentState(doc.document.id, {
          placeholders: [],
          placeholderData: {},
          showForm: false,
          isExtracting: false,
          isCompleted: false,
        });
      });

      if (selectedDocuments.length === 1) {
        setCurrentFormIndex(0);
        setIsProcessingCompletion(false);
        return;
      }

      await handleFetchBatchPlaceholders(selectedDocuments);
    };

    // Auto-start placeholder extraction when currentFormIndex changes
    useEffect(() => {
      if (currentFormIndex < 0 || isExtractingRef.current) return;

      const selectedDocuments = getSelectedDocuments();
      if (currentFormIndex >= selectedDocuments.length) return;

      const docState = selectedDocuments[currentFormIndex];

      // Log current state for debugging
      console.log("Auto-extraction effect triggered:", {
        currentFormIndex,
        docId: docState.document.id,
        showForm: docState.showForm,
        isCompleted: docState.isCompleted,
        isExtracting: docState.isExtracting,
        hasPlaceholders: docState.placeholders.length > 0,
      });

      if (!docState.showForm && !docState.isCompleted && !docState.isExtracting) {
        isExtractingRef.current = true;
        handleExtractPlaceholders(docState.document).finally(() => {
          isExtractingRef.current = false;
          console.log("Extraction completed, ref reset");
        });
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentFormIndex, documentsProcessingState]);

    const shouldShowFormSequence = currentFormIndex >= 0;
    const currentDocument = getCurrentDocument();
    const progress = getFormProgress();

    if (isLoading) {
      return (
        <div className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl p-6">
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
            <span className="ml-4 text-muted-foreground">
              Loading templates...
            </span>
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
      <div
        className="w-full max-w-6xl mx-auto bg-card rounded-lg shadow-xl"
        style={{ fontFamily: "Inter, sans-serif" }}
      >
        {/* Header */}
        <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-foreground">
              {shouldShowFormSequence
                ? `Fill Template Data (${progress.current} of ${progress.total})`
                : repeatedFieldsState.showCommonForm
                  ? "Fill Consolidated Data"
                  : isCheckingRepeatedFields
                    ? "Checking for Common Fields..."
                    : `Select Template${selectedCount > 0 ? ` (${selectedCount} selected)` : ""
                    }`}
            </h1>
            {currentFolderName &&
              !shouldShowFormSequence &&
              !isCheckingRepeatedFields && (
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
            ) : repeatedFieldsState.showCommonForm ? (
              <span className="font-medium">Merging fields...</span>
            ) : (
              <>Showing {filteredDocumentStates.length} templates</>
            )}
          </div>
        </div>

        {/* Loading state for repeated fields check */}
        {isCheckingRepeatedFields && (
          <div className="p-6">
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                Extracting placeholders and checking for common fields...
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Analyzing {getSelectedDocuments().length} selected templates
              </p>
            </div>
          </div>
        )}

        {/* COMMON FIELDS SECTION */}
        {/* Show consolidated form when "Fill Once For All" is clicked */}
        {!isCheckingRepeatedFields &&
          repeatedFieldsState.hasRepeatedFields &&
          repeatedFieldsState.showCommonForm &&
          !shouldShowFormSequence && (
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
                    language: docState.document.language,
                  };
                })}
                onSubmit={handleConsolidatedFormSubmit}
                onCancel={handleCommonFormCancel}
                currentUserName={user?.username || ""}
                initialData={repeatedFieldsState.initialData}
                initialDraftId={resumeDraft?.id}
              />
            </div>
          )}

        {/* Show choice modal when we have repeated fields but user hasn't made a choice */}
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
                  in multiple templates. Would you like to fill them once for all
                  templates?
                </p>

                <div className="bg-muted/50 rounded-lg border border-border p-4 mb-6">
                  <h4 className="font-medium text-foreground mb-3">
                    Common Fields Found:
                  </h4>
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
                      console.log("User chose to fill all fields separately");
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
                      console.log("User chose consolidated form");
                      setRepeatedFieldsState((prev) => ({
                        ...prev,
                        showCommonForm: true,
                        userChoice: "consolidate",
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

        {/* If we're in the placeholder-filling sequence */}
        {!isCheckingRepeatedFields &&
          shouldShowFormSequence &&
          currentDocument ? (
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
                    width: `${(progress.total > 0
                      ? progress.current / progress.total
                      : 0) * 100
                      }%`,
                  }}
                ></div>
              </div>

              <p className="text-sm text-muted-foreground">
                Please fill in the form data for this template. You'll proceed to
                the next document after submitting.
              </p>
            </div>

            {currentDocument.showForm &&
              currentDocument.placeholders.length > 0 ? (
              <DynamicPlaceholderForm
                key={currentDocument.document.id}
                placeholders={currentDocument.placeholders}
                onSubmit={(data) =>
                  handleDynamicFormSubmit(currentDocument.document.id, data)
                }
                onCancel={() =>
                  handleDynamicFormCancel(currentDocument.document.id)
                }
                templateName={currentDocument.document.fileName}
                isSubmitting={isLoading}
                currentUserName={user?.username || ""}
                language={currentDocument.document.language}
                initialData={currentDocument.initialData}
                selectedDocumentFormData={currentDocument.formData}
                initialDraftId={resumeDraft?.id}
                batchContext={getSelectedDocuments().length > 1 ? {
                  templates: getSelectedDocuments().map(d => ({
                    id: d.document.id,
                    name: d.document.fileName,
                    formData: d.formData
                  })),
                  currentIndex: getSelectedDocuments().indexOf(currentDocument)
                } : undefined}
              />
            ) : (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4"></div>
                <p className="text-muted-foreground">
                  Extracting placeholders from {currentDocument.document.fileName}
                  ...
                </p>
              </div>
            )}
          </div>
        ) : (
          // Show document selection in all other cases
          !isCheckingRepeatedFields &&
          !repeatedFieldsState.showCommonForm &&
          !shouldShowFormSequence && (
            <>
              {/* Search & Filter */}
              <div className="w-full py-6 px-6 border-b border-border">
                <div className="flex flex-col sm:flex-row gap-4 mb-4">
                  <div className="w-full sm:w-48">
                    <select
                      value={selectedFolder}
                      onChange={(e) => handleFolderFilter(e.target.value)}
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

              {/* Folder tree + table (multi-select) */}
              <div className="p-6">
                <form onSubmit={(e) => e.preventDefault()}>
                  <div className="mb-8">
                    <h2 className="text-lg font-semibold text-foreground mb-4">
                      Available Templates{" "}
                      {selectedCount > 0 && `(${selectedCount} selected)`}
                    </h2>

                    {Object.keys(rootFolders).length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        No templates found. Try a different search or filter.
                      </div>
                    ) : (
                      <div className="max-h-[48vh] overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[40%]">Name</TableHead>
                              <TableHead className="w-[10%]">Type</TableHead>
                              <TableHead className="w-[10%]">Size</TableHead>
                              <TableHead className="w-[20%]">
                                Last Modified
                              </TableHead>
                              <TableHead className="w-[20%]">Language</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(() => {
                              const elems: React.ReactNode[] = [];

                              const getNodeAtPath = (
                                path: string[]
                              ): FolderNode | null => {
                                if (!path || path.length === 0)
                                  return {
                                    name: "root",
                                    children: rootFolders,
                                    files: [],
                                  } as FolderNode;
                                let children = rootFolders;
                                let node: FolderNode | undefined;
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
                                    <TableCell colSpan={5}>
                                      No templates found
                                    </TableCell>
                                  </TableRow>
                                );
                                return elems;
                              }

                              // Breadcrumb row
                              elems.push(
                                <TableRow
                                  key={`breadcrumb-${currentPath.join("/")}`}
                                  className="bg-muted/10"
                                >
                                  <TableCell colSpan={5} className="font-medium">
                                    {currentPath.length === 0 ? null : (
                                      <span
                                        role="button"
                                        onClick={() =>
                                          setCurrentPath(currentPath.slice(0, -1))
                                        }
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
                              const childKeys = Object.keys(node.children).sort(
                                (a, b) => a.localeCompare(b)
                              );
                              childKeys.forEach((ck) => {
                                const child = node.children[ck];
                                elems.push(
                                  <TableRow
                                    key={`child-${ck}`}
                                    className="cursor-pointer"
                                    onClick={() =>
                                      setCurrentPath([...currentPath, ck])
                                    }
                                  >
                                    <TableCell
                                      colSpan={5}
                                      className="font-semibold"
                                    >
                                      <span style={{ paddingLeft: `16px` }}>
                                        {ck}
                                      </span>
                                      <span className="text-muted-foreground ml-2">
                                        ({Object.keys(child.children).length}{" "}
                                        folders, {child.files.length} files)
                                      </span>
                                    </TableCell>
                                  </TableRow>
                                );
                              });

                              // Files in this folder
                              node.files.forEach((row, i) => {
                                const docState = getDocumentState(row.id);
                                const isSelected = !!docState?.isSelected;

                                elems.push(
                                  <React.Fragment key={`file-${row.id || i}`}>
                                    {/* Main file row */}
                                    <TableRow
                                      className={`bg-card cursor-pointer ${isSelected
                                        ? "border-[#9B9A30] bg-[#9B9A30]/5"
                                        : ""
                                        }`}
                                      onClick={() => handleDocumentSelect(row)}
                                    >
                                      <TableCell style={{ paddingLeft: `16px` }}>
                                        <div className="flex items-center gap-2">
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
                                          <span>{row.fileName}</span>
                                        </div>
                                      </TableCell>
                                      <TableCell>
                                        {row.fileType || "docx"}
                                      </TableCell>
                                      <TableCell>{row.sizeFormatted}</TableCell>
                                      <TableCell>
                                        {row.lastModified
                                          ? new Date(
                                            row.lastModified
                                          ).toLocaleDateString()
                                          : "Unknown"}
                                      </TableCell>
                                      <TableCell>{row.language}</TableCell>
                                    </TableRow>

                                    {/* Settings row for selected documents */}
                                    {isSelected && docState && (
                                      <TableRow className="bg-[#9B9A30]/5 border-b border-[#9B9A30]/20">
                                        <TableCell colSpan={5} className="p-4">
                                          <div className="bg-card rounded-lg border border-border p-4">
                                            <h4 className="font-medium text-foreground mb-3">
                                              Settings for {row.fileName}
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                              {/* File Name Input */}
                                              <div>
                                                <label className="block text-sm font-medium text-foreground mb-1">
                                                  Output File Name *
                                                </label>
                                                <input
                                                  type="text"
                                                  value={docState.formData.fileName.replace(
                                                    ".docx",
                                                    ""
                                                  )}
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

                                              {/* Project/Folder Selection */}
                                              <div>
                                                <label className="block text-sm font-medium text-foreground mb-1">
                                                  Destination Folder *
                                                </label>
                                                <select
                                                  value={
                                                    docState.formData.projectId
                                                  }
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
                                                  <option value="">
                                                    Select destination
                                                  </option>
                                                  {/* Show all projects including default */}
                                                  {projects.map((project) => (
                                                    <option
                                                      key={project.id}
                                                      value={project.id}
                                                    >
                                                      {project.name}{" "}
                                                      {project.id === "default"
                                                        ? "(General)"
                                                        : ""}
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

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-4 justify-end">
                    <button
                      type="button"
                      onClick={onCancel}
                      className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
                    >
                      Cancel
                    </button>

                    {selectedCount > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleGenerateForms}
                          disabled={
                            isCheckingRepeatedFields ||
                            Object.keys(namingConflicts).length > 0
                          }
                          className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isCheckingRepeatedFields ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                              Checking...
                            </>
                          ) : (
                            <>
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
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
                      </>
                    )}
                  </div>
                </form>
              </div>
            </>
          )
        )}
      </div>
    );
  };

export default DocumentSelectionForm;
