import React, { useState, useEffect } from 'react';
import FilterBar from './FilterBar';
import DocumentListHeader, { type ViewMode } from './DocumentListHeader';
import DocumentListItem from './DocumentListItem';
import DocumentTileItem from './DocumentTileItem';
import EmptyDocumentState from './EmptyDocumentState';
import EmptyFolderState from '../ProjectCreation/EmptyFolderState';
import DeleteDocumentModal from './DeleteDocumentModal';
import type { DocumentListProps, GeneratedDocument } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';

const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  selectedProject,
  activeTab,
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
  const {t} = useLanguageContext();
  const [currentPage, setCurrentPage] = useState(1);
  const [showNewButtons, setShowNewButtons] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const documentsPerPage = 10;
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<GeneratedDocument | null>(null);

  // filtering logic
  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch = doc.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFileType = selectedFileType === '' || doc.fileType === selectedFileType;
    const matchesTab = activeTab === 'all';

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

    const shouldShow = matchesSearch && matchesFileType && matchesProject && matchesTab && matchesFolder;
    if (shouldShow) {
      console.log('SHOWING DOCUMENT:', doc.fileName, {
        projectId: doc.projectId,
        parentId: doc.parentId,
        selectedProject,
        currentFolder: folderNavigation.currentFolderId,
        matchesProject
      });
    } else {
      console.log('FILTERED OUT DOCUMENT:', doc.fileName, {
        projectId: doc.projectId,
        parentId: doc.parentId,
        selectedProject,
        currentFolder: folderNavigation.currentFolderId,
        matchesProject,
        matchesFolder
      });
    }
    return shouldShow;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(startIndex, startIndex + documentsPerPage);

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
  const isEmptyFolder = isInFolder && filteredDocuments.length === 0;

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
          {folderNavigation.breadcrumbs.length > 1 && (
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

        <button
          onClick={() => setShowNewButtons(!showNewButtons)}
          className="w-40 h-10 flex items-center justify-center gap-2 bg-[#9B9A30] text-white rounded-lg px-4 py-2 hover:opacity-90 transition-colors shadow-md font-medium"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          <PlusIcon />
          {t('DocumentsPage.new_button.label')}
        </button>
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

      {/* Empty folder state */}
      {isEmptyFolder && currentFolder && (
        <EmptyFolderState
          folderName={currentFolder.fileName}
          onSelectTemplate={handleSelectTemplate}
        />
      )}

      {/* Non-empty state */}
      {!isEmptyFolder && (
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
          {!isEmptyFolder && filteredDocuments.length > documentsPerPage && (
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

// Plus icon
const PlusIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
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