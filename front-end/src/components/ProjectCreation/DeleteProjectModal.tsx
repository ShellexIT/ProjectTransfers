import React, { useState, useEffect } from 'react';
import { useLanguageContext } from '../../context/LanguageContext';

interface DeleteProjectModalProps {
    isOpen: boolean;
    onClose: () => void;
    onDeleteProject: () => void;
    projectName: string;
    documentCount: number;
}

const DeleteProjectModal: React.FC<DeleteProjectModalProps> = ({
    isOpen,
    onClose,
    onDeleteProject,
    projectName,
    documentCount
}) => {
    const [isDeleting, setIsDeleting] = useState(false);
    const { t } = useLanguageContext();

    useEffect(() => {
        if (isOpen) {
            setIsDeleting(false);
        }
    }, [isOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsDeleting(true);
        onDeleteProject();
        onClose();
    };

    if (!isOpen) return null;

    return (
        <>
            <div
                className={`fixed inset-0 bg-black/40 transition-opacity duration-300 z-50 ${isOpen ? 'opacity-100' : 'opacity-0'
                    }`}
                onClick={onClose}
            />

            <div
                className={`fixed inset-0 flex items-center justify-center z-50 transition-transform duration-300 ${isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
                    }`}
            >
                <div
                    className="bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="mb-6">
                        <div className="flex items-center justify-center mb-4 text-red-500">
                            <svg
                                className="w-12 h-12"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>

                        <h2
                            className="text-xl font-bold text-foreground text-center mb-4"
                            style={{ fontFamily: 'Inter, sans-serif' }}
                        >
                            {t("DocumentsPage.delete_project_modal.title")}
                        </h2>

                        <p className="text-foreground/80 text-center mb-3">
                            {t("DocumentsPage.delete_project_modal.confirmation_message", { projectName })}
                        </p>

                        {documentCount > 0 && (
                            <div className="bg-muted/50 rounded-lg p-3 mb-4">
                                <p className="text-foreground text-center text-sm">
                                    <span className="font-semibold">{t("DocumentsPage.delete_project_modal.warning_label")}:</span> {t("DocumentsPage.delete_project_modal.documents_warning", { 
                                        documentCount: documentCount.toString(),
                                        documents: documentCount !== 1 
                                            ? t("DocumentsPage.delete_project_modal.documents_plural") 
                                            : t("DocumentsPage.delete_project_modal.documents_singular")
                                    })}
                                </p>
                            </div>
                        )}

                        <p className="text-foreground/70 text-sm text-center">
                            {t("DocumentsPage.delete_project_modal.irreversible_action")}
                        </p>
                    </div>

                    <div className="flex gap-3 mt-8">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ fontFamily: 'Inter, sans-serif' }}
                            disabled={isDeleting}
                        >
                            {t("DocumentsPage.delete_project_modal.cancel")}
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            className="flex-1 h-10 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            style={{ fontFamily: 'Inter, sans-serif' }}
                            disabled={isDeleting}
                        >
                            {isDeleting ? (
                                <>
                                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    {t("DocumentsPage.delete_project_modal.deleting")}
                                </>
                            ) : (
                                t("DocumentsPage.delete_project_modal.delete_button")
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
};

export default DeleteProjectModal;