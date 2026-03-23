import { useState } from "react";

export const useModals = () => {
    const [showNewProjectModal, setShowNewProjectModal] = useState(false);
    const [deleteProjectModal, setDeleteProjectModal] = useState({
        isOpen: false,
        projectId: null as string | null,
        projectName: '',
        documentCount: 0
    });
    const [errorModal, setErrorModal] = useState({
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

    const openDeleteProjectModal = (projectId: string, projectName: string, documentCount: number) => {
        setDeleteProjectModal({
            isOpen: true,
            projectId,
            projectName,
            documentCount
        });
    };

    const closeDeleteProjectModal = () => {
        setDeleteProjectModal({
            isOpen: false,
            projectId: null,
            projectName: '',
            documentCount: 0
        });
    };

    return {
        modals: {
            newProject: { isOpen: showNewProjectModal, setOpen: setShowNewProjectModal },
            deleteProject: deleteProjectModal,
            error: errorModal
        },
        showError,
        closeErrorModal,
        openDeleteProjectModal,
        closeDeleteProjectModal,
    };
};