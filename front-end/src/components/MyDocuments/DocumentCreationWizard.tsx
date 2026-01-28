import React, { useEffect, useState, useCallback } from "react";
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
import { useLoaderData, useLocation } from "react-router-dom";
import { documentApiService } from "../../services/documentApi";
import type { User } from "../../context/authContext";
import { Draft } from "../../services/draftService";

import Header from "../ui/Header";

const DocumentCreationWizard: React.FC = () => {
  const userData = useLoaderData() as User;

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
    breadcrumbs: [{ id: null, name: "All Documents" }],
  });

  const {
    projects,
    createProject,
    deleteProject,
    incrementProjectDocumentCount,
  } = useProjects();
  const { createDocument, downloadDocument, isLoading } = useDocumentCreation();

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

  // Fetch documents from backend
  const fetchUserDocuments = useCallback(async () => {
    try {
      const storedDocuments = await documentApiService.getUserDocuments();

      const transformedDocuments: GeneratedDocument[] = storedDocuments.map(
        (doc: any) => ({
          id: doc.id.toString(),
          fileName: doc.documentName,
          fileType: "docx",
          documentType: "document",
          projectId: "default",
          projectName: "General",
          createdAt: new Date(doc.createdAt),
          type: "document",
          parentId: undefined,
          backendId: doc.id,
          sizeFormatted: doc.fileSize ? formatBytes(doc.fileSize) : "N/A",
          permission: doc.userId === userData.id ? 'owner' : 'viewer',
        })
      );
      console.log("fetchUserDocuments()", transformedDocuments);
      setDocuments(transformedDocuments);
    } catch (error) {
      console.error("Failed to fetch documents:", error);
    }
  }, []);

  // Fetch documents on mount
  useEffect(() => {
    fetchUserDocuments();
  }, [fetchUserDocuments]);

  // Listen for archive/unarchive events to refresh documents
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

    window.addEventListener('document-archived', handleDocumentArchived);
    window.addEventListener('document-unarchived', handleDocumentUnarchived);
    window.addEventListener('documents-archived', handleDocumentsArchived);

    return () => {
      window.removeEventListener('document-archived', handleDocumentArchived);
      window.removeEventListener('document-unarchived', handleDocumentUnarchived);
      window.removeEventListener('documents-archived', handleDocumentsArchived);
    };
  }, [fetchUserDocuments]);

  const handleCreateProject = () => {
    setShowNewProjectModal(true);
  };

  const handleSaveNewProject = (projectName: string) => {
    const newProject = createProject(projectName);
    setSelectedProject(newProject.id);
    setFormData((prev) => ({ ...prev, projectId: newProject.id }));

    const folderItem: GeneratedDocument = {
      id: `folder-${Date.now()}`,
      fileName: projectName,
      fileType: "folder",
      documentType: "folder",
      projectId: newProject.id,
      projectName,
      createdAt: new Date(),
      type: "folder",
      parentId: undefined,
    };

    setDocuments((prev) => [folderItem, ...prev]);
  };

  const handleBreadcrumbClick = (breadcrumbIndex: number) => {
    const newBreadcrumbs = folderNavigation.breadcrumbs.slice(
      0,
      breadcrumbIndex + 1
    );
    const targetFolderId = newBreadcrumbs[newBreadcrumbs.length - 1].id;

    setFolderNavigation({
      currentFolderId: targetFolderId,
      breadcrumbs: newBreadcrumbs,
    });
  };

  const handleNewDocument = (): void => {
    setCurrentStep("initial");

    let projectId = "default";
    let parentId = folderNavigation.currentFolderId || undefined;

    if (folderNavigation.currentFolderId) {
      const currentFolder = documents.find(doc => doc.id === folderNavigation.currentFolderId);
      if (currentFolder) projectId = currentFolder.projectId;
    }

    setFormData({
      fileName: '',
      fileType: '',
      documentType: '',
      projectId,
      parentId
    });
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
      window.history.replaceState({}, document.title);
    } catch (err) {
      console.error("Failed to clear navigation state:", err);
    }
  }, [location]);

  const getFolderIdForProject = (projectId: string): string | undefined => {
    if (projectId === "default") return undefined;
    const folder = documents.find(
      (doc) => doc.type === "folder" && doc.projectId === projectId
    );
    return folder?.id;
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

  const handleDeleteFolder = (folder: GeneratedDocument) => {
    try {
      if (folder.projectId && folder.projectId !== 'default') deleteProject(folder.projectId);

      setDocuments(prev => prev.filter(doc => doc.id !== folder.id && doc.parentId !== folder.id));

      if (folderNavigation.currentFolderId === folder.id) {
        handleBreadcrumbClick(folderNavigation.breadcrumbs.length - 2);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete folder");
    }
  };

  const handleDeleteDocument = async (document: GeneratedDocument) => {

    try {
      // try to delete using the document.id
      const documentId = parseInt(document.id);

      if (!isNaN(documentId) && documentId > 0) {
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
      console.error('Failed to delete document:', error);
      alert('Failed to delete document');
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
        projectName: project?.name || "General",
        parentId: targetParentId,
        type: "document",
        id: createdDocument.id,
        createdAt: new Date(),
      };

      setDocuments((prev) => [documentWithProject, ...prev]);
      setCurrentStep("idle");
    } catch (err) {
      console.error("Document creation failed:", err);
      alert("Failed to create document. Please try again.");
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
          projectName: project?.name || "General",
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

      setCurrentStep("idle");

      console.log(`Successfully created ${createdDocuments.length} documents`);
    } catch (err) {
      console.error("Multiple document creation failed:", err);
      alert("Failed to create some documents. Please try again.");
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
      alert("Failed to download document. Please try again.");
    }
  };

  const handleDeleteProject = (projectId: string) => {
    try {
      deleteProject(projectId);
      if (selectedProject === projectId) setSelectedProject('default');
      if (formData.projectId === projectId) setFormData(prev => ({ ...prev, projectId: 'default' }));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  const handleCancel = (): void => setCurrentStep('idle');


  return (
    <div className="w-full min-h-screen bg-background text-foreground">
      {/* Header */}
      <Header location="My Documents" />


      {/* Main Content */}
      <main className="w-full h-full px-6 py-4">
        {currentStep === "idle" && (
          <DocumentList
            documents={documents}
            projects={projects}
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
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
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
            currentFolderId={folderNavigation.currentFolderId}
            getFolderIdForProject={getFolderIdForProject}
            formData={formData}
            setFormData={setFormData}
            currentFolderName={folderNavigation.breadcrumbs.length > 1 ? folderNavigation.breadcrumbs[folderNavigation.breadcrumbs.length - 1].name : null}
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
                <h3 className="text-lg font-semibold mb-2">Creating Document</h3>
              </div>
            </div>
          </div>
        )}

        <NewProjectModal
          isOpen={showNewProjectModal}
          onClose={() => setShowNewProjectModal(false)}
          onCreateProject={handleSaveNewProject}
        />

      </main>
    </div>
  );
};

export default DocumentCreationWizard;