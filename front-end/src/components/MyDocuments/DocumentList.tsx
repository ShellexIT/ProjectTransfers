import React, { useState, useEffect, useCallback } from 'react';
import FilterBar from './FilterBar';
import DocumentListHeader, { type ViewMode } from './DocumentListHeader';
import DocumentListItem from './DocumentListItem';
import DocumentTileItem from './DocumentTileItem';
import EmptyDocumentState from './EmptyDocumentState';
import EmptyFolderState from '../ProjectCreation/EmptyFolderState';
import DeleteDocumentModal from './DeleteDocumentModal';
import type { DocumentListProps, GeneratedDocument } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import { 
  getArchivedDocuments, 
  downloadArchivedDocument, 
  archiveMultipleDocuments,
  type ArchivedDocument 
} from '../../api/archiveApi';

const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  selectedProject,
  activeTab: activeTabProp,
  setActiveTab,
  onNewDocument,
  onDownload,
  onCreateProject,
  onFolderClick,
  folderNavigation,
  onBreadcrumbClick,
  onDeleteFolder,
  onDeleteDocument
}) => {
  const activeTab = activeTabProp as 'all' | 'active' | 'archived';
  
  const { t } = useLanguageContext();
  const [currentPage, setCurrentPage] = useState(1);
  const [showNewButtons, setShowNewButtons] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [archivedDocuments, setArchivedDocuments] = useState<GeneratedDocument[]>([]);
  const [archivedDocIds, setArchivedDocIds] = useState<Set<number>>(new Set());
  const [isLoadingArchived, setIsLoadingArchived] = useState(false);
  const [hasLoadedArchived, setHasLoadedArchived] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [isArchivingBatch, setIsArchivingBatch] = useState(false);
  const documentsPerPage = 10;
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<GeneratedDocument | null>(null);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const fetchArchivedDocuments = useCallback(async (force = false) => {
    if (hasLoadedArchived && !force) {
      return;
    }
    
    setIsLoadingArchived(true);
    try {
      const archived = await getArchivedDocuments();
      
      // Store archived document IDs for checking in other tabs
      const archivedIds = new Set(archived.map((doc: ArchivedDocument) => doc.id));
      setArchivedDocIds(archivedIds);
      
      const transformedArchived: GeneratedDocument[] = archived.map((doc: ArchivedDocument) => ({
        id: doc.id.toString(),
        fileName: doc.documentName,
        fileType: 'docx',
        documentType: 'document',
        projectId: 'default',
        projectName: 'General',
        createdAt: new Date(doc.createdAt),
        type: 'document',
        parentId: undefined,
        backendId: doc.id,
        sizeFormatted: formatBytes(doc.fileSize),
        archived: true,
        archivedAt: doc.archivedAt,
        isCompressed: doc.isCompressed
      }));
      setArchivedDocuments(transformedArchived);
      setHasLoadedArchived(true);
    } catch (error) {
      console.error('Failed to fetch archived documents:', error);
    } finally {
      setIsLoadingArchived(false);
    }
  }, [hasLoadedArchived]);

  // Fetch archived documents on component mount to know archived status
  useEffect(() => {
    fetchArchivedDocuments();
  }, []);

  // Refetch when tab changes to archived (if needed)
  useEffect(() => {
    if (activeTab === 'archived' && !hasLoadedArchived) {
      fetchArchivedDocuments();
    }
  }, [activeTab, hasLoadedArchived, fetchArchivedDocuments]);

  // Clear selection when changing tabs
  useEffect(() => {
    setSelectedDocIds(new Set());
  }, [activeTab]);

  // Helper to check if a document is archived
  const isDocumentArchived = useCallback((doc: GeneratedDocument): boolean => {
    const backendId = (doc as any).backendId;
    if (backendId && archivedDocIds.has(backendId)) {
      return true;
    }
    return (doc as any).archived === true;
  }, [archivedDocIds]);

  // Determine which documents to show based on active tab
  const getDisplayDocuments = (): GeneratedDocument[] => {
    if (activeTab === 'archived') {
      return archivedDocuments;
    }
    
    if (activeTab === 'active') {
      // Filter out any documents that are in the archived list
      return documents.filter(doc => {
        const backendId = (doc as any).backendId;
        if (backendId && archivedDocIds.has(backendId)) {
          return false; // Exclude archived documents
        }
        return true;
      });
    }
    
    // 'all' tab - merge both active documents and archived documents
    const allDocsMap = new Map<string, GeneratedDocument>();
    
    // Add active documents first
    documents.forEach(doc => {
      const key = (doc as any).backendId?.toString() || doc.id;
      const backendId = (doc as any).backendId;
      // Check if this document is archived
      const isArchived = backendId && archivedDocIds.has(backendId);
      allDocsMap.set(key, { ...doc, archived: isArchived } as any);
    });
    
    // Add archived documents that aren't already in the map
    archivedDocuments.forEach(doc => {
      const key = (doc as any).backendId?.toString() || doc.id;
      if (!allDocsMap.has(key)) {
        allDocsMap.set(key, { ...doc, archived: true } as any);
      }
    });
    
    // Convert back to array and sort by createdAt (newest first)
    return Array.from(allDocsMap.values()).sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  // Filtering logic
  const filteredDocuments = getDisplayDocuments().filter((doc) => {
    const matchesSearch = doc.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFileType = selectedFileType === '' || doc.fileType === selectedFileType;
    
    // For archived tab, only filter by search and file type
    if (activeTab === 'archived') {
      return matchesSearch && matchesFileType;
    }

    const matchesFolder = folderNavigation.currentFolderId === null
      ? !doc.parentId
      : doc.parentId === folderNavigation.currentFolderId;

    let matchesProject = true;

    if (folderNavigation.currentFolderId === null) {
      matchesProject =
        selectedProject === '' ||
        selectedProject === 'default' ||
        doc.projectId === selectedProject ||
        !doc.parentId;
    } else {
      const currentFolder = documents.find(folder => folder.id === folderNavigation.currentFolderId);
      if (currentFolder) {
        matchesProject = doc.projectId === currentFolder.projectId;
      } else {
        matchesProject = false;
      }
    }

    return matchesSearch && matchesFileType && matchesProject && matchesFolder;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(startIndex, startIndex + documentsPerPage);

  // Count selectable documents (non-folders, non-archived)
  const selectableCount = currentDocuments.filter(doc => 
    doc.type !== 'folder' && !isDocumentArchived(doc)
  ).length;
  
  const selectedValidCount = Array.from(selectedDocIds).filter(id => {
    const doc = currentDocuments.find(d => d.id === id);
    return doc && doc.type !== 'folder' && !isDocumentArchived(doc);
  }).length;
  
  const allSelected = selectableCount > 0 && selectedValidCount === selectableCount;
  const someSelected = selectedValidCount > 0 && selectedValidCount < selectableCount;

  // Selection handlers
  const toggleDocumentSelection = (docId: string) => {
    const doc = currentDocuments.find(d => d.id === docId);
    // Don't allow selecting archived documents
    if (doc && isDocumentArchived(doc)) {
      return;
    }
    
    setSelectedDocIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(docId)) {
        newSet.delete(docId);
      } else {
        newSet.add(docId);
      }
      return newSet;
    });
  };

  const selectAllDocuments = useCallback(() => {
    const selectableDocs = currentDocuments.filter(doc => 
      doc.type !== 'folder' && !isDocumentArchived(doc)
    );
    
    if (selectedDocIds.size === selectableDocs.length && selectableDocs.length > 0) {
      setSelectedDocIds(new Set());
    } else {
      setSelectedDocIds(new Set(selectableDocs.map(doc => doc.id)));
    }
  }, [currentDocuments, selectedDocIds.size, isDocumentArchived]);

  const clearSelection = () => {
    setSelectedDocIds(new Set());
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        const target = e.target as HTMLElement;
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          selectAllDocuments();
        }
      }
      if (e.key === 'Escape') {
        setSelectedDocIds(new Set());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectAllDocuments]);

  // Handle archive success
  const handleArchiveSuccess = (documentId: string) => {
    // Find the document to get its backendId
    const doc = currentDocuments.find(d => d.id === documentId);
    const backendId = doc ? (doc as any).backendId : parseInt(documentId);
    
    // Immediately add to archivedDocIds
    if (backendId) {
      setArchivedDocIds(prev => {
        const newSet = new Set(prev);
        newSet.add(backendId);
        return newSet;
      });
    }
    
    setSelectedDocIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(documentId);
      return newSet;
    });
    
    // Force refresh to update archived list
    setHasLoadedArchived(false);
    fetchArchivedDocuments(true);
    window.dispatchEvent(new CustomEvent('document-archived', { detail: { documentId, backendId } }));
  };

  // Handle unarchive success
  const handleUnarchiveSuccess = (documentId: string) => {
    setArchivedDocuments(prev => prev.filter(doc => doc.id !== documentId));
    // Update archivedDocIds
    setArchivedDocIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(parseInt(documentId));
      return newSet;
    });
    setSelectedDocIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(documentId);
      return newSet;
    });
    window.dispatchEvent(new CustomEvent('document-unarchived', { detail: { documentId } }));
  };

  // Handle download for archived documents
  const handleArchivedDownload = async (doc: GeneratedDocument) => {
    const backendId = (doc as any).backendId;
    if (backendId) {
      try {
        await downloadArchivedDocument(backendId);
      } catch (error) {
        console.error('Failed to download archived document:', error);
        alert('Failed to download document. Please try again.');
      }
    }
  };

  // Batch archive selected documents
  const handleBatchArchive = async () => {
    if (selectedDocIds.size === 0) return;

    const selectedDocs = currentDocuments.filter(doc => 
      selectedDocIds.has(doc.id) && !isDocumentArchived(doc)
    );

    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => id !== undefined);

    if (backendIds.length === 0) {
      alert('No valid documents selected for archiving.');
      return;
    }

    setIsArchivingBatch(true);
    try {
      const result = await archiveMultipleDocuments(backendIds);
      
      if (result.success > 0) {
        // Immediately update archivedDocIds with the newly archived document IDs
        setArchivedDocIds(prev => {
          const newSet = new Set(prev);
          backendIds.forEach(id => newSet.add(id));
          return newSet;
        });
        
        setSelectedDocIds(new Set());
        // Force refresh archived list
        setHasLoadedArchived(false);
        
        // Dispatch event to refresh parent's document list
        window.dispatchEvent(new CustomEvent('documents-archived', { 
          detail: { count: result.success, documentIds: backendIds } 
        }));
        
        // Fetch updated archived documents
        await fetchArchivedDocuments(true);
        
        alert(`Successfully archived ${result.success} document(s).${result.failed > 0 ? ` ${result.failed} failed.` : ''}`);
      } else {
        alert('Failed to archive documents. Please try again.');
      }
    } catch (error) {
      console.error('Batch archive failed:', error);
      alert('Failed to archive documents. Please try again.');
    } finally {
      setIsArchivingBatch(false);
    }
  };

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFileType, activeTab, folderNavigation.currentFolderId]);

  const handleSelectTemplate = () => {
    onNewDocument();
  };

  const isInFolder = folderNavigation.currentFolderId !== null;
  const currentFolder = isInFolder
    ? documents.find((doc) => doc.id === folderNavigation.currentFolderId)
    : null;
  const isEmptyFolder = isInFolder && filteredDocuments.length === 0 && activeTab !== 'archived';

  // Handle document deletion
  // eslint-disable-next-line no-unused-vars
  const handleDeleteDocument = (document: GeneratedDocument) => {
    setDocumentToDelete(document);
    setIsDeleteModalOpen(true);
  };

  // Confirm document deletion
  const handleConfirmDelete = async () => {
    if (documentToDelete) {
      try {
        console.log('Confirming deletion for document:', documentToDelete.fileName);
        
        // Call the parent's delete handler
        if (onDeleteDocument) {
          await onDeleteDocument(documentToDelete);
        } else {
          console.error('onDeleteDocument is not defined');
          throw new Error('Delete handler not available');
        }
        
        console.log('Document deleted successfully from parent handler');
      } catch (error) {
        console.error('Failed to delete document in handleConfirmDelete:', error);
        // Show error but don't close modal if deletion failed
        const errorMessage = error instanceof Error ? error.message : 'Failed to delete document';
        alert(`Delete failed: ${errorMessage}`);
        // Don't close modal on error, let user try again
        return;
      } finally {
        // Only close modal if deletion was successful
        setIsDeleteModalOpen(false);
        setDocumentToDelete(null);
      }
    }
  };

  return (
    <div className="bg-card rounded-lg shadow-sm p-6">
      {/* Header */}
      <div className="w-full h-[54px] border-b border-border px-5 py-4 flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
            {t('DocumentsPage.location')}
          </h1>

          {/* Breadcrumbs */}
          {folderNavigation.breadcrumbs.length > 1 && activeTab !== 'archived' && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {folderNavigation.breadcrumbs.map((breadcrumb, index) => (
                <React.Fragment key={breadcrumb.id}>
                  <button
                    onClick={() => onBreadcrumbClick(index)}
                    className={`hover:text-foreground transition-colors ${index === folderNavigation.breadcrumbs.length - 1
                      ? 'font-semibold text-foreground'
                      : ''
                      }`}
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
          <button
            onClick={() => setShowNewButtons(!showNewButtons)}
            className="w-40 h-10 flex items-center justify-center gap-2 bg-[#9B9A30] text-white rounded-lg px-4 py-2 hover:opacity-90 transition-colors shadow-md font-medium"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            <PlusIcon />
            {t('DocumentsPage.new_button.label')}
          </button>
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
      />

      {/* Selection Action Bar */}
      {selectedDocIds.size > 0 && activeTab !== 'archived' && (
        <div className="mb-4 p-3 bg-muted rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-foreground">
              {selectedDocIds.size} document{selectedDocIds.size !== 1 ? 's' : ''} selected
            </span>
            <button
              onClick={clearSelection}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear selection
            </button>
          </div>
          <button
            onClick={handleBatchArchive}
            disabled={isArchivingBatch}
            className="flex items-center gap-2 px-4 py-2 bg-[#9B9A30] text-white rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
          >
            {isArchivingBatch ? (
              <>
                <SpinnerIcon />
                Archiving...
              </>
            ) : (
              <>
                <ArchiveIconSmall />
                Archive Selected
              </>
            )}
          </button>
        </div>
      )}

      {/* Loading state for archived */}
      {activeTab === 'archived' && isLoadingArchived && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-3 text-muted-foreground">Loading archived documents...</span>
        </div>
      )}

      {/* Empty archived state */}
      {activeTab === 'archived' && !isLoadingArchived && filteredDocuments.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <ArchiveIconLarge />
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
            No archived documents yet.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Archive documents to save space and keep your workspace organized.
          </p>
        </div>
      )}

      {/* Empty folder state */}
      {isEmptyFolder && currentFolder && (
        <EmptyFolderState
          folderName={currentFolder.fileName}
          onSelectTemplate={handleSelectTemplate}
        />
      )}

      {/* Non-empty state */}
      {!isEmptyFolder && !(activeTab === 'archived' && isLoadingArchived) && filteredDocuments.length > 0 && (
        <>
          {/* Show header only in list view */}
          {viewMode === 'list' && (
            <DocumentListHeader 
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          )}

          {/* View Toggle for Tile View (positioned at top right) */}
          {viewMode === 'tile' && (
            <div className="flex justify-end mb-4">
              <div className="flex items-center gap-1 bg-muted rounded-md p-1">
                <button
                  onClick={() => setViewMode('list')}
                  className="p-1.5 rounded text-muted-foreground hover:text-foreground transition-colors"
                  title="List View"
                >
                  <ListIcon />
                </button>
                <button
                  onClick={() => setViewMode('tile')}
                  className="p-1.5 rounded bg-card text-foreground shadow-sm transition-colors"
                  title="Tile View"
                >
                  <GridIcon />
                </button>
              </div>
            </div>
          )}

          {/* List View */}
          {viewMode === 'list' && (
            <div className="w-full bg-card rounded-lg shadow-sm mb-6">
              {filteredDocuments.length === 0 && !isInFolder ? (
                <EmptyDocumentState
                  documentsCount={documents.length}
                  isInFolder={isInFolder}
                  folderName={currentFolder?.fileName}
                />
              ) : (
                currentDocuments.map((doc) => (
                  <DocumentListItem
                    key={doc.id}
                    document={doc}
                    onDownload={onDownload}
                    onFolderClick={onFolderClick!}
                    onDeleteFolder={onDeleteFolder}
                  />
                ))
              )}
            </div>
          )}

          {/* Tile View */}
          {viewMode === 'tile' && (
            <div className="w-full mb-6">
              {filteredDocuments.length === 0 && !isInFolder ? (
                <EmptyDocumentState
                  documentsCount={documents.length}
                  isInFolder={isInFolder}
                  folderName={currentFolder?.fileName}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {currentDocuments.map((doc) => (
                    <DocumentTileItem
                      key={doc.id}
                      document={doc}
                      onDownload={onDownload}
                      onFolderClick={onFolderClick!}
                      onDeleteFolder={onDeleteFolder}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Pagination */}
          {filteredDocuments.length > documentsPerPage && (
            <div className="flex items-center justify-between px-4 py-3 bg-card border-t border-border">
              <div className="text-sm text-muted-foreground">
                {t("DocumentsPage.document_list.showing")} {startIndex + 1}-
                {Math.min(startIndex + documentsPerPage, filteredDocuments.length)} {t("DocumentsPage.document_list.of")}{' '}
                {filteredDocuments.length} {t("DocumentsPage.document_list.documents")}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-1 rounded border transition-colors ${currentPage === 1
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'bg-card text-foreground hover:bg-muted border-border'
                    }`}
                >
                  {t("DocumentsPage.document_list.previous")}
                </button>

                <div className="flex space-x-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 rounded text-sm transition-colors ${currentPage === page
                        ? 'bg-[#9B9A30] text-white'
                        : 'bg-card text-foreground hover:bg-muted border border-border'
                        }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className={`px-3 py-1 rounded border transition-colors ${currentPage === totalPages
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'bg-card text-foreground hover:bg-muted border-border'
                    }`}
                >
                  {t("DocumentsPage.document_list.next")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty state for main documents */}
      {!isInFolder && activeTab !== 'archived' && filteredDocuments.length === 0 && !isLoadingArchived && (
        <EmptyDocumentState
          documentsCount={documents.length}
          isInFolder={isInFolder}
          folderName={currentFolder?.fileName}
        />
      )}

      {/* Keyboard shortcut hint */}
      {activeTab !== 'archived' && filteredDocuments.length > 0 && (
        <div className="mt-4 text-xs text-muted-foreground text-center">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Ctrl</kbd>
          {' + '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">A</kbd>
          {' to select all • '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Esc</kbd>
          {' to clear selection'}
        </div>
      )}

      {/* Delete Modal */}
      <DeleteDocumentModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDocumentToDelete(null);
        }}
        onDeleteDocument={handleConfirmDelete}
        documentName={documentToDelete?.fileName || ''}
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
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

// List View Icon
const ListIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M4 6h16M4 12h16M4 18h16"
    />
  </svg>
);

// Grid/Tile View Icon
const GridIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
    />
  </svg>
);

export default DocumentList;