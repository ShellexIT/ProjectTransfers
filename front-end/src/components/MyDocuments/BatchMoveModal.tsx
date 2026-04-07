import React, { useState } from 'react';
import { X, Folder, Home } from 'lucide-react';
import { useLanguageContext } from '../../context/LanguageContext';
import { moveMultipleDocuments } from '../../api/documentApi';
import type { Project, GeneratedDocument } from '../../types/document';

interface BatchMoveModalProps {
    isOpen: boolean;
    onClose: () => void;
    documents: GeneratedDocument[];
    projects: Project[];
    onMoveSuccess: () => void;
}

export const BatchMoveModal: React.FC<BatchMoveModalProps> = ({
    isOpen,
    onClose,
    documents,
    projects,
    onMoveSuccess,
}) => {
    const { t } = useLanguageContext();
    const [selectedLocation, setSelectedLocation] = useState<string>('root');
    const [isMoving, setIsMoving] = useState(false);

    if (!isOpen || documents.length === 0) return null;

    const handleMove = async () => {
        setIsMoving(true);
        const newProjectId = selectedLocation === 'root' ? null : parseInt(selectedLocation, 10);

        // Collect all backend IDs (both active and archived – no unarchive!)
        const allBackendIds = documents
            .map(d => (d as any).backendId)
            .filter((id): id is number => typeof id === 'number' && id > 0);

        if (allBackendIds.length === 0) {
            alert(t('DocumentsPage.errors.no_valid_documents_for_move'));
            setIsMoving(false);
            return;
        }

        try {
            const result = await moveMultipleDocuments(allBackendIds, newProjectId);
            if (result.success > 0) {
                // Notify parent to refresh lists
                window.dispatchEvent(new CustomEvent('document-moved'));
                // If any archived document was moved, also refresh archived list
                if (documents.some(d => (d as any).archived === true)) {
                    window.dispatchEvent(new CustomEvent('documents-unarchived')); // reuse to refresh archived list
                }
                if (result.failed > 0) {
                    alert(`Moved ${result.success} document(s). Failed: ${result.failed}.`);
                } else {
                    alert(t('DocumentsPage.move_modal.batch_success', { count: allBackendIds.length.toString() }));
                }
                onMoveSuccess();
                onClose();
            } else {
                alert(t('DocumentsPage.errors.move_failed'));
            }
        } catch (error: any) {
            console.error('Batch move failed:', error);
            alert(error?.response?.data?.message || error?.message || t('DocumentsPage.errors.move_failed'));
        } finally {
            setIsMoving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-card rounded-lg shadow-xl max-w-md w-full border border-border">
                <div className="flex items-center justify-between p-4 border-b border-border">
                    <h3 className="text-lg font-semibold text-foreground">
                        {t('DocumentsPage.move_modal.batch_title', { count: documents.length.toString() })}
                    </h3>
                    <button onClick={onClose} className="p-1 hover:bg-muted rounded">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-4">
                    <p className="text-sm text-muted-foreground mb-4">
                        {t('DocumentsPage.move_modal.batch_description', { count: documents.length.toString() })}
                    </p>

                    <label className="block text-sm font-medium text-foreground mb-2">
                        {t('DocumentsPage.move_modal.select_folder')}
                    </label>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                        {/* Root folder */}
                        <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedLocation === 'root' ? 'border-[#9B9A30] bg-[#9B9A30]/10' : 'border-border hover:bg-muted/50'
                            }`}>
                            <input type="radio" name="folder" value="root" checked={selectedLocation === 'root'}
                                onChange={(e) => setSelectedLocation(e.target.value)} className="sr-only" />
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedLocation === 'root' ? 'border-[#9B9A30]' : 'border-muted-foreground'
                                }`}>
                                {selectedLocation === 'root' && <div className="w-2.5 h-2.5 rounded-full bg-[#9B9A30]" />}
                            </div>
                            <Home className={`w-5 h-5 ${selectedLocation === 'root' ? 'text-[#9B9A30]' : 'text-muted-foreground'}`} />
                            <div className="flex-1">
                                <p className={`text-sm font-medium ${selectedLocation === 'root' ? 'text-[#9B9A30]' : 'text-foreground'}`}>
                                    {t('DocumentsPage.default_project_name')}
                                </p>
                                <p className="text-xs text-muted-foreground">Root folder</p>
                            </div>
                        </label>

                        {/* Project folders */}
                        {projects.filter(p => !p.isDefault).map(project => (
                            <label key={project.id} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedLocation === project.id ? 'border-[#9B9A30] bg-[#9B9A30]/10' : 'border-border hover:bg-muted/50'
                                }`}>
                                <input type="radio" name="folder" value={project.id} checked={selectedLocation === project.id}
                                    onChange={(e) => setSelectedLocation(e.target.value)} className="sr-only" />
                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedLocation === project.id ? 'border-[#9B9A30]' : 'border-muted-foreground'
                                    }`}>
                                    {selectedLocation === project.id && <div className="w-2.5 h-2.5 rounded-full bg-[#9B9A30]" />}
                                </div>
                                <Folder className={`w-5 h-5 ${selectedLocation === project.id ? 'text-[#9B9A30]' : 'text-muted-foreground'}`} />
                                <div className="flex-1">
                                    <p className={`text-sm font-medium ${selectedLocation === project.id ? 'text-[#9B9A30]' : 'text-foreground'}`}>
                                        {project.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{project.documentCount || 0} documents</p>
                                </div>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="flex justify-end gap-2 p-4 border-t border-border">
                    <button onClick={onClose} disabled={isMoving}
                        className="px-4 py-2 rounded-lg bg-muted text-foreground hover:bg-muted/80 disabled:opacity-50">
                        {t('DocumentsPage.move_modal.cancel')}
                    </button>
                    <button onClick={handleMove} disabled={isMoving}
                        className="px-4 py-2 rounded-lg bg-[#9B9A30] text-white hover:opacity-90 disabled:opacity-50 flex items-center gap-2">
                        {isMoving ? <SpinnerIcon /> : <MoveIcon />}
                        {isMoving ? t('DocumentsPage.move_modal.moving') : t('DocumentsPage.move_modal.move')}
                    </button>
                </div>
            </div>
        </div>
    );
};

const SpinnerIcon = () => (
    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
);

const MoveIcon = () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
    </svg>
);