import { useState, useMemo } from "react";
import type { FolderNavigation, GeneratedDocument } from "../types/document";
import { useLanguageContext } from "../context/LanguageContext";
import { formatBytes } from "../utils/documentUtils";

export const useFolderNavigation = (
  projects: any[],
  defaultProjectId: string,
  documents: GeneratedDocument[],
  projectById: Map<string, { id: string; name: string }>,
  defaultProjectName: string
) => {
  const { t } = useLanguageContext();

  const [folderNavigation, setFolderNavigation] = useState<FolderNavigation>({
    currentFolderId: null,
    breadcrumbs: [{ id: null, name: t("DocumentsPage.breadcrumbs.all_documents") }],
  });

  const projectFolderDocuments = useMemo(() => {
    const sizeByProjectId = new Map<string, number>();
    documents.forEach((doc) => {
      if (doc.type === "folder") return;
      const projectId = doc.projectId || defaultProjectId;
      const size = doc.fileSize ?? 0;
      sizeByProjectId.set(projectId, (sizeByProjectId.get(projectId) || 0) + size);
    });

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

  const handleBreadcrumbClick = (breadcrumbIndex: number) => {
    const newBreadcrumbs = folderNavigation.breadcrumbs.slice(0, breadcrumbIndex + 1);
    const targetFolderId = newBreadcrumbs.at(-1)!.id;

    setFolderNavigation({
      currentFolderId: targetFolderId,
      breadcrumbs: newBreadcrumbs,
    });
  };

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

  const getFolderIdForProject = (projectId: string): string | undefined => {
    if (projectId === defaultProjectId) return undefined;
    return `folder-${projectId}`;
  };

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
  }, [documents, projectFolderDocuments, defaultProjectId, defaultProjectName, projectById]);

  return {
    folderNavigation,
    combinedDocuments,
    projectFolderDocuments,
    handleBreadcrumbClick,
    handleFolderClick,
    getFolderIdForProject,
  };
};