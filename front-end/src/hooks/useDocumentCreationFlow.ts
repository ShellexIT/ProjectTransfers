import { useState, useCallback } from "react";
import type { DocumentFormData, SourceDocument, GeneratedDocument } from "../types/document";
import type { Draft } from "../services/draftService";
import { useDocumentCreation } from "../hooks/useDocumentCreation";
import { useProjects } from "../hooks/useProjects";
import { extractApiError } from "../utils/documentUtils";

export const useDocumentCreationFlow = (
    projects: any[],
    defaultProjectName: string,
    // eslint-disable-next-line no-unused-vars
    addDocument: (doc: GeneratedDocument) => void,
    fetchDocuments: () => Promise<void>,
    // eslint-disable-next-line no-unused-vars
    showError: (title: string, message: string) => void
) => {
    const [currentStep, setCurrentStep] = useState<"idle" | "initial">("idle");
    const [formData, setFormData] = useState<DocumentFormData>({
        fileName: "",
        fileType: "",
        documentType: "",
        projectId: "default",
    });
    const [draftToResume, setDraftToResume] = useState<Draft | null>(null);
    const { createDocument, downloadDocument, isLoading } = useDocumentCreation();
    const { incrementProjectDocumentCount } = useProjects();

    const handleNewDocument = useCallback((currentFolderId: string | null, defaultProjectId: string) => {
        setCurrentStep("initial");

        const projectId = defaultProjectId;
        const parentId = currentFolderId || undefined;

        setFormData({
            fileName: '',
            fileType: '',
            documentType: '',
            projectId,
            parentId
        });

        setDraftToResume(null);
    }, []);

    const handleDocumentSelect = async (
        sourceDocument: SourceDocument,
        placeholderData?: Record<string, string>,
        passedFormData?: DocumentFormData
    ): Promise<void> => {
        try {
            const effectiveFormData = passedFormData || formData;
            const targetProjectId = effectiveFormData.projectId;
            const targetParentId = effectiveFormData.parentId;

            const documentFormData: DocumentFormData = {
                ...effectiveFormData,
                placeholderData: placeholderData,
            };

            const createdDocument = await createDocument(documentFormData, sourceDocument);
            incrementProjectDocumentCount(targetProjectId);

            const project = projects.find((p) => p.id === targetProjectId);

            const documentWithProject: GeneratedDocument = {
                ...createdDocument,
                projectId: targetProjectId,
                projectName: project?.name || defaultProjectName,
                parentId: targetParentId,
                type: "document",
                id: createdDocument.id,
                createdAt: new Date(),
            };

            addDocument(documentWithProject);
            await fetchDocuments();
            setCurrentStep("idle");
            setDraftToResume(null);
        } catch (err) {
            const { title, message } = extractApiError(err);
            showError(title, message);
            throw err;
        }
    };

    const handleMultipleDocumentsSelect = async (
        documentsToCreate: Array<{
            sourceDocument: SourceDocument;
            formData: DocumentFormData;
            placeholderData: Record<string, string>;
        }>
    ) => {
        try {
            const createdDocuments: GeneratedDocument[] = [];

            for (const docData of documentsToCreate) {
                const createdDocument = await createDocument(
                    {
                        ...docData.formData,
                        placeholderData: docData.placeholderData,
                    },
                    docData.sourceDocument
                );

                incrementProjectDocumentCount(docData.formData.projectId);

                const project = projects.find((p) => p.id === docData.formData.projectId);

                createdDocuments.push({
                    ...createdDocument,
                    projectId: docData.formData.projectId,
                    projectName: project?.name || defaultProjectName,
                    parentId: docData.formData.parentId,
                    type: "document",
                    id: createdDocument.id,
                    createdAt: new Date()
                });
            }

            createdDocuments.forEach(doc => addDocument(doc));
            await fetchDocuments();
            setCurrentStep("idle");
            setDraftToResume(null);
        } catch (err) {
            const { title, message } = extractApiError(err);
            showError(title, message);
            throw err;
        }
    };

    const handleCancel = (): void => {
        setCurrentStep('idle');
        setDraftToResume(null);
    };

    return {
        currentStep,
        setCurrentStep,
        formData,
        setFormData,
        draftToResume,
        setDraftToResume,
        isLoading,
        downloadDocument,
        handleNewDocument,
        handleDocumentSelect,
        handleMultipleDocumentsSelect,
        handleCancel,
    };
};