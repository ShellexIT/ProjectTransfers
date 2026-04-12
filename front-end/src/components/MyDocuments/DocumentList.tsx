import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import FilterBar from './FilterBar';
import DocumentListHeader, { type ViewMode } from './DocumentListHeader';
import DocumentListItem from './DocumentListItem';
import DocumentTileItem from './DocumentTileItem';
import EmptyDocumentState, { EmptyArchivedState, EmptySharedState } from './EmptyDocumentState';
import EmptyFolderState from '../ProjectCreation/EmptyFolderState';
import DeleteDocumentModal from './DeleteDocumentModal';
import BulkDeleteModal from './BulkDeleteModal';
import DocumentMoveModal from './DocumentMoveModal';
import { BatchMoveModal } from './BatchMoveModal';
import type { DocumentListProps, GeneratedDocument } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import { useToast } from '../ui/Toaster';
import { ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  archiveMultipleDocuments,
  unarchiveMultipleDocuments,
  deleteMultipleDocuments,
} from '../../api/archiveApi';
import { moveDocument } from '../../api/documentApi';

// ── Windowed pagination helper ──────────────────────────────────────────────
function getPageNumbers(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  if (current > 3) pages.push('…');
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++)
    pages.push(i);
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

// FIX: typed intersection replaces all (doc as any).backendId casts
type BackendDocument = GeneratedDocument & {
  backendId?: number;
  archived?: boolean;
};

interface DocumentListPropsExtended extends DocumentListProps {
  isLoadingArchived?: boolean;
}

