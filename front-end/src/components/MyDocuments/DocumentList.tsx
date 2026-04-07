import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import FilterBar from './FilterBar';
import DocumentListHeader, { type ViewMode } from './DocumentListHeader';
import DocumentListItem from './DocumentListItem';
import DocumentTileItem from './DocumentTileItem';
import EmptyDocumentState from './EmptyDocumentState';
import EmptyFolderState from '../ProjectCreation/EmptyFolderState';
import DeleteDocumentModal from './DeleteDocumentModal';
import BulkDeleteModal from './BulkDeleteModal';
import DocumentMoveModal from './DocumentMoveModal';
import { BatchMoveModal } from './BatchMoveModal';
import type { DocumentListProps, GeneratedDocument } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import {
  archiveMultipleDocuments,
  unarchiveMultipleDocuments,
  deleteMultipleDocuments,
} from '../../api/archiveApi';
import { moveDocument } from '../../api/documentApi';
import { Users } from 'lucide-react';

const DocumentList: React.FC<DocumentListProps> = ({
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
}) => {
  const activeTab = activeTabProp as 'all' | 'active' | 'archived' | 'shared';
  const { t } = useLanguageContext();
  const [currentPage, setCurrentPage] = useState(1);
  const [showNewButtons, setShowNewButtons] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [isArchivingBatch, setIsArchivingBatch] = useState(false);
  const [isUnarchivingBatch, setIsUnarchivingBatch] = useState(false);
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const documentsPerPage = 10;
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<GeneratedDocument | null>(null);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [documentToMove, setDocumentToMove] = useState<GeneratedDocument | null>(null);
  const isLoadingArchived = false;
  const newMenuRef = useRef<HTMLDivElement>(null);
  const [showBatchMoveModal, setShowBatchMoveModal] = useState(false);
  const [isMovingBatch, setIsMovingBatch] = useState(false);




  useEffect(() => {
    setSelectedDocIds(new Set());
  }, [activeTab]);

  const isDocumentArchived = useCallback((doc: GeneratedDocument): boolean => {
    const backendId = (doc as any).backendId;
    if (backendId && archivedDocIds.has(backendId)) return true;
    return (doc as any).archived === true;
  }, [archivedDocIds]);

  // Filter → folder/root filter → search + filetype filter
  const itemsToDisplay = useMemo((): GeneratedDocument[] => {
    // Step 1: tab filter
    let tabDocs: GeneratedDocument[];

    if (activeTab === 'archived') {
      tabDocs = archivedDocuments;
    } else if (activeTab === 'active') {
      tabDocs = documents.filter(doc => {
        const backendId = (doc as any).backendId;
        return !(backendId && archivedDocIds.has(backendId));
      });
    } else if (activeTab === 'shared') {
      const allDocs = [...documents, ...archivedDocuments];
      tabDocs = allDocs.filter(doc =>
        (doc as any).permission === 'viewer' && doc.type === 'document'
      ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      // 'all' — merge; archived entry wins for status flag
      const map = new Map<string, GeneratedDocument>();
      documents.forEach(doc => {
        const key = (doc as any).backendId?.toString() || doc.id;
        const backendId = (doc as any).backendId;
        const isArchived = !!(backendId && archivedDocIds.has(backendId));
        map.set(key, { ...doc, archived: isArchived } as any);
      });
      archivedDocuments.forEach(doc => {
        const key = (doc as any).backendId?.toString() || doc.id;
        if (!map.has(key)) map.set(key, { ...doc, archived: true } as any);
      });
      tabDocs = Array.from(map.values()).sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    // Step 2: folder / root filter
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
      // Root level
      if (activeTab === 'archived') {
        // Only root-level archived docs (no parentId = default project) or shared docs
        locationDocs = tabDocs.filter(doc => doc.type === 'document' && (!doc.parentId || (doc as any).permission === 'viewer'));
      } else if (activeTab === 'shared') {
        locationDocs = tabDocs.filter(doc => doc.type === 'document');
      } else {
        // 'all' and 'active': synthetic folder rows + root-level docs
        const folders = documents.filter(doc => doc.type === 'folder');
        const rootDocs = tabDocs.filter(doc => doc.type === 'document' && (!doc.parentId || (doc as any).permission === 'viewer'));
        locationDocs = [...folders, ...rootDocs];
      }
    }

    // Step 3: search + filetype filter
    return locationDocs.filter(item => {
      const matchesSearch = item.fileName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFileType = selectedFileType === '' || item.fileType === selectedFileType;
      return matchesSearch && matchesFileType;
    });
  }, [activeTab, documents, archivedDocuments, archivedDocIds, folderNavigation.currentFolderId, searchTerm, selectedFileType]);

  // Pagination
  const totalPages = Math.ceil(itemsToDisplay.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = itemsToDisplay.slice(startIndex, startIndex + documentsPerPage);

  const selectAllDocuments = useCallback(() => {
    const selectableDocs = currentDocuments.filter(doc => doc.type !== 'folder');
    if (selectedDocIds.size === selectableDocs.length && selectableDocs.length > 0) {
      setSelectedDocIds(new Set());
    } else {
      setSelectedDocIds(new Set(selectableDocs.map(doc => doc.id)));
    }
  }, [currentDocuments, selectedDocIds.size]);

  const clearSelection = () => setSelectedDocIds(new Set());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        const target = e.target as HTMLElement;
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          selectAllDocuments();
        }
      }
      if (e.key === 'Escape') setSelectedDocIds(new Set());
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectAllDocuments]);

  useEffect(() => {
    if (!showNewButtons) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && newMenuRef.current?.contains(target)) return;
      setShowNewButtons(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showNewButtons]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFileType, activeTab, folderNavigation.currentFolderId]);

  // Archive/unarchive callbacks update wizard state via props
  const handleArchiveSuccess = (documentId: string) => {
    const doc = currentDocuments.find(d => d.id === documentId);
    const backendId = doc ? (doc as any).backendId : parseInt(documentId);
    const projectId = doc?.projectId;
    if (backendId) {
      onArchivedDocIdsChange(prev => { const s = new Set(prev); s.add(backendId); return s; });
    }
    onRefreshArchived();
    window.dispatchEvent(new CustomEvent('document-archived', { detail: { documentId, backendId, projectId } }));
  };

  const handleUnarchiveSuccess = (documentId: string) => {
    onArchivedDocumentsChange(prev => prev.filter(doc => doc.id !== documentId));
    const backendId = parseInt(documentId);
    if (backendId) {
      onArchivedDocIdsChange(prev => { const s = new Set(prev); s.delete(backendId); return s; });
    }
    window.dispatchEvent(new CustomEvent('document-unarchived', { detail: { documentId } }));
  };

  const handleMoveDocument = (document: GeneratedDocument) => {
    setDocumentToMove(document);
    setShowMoveModal(true);
  };

  const handleConfirmMove = async (documentId: string, newProjectId: string | null) => {
    const document = documentToMove;
    if (!document) throw new Error('No document selected for moving');
    try {
      const backendId = (document as any).backendId;
      if (!backendId) throw new Error('Cannot move document without backend ID');
      const result = await moveDocument(backendId, newProjectId === null ? null : parseInt(newProjectId));
      console.log('Move successful:', result);
      setSelectedDocIds(prev => { const s = new Set(prev); s.delete(documentId); return s; });
      window.dispatchEvent(new CustomEvent('document-moved', { detail: { documentId, newProjectId } }));
      alert(t('DocumentsPage.move_modal.success'));
    } catch (error) {
      console.error('Move failed:', error);
      alert(error instanceof Error ? error.message : t('DocumentsPage.errors.move_failed'));
      throw error;
    }
  };

  const handleBatchArchive = async () => {
    if (selectedDocIds.size === 0) return;
    const selectedDocs = itemsToDisplay.filter(doc =>
      selectedDocIds.has(doc.id) && !isDocumentArchived(doc)
    );
    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      alert(t('DocumentsPage.errors.no_valid_documents_for_archive'));
      return;
    }
    setIsArchivingBatch(true);
    try {
      const result = await archiveMultipleDocuments(backendIds);
      if (result.success > 0) {
        onArchivedDocIdsChange(prev => { const s = new Set(prev); backendIds.forEach(id => s.add(id)); return s; });
        setSelectedDocIds(new Set());
        window.dispatchEvent(new CustomEvent('documents-archived', { detail: { count: result.success, documentIds: backendIds } }));
        await onRefreshArchived();
        if (result.failed > 0) {
          alert(t('DocumentsPage.archive_modal.batch_success_with_failures', { success: result.success.toString(), failed: result.failed.toString() }));
        } else {
          alert(t('DocumentsPage.archive_modal.batch_success', { count: result.success.toString() }));
        }
      } else {
        alert(t('DocumentsPage.errors.archive_failed'));
      }
    } catch (error) {
      console.error('Batch archive failed:', error);
      alert(t('DocumentsPage.errors.archive_failed'));
    } finally {
      setIsArchivingBatch(false);
    }
  };

  const handleBatchUnarchive = async () => {
    if (selectedDocIds.size === 0) return;
    const selectedDocs = itemsToDisplay.filter(doc =>
      selectedDocIds.has(doc.id) && isDocumentArchived(doc)
    );
    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      alert('No valid archived documents selected for unarchiving.');
      return;
    }
    setIsUnarchivingBatch(true);
    try {
      const result = await unarchiveMultipleDocuments(backendIds);
      if (result.success > 0) {
        onArchivedDocIdsChange(prev => { const s = new Set(prev); backendIds.forEach(id => s.delete(id)); return s; });
        onArchivedDocumentsChange(prev => prev.filter(doc => !backendIds.includes((doc as any).backendId)));
        setSelectedDocIds(new Set());
        window.dispatchEvent(new CustomEvent('documents-unarchived', { detail: { count: result.success, documentIds: backendIds } }));
        await onRefreshArchived();
        alert(`Successfully unarchived ${result.success} document(s).${result.failed > 0 ? ` ${result.failed} failed.` : ''}`);
      } else {
        alert('Failed to unarchive documents. Please try again.');
      }
    } catch (error) {
      console.error('Batch unarchive failed:', error);
      alert('Failed to unarchive documents. Please try again.');
    } finally {
      setIsUnarchivingBatch(false);
    }
  };

  // Unified batch delete for any selected documents (active or archived)
  const handleBatchDelete = () => {
    if (selectedDocIds.size === 0) return;
    // Get all selected documents (excluding folders)
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder');
    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      alert(t('DocumentsPage.errors.no_valid_documents_for_delete'));
      return;
    }
    setShowBulkDeleteModal(true);
  };

  const handleConfirmBatchDelete = async () => {
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder');
    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);
    if (backendIds.length === 0) {
      alert(t('DocumentsPage.errors.no_valid_documents_for_delete'));
      return;
    }
    setIsDeletingBatch(true);
    try {
      const result = await deleteMultipleDocuments(backendIds);
      if (result.success > 0) {
        // Remove from both active and archived lists by refreshing
        window.dispatchEvent(new CustomEvent('documents-deleted', { detail: { count: result.success, documentIds: backendIds } }));
        // Also refresh archived list in case some were archived
        if (selectedDocs.some(doc => isDocumentArchived(doc))) {
          await onRefreshArchived();
        }
        setSelectedDocIds(new Set());
        alert(`Successfully deleted ${result.success} document(s).${result.failed > 0 ? ` ${result.failed} failed.` : ''}`);
      } else {
        alert(t('DocumentsPage.errors.delete_failed'));
      }
    } catch (error) {
      console.error('Batch delete failed:', error);
      alert(t('DocumentsPage.errors.delete_failed'));
    } finally {
      setIsDeletingBatch(false);
      setShowBulkDeleteModal(false);
    }
  };

  // Batch Move
  const handleBatchMove = () => {
    const selectedDocs = itemsToDisplay.filter(doc => selectedDocIds.has(doc.id));
    console.log('Selected docs for move (including archived):', selectedDocs.map(d => ({ id: d.id, archived: isDocumentArchived(d) })));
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

  const handleSelectTemplate = () => onNewDocument();

  const isInFolder = folderNavigation.currentFolderId !== null;
  const currentFolder = isInFolder
    ? documents.find((doc) => doc.id === folderNavigation.currentFolderId)
    : null;
  const isEmptyFolder = isInFolder && itemsToDisplay.length === 0 && activeTab !== 'archived' && activeTab !== 'shared';

  const handleDeleteDocument = (document: GeneratedDocument) => {
    setDocumentToDelete(document);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (documentToDelete) {
      try {
        if (onDeleteDocument) {
          await onDeleteDocument(documentToDelete);
        } else {
          throw new Error(t('DocumentsPage.errors.delete_handler_not_available'));
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : t('DocumentsPage.errors.delete_failed');
        alert(`${t('DocumentsPage.errors.delete_failed_prefix')}: ${errorMessage}`);
        return;
      } finally {
        setIsDeleteModalOpen(false);
        setDocumentToDelete(null);
      }
    }
  };

  const handleDeleteFolder = (folder: GeneratedDocument) => {
    if (onDeleteFolder) onDeleteFolder(folder);
  };

  return (
    <div className="bg-card rounded-lg shadow-sm p-6">
      {/* Header */}
      <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
            {t('DocumentsPage.location')}
          </h1>

          {folderNavigation.breadcrumbs.length > 1 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {folderNavigation.breadcrumbs.map((breadcrumb, index) => (
                <React.Fragment key={breadcrumb.id}>
                  <button
                    onClick={() => onBreadcrumbClick(index)}
                    className={`hover:text-foreground transition-colors ${index === folderNavigation.breadcrumbs.length - 1 ? 'font-semibold text-foreground' : ''}`}
                  >
                    {breadcrumb.name}
                  </button>
                  {index < folderNavigation.breadcrumbs.length - 1 && (
                    <span className="text-muted-foreground/60">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {activeTab !== 'archived' && (
          <div className="relative" ref={newMenuRef}>
            <button
              onClick={() => setShowNewButtons(!showNewButtons)}
              className="w-40 h-10 flex items-center justify-center gap-2 bg-[#9B9A30] text-white rounded-lg px-4 py-2 hover:opacity-90 transition-colors shadow-md font-medium"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              <PlusIcon />
              {t('DocumentsPage.new_button.label')}
            </button>

            {showNewButtons && (
              <div className="absolute left-0 top-full w-56 bg-card rounded-lg border border-border shadow-sm flex flex-col z-10">
                <button
                  onClick={() => { onCreateProject?.(); setShowNewButtons(false); }}
                  className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3 border-b border-border"
                  style={{ fontFamily: 'Inter, sans-serif' }}
                >
                  <FolderPlusIcon />
                  <span className="text-foreground font-medium text-xs">{t("DocumentsPage.new_button.project_label")}</span>
                </button>
                <button
                  onClick={() => { onNewDocument?.(); setShowNewButtons(false); }}
                  className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3"
                  style={{ fontFamily: 'Inter, sans-serif' }}
                >
                  <DocumentPlusIcon />
                  <span className="text-foreground font-medium text-xs">{t("DocumentsPage.new_button.document_label")}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <FilterBar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedFileType={selectedFileType}
        setSelectedFileType={setSelectedFileType}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showNewButtons={showNewButtons}
        setShowNewButtons={setShowNewButtons}
        onNewDocument={onNewDocument}
        onNewProject={onCreateProject}
        currentFolderId={folderNavigation.currentFolderId}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {/* Selection Action Bar */}
      {selectedDocIds.size > 0 && (
        <div className="mb-4 p-3 bg-muted rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-foreground">
              {t('DocumentsPage.selection_bar.selected_count', { count: selectedDocIds.size.toString(), plural: selectedDocIds.size !== 1 ? 's' : '' })}
            </span>
            <button onClick={clearSelection} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {t('DocumentsPage.selection_bar.clear_selection')}
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Archive (active docs) */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id) && !isDocumentArchived(doc)) && (
              <button onClick={handleBatchArchive} disabled={isArchivingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-[#9B9A30] text-white rounded-lg hover:opacity-90 disabled:opacity-50">
                {isArchivingBatch ? <><SpinnerIcon />{t('DocumentsPage.selection_bar.archiving')}</> : <><ArchiveIconSmall />{t('DocumentsPage.selection_bar.archive_selected')}</>}
              </button>
            )}
            {/* Unarchive (archived docs) */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id) && isDocumentArchived(doc)) && (
              <button onClick={handleBatchUnarchive} disabled={isUnarchivingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:opacity-90 disabled:opacity-50">
                {isUnarchivingBatch ? <><SpinnerIcon />{t('DocumentsPage.selection_bar.unarchiving')}</> : <><UnarchiveIconSmall />{t('DocumentsPage.selection_bar.unarchive_selected')}</>}
              </button>
            )}
            {/* Move All (works for both active and archvied */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id)) && (
              <button onClick={handleBatchMove} disabled={isMovingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:opacity-90 disabled:opacity-50">
                <MoveIconSmall />
                {t('DocumentsPage.selection_bar.move_selected')}
              </button>
            )}
            {/* Delete All (any selected documents) */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder') && (
              <button onClick={handleBatchDelete} disabled={isDeletingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:opacity-90 disabled:opacity-50">
                {isDeletingBatch ? <><SpinnerIcon />{t('DocumentsPage.selection_bar.deleting')}</> : <><TrashIconSmall />{t('DocumentsPage.selection_bar.delete_selected')}</>}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading archived */}
      {activeTab === 'archived' && isLoadingArchived && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <span className="ml-3 text-muted-foreground">{t('DocumentsPage.loading_archived_documents')}</span>
        </div>
      )}

      {/* Empty archived */}
      {activeTab === 'archived' && !isLoadingArchived && itemsToDisplay.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <ArchiveIconLarge />
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>{t('DocumentsPage.table.empty_archived.title')}</p>
          <p className="text-sm text-muted-foreground mt-1">{t('DocumentsPage.table.empty_archived.message')}</p>
        </div>
      )}

      {/* Empty shared */}
      {activeTab === 'shared' && itemsToDisplay.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Users size={32} className="text-muted-foreground" />
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>{t('DocumentsPage.table.empty_shared.title')}</p>
          <p className="text-sm text-muted-foreground mt-1">{t('DocumentsPage.table.empty_shared.message')}</p>
        </div>
      )}

      {/* Empty folder */}
      {isEmptyFolder && currentFolder && (
        <EmptyFolderState folderName={currentFolder.fileName} onSelectTemplate={handleSelectTemplate} />
      )}

      {/* Document list / tiles */}
      {!isEmptyFolder && !isLoadingArchived && itemsToDisplay.length > 0 && (
        <>
          {viewMode === 'list' && (
            <DocumentListHeader
              showCheckbox={true}
              allSelected={
                currentDocuments.filter(doc => doc.type !== 'folder').length === 0
                  ? false
                  : selectedDocIds.size === 0
                    ? false
                    : selectedDocIds.size === currentDocuments.filter(doc => doc.type !== 'folder').length
                      ? true
                      : 'indeterminate'
              }
              onSelectAll={selectAllDocuments}
            />
          )}

          {viewMode === 'list' && (
            <div className="w-full bg-card rounded-lg shadow-sm mb-6">
              {currentDocuments.map((doc) => (
                <DocumentListItem
                  key={doc.id}
                  document={doc}
                  onDownload={onDownload}
                  onPreview={onPreview}
                  onFolderClick={onFolderClick!}
                  onDeleteFolder={handleDeleteFolder}
                  onDeleteDocument={handleDeleteDocument}
                  onArchiveSuccess={handleArchiveSuccess}
                  onUnarchiveSuccess={handleUnarchiveSuccess}
                  onMove={handleMoveDocument}
                  isArchived={isDocumentArchived(doc)}
                  isSelected={selectedDocIds.has(doc.id)}
                  onSelectionChange={(documentId) => {
                    setSelectedDocIds(prev => {
                      const s = new Set(prev);
                      if (s.has(documentId)) s.delete(documentId); else s.add(documentId);
                      return s;
                    });
                  }}
                  showCheckbox={true}
                />
              ))}
            </div>
          )}
          {viewMode === 'tile' && (
            <div className="w-full mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {currentDocuments.map((doc) => (
                  <DocumentTileItem
                    key={doc.id}
                    document={doc}
                    onDownload={onDownload}
                    onPreview={onPreview}
                    onFolderClick={onFolderClick!}
                    onDeleteFolder={handleDeleteFolder}
                    onDeleteDocument={handleDeleteDocument}
                    onArchiveSuccess={handleArchiveSuccess}
                    onUnarchiveSuccess={handleUnarchiveSuccess}
                    isArchived={isDocumentArchived(doc)}
                  />
                ))}
              </div>
            </div>
          )}
          {itemsToDisplay.length > documentsPerPage && (
            <div className="flex items-center justify-between px-4 py-3 bg-card border-t border-border">
              <div className="text-sm text-muted-foreground">
                {t("DocumentsPage.document_list.showing")} {startIndex + 1}-{Math.min(startIndex + documentsPerPage, itemsToDisplay.length)} {t("DocumentsPage.document_list.of")} {itemsToDisplay.length} {t("DocumentsPage.document_list.documents")}
              </div>
              <div className="flex items-center space-x-2">
                <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} className={`px-3 py-1 rounded border transition-colors ${currentPage === 1 ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-card text-foreground hover:bg-muted border-border'}`}>
                  {t("DocumentsPage.document_list.previous")}
                </button>
                <div className="flex space-x-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button key={page} onClick={() => setCurrentPage(page)} className={`w-8 h-8 rounded text-sm transition-colors ${currentPage === page ? 'bg-[#9B9A30] text-white' : 'bg-card text-foreground hover:bg-muted border border-border'}`}>
                      {page}
                    </button>
                  ))}
                </div>
                <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages} className={`px-3 py-1 rounded border transition-colors ${currentPage === totalPages ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-card text-foreground hover:bg-muted border-border'}`}>
                  {t("DocumentsPage.document_list.next")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty root state */}
      {!isInFolder && activeTab !== 'archived' && activeTab !== 'shared' && itemsToDisplay.length === 0 && !isLoadingArchived && (
        <EmptyDocumentState documentsCount={documents.length} isInFolder={isInFolder} folderName={currentFolder?.fileName} />
      )}

      {activeTab !== 'archived' && itemsToDisplay.length > 0 && (
        <div className="mt-4 text-xs text-muted-foreground text-center">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Ctrl</kbd>{' + '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">A</kbd>{' '}
          {t('DocumentsPage.keyboard_shortcuts.select_all')}{' • '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Esc</kbd>{' '}
          {t('DocumentsPage.keyboard_shortcuts.clear_selection')}
        </div>
      )}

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
        documentNames={itemsToDisplay
          .filter(doc => selectedDocIds.has(doc.id) && doc.type !== 'folder')
          .map(doc => doc.fileName)}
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

// Icons
const PlusIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);
const FolderPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
  </svg>
);
const DocumentPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);
const ArchiveIconLarge: React.FC = () => (
  <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
);
const ArchiveIconSmall: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
);
const SpinnerIcon: React.FC = () => (
  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);
const UnarchiveIconSmall: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4v4" />
  </svg>
);
const TrashIconSmall: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);
const MoveIconSmall: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
  </svg>
);

export default DocumentList;