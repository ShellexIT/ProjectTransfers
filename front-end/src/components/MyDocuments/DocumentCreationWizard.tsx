import React, { useEffect, useState, useCallback, useMemo } from "react";
import DocumentSelectionForm from "./DocumentSelectionForm";
import DocumentList from "./DocumentList";
import type {
  DocumentFormData,
  SourceDocument,
  GeneratedDocument,
  FolderNavigation,
} from "../../types/document";
import { useDocumentCreation } from "../../hooks/useDocumentCreation";
import { useProjects } from "../../hooks/useProjects";
import NewProjectModal from "../ProjectCreation/NewProjectModal";
import DeleteProjectModal from "../ProjectCreation/DeleteProjectModal";
import { useLoaderData, useLocation } from "react-router-dom";
import { documentApiService } from "../../services/documentApi";
import type { User } from "../../context/authContext";
import { Draft } from "../../services/draftService";
import { useLanguageContext } from "../../context/LanguageContext";
import { renderAsync } from "docx-preview";
import DocumentPreviewModal from "./DocumentPreviewModal";
import {
  getArchivedDocuments,
} from '../../api/archiveApi';
import { AlertTriangle, X } from "lucide-react";


const DocumentCreationWizard: React.FC = () => {
  const userData: User = useLoaderData();
  const { t } = useLanguageContext();

  const [currentStep, setCurrentStep] = useState<"idle" | "initial">("idle");
  const [formData, setFormData] = useState<DocumentFormData>({
    fileName: "",
    fileType: "",
    documentType: "",
    projectId: "default",
  });

  const [documents, setDocuments] = useState<GeneratedDocument[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFileType, setSelectedFileType] = useState("");
  const [selectedProject, setSelectedProject] = useState("default");
  const [activeTab, setActiveTab] = useState<"all" | "active" | "archived" | "shared">(
    "all"
  );
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [draftToResume, setDraftToResume] = useState<Draft | null>(null);

  const [folderNavigation, setFolderNavigation] = useState<FolderNavigation>({
    currentFolderId: null,
    breadcrumbs: [{ id: null, name: t("DocumentsPage.breadcrumbs.all_documents") }],
  });

  const [deleteProjectModal, setDeleteProjectModal] = useState<{
    isOpen: boolean;
    projectId: string | null;
    projectName: string;
    documentCount: number;
  }>({
    isOpen: false,
    projectId: null,
    projectName: '',
    documentCount: 0
  });

  const {
    projects,
    createProject,
    deleteProject,
    incrementProjectDocumentCount,
  } = useProjects();
  const { createDocument, downloadDocument, isLoading } = useDocumentCreation();

  const [previewState, setPreviewState] = useState<{
    isOpen: boolean;
    isLoading: boolean;
    error: string | null;
    title: string;
    html: string;
  }>({
    isOpen: false,
    isLoading: false,
    error: null,
    title: "",
    html: ""
  });

  const [errorModal, setErrorModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({
    isOpen: false,
    title: "",
    message: ""
  });

  const showError = (title: string, message: string) => {
    setErrorModal({ isOpen: true, title, message });
  };

  const closeErrorModal = () => {
    setErrorModal(prev => ({ ...prev, isOpen: false }));
  };

  // Extract a human-friendly error message from an API error
  const extractApiError = (err: unknown): { title: string; message: string } => {
    if (err && typeof err === 'object' && 'response' in err) {
      const axiosErr = err as any;
      const data = axiosErr.response?.data;
      const status = axiosErr.response?.status;
      if (status === 507 || data?.errorCode === 'DOCUMENT_LIMIT_REACHED') {
        return {
          title: 'Document Limit Reached',
          message: data?.message || 'You have reached the maximum number of documents allowed. Please delete some documents before creating new ones.'
        };
      }
      if (status === 413 || data?.errorCode === 'FILE_TOO_LARGE') {
        return {
          title: 'File Too Large',
          message: data?.message || 'The file you are trying to upload exceeds the maximum allowed upload size.'
        };
      }
      if (data?.message) {
        return { title: 'Error', message: data.message };
      }
    }
    const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
    return { title: 'Error', message: msg };
  };

  // for file size display
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (
      Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
    );
  };

  // Listen for archive/unarchive events to refresh documents
  const defaultProject = useMemo(() => {
    return projects.find((p) => p.isDefault) || projects.find((p) => p.id === "default");
  }, [projects]);

  const defaultProjectId = defaultProject?.id || "default";
  const defaultProjectName = defaultProject?.name || t("DocumentsPage.default_project_name");

  const projectFolderDocuments = useMemo(() => {
    const sizeByProjectId = new Map<string, number>();
    documents.forEach((doc) => {
      if (doc.type === "folder") return;
      const projectId = doc.projectId || defaultProjectId;
      const size = doc.fileSize ?? 0;
      sizeByProjectId.set(projectId, (sizeByProjectId.get(projectId) || 0) + size);
    })

    return projects
      .filter((p) => !p.isDefault)
      .map((p) => ({
        id: `folder-${p.id}`,
        fileName: p.name,
        fileType: "folder",
        documentType: "folder",
        projectId: p.id,
        projectName: p.name,
        createdAt: new Date(p.createdAt || Date.now()),
        fileSize: sizeByProjectId.get(p.id) || 0,
        sizeFormatted: formatBytes(sizeByProjectId.get(p.id) || 0),
        type: "folder" as const,
        parentId: undefined
      }));
  }, [projects, documents, defaultProjectId]);

  const projectById = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    projects.forEach((p) => map.set(p.id, { id: p.id, name: p.name }));
    return map;
  }, [projects]);

  const fetchUserDocuments = useCallback(async () => {
    try {
      const [storedDocuments, sharedDocs] = await Promise.all([
        documentApiService.getUserDocuments(),
        documentApiService.getSharedDocuments()
      ]);

      // deduplicate
      const mergedDocsMap = new Map();
      storedDocuments.forEach((doc: any) => mergedDocsMap.set(doc.id, doc));
      sharedDocs.forEach((doc: any) => mergedDocsMap.set(doc.id, doc));

      const allStoredDocuments = Array.from(mergedDocsMap.values());

      // fetch archived documents to know their status
      let archivedIds = new Set<number>();
      try {
        const archived = await getArchivedDocuments();
        archivedIds = new Set(archived.map((doc: any) => doc.id));
      } catch (error) {
        console.error("Failed to fetch archived documents", error);
      }

      const transformedDocuments: GeneratedDocument[] = allStoredDocuments.map(
        (doc: any) => {
          let fileType = 'docx';
          const mime = (doc.mimeType || '').toLowerCase();
          if (mime.includes('csv')) fileType = 'csv';
          else if (mime.includes('ms-excel')) fileType = 'xls';
          else if (mime.includes('spreadsheetml')) fileType = 'xlsx';
          else if (mime.includes('pdf')) fileType = 'pdf';

          return {
            id: doc.id.toString(),
            fileName: doc.documentName,
            fileType: fileType,
            documentType: "document",
            projectId: doc.projectId ? doc.projectId.toString() : defaultProjectId,
            projectName: projectById.get(doc.projectId?.toString() || defaultProjectId)?.name || defaultProjectName,
            createdAt: new Date(doc.createdAt),
            type: "document",
            parentId: doc.parentId ? doc.parentId.toString() : undefined,
            backendId: doc.id,
            fileSize: doc.fileSize ?? 0,
            sizeFormatted: doc.fileSize ? formatBytes(doc.fileSize) : "N/A",
            permission: doc.userId === userData.id ? 'owner' : 'viewer',
            archived: archivedIds.has(doc.id),
          };
        }
      );
      console.log("fetchUserDocuments()", transformedDocuments);
      setDocuments(transformedDocuments);
    } catch (error) {
      console.error(t("DocumentsPage.errors.fetch_failed"), error);
    }
  }, [defaultProjectId, defaultProjectName, projectById, userData.id, t]);
  useEffect(() => {
    fetchUserDocuments();
  }, [fetchUserDocuments]);

  useEffect(() => {
    const handleDocumentMoved = (event: Event) => {
      const customEvent = event as CustomEvent;
      console.log('Document moved, refreshing list...', customEvent.detail);
      fetchUserDocuments();
    };

    globalThis.addEventListener('document-moved', handleDocumentMoved);

    return () => {
      globalThis.removeEventListener('document-moved', handleDocumentMoved);
    };
  }, [fetchUserDocuments]);

  useEffect(() => {
    const handleDocumentArchived = () => {
      console.log('Document archived, refreshing list...');
      fetchUserDocuments();
    };

    const handleDocumentUnarchived = () => {
      console.log('Document unarchived, refreshing list...');
      fetchUserDocuments();
    };

    const handleDocumentsArchived = () => {
      console.log('Multiple documents archived, refreshing list...');
      fetchUserDocuments();
    };

    globalThis.addEventListener('document-archived', handleDocumentArchived);
    globalThis.addEventListener('document-unarchived', handleDocumentUnarchived);
    globalThis.addEventListener('documents-archived', handleDocumentsArchived);

    return () => {
      globalThis.removeEventListener('document-archived', handleDocumentArchived);
      globalThis.removeEventListener('document-unarchived', handleDocumentUnarchived);
      globalThis.removeEventListener('documents-archived', handleDocumentsArchived);
    };
  }, [fetchUserDocuments]);

  const combinedDocuments = useMemo(() => {
    const normalized = documents.map((doc) => {
      const projectId = doc.projectId || defaultProjectId;
      const projectName = projectById.get(projectId)?.name || defaultProjectName;
      const parentId = doc.parentId || (projectId === defaultProjectId ? undefined : `folder-${projectId}`);
      return {
        ...doc,
        projectId,
        projectName,
        parentId
      };
    });
    return [...projectFolderDocuments, ...normalized];
  }, [documents, projectFolderDocuments, projectById, defaultProjectId, defaultProjectName]);

  const handleCreateProject = () => {
    setShowNewProjectModal(true);
  };

  const handleSaveNewProject = async (projectName: string) => {
    try {
      const newProject = await createProject(projectName);
      setSelectedProject(newProject.id);
      setFormData((prev) => ({ ...prev, projectId: newProject.id }));
    } catch (err) {
      const { title, message } = extractApiError(err);
      showError(title, message);
    }
  };

  const handleBreadcrumbClick = (breadcrumbIndex: number) => {
    const newBreadcrumbs = folderNavigation.breadcrumbs.slice(
      0,
      breadcrumbIndex + 1
    );
    const targetFolderId = newBreadcrumbs.at(-1)!.id;

    setFolderNavigation({
      currentFolderId: targetFolderId,
      breadcrumbs: newBreadcrumbs,
    });
  };

  const handleNewDocument = (): void => {
    setCurrentStep("initial");

    let projectId = defaultProjectId;
    let parentId = folderNavigation.currentFolderId || undefined;

    if (folderNavigation.currentFolderId) {
      const currentFolder = combinedDocuments.find(doc => doc.id === folderNavigation.currentFolderId);
      if (currentFolder) projectId = currentFolder.projectId;
    }

    setFormData({
      fileName: '',
      fileType: '',
      documentType: '',
      projectId,
      parentId
    });

    // Clear any previous draft state to prevent "ghost drafts"
    setDraftToResume(null);
  };

  // If navigated here with a startAction in location.state, trigger it
  const location = useLocation();

  React.useEffect(() => {
    const navState: any = (location && (location as any).state) || {};
    const action = navState.startAction;
    if (!action) return;

    if (action === "newDocument") {
      handleNewDocument();
    } else if (action === "newProject") {
      setShowNewProjectModal(true);
    } else if (action === "resumeDraft") {
      const draft = navState.draft as Draft;
      if (draft) {
        setDraftToResume(draft);
        setCurrentStep("initial");
      }
    }

    // Clear the navigation state so the action isn't retriggered on refresh/navigation
    try {
      globalThis.history.replaceState({}, document.title);
    } catch (err) {
      console.error("Failed to clear navigation state:", err);
    }
  }, [location]);

  const getFolderIdForProject = (projectId: string): string | undefined => {
    if (projectId === defaultProjectId) return undefined;
    return `folder-${projectId}`;
  };

  // Handle folder click from DocumentList
  const handleFolderClick = (folder: GeneratedDocument) => {
    if (folder.type === "folder") {
      setFolderNavigation((prev) => ({
        currentFolderId: folder.id,
        breadcrumbs: [
          ...prev.breadcrumbs,
          { id: folder.id, name: folder.fileName },
        ],
      }));
    }
  };

  const handleDeleteFolder = async (folder: GeneratedDocument) => {
    if (folder.type === "folder" && folder.projectId) {
      const project = projects.find(p => p.id === folder.projectId);
      if (project) {
        setDeleteProjectModal({
          isOpen: true,
          projectId: folder.projectId,
          projectName: project.name,
          documentCount: project.documentCount || 0
        });
      }
    }
  };

  const handleConfirmDeleteProject = async () => {
    if (!deleteProjectModal.projectId) return;

    try {
      await deleteProject(deleteProjectModal.projectId);

      if (folderNavigation.currentFolderId === `folder-${deleteProjectModal.projectId}`) {
        handleBreadcrumbClick(folderNavigation.breadcrumbs.length - 2);
      }

      fetchUserDocuments();

      if (selectedProject === deleteProjectModal.projectId) {
        setSelectedProject(defaultProjectId);
      }

      if (formData.projectId === deleteProjectModal.projectId) {
        setFormData(prev => ({ ...prev, projectId: defaultProjectId }));
      }

    } catch (err) {
      const { title, message } = extractApiError(err);
      showError(title, message);
    } finally {
      setDeleteProjectModal({
        isOpen: false,
        projectId: null,
        projectName: '',
        documentCount: 0
      });
    }
  };

  const handleCancelDeleteProject = () => {
    setDeleteProjectModal({
      isOpen: false,
      projectId: null,
      projectName: '',
      documentCount: 0
    });
  };

  const handleDeleteDocument = async (document: GeneratedDocument) => {
    try {
      // try to delete using the document.id
      const documentId = Number.parseInt(document.id);

      if (!Number.isNaN(documentId) && documentId > 0) {
        console.log('Attempting to delete with ID:', documentId);
        try {
          await documentApiService.deleteDocument(documentId);
          console.log('Backend delete successful');
        } catch (deleteError) {
          console.warn('Backend delete failed:', deleteError);
        }
      } else {
        console.warn('Document ID cannot be parsed as number:', document.id);
      }

      // remove from frontend state
      setDocuments(prev => prev.filter(doc => doc.id !== document.id));

      console.log('Delete completed');

    } catch (error) {
      console.error(t("DocumentsPage.errors.delete_failed"), error);
      const { title, message } = extractApiError(error);
      showError(title, message);
    }
  };

  // Handle single document creation
  const handleDocumentSelect = async (
    sourceDocument: SourceDocument,
    placeholderData?: Record<string, string>,
    passedFormData?: DocumentFormData
  ): Promise<void> => {
    try {
      const effectiveFormData = passedFormData || formData;
      const targetProjectId = effectiveFormData.projectId;
      const targetParentId = effectiveFormData.parentId;

      // Create formData with placeholder data
      const documentFormData: DocumentFormData = {
        ...effectiveFormData,
        placeholderData: placeholderData,
      };

      console.log("Creating single document with form data:", documentFormData);
      console.log("Placeholder data:", placeholderData);

      const createdDocument = await createDocument(
        documentFormData,
        sourceDocument
      );
      incrementProjectDocumentCount(targetProjectId);

      const project = projects.find((p) => p.id === targetProjectId);

      const documentWithProject: GeneratedDocument = {
        ...createdDocument,
        projectId: targetProjectId,
        projectName: project?.name || t("DocumentsPage.default_project_name"),
        parentId: targetParentId,
        type: "document",
        id: createdDocument.id,
        createdAt: new Date(),
      };

      setDocuments((prev) => [documentWithProject, ...prev]);

      // Refresh the list from backend to ensure consistency
      await fetchUserDocuments();

      setCurrentStep("idle");
      // Clear draft state after successful creation
      setDraftToResume(null);
    } catch (err) {
      console.error("Document creation failed:", err);
      const { title, message } = extractApiError(err);
      showError(title, message);
    }
  };

  // Handle multiple document creation
  const handleMultipleDocumentsSelect = async (
    documentsToCreate: Array<{
      sourceDocument: SourceDocument;
      formData: DocumentFormData;
      placeholderData: Record<string, string>;
    }>
  ) => {
    try {
      console.log("Creating multiple documents:", documentsToCreate.length);

      const createdDocuments: GeneratedDocument[] = [];

      for (const docData of documentsToCreate) {
        console.log("Creating document:", docData.sourceDocument.fileName);

        const createdDocument = await createDocument(
          {
            ...docData.formData,
            placeholderData: docData.placeholderData,
          },
          docData.sourceDocument
        );

        incrementProjectDocumentCount(docData.formData.projectId);

        const project = projects.find(
          (p) => p.id === docData.formData.projectId
        );

        createdDocuments.push({
          ...createdDocument,
          projectId: docData.formData.projectId,
          projectName: project?.name || t("DocumentsPage.default_project_name"),
          parentId: docData.formData.parentId,
          type: "document",
          id: createdDocument.id,
          createdAt: new Date()
        });
      }

      setDocuments(prev => {
        const existingDocs = new Map();
        prev.forEach(doc => existingDocs.set(`${doc.id}-${doc.fileName}-${doc.projectId}`, true));

        return [
          ...createdDocuments.filter(doc => !existingDocs.has(`${doc.id}-${doc.fileName}-${doc.projectId}`)),
          ...prev
        ];
      });

      // Refresh the list from backend to ensure consistency
      await fetchUserDocuments();

      setCurrentStep("idle");
      // Clear draft state after successful creation
      setDraftToResume(null);

      console.log(`Successfully created ${createdDocuments.length} documents`);
    } catch (err) {
      console.error("Multiple document creation failed:", err);
      const { title, message } = extractApiError(err);
      showError(title, message);
    }
  };

  const handleDownload = async (document: GeneratedDocument) => {
    try {
      // Check if this is a backend document (has backendId)
      if ((document as any).backendId) {
        await documentApiService.downloadDocumentFromBackend(
          (document as any).backendId
        );
      } else if (document.blob) {
        // Fallback to blob download for newly created documents
        await downloadDocument(document);
      } else {
        throw new Error("No document content available for download");
      }
    } catch (err) {
      console.error("Download failed:", err);
      const { title, message } = extractApiError(err);
      showError(title, message);
    }
  };

  const handleCancel = (): void => {
    setCurrentStep('idle');
    setDraftToResume(null);
  };

  const closePreview = () => {
    setPreviewState((prev) => ({ ...prev, isOpen: false }));
  };

  const handlePreview = async (document: GeneratedDocument) => {
    if ((document as any).archived) {
      setPreviewState({
        isOpen: true,
        isLoading: false,
        error: "Preview is not available for archived documents.",
        title: document.fileName,
        html: ""
      });
      return;
    }

    const container = globalThis.document.createElement("div");

    setPreviewState({
      isOpen: true,
      isLoading: true,
      error: null,
      title: document.fileName,
      html: ""
    });

    try {
      let blob: Blob;
      let fileName = document.fileName;

      if ((document as any).backendId) {
        const result = await documentApiService.getDocumentBlobFromBackend((document as any).backendId);
        blob = result.blob;
      } else if (document.blob) {
        blob = document.blob;
      } else {
        throw new Error("No document content available for preview");
      }

      // Check if it's a docx for the renderer
      const isDocx = fileName.toLowerCase().endsWith('.docx') || 
                     (document.fileType === 'docx') ||
                     (blob.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

      if (!isDocx) {
        setPreviewState((prev) => ({
          ...prev,
          isLoading: false,
          error: "Preview is only supported for Word (.docx) documents. Please download the file to view it.",
          html: ""
        }));
        return;
      }

      await renderAsync(blob, container, undefined, { inWrapper: false });
      setPreviewState((prev) => ({ ...prev, html: container.innerHTML }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to preview document.";
      setPreviewState((prev) => ({ ...prev, error: message }));
    } finally {
      setPreviewState((prev) => ({ ...prev, isLoading: false }));
    }
  };


  return (
    <div className="w-full min-h-screen bg-background text-foreground">

      {/* Main Content */}
      <main className="w-full h-full px-6 py-4">
        {currentStep === "idle" && (
          <DocumentList
            documents={combinedDocuments}
            projects={projects}
            projectById={projectById}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedFileType={selectedFileType}
            selectedProject={selectedProject}
            setSelectedProject={setSelectedProject}
            setSelectedFileType={setSelectedFileType}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onNewDocument={handleNewDocument}
            onDownload={handleDownload}
            onPreview={handlePreview}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleConfirmDeleteProject}
            onDeleteFolder={handleDeleteFolder}
            onFolderClick={handleFolderClick}
            folderNavigation={folderNavigation}
            onBreadcrumbClick={handleBreadcrumbClick}
            onDeleteDocument={handleDeleteDocument}
          />
        )}

        {currentStep === "initial" && (
          <DocumentSelectionForm
            onNext={handleDocumentSelect}
            onCancel={handleCancel}
            projects={projects}
            getFolderIdForProject={getFolderIdForProject}
            formData={formData}
            setFormData={setFormData}
            currentFolderName={folderNavigation.breadcrumbs.length > 1 ? folderNavigation.breadcrumbs.at(-1)?.name : null}
            onNextMultiple={handleMultipleDocumentsSelect}
            resumeDraft={draftToResume}
          />
        )}

        {isLoading && (
          <div className="fixed inset-0 flex items-center justify-center z-50">
            <div
              className="absolute inset-0 backdrop-blur-sm"
              style={{ backgroundColor: 'rgba(var(--foreground), 0.1)' }}
            ></div>
            <div className="bg-card rounded-lg shadow-xl p-8 max-w-md w-full mx-4 relative z-10 border border-border">
              <div className="flex flex-col items-center text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary mb-4"></div>
                <h3 className="text-lg font-semibold mb-2">{t("DocumentsPage.creating_document")}</h3>
              </div>
            </div>
          </div>
        )}

        <NewProjectModal
          isOpen={showNewProjectModal}
          onClose={() => setShowNewProjectModal(false)}
          onCreateProject={handleSaveNewProject}
        />

        {/* DELETE PROJECT MODAL */}
        <DeleteProjectModal
          isOpen={deleteProjectModal.isOpen}
          onClose={handleCancelDeleteProject}
          onDeleteProject={handleConfirmDeleteProject}
          projectName={deleteProjectModal.projectName}
          documentCount={deleteProjectModal.documentCount}
        />

        <DocumentPreviewModal
          isOpen={previewState.isOpen}
          title={previewState.title}
          html={previewState.html}
          isLoading={previewState.isLoading}
          error={previewState.error}
          onClose={closePreview}
        />

        {/* ERROR MODAL */}
        {errorModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <button
              type="button"
              className="absolute inset-0 w-full h-full bg-black/50 backdrop-blur-sm cursor-default border-none outline-none"
              onClick={closeErrorModal}
              aria-label="Close modal"
            />
            <div className="relative bg-card border border-border rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
              <button
                onClick={closeErrorModal}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                  <AlertTriangle size={20} className="text-destructive" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-semibold text-foreground mb-1">{errorModal.title}</h3>
                  <p className="text-sm text-muted-foreground">{errorModal.message}</p>
                </div>
              </div>
              <div className="mt-5 flex justify-end">
                <button
                  onClick={closeErrorModal}
                  className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default DocumentCreationWizard;