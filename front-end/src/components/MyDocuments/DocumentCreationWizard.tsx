import React, { useEffect, useState } from "react";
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
import { Settings, LogOut } from "lucide-react";
import { logoutUser } from "../../api/authApi";
import { useNavigate, useLocation } from "react-router-dom";
import { documentApiService } from "../../services/documentApi";

const DocumentCreationWizard: React.FC = () => {
  const navigate = useNavigate();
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
  const [activeTab, setActiveTab] = useState<"all" | "active" | "archived">(
    "all"
  );
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);

  // Folder navigation state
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

  // Fetch documents from backend on component mount
  useEffect(() => {
    const fetchUserDocuments = async () => {
      try {
        const storedDocuments = await documentApiService.getUserDocuments();

        // Transform backend documents to frontend GeneratedDocument format
        //if size not available show N/A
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
          })
        );

        setDocuments(transformedDocuments);
      } catch (error) {
        console.error("Failed to fetch documents:", error);
      }
    };

    fetchUserDocuments();
  }, []);

  const handleCreateProject = () => {
    setShowNewProjectModal(true);
  };

  const handleSaveNewProject = (projectName: string) => {
    const newProject = createProject(projectName);
    setSelectedProject(newProject.id);
    setFormData((prev) => ({ ...prev, projectId: newProject.id }));

    // Create a folder item in the documents list
    const folderItem: GeneratedDocument = {
      id: `folder-${Date.now()}`,
      fileName: projectName,
      fileType: "folder",
      documentType: "folder",
      projectId: newProject.id,
      projectName: projectName,
      createdAt: new Date(),
      type: "folder",
      parentId: undefined,
    };

    setDocuments((prev) => [folderItem, ...prev]);
  };

  // Handle breadcrumb clicks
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

  // Handle new document creation with folder context
  const handleNewDocument = (): void => {
    setCurrentStep("initial");

    let projectId = "default";
    let parentId = folderNavigation.currentFolderId || undefined;

    if (folderNavigation.currentFolderId) {
      const currentFolder = documents.find(
        (doc) => doc.id === folderNavigation.currentFolderId
      );
      if (currentFolder) {
        projectId = currentFolder.projectId;
      }
    }

    setFormData({
      fileName: "",
      fileType: "",
      documentType: "",
      projectId: projectId,
      parentId: parentId,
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
    }

    // Clear the navigation state so the action isn't retriggered on refresh/navigation
    try {
      window.history.replaceState({}, document.title);
    } catch (err) {
      // ignore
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

  // Handle folder deletion
  const handleDeleteFolder = (folder: GeneratedDocument) => {
    try {
      if (folder.projectId && folder.projectId !== "default") {
        deleteProject(folder.projectId);
      }

      setDocuments((prev) => prev.filter((doc) => doc.id !== folder.id));
      setDocuments((prev) => prev.filter((doc) => doc.parentId !== folder.id));

      if (folderNavigation.currentFolderId === folder.id) {
        handleBreadcrumbClick(folderNavigation.breadcrumbs.length - 2);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete folder");
    }
  };

  // Handle single document creation
  const handleDocumentSelect = async (
    sourceDocument: SourceDocument,
    placeholderData?: Record<string, string>,
    passedFormData?: DocumentFormData
  ): Promise<void> => {
    try {
      // Use passed formData if available, otherwise fall back to wizard's formData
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

      // Create each document individually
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

        const documentWithProject: GeneratedDocument = {
          ...createdDocument,
          projectId: docData.formData.projectId,
          projectName: project?.name || "General",
          parentId: docData.formData.parentId,
          type: "document",
          id: createdDocument.id,
          createdAt: new Date(),
        };

        createdDocuments.push(documentWithProject);
      }

      // Add all created documents to the documents list
      setDocuments((prev) => {
        const existingDocs = new Map();
        prev.forEach((doc) => {
          const key = `${doc.id}-${doc.fileName}-${doc.projectId}`;
          existingDocs.set(key, true);
        });

        // Filter out any documents that already exist
        const newDocuments = createdDocuments.filter((doc) => {
          const key = `${doc.id}-${doc.fileName}-${doc.projectId}`;
          return !existingDocs.has(key);
        });

        if (newDocuments.length !== createdDocuments.length) {
          console.warn(
            `Filtered out ${
              createdDocuments.length - newDocuments.length
            } duplicate documents`
          );
          console.log(
            "Duplicates filtered:",
            createdDocuments.length - newDocuments.length
          );
        }

        console.log(`Adding ${newDocuments.length} new documents to the list`);
        return [...newDocuments, ...prev];
      });

      setCurrentStep("idle");

      console.log(`Successfully created ${createdDocuments.length} documents`);
    } catch (err) {
      console.error("Multiple document creation failed:", err);
      alert("Failed to create some documents. Please try again.");
    }
  };

  const handleDownload = async (document: GeneratedDocument): Promise<void> => {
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
      if (selectedProject === projectId) {
        setSelectedProject("default");
      }

      if (formData.projectId === projectId) {
        setFormData((prev) => ({ ...prev, projectId: "default" }));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  const handleCancel = (): void => {
    setCurrentStep("idle");
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div className="w-full min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-border bg-white">
        <div className="w-full px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <p className="text-xl font-semibold text-foreground">
              My Documents
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 hover:bg-muted rounded-lg transition-colors">
              <Settings className="w-5 h-5 text-foreground" />
            </button>
            <button
              className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group"
              title="Logout"
              onClick={handleLogout}
            >
              <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive" />
            </button>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-medium text-primary-foreground">
              SA
            </div>
          </div>
        </div>
      </header>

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
            currentFolderName={
              folderNavigation.breadcrumbs.length > 1
                ? folderNavigation.breadcrumbs[
                    folderNavigation.breadcrumbs.length - 1
                  ].name
                : null
            }
            onNextMultiple={handleMultipleDocumentsSelect}
          />
        )}

        {isLoading && (
          <div className="fixed inset-0 flex items-center justify-center z-50">
            <div className="absolute inset-0 bg-gray-500 bg-opacity-20 backdrop-blur-sm"></div>
            <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4 relative z-10 border border-gray-200">
              <div className="flex flex-col items-center text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#9B9A30] mb-4"></div>
                <h3
                  className="text-lg font-semibold text-gray-900 mb-2"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  Creating Document
                </h3>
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
