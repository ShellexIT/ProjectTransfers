import React, { useState, useEffect } from 'react';
import type { GeneratedDocument, Project } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import { X, Folder, Home } from 'lucide-react';

interface DocumentMoveModalProps {
    isOpen: boolean;
    onClose: () => void;
    // eslint-disable-next-line no-unused-vars
    onMove: (documentId: string, newProjectId: string | null) => Promise<void>;
    document: GeneratedDocument | null;
    projects: Project[];
}

const DocumentMoveModal: React.FC<DocumentMoveModalProps> = ({
    isOpen,
    onClose,
    onMove,
    document,
    projects
}) => {
    const { t } = useLanguageContext();
    const [selectedLocation, setSelectedLocation] = useState<string>(
        document?.projectId || 'root'
    );
    const [isMoving, setIsMoving] = useState(false);

    // Update selected location when document changes
    useEffect(() => {
        if (document) {
            // If projectId is null, use 'root', otherwise use the projectId
            setSelectedLocation(document.projectId || 'root');
        }
    }, [document]);

    if (!isOpen || !document) return null;

    const handleMove = async () => {
        setIsMoving(true);
        try {
            const newProjectId = selectedLocation === 'root' ? null : selectedLocation;
            await onMove(document.id, newProjectId);
            onClose();
        } catch (error) {
            console.error('Failed to move document:', error);
            alert(t('DocumentsPage.errors.move_failed'));
        } finally {
            setIsMoving(false);
        }
    };

    // Check if the selected location is the same as current
    const isSameLocation = (): boolean => {
        const current = document.projectId || 'root';
        return selectedLocation === current;
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-card rounded-lg shadow-xl max-w-md w-full border border-border">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-border">
                    <h3 className="text-lg font-semibold text-foreground">
                        {t('DocumentsPage.move_modal.title')}
                    </h3>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-muted rounded transition-colors"
                    >
                        <X className="w-5 h-5 text-foreground" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-4">
                    <p className="text-sm text-muted-foreground mb-4">
                        {t('DocumentsPage.move_modal.description', { fileName: document.fileName })}
                    </p>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-foreground mb-2">
                            {t('DocumentsPage.move_modal.select_folder')}
                        </label>

                        {/* Folder selection as radio cards */}
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                            <label
                                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedLocation === 'root'
                                    ? 'border-[#9B9A30] bg-[#9B9A30]/10'
                                    : 'border-border hover:bg-muted/50'
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="folder"
                                    value="root"
                                    checked={selectedLocation === 'root'}
                                    onChange={(e) => setSelectedLocation(e.target.value)}
                                    className="sr-only"
                                />
                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedLocation === 'root'
                                    ? 'border-[#9B9A30]'
                                    : 'border-muted-foreground'
                                    }`}>
                                    {selectedLocation === 'root' && (
                                        <div className="w-2.5 h-2.5 rounded-full bg-[#9B9A30]" />
                                    )}
                                </div>
                                <Home className={`w-5 h-5 ${selectedLocation === 'root'
                                    ? 'text-[#9B9A30]'
                                    : 'text-muted-foreground'
                                    }`} />
                                <div className="flex-1">
                                    <p className={`text-sm font-medium ${selectedLocation === 'root'
                                        ? 'text-[#9B9A30]'
                                        : 'text-foreground'
                                        }`}>
                                        {t('DocumentsPage.default_project_name')}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Root folder
                                    </p>
                                </div>
                            </label>

                            {/* Project Folders */}
                            {projects
                                .filter(p => !p.isDefault)
                                .map(project => (
                                    <label
                                        key={project.id}
                                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedLocation === project.id
                                            ? 'border-[#9B9A30] bg-[#9B9A30]/10'
                                            : 'border-border hover:bg-muted/50'
                                            }`}
                                    >
                                        <input
                                            type="radio"
                                            name="folder"
                                            value={project.id}
                                            checked={selectedLocation === project.id}
                                            onChange={(e) => setSelectedLocation(e.target.value)}
                                            className="sr-only"
                                        />
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedLocation === project.id
                                            ? 'border-[#9B9A30]'
                                            : 'border-muted-foreground'
                                            }`}>
                                            {selectedLocation === project.id && (
                                                <div className="w-2.5 h-2.5 rounded-full bg-[#9B9A30]" />
                                            )}
                                        </div>
                                        <Folder className={`w-5 h-5 ${selectedLocation === project.id
                                            ? 'text-[#9B9A30]'
                                            : 'text-muted-foreground'
                                            }`} />
                                        <div className="flex-1">
                                            <p className={`text-sm font-medium ${selectedLocation === project.id
                                                ? 'text-[#9B9A30]'
                                                : 'text-foreground'
                                                }`}>
                                                {project.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {project.documentCount || 0} documents
                                            </p>
                                        </div>
                                    </label>
                                ))}
                        </div>
                    </div>

                    {/* Current location info */}
                    <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg">
                        <span className="font-medium block mb-1">
                            {t('DocumentsPage.move_modal.current_location')}:
                        </span>
                        <div className="flex items-center gap-2">
                            {document.projectId === null ? (
                                <>
                                    <Home className="w-3 h-3" />
                                    <span>{t('DocumentsPage.default_project_name')}</span>
                                </>
                            ) : (
                                <>
                                    <Folder className="w-3 h-3" />
                                    <span>{document.projectName}</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex justify-end gap-2 p-4 border-t border-border">
                    <button
                        onClick={onClose}
                        disabled={isMoving}
                        className="px-4 py-2 rounded-lg bg-muted text-foreground hover:bg-muted/80 transition-colors disabled:opacity-50"
                    >
                        {t('DocumentsPage.move_modal.cancel')}
                    </button>
                    <button
                        onClick={handleMove}
                        disabled={isMoving || isSameLocation()}
                        className="px-4 py-2 rounded-lg bg-[#9B9A30] text-white hover:opacity-90 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                        {isMoving ? (
                            <>
                                <SpinnerIcon />
                                {t('DocumentsPage.move_modal.moving')}
                            </>
                        ) : (
                            <>
                                <MoveIcon />
                                {t('DocumentsPage.move_modal.move')}
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

const SpinnerIcon: React.FC = () => (
    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
);

const MoveIcon: React.FC = () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
    </svg>
);

export default DocumentMoveModal;