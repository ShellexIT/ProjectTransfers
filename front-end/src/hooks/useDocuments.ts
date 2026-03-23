import { useState, useCallback, useEffect, useRef } from "react";
import { documentApiService } from "../services/documentApi";
import { getArchivedDocuments } from '../api/archiveApi';
import type { GeneratedDocument } from "../types/document";
import { useLanguageContext } from "../context/LanguageContext";

export const useDocuments = (
    defaultProjectId: string,
    defaultProjectName: string,
    projectById: Map<string, { id: string; name: string }>,
    userId: number
) => {
    const { t } = useLanguageContext();
    const [documents, setDocuments] = useState<GeneratedDocument[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedFileType, setSelectedFileType] = useState("");
    const [selectedProject, setSelectedProject] = useState("default");
    const [activeTab, setActiveTab] = useState<"all" | "active" | "archived" | "shared">("all");

    const projectByIdRef = useRef(projectById);
    const defaultProjectIdRef = useRef(defaultProjectId);
    const defaultProjectNameRef = useRef(defaultProjectName);
    const userIdRef = useRef(userId);

    useEffect(() => { projectByIdRef.current = projectById; }, [projectById]);
    useEffect(() => { defaultProjectIdRef.current = defaultProjectId; }, [defaultProjectId]);
    useEffect(() => { defaultProjectNameRef.current = defaultProjectName; }, [defaultProjectName]);
    useEffect(() => { userIdRef.current = userId; }, [userId]);

    const fetchUserDocuments = useCallback(async () => {
        // Read current values through refs — never stale, never in dep array
        const currentProjectById = projectByIdRef.current;
        const currentDefaultProjectId = defaultProjectIdRef.current;
        const currentDefaultProjectName = defaultProjectNameRef.current;
        const currentUserId = userIdRef.current;

        setIsLoading(true);
        try {
            const [storedDocuments, sharedDocs] = await Promise.all([
                documentApiService.getUserDocuments(),
                documentApiService.getSharedDocuments()
            ]);

            const mergedDocsMap = new Map();
            storedDocuments.forEach((doc: any) => mergedDocsMap.set(doc.id, doc));
            sharedDocs.forEach((doc: any) => mergedDocsMap.set(doc.id, doc));

            let archivedIds = new Set<number>();
            try {
                const archived = await getArchivedDocuments();
                archivedIds = new Set(archived.map((doc: any) => doc.id));
            } catch (error) {
                console.error("Failed to fetch archived documents", error);
            }

            const transformedDocuments: GeneratedDocument[] = Array.from(mergedDocsMap.values()).map(
                (doc: any) => ({
                    id: doc.id.toString(),
                    fileName: doc.documentName,
                    fileType: getFileTypeFromMime(doc.mimeType),
                    documentType: "document",
                    projectId: doc.projectId ? doc.projectId.toString() : currentDefaultProjectId,
                    projectName: currentProjectById.get(doc.projectId?.toString() || currentDefaultProjectId)?.name || currentDefaultProjectName,
                    createdAt: new Date(doc.createdAt),
                    type: "document",
                    parentId: doc.parentId ? doc.parentId.toString() : undefined,
                    backendId: doc.id,
                    fileSize: doc.fileSize ?? 0,
                    sizeFormatted: doc.fileSize ? formatBytes(doc.fileSize) : "N/A",
                    permission: doc.userId === currentUserId ? 'owner' : 'viewer',
                    archived: archivedIds.has(doc.id),
                })
            );

            setDocuments(transformedDocuments);
        } catch (error) {
            console.error(t("DocumentsPage.errors.fetch_failed"), error);
        } finally {
            setIsLoading(false);
        }
    }, [t]);

    const deleteDocument = useCallback(async (document: GeneratedDocument) => {
        try {
            const documentId = Number.parseInt(document.id);
            if (!Number.isNaN(documentId) && documentId > 0) {
                await documentApiService.deleteDocument(documentId);
            }
            setDocuments(prev => prev.filter(doc => doc.id !== document.id));
        } catch (error) {
            console.error(t("DocumentsPage.errors.delete_failed"), error);
            throw error;
        }
    }, [t]);

    const addDocument = useCallback((document: GeneratedDocument) => {
        setDocuments(prev => [document, ...prev]);
    }, []);

    useEffect(() => {
        fetchUserDocuments();
    }, [fetchUserDocuments]);

    return {
        documents,
        isLoading,
        searchTerm,
        setSearchTerm,
        selectedFileType,
        setSelectedFileType,
        selectedProject,
        setSelectedProject,
        activeTab,
        setActiveTab,
        fetchUserDocuments,
        deleteDocument,
        addDocument,
    };
};

const getFileTypeFromMime = (mimeType: string): string => {
    const mime = (mimeType || '').toLowerCase();
    if (mime.includes('csv')) return 'csv';
    if (mime.includes('ms-excel')) return 'xls';
    if (mime.includes('spreadsheetml')) return 'xlsx';
    if (mime.includes('pdf')) return 'pdf';
    return 'docx';
};

const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};