const DocumentList: React.FC<DocumentListPropsExtended> = ({
  documents,
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab: activeTabProp,
  setActiveTab,
  onNewDocument,
  onDownload,
  onPreview,
  onCreateProject,
  onFolderClick,
  folderNavigation,
  onBreadcrumbClick,
  onDeleteFolder,
  onDeleteDocument,
  projects = [],
  archivedDocuments,
  archivedDocIds,
  onArchivedDocumentsChange,
  onArchivedDocIdsChange,
  onRefreshArchived,
  isLoadingArchived = false,
}) => {
  const activeTab = activeTabProp as 'all' | 'active' | 'archived' | 'shared';
  const { t } = useLanguageContext();
  const { addToast } = useToast();

  const [currentPage, setCurrentPage] = useState(1);
  const [showNewButtons, setShowNewButtons] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [isArchivingBatch, setIsArchivingBatch] = useState(false);
  const [isUnarchivingBatch, setIsUnarchivingBatch] = useState(false);
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<GeneratedDocument | null>(null);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [documentToMove, setDocumentToMove] = useState<GeneratedDocument | null>(null);
  const [showBatchMoveModal, setShowBatchMoveModal] = useState(false);
  const [isMovingBatch, setIsMovingBatch] = useState(false);

  const documentsPerPage = 10;
  const newMenuRef = useRef<HTMLDivElement>(null);

  const getBackendId = (doc: GeneratedDocument): number | undefined =>
    (doc as BackendDocument).backendId;

  useEffect(() => { setSelectedDocIds(new Set()); }, [activeTab]);

  const isDocumentArchived = useCallback((doc: GeneratedDocument): boolean => {
    const backendId = getBackendId(doc);
    if (backendId && archivedDocIds.has(backendId)) return true;
    return (doc as BackendDocument).archived === true;
  }, [archivedDocIds]);

  const itemsToDisplay = useMemo((): GeneratedDocument[] => {
    let tabDocs: GeneratedDocument[];

    if (activeTab === 'archived') {
      tabDocs = archivedDocuments;
    } else if (activeTab === 'active') {
      tabDocs = documents.filter(doc => {
        const backendId = getBackendId(doc);
        return !(backendId && archivedDocIds.has(backendId));
      });
    } else if (activeTab === 'shared') {
      const allDocs = [...documents, ...archivedDocuments];
      tabDocs = allDocs.filter(doc =>
        doc.permission === 'viewer' && doc.type === 'document'
      );
    } else {
      const map = new Map<string, GeneratedDocument>();
      documents.forEach(doc => {
        const key = getBackendId(doc)?.toString() || doc.id;
        const backendId = getBackendId(doc);
        const isArchived = !!(backendId && archivedDocIds.has(backendId));
        map.set(key, { ...doc, archived: isArchived } as BackendDocument);
      });
      archivedDocuments.forEach(doc => {
        const key = getBackendId(doc)?.toString() || doc.id;
        if (!map.has(key)) map.set(key, { ...doc, archived: true } as BackendDocument);
      });
      tabDocs = Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    let locationDocs: GeneratedDocument[];
    if (folderNavigation.currentFolderId) {
      if (folderNavigation.currentFolderId.startsWith('folder-')) {
        const projectIdFromFolder = folderNavigation.currentFolderId.replace('folder-', '');
        locationDocs = tabDocs.filter(doc =>
          doc.type === 'document' && (
            doc.projectId === projectIdFromFolder ||
            doc.parentId === folderNavigation.currentFolderId
          )
        );
      } else {
        locationDocs = [];
      }
    } else {
      if (activeTab === 'archived') {
        locationDocs = tabDocs.filter(doc => doc.type === 'document' && !doc.parentId);
      } else if (activeTab === 'shared') {
        locationDocs = tabDocs.filter(doc => doc.type === 'document');
      } else {
        const folders  = documents.filter(doc => doc.type === 'folder');
        const rootDocs = tabDocs.filter(doc => doc.type === 'document' && !doc.parentId);
        locationDocs = [...folders, ...rootDocs];
      }
    }

    return locationDocs.filter(item => {
      const matchesSearch   = item.fileName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFileType = selectedFileType === '' || item.fileType === selectedFileType;
      return matchesSearch && matchesFileType;
    });
  }, [activeTab, documents, archivedDocuments, archivedDocIds, folderNavigation.currentFolderId, searchTerm, selectedFileType]);

  const totalPages       = Math.ceil(itemsToDisplay.length / documentsPerPage);
  const startIndex       = (currentPage - 1) * documentsPerPage;
  const currentDocuments = itemsToDisplay.slice(startIndex, startIndex + documentsPerPage);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, selectedFileType, activeTab, folderNavigation.currentFolderId]);

  const selectAllDocuments = useCallback(() => {
    const selectable = currentDocuments.filter(d => d.type !== 'folder');
    const allSel = selectable.length > 0 && selectable.every(d => selectedDocIds.has(d.id));
    setSelectedDocIds(allSel ? new Set() : new Set(selectable.map(d => d.id)));
  }, [currentDocuments, selectedDocIds]);

  const clearSelection = () => setSelectedDocIds(new Set());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        selectAllDocuments();
      }
      if (e.key === 'Escape') setSelectedDocIds(new Set());
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectAllDocuments]);

  useEffect(() => {
    if (!showNewButtons) return;
    const handle = (e: MouseEvent | TouchEvent) => {
      if (!(e.target as Node | null) || newMenuRef.current?.contains(e.target as Node)) return;
      setShowNewButtons(false);
    };
    document.addEventListener('mousedown', handle);
    document.addEventListener('touchstart', handle);
    return () => {
      document.removeEventListener('mousedown', handle);
      document.removeEventListener('touchstart', handle);
    };
  }, [showNewButtons]);

  const handleArchiveSuccess = (documentId: string) => {
    const doc = currentDocuments.find(d => d.id === documentId);
    const backendId = doc ? getBackendId(doc) : parseInt(documentId);
    if (backendId) onArchivedDocIdsChange(prev => { const s = new Set(prev); s.add(backendId); return s; });
    onRefreshArchived();
    window.dispatchEvent(new CustomEvent('document-archived', { detail: { documentId, backendId } }));
  };

  const handleUnarchiveSuccess = (documentId: string) => {
    onArchivedDocumentsChange(prev => prev.filter(doc => doc.id !== documentId));
    const backendId = parseInt(documentId);
    if (backendId) onArchivedDocIdsChange(prev => { const s = new Set(prev); s.delete(backendId); return s; });
    window.dispatchEvent(new CustomEvent('document-unarchived', { detail: { documentId } }));
  };

  const handleMoveDocument = (document: GeneratedDocument) => {
    setDocumentToMove(document);
    setShowMoveModal(true);
  };

  const handleConfirmMove = async (documentId: string, newProjectId: string | null) => {
    const document = documentToMove;
    if (!document) throw new Error('No document selected for moving');
    const backendId = getBackendId(document);
    if (!backendId) throw new Error(t('DocumentsPage.errors.no_backend_id'));
    try {
      await moveDocument(backendId, newProjectId === null ? null : parseInt(newProjectId));
      setSelectedDocIds(prev => { const s = new Set(prev); s.delete(documentId); return s; });
      window.dispatchEvent(new CustomEvent('document-moved', { detail: { documentId, newProjectId } }));
      addToast(t('DocumentsPage.move_modal.success'), 'success');
    } catch (error) {
      addToast(error instanceof Error ? error.message : t('DocumentsPage.errors.move_failed'), 'error');
      throw error;
    }
  };

  // Batch archive (only for active documents)
  const handleBatchArchive = async () => {
    if (selectedDocIds.size === 0) return;
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && !isDocumentArchived(doc));
    const backendIds = selectedDocs.map(doc => getBackendId(doc)).filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      addToast(t('DocumentsPage.sharing_modal.error.no_valid_documents_for_archive'), 'error');
      return;
    }
    setIsArchivingBatch(true);
    try {
      const result = await archiveMultipleDocuments(backendIds);
      if (result.success > 0) {
        onArchivedDocIdsChange(prev => { const s = new Set(prev); backendIds.forEach(id => s.add(id)); return s; });
        setSelectedDocIds(new Set());
        window.dispatchEvent(new CustomEvent('documents-archived', { detail: { count: result.success } }));
        await onRefreshArchived();
        addToast(
          result.failed > 0
            ? t('DocumentsPage.archive_modal.batch_success_with_failures', { success: result.success.toString(), failed: result.failed.toString() })
            : t('DocumentsPage.archive_modal.batch_success', { count: result.success.toString() }),
          result.failed > 0 ? 'warning' : 'success'
        );
      } else {
        addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
      }
    } catch {
      addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
    } finally {
      setIsArchivingBatch(false);
    }
  };

  // Batch unarchive (only for archived documents)
  const handleBatchUnarchive = async () => {
    if (selectedDocIds.size === 0) return;
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && isDocumentArchived(doc));
    const backendIds = selectedDocs.map(doc => getBackendId(doc)).filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      addToast(t('DocumentsPage.sharing_modal.error.no_valid_documents_for_archive'), 'error');
      return;
    }
    setIsUnarchivingBatch(true);
    try {
      const result = await unarchiveMultipleDocuments(backendIds);
      if (result.success > 0) {
        onArchivedDocIdsChange(prev => { const s = new Set(prev); backendIds.forEach(id => s.delete(id)); return s; });
        onArchivedDocumentsChange(prev => prev.filter(doc => !backendIds.includes(getBackendId(doc) as number)));
        setSelectedDocIds(new Set());
        window.dispatchEvent(new CustomEvent('documents-unarchived', { detail: { count: result.success } }));
        await onRefreshArchived();
        addToast(
          result.failed > 0
            ? t('DocumentsPage.archive_modal.batch_success_with_failures', { success: result.success.toString(), failed: result.failed.toString() })
            : t('DocumentsPage.archive_modal.batch_success', { count: result.success.toString() }),
          result.failed > 0 ? 'warning' : 'success'
        );
      } else {
        addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
      }
    } catch {
      addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
    } finally {
      setIsUnarchivingBatch(false);
    }
  };

  const handleBatchDelete = () => {
    if (selectedDocIds.size === 0) return;
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder');
    const backendIds = selectedDocs.map(doc => getBackendId(doc)).filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      addToast(t('DocumentsPage.errors.no_valid_documents_for_delete'), 'error');
      return;
    }
    setShowBulkDeleteModal(true);
  };

  const handleConfirmBatchDelete = async () => {
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder');
    const backendIds = selectedDocs.map(doc => getBackendId(doc)).filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      addToast(t('DocumentsPage.errors.no_valid_documents_for_delete'), 'error');
      return;
    }
    setIsDeletingBatch(true);
    try {
      const result = await deleteMultipleDocuments(backendIds);
      if (result.success > 0) {
        // Remove from archived IDs and archived list if present
        onArchivedDocIdsChange(prev => {
          const s = new Set(prev);
          backendIds.forEach(id => s.delete(id));
          return s;
        });
        onArchivedDocumentsChange(prev => prev.filter(doc => !backendIds.includes(getBackendId(doc) as number)));
        setSelectedDocIds(new Set());
        window.dispatchEvent(new CustomEvent('documents-deleted', { detail: { count: result.success } }));
        await onRefreshArchived();
        addToast(
          result.failed > 0
            ? t('DocumentsPage.archive_modal.batch_success_with_failures', { success: result.success.toString(), failed: result.failed.toString() })
            : t('DocumentsPage.archive_modal.batch_success', { count: result.success.toString() }),
          result.failed > 0 ? 'warning' : 'success'
        );
      } else {
        addToast(t('DocumentsPage.errors.delete_failed'), 'error');
      }
    } catch {
      addToast(t('DocumentsPage.errors.delete_failed'), 'error');
    } finally {
      setIsDeletingBatch(false);
      setShowBulkDeleteModal(false);
    }
  };

  const handleBatchMove = () => {
    if (selectedDocIds.size === 0) return;
    setIsMovingBatch(true);
    setShowBatchMoveModal(true);
  };

  const handleBatchMoveSuccess = () => {
    setIsMovingBatch(false);
    window.dispatchEvent(new CustomEvent('document-moved'));
    if (onRefreshArchived) onRefreshArchived();
    setSelectedDocIds(new Set());
  };

  const handleBatchMoveClose = () => {
    setIsMovingBatch(false);
    setShowBatchMoveModal(false);
  };

  const handleDeleteDocument = (document: GeneratedDocument) => {
    setDocumentToDelete(document);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!documentToDelete) return;
    try {
      await onDeleteDocument?.(documentToDelete);
    } catch (error) {
      addToast(
        `${t('DocumentsPage.sharing_modal.error.delete_failed_prefix')}: ${error instanceof Error ? error.message : t('DocumentsPage.errors.delete_failed')}`,
        'error'
      );
      return;
    } finally {
      setIsDeleteModalOpen(false);
      setDocumentToDelete(null);
    }
  };

  const isInFolder    = folderNavigation.currentFolderId !== null;
  const currentFolder = isInFolder ? documents.find(doc => doc.id === folderNavigation.currentFolderId) : null;
  const isEmptyFolder = isInFolder && itemsToDisplay.length === 0 && activeTab !== 'archived' && activeTab !== 'shared';
  const hasSelectedActive   = currentDocuments.some(doc => selectedDocIds.has(doc.id) && !isDocumentArchived(doc));
  const hasSelectedArchived = currentDocuments.some(doc => selectedDocIds.has(doc.id) && isDocumentArchived(doc));

  const allSelectedState: boolean | 'indeterminate' = (() => {
    const selectable = currentDocuments.filter(d => d.type !== 'folder');
    if (selectable.length === 0 || selectedDocIds.size === 0) return false;
    if (selectable.every(d => selectedDocIds.has(d.id))) return true;
    return 'indeterminate';
  })();

  // FIX: overflow-hidden REMOVED — it was clipping the kebab dropdown menus on
  // bottom rows. rounded-xl renders correctly without overflow-hidden.
  return (
    <div className="bg-card border border-border rounded-xl shadow-sm font-sans">

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base font-semibold text-foreground shrink-0">
            {t('DocumentsPage.location')}
          </h1>
          {folderNavigation.breadcrumbs.length > 1 && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground min-w-0">
              {folderNavigation.breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  <button
                    onClick={() => onBreadcrumbClick(idx)}
                    className={cn(
                      'hover:text-foreground transition-colors truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] rounded',
                      idx === folderNavigation.breadcrumbs.length - 1 && 'font-semibold text-foreground'
                    )}
                  >
                    {crumb.name}
                  </button>
                  {idx < folderNavigation.breadcrumbs.length - 1 && (
                    <span className="text-muted-foreground/50 shrink-0">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {activeTab !== 'archived' && (
          <div className="relative shrink-0" ref={newMenuRef}>
            <button
              onClick={() => setShowNewButtons(!showNewButtons)}
              className="flex items-center gap-2 h-9 px-4 rounded-lg text-sm font-medium bg-[color:var(--action-primary)] text-[color:var(--action-primary-foreground)] hover:opacity-90 transition-opacity shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--action-primary)]"
            >
              <Plus size={15} strokeWidth={2.5} />
              {t('DocumentsPage.new_button.label')}
            </button>

            {/* FIX: added fade+scale entrance animation */}
            {showNewButtons && (
              <div
                className="absolute right-0 top-full mt-1 w-52 bg-card border border-border rounded-lg shadow-lg z-20 py-1"
                style={{ animation: 'docNewMenuFadeIn 0.12s ease-out forwards' }}
              >
                <style>{`
                  @keyframes docNewMenuFadeIn {
                    from { opacity: 0; transform: scale(0.95) translateY(-4px); }
                    to   { opacity: 1; transform: scale(1)    translateY(0); }
                  }
                `}</style>
                <button
                  onClick={() => { onCreateProject?.(); setShowNewButtons(false); }}
                  className="w-full px-4 py-2.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-3 border-b border-border/60 transition-colors"
                >
                  <FolderPlusIcon />
                  <span className="font-medium">{t('DocumentsPage.new_button.project_label')}</span>
                </button>
                <button
                  onClick={() => { onNewDocument?.(); setShowNewButtons(false); }}
                  className="w-full px-4 py-2.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-3 transition-colors"
                >
                  <DocumentPlusIcon />
                  <span className="font-medium">{t('DocumentsPage.new_button.document_label')}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div className="px-4 pt-4">
        <FilterBar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          selectedFileType={selectedFileType}
          setSelectedFileType={setSelectedFileType}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
      </div>

      {/* Count + bulk action bar */}
      <div className="flex items-center justify-between px-4 py-2 border-y border-border/40 bg-muted/10">
        {/* FIX: uses document_list.documents i18n key — no more raw key leak */}
        <p className="text-xs text-muted-foreground font-medium">
          {itemsToDisplay.length} {t('DocumentsPage.document_list.documents')}
        </p>

        {selectedDocIds.size > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">{selectedDocIds.size} selected</span>
            <button onClick={clearSelection} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              {t('DocumentsPage.selection_bar.clear_selection')}
            </button>
            <div className="flex gap-1.5">
              {/* Archive (only active docs) */}
              {hasSelectedActive && (
                <ActionBadgeButton
                  onClick={handleBatchArchive}
                  disabled={isArchivingBatch}
                  label={isArchivingBatch ? t('DocumentsPage.selection_bar.archiving') : t('DocumentsPage.selection_bar.archive_selected')}
                  variant="primary"
                />
              )}
              {/* Unarchive (only archived docs) */}
              {hasSelectedArchived && (
                <ActionBadgeButton
                  onClick={handleBatchUnarchive}
                  disabled={isUnarchivingBatch}
                  label={isUnarchivingBatch ? t('DocumentsPage.selection_bar.unarchiving') : t('DocumentsPage.selection_bar.unarchive_selected')}
                  variant="blue"
                />
              )}
              {/* Move All (any selected document) */}
              {selectedDocIds.size > 0 && (
                <ActionBadgeButton
                  onClick={handleBatchMove}
                  disabled={isMovingBatch}
                  label={isMovingBatch ? t('DocumentsPage.selection_bar.moving') : t('DocumentsPage.selection_bar.move_selected')}
                  variant="purple"
                />
              )}
              {/* Delete All (any selected document) */}
              {selectedDocIds.size > 0 && (
                <ActionBadgeButton
                  onClick={handleBatchDelete}
                  disabled={isDeletingBatch}
                  label={isDeletingBatch ? t('DocumentsPage.selection_bar.deleting') : t('DocumentsPage.selection_bar.delete_selected')}
                  variant="destructive"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="px-0">
        {activeTab === 'archived' && isLoadingArchived && (
          <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin text-[color:var(--tab-highlight)]" />
            <span className="text-sm">{t('DocumentsPage.loading_archived_documents')}</span>
          </div>
        )}

        {activeTab === 'archived' && !isLoadingArchived && itemsToDisplay.length === 0 && <EmptyArchivedState />}
        {activeTab === 'shared' && itemsToDisplay.length === 0 && <EmptySharedState />}
        {isEmptyFolder && currentFolder && (
          <EmptyFolderState folderName={currentFolder.fileName} onSelectTemplate={onNewDocument} />
        )}

        {!isEmptyFolder && !isLoadingArchived && itemsToDisplay.length > 0 && viewMode === 'list' && (
          <>
            <DocumentListHeader showCheckbox allSelected={allSelectedState} onSelectAll={selectAllDocuments} />
            <div className="divide-y divide-border/40">
              {currentDocuments.map((doc) => (
                <DocumentListItem
                  key={doc.id}
                  document={doc}
                  onDownload={onDownload}
                  onPreview={onPreview}
                  onFolderClick={onFolderClick!}
                  onDeleteFolder={(f) => onDeleteFolder?.(f)}
                  onDeleteDocument={handleDeleteDocument}
                  onArchiveSuccess={handleArchiveSuccess}
                  onUnarchiveSuccess={handleUnarchiveSuccess}
                  onMove={handleMoveDocument}
                  isArchived={isDocumentArchived(doc)}
                  isSelected={selectedDocIds.has(doc.id)}
                  onSelectionChange={(id) =>
                    setSelectedDocIds(prev => {
                      const s = new Set(prev);
                      s.has(id) ? s.delete(id) : s.add(id);
                      return s;
                    })
                  }
                  showCheckbox
                />
              ))}
            </div>
          </>
        )}

        {!isEmptyFolder && !isLoadingArchived && itemsToDisplay.length > 0 && viewMode === 'tile' && (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {currentDocuments.map((doc) => (
              <DocumentTileItem
                key={doc.id}
                document={doc}
                onDownload={onDownload}
                onPreview={onPreview}
                onFolderClick={onFolderClick!}
                onDeleteFolder={(f) => onDeleteFolder?.(f)}
                onDeleteDocument={handleDeleteDocument}
                onArchiveSuccess={handleArchiveSuccess}
                onUnarchiveSuccess={handleUnarchiveSuccess}
                isArchived={isDocumentArchived(doc)}
              />
            ))}
          </div>
        )}

        {!isInFolder && activeTab !== 'archived' && activeTab !== 'shared' && itemsToDisplay.length === 0 && !isLoadingArchived && (
          <EmptyDocumentState documentsCount={documents.length} />
        )}
      </div>

      {/* Pagination */}
      {itemsToDisplay.length > documentsPerPage && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-border/60 bg-muted/10">
          <p className="text-xs text-muted-foreground">
            {t('DocumentsPage.document_list.showing')} {startIndex + 1}–{Math.min(startIndex + documentsPerPage, itemsToDisplay.length)}{' '}
            {t('DocumentsPage.document_list.of')} {itemsToDisplay.length}
          </p>
          {/* FIX: Lucide chevrons instead of raw Unicode arrow characters */}
          <div className="flex items-center gap-1">
            <PageBtn onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1} icon={<ChevronLeft size={14} />} />
            {getPageNumbers(currentPage, totalPages).map((page, i) =>
              page === '…'
                ? <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground text-sm">…</span>
                : <PageBtn key={page} onClick={() => setCurrentPage(page as number)} active={currentPage === page} label={String(page)} />
            )}
            <PageBtn onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} icon={<ChevronRight size={14} />} />
          </div>
        </div>
      )}

      {/* Keyboard hint — now shown on ALL tabs, not just non-archived */}
      {itemsToDisplay.length > 0 && (
        <div className="px-4 py-2 text-xs text-muted-foreground text-center border-t border-border/40">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Ctrl</kbd>{' + '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">A</kbd>{' '}
          {t('DocumentsPage.keyboard_shortcuts.select_all')}{' · '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Esc</kbd>{' '}
          {t('DocumentsPage.keyboard_shortcuts.clear_selection')}
        </div>
      )}

      {/* Modals */}
      <DeleteDocumentModal
        isOpen={isDeleteModalOpen}
        onClose={() => { setIsDeleteModalOpen(false); setDocumentToDelete(null); }}
        onDeleteDocument={handleConfirmDelete}
        documentName={documentToDelete?.fileName || ''}
      />
      <BulkDeleteModal
        isOpen={showBulkDeleteModal}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirmDelete={handleConfirmBatchDelete}
        selectedCount={selectedDocIds.size}
        documentNames={itemsToDisplay.filter(d => selectedDocIds.has(d.id) && d.type !== 'folder').map(d => d.fileName)}
      />
      <DocumentMoveModal
        isOpen={showMoveModal}
        onClose={() => { setShowMoveModal(false); setDocumentToMove(null); }}
        onMove={handleConfirmMove}
        document={documentToMove}
        projects={projects}
      />
      <BatchMoveModal
        isOpen={showBatchMoveModal}
        onClose={handleBatchMoveClose}
        documents={itemsToDisplay.filter(doc => selectedDocIds.has(doc.id))}
        projects={projects}
        onMoveSuccess={handleBatchMoveSuccess}
      />
    </div>
  );
};

// ── Sub-components ────────────────────────────────────────────────────────

const ActionBadgeButton: React.FC<{
  onClick: () => void; disabled: boolean; label: string;
  variant: 'primary' | 'blue' | 'purple' | 'destructive';
}> = ({ onClick, disabled, label, variant }) => {
  const colors = {
    primary: 'bg-[color:var(--action-primary)] text-[color:var(--action-primary-foreground)]',
    blue: 'bg-[color:var(--tab-highlight)] text-white',
    purple: 'bg-purple-600 text-white',
    destructive: 'bg-destructive text-destructive-foreground',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-7 px-3 text-xs rounded-md font-medium flex items-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed',
        colors[variant]
      )}
    >
      {label}
    </button>
  );
};

// FIX: accepts optional icon node for chevron buttons
const PageBtn: React.FC<{
  onClick: () => void; disabled?: boolean; active?: boolean; label?: string; icon?: React.ReactNode;
}> = ({ onClick, disabled, active, label, icon }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={cn(
      'w-8 h-8 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] flex items-center justify-center',
      active
        ? 'bg-[color:var(--tab-highlight)] text-white'
        : disabled
          ? 'text-muted-foreground cursor-not-allowed opacity-40'
          : 'text-foreground hover:bg-muted border border-border'
    )}
  >
    {icon ?? label}
  </button>
);

const FolderPlusIcon = () => (
  <svg className="w-4 h-4 text-[color:var(--action-primary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
  </svg>
);
const DocumentPlusIcon = () => (
  <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

export default DocumentList;