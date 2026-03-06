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
import type { DocumentListProps, GeneratedDocument } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import {
  getArchivedDocuments,
  archiveMultipleDocuments,
  unarchiveMultipleDocuments,
  deleteMultipleDocuments,
  type ArchivedDocument
} from '../../api/archiveApi';
import { moveDocument } from '../../api/documentApi';
import { useLoaderData } from 'react-router-dom';
import type { User } from '../../context/authContext';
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
  projectById,
  projects = []
}) => {
  const activeTab = activeTabProp as 'all' | 'active' | 'archived' | 'shared';
  const userData = useLoaderData() as User;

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
  const [isUnarchivingBatch, setIsUnarchivingBatch] = useState(false);
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const documentsPerPage = 10;
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<GeneratedDocument | null>(null);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [documentToMove, setDocumentToMove] = useState<GeneratedDocument | null>(null);

  const newMenuRef = useRef<HTMLDivElement>(null);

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

      // root-level documents belong to the default/General project
      const rootDocument = documents.find(doc =>
        doc.type === 'document' && !doc.parentId && doc.projectId
      );
      const defaultProjectId = rootDocument?.projectId || '93';

      const transformedArchived: GeneratedDocument[] = archived.map((doc: ArchivedDocument) => {
        // Get project name from projectById
        const projectId = doc.projectId?.toString() || defaultProjectId;
        const projectInfo = projectById.get(projectId);
        const projectName = projectInfo?.name || 'General';

        // Only set parentId if it's NOT the default project
        const parentId = projectId !== defaultProjectId ? `folder-${projectId}` : null;

        console.log('Transforming archived doc:', {
          id: doc.id,
          fileName: doc.documentName,
          projectId,
          projectName,
          parentId,
          defaultProjectId,
          isDefault: projectId === defaultProjectId
        });

        return {
          id: doc.id.toString(),
          fileName: doc.documentName,
          fileType: 'docx',
          documentType: 'document',
          projectId: projectId,
          projectName: projectName,
          createdAt: new Date(doc.createdAt),
          fileSize: doc.fileSize,
          type: 'document',
          parentId: parentId as string | undefined,
          backendId: doc.id,
          sizeFormatted: formatBytes(doc.fileSize),
          archived: true,
          archivedAt: doc.archivedAt,
          isCompressed: doc.isCompressed,
          permission: doc.userId === userData.id ? 'owner' : 'viewer',
        };
      });
      setArchivedDocuments(transformedArchived);
      setHasLoadedArchived(true);
    } catch (error) {
      console.error(t('DocumentsPage.errors.archive_fetch_failed'), error);
    } finally {
      setIsLoadingArchived(false);
    }
  }, [hasLoadedArchived, t, userData.id, projectById, documents]);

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
  const getBaseDocuments = useCallback((): GeneratedDocument[] => {
    console.log('getBaseDocuments called with activeTab:', activeTab);

    if (activeTab === 'archived') {
      console.log('Returning archivedDocuments:', archivedDocuments.length);
      return archivedDocuments;
    }

    if (activeTab === 'active') {
      // Filter out any documents that are in the archived list
      const active = documents.filter(doc => {
        const backendId = (doc as any).backendId;
        if (backendId && archivedDocIds.has(backendId)) {
          return false; // Exclude archived documents
        }
        return true;
      });
      console.log('Returning active documents:', active.length);
      return active;
    }

    if (activeTab === 'shared') {
      // show archived and active documents with permission === 'viewer'
      // ONLY show documents, no folders
      const allDocuments: GeneratedDocument[] = [...documents, ...archivedDocuments];
      const shared = allDocuments.filter(doc =>
        (doc as any).permission === 'viewer' && doc.type === 'document'
      );
      console.log('Returning shared documents:', shared.length);
      return shared;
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

    const all = Array.from(allDocsMap.values()).sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    console.log('Returning all documents:', all.length);
    return all;
  }, [activeTab, documents, archivedDocuments, archivedDocIds]);

  // First, get the base documents for the current tab
  const baseDocuments = getBaseDocuments();

  // Then apply folder filtering
  const getDocumentsInCurrentFolder = useCallback((docs: GeneratedDocument[]): GeneratedDocument[] => {
    console.log('getDocumentsInCurrentFolder called with folder:', folderNavigation.currentFolderId);
    console.log('Total docs passed:', docs.length);

    // If we're not in a folder, return documents without a parent (root level)
    if (!folderNavigation.currentFolderId) {
      console.log('At root level, filtering docs without parentId');
      const rootDocs = docs.filter(doc => {
        // Check for null, undefined, or empty string
        const hasNoParent = !doc.parentId || doc.parentId === null || doc.parentId === undefined || doc.parentId === '';

        console.log('Checking doc in root filter:', {
          fileName: doc.fileName,
          type: doc.type,
          parentId: doc.parentId,
          hasNoParent
        });

        // For archived tab, only include documents
        if (activeTab === 'archived') {
          return doc.type === 'document' && hasNoParent;
        }
        // For other tabs, include documents without parentId
        return doc.type === 'document' && hasNoParent;
      });
      console.log('Root docs found:', rootDocs.length);
      return rootDocs;
    }

    // If we're in a project folder (starts with 'folder-')
    if (folderNavigation.currentFolderId.startsWith('folder-')) {
      const projectIdFromFolder = folderNavigation.currentFolderId.replace('folder-', '');
      console.log('In folder for project:', projectIdFromFolder);

      return docs.filter(doc => {
        // For documents, only show those that belong to this project
        if (doc.type === 'document') {
          return doc.projectId === projectIdFromFolder ||
            doc.parentId === folderNavigation.currentFolderId;
        }
        return false;
      });
    }

    return [];
  }, [folderNavigation.currentFolderId, activeTab]);
  // Get documents filtered by current folder
  const documentsInFolder = getDocumentsInCurrentFolder(baseDocuments);

  // Apply search and file type filters
  const filteredDocuments = documentsInFolder.filter((doc) => {
    const matchesSearch = doc.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFileType = selectedFileType === '' || doc.fileType === selectedFileType;
    return matchesSearch && matchesFileType;
  });

  const rootLevelItems = useMemo(() => {
    if (folderNavigation.currentFolderId) {
      return []; // When in a folder, don't show root level items
    }

    console.log('Calculating rootLevelItems for tab:', activeTab);
    console.log('Base documents:', baseDocuments);

    if (activeTab === 'archived') {
      // On archived tab at root level, ONLY show archived documents without parentId
      // Do NOT include folders (projects)
      const archivedRootDocs = baseDocuments.filter(doc => {
        const hasNoParent = !doc.parentId || doc.parentId === null || doc.parentId === undefined || doc.parentId === '';
        const isDocument = doc.type === 'document';
        console.log('Checking archived doc for root display:', {
          fileName: doc.fileName,
          type: doc.type,
          parentId: doc.parentId,
          projectId: doc.projectId,
          hasNoParent,
          isDocument,
          willShow: isDocument && hasNoParent
        });
        return isDocument && hasNoParent;
      });
      console.log('Archived root documents after filter:', archivedRootDocs);

      // Apply search and file type filters
      return archivedRootDocs.filter(item => {
        const matchesSearch = item.fileName.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFileType = selectedFileType === '' || item.fileType === selectedFileType;
        return matchesSearch && matchesFileType;
      });
    }

    if (activeTab === 'shared') {
      // On shared tab at root level, ONLY show shared documents
      const sharedDocs = baseDocuments.filter(doc => doc.type === 'document');
      console.log('Shared documents after filter:', sharedDocs);

      // Apply search and file type filters
      return sharedDocs.filter(item => {
        const matchesSearch = item.fileName.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFileType = selectedFileType === '' || item.fileType === selectedFileType;
        return matchesSearch && matchesFileType;
      });
    }

    // For other tabs at root level, show folders AND root documents
    // Get documents without parent (root level documents)
    const rootDocuments = baseDocuments.filter(doc => {
      const hasNoParent = !doc.parentId || doc.parentId === null || doc.parentId === undefined || doc.parentId === '';
      return doc.type === 'document' && hasNoParent;
    });

    // Get folders from props (these are the project folders)
    const folders = documents.filter(doc => doc.type === 'folder');

    // Apply search and file type filters to root level items
    const allRootItems = [...folders, ...rootDocuments];

    return allRootItems.filter(item => {
      const matchesSearch = item.fileName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFileType = selectedFileType === '' || item.fileType === selectedFileType;
      return matchesSearch && matchesFileType;
    });
  }, [folderNavigation.currentFolderId, baseDocuments, documents, searchTerm, selectedFileType, activeTab]);

  // Use the appropriate items based on whether we're in a folder or not
  const itemsToDisplay = folderNavigation.currentFolderId ? filteredDocuments : rootLevelItems;

  // Calculate pagination based on itemsToDisplay
  const totalPages = Math.ceil(itemsToDisplay.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = itemsToDisplay.slice(startIndex, startIndex + documentsPerPage);

  const selectAllDocuments = useCallback(() => {
    const selectableDocs = currentDocuments.filter(doc =>
      doc.type !== 'folder'
    );

    if (selectedDocIds.size === selectableDocs.length && selectableDocs.length > 0) {
      setSelectedDocIds(new Set());
    } else {
      setSelectedDocIds(new Set(selectableDocs.map(doc => doc.id)));
    }
  }, [currentDocuments, selectedDocIds.size]);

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

  useEffect(() => {
    if (!showNewButtons) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && newMenuRef.current?.contains(target)) {
        return;
      }
      setShowNewButtons(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showNewButtons]);

  // Handle individual document archive success
  const handleArchiveSuccess = (documentId: string) => {
    // Find the document to get its backendId
    const doc = currentDocuments.find(d => d.id === documentId);
    const backendId = doc ? (doc as any).backendId : parseInt(documentId);
    const projectId = doc?.projectId;

    // Immediately add to archivedDocIds
    if (backendId) {
      setArchivedDocIds(prev => {
        const newSet = new Set(prev);
        newSet.add(backendId);
        return newSet;
      });
    }

    // Force refresh archived list
    setHasLoadedArchived(false);
    fetchArchivedDocuments(true);

    // Dispatch event to refresh parent's document list
    window.dispatchEvent(new CustomEvent('document-archived', { detail: { documentId, backendId, projectId } }));
  };

  // Handle individual document unarchive success
  const handleUnarchiveSuccess = (documentId: string) => {
    setArchivedDocuments(prev => prev.filter(doc => doc.id !== documentId));
    // Update archivedDocIds
    const backendId = parseInt(documentId);
    if (backendId) {
      setArchivedDocIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(backendId);
        return newSet;
      });
    }

    // Dispatch event to refresh parent's document list
    window.dispatchEvent(new CustomEvent('document-unarchived', { detail: { documentId } }));
  };

  // Handle move document
  const handleMoveDocument = (document: GeneratedDocument) => {
    setDocumentToMove(document);
    setShowMoveModal(true);
  };

  // Handle confirm move
  const handleConfirmMove = async (documentId: string, newProjectId: string | null) => {
    const document = documentToMove;

    if (!document) {
      console.error('No document to move');
      throw new Error('No document selected for moving');
    }

    try {
      const backendId = (document as any).backendId;
      if (!backendId) {
        throw new Error('Cannot move document without backend ID');
      }

      console.log(`Moving document ${backendId} (${document.fileName}) to project:`, newProjectId);

      const result = await moveDocument(
        backendId,
        newProjectId === null ? null : parseInt(newProjectId)
      );

      console.log('Move successful:', result);

      // Clear selection if this document was selected
      setSelectedDocIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(documentId);
        return newSet;
      });

      // Dispatch event so parent can refresh its document list
      window.dispatchEvent(new CustomEvent('document-moved', {
        detail: { documentId, newProjectId }
      }));

      alert(t('DocumentsPage.move_modal.success'));

    } catch (error) {
      console.error('Move failed:', error);
      alert(error instanceof Error ? error.message : t('DocumentsPage.errors.move_failed'));
      throw error;
    }
  };

  // Batch archive selected documents
  const handleBatchArchive = async () => {
    if (selectedDocIds.size === 0) return;

    // Use itemsToDisplay instead of currentDocuments to get ALL selected docs, not just current page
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

        if (result.failed > 0) {
          alert(t('DocumentsPage.archive_modal.batch_success_with_failures', {
            success: result.success.toString(),
            failed: result.failed.toString()
          }));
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

  // Batch unarchive selected documents
  const handleBatchUnarchive = async () => {
    if (selectedDocIds.size === 0) return;

    // Use itemsToDisplay instead of currentDocuments to get ALL selected docs, not just current page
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
        // Remove from archivedDocIds
        setArchivedDocIds(prev => {
          const newSet = new Set(prev);
          backendIds.forEach(id => newSet.delete(id));
          return newSet;
        });

        // Remove from archived documents list
        setArchivedDocuments(prev =>
          prev.filter(doc => !backendIds.includes((doc as any).backendId))
        );

        setSelectedDocIds(new Set());

        // Force refresh archived list
        setHasLoadedArchived(false);

        // Dispatch event to refresh parent's document list
        window.dispatchEvent(new CustomEvent('documents-unarchived', {
          detail: { count: result.success, documentIds: backendIds }
        }));

        // Fetch updated archived documents
        await fetchArchivedDocuments(true);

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

  // Batch delete selected archived documents
  const handleBatchDelete = async () => {
    if (selectedDocIds.size === 0) return;

    // Use itemsToDisplay instead of currentDocuments to get ALL selected docs, not just current page
    const selectedDocs = itemsToDisplay.filter(doc =>
      selectedDocIds.has(doc.id) && isDocumentArchived(doc)
    );

    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    if (backendIds.length === 0) {
      alert(t('DocumentsPage.errors.no_valid_documents_for_delete'));
      return;
    }

    // Open confirmation modal
    setShowBulkDeleteModal(true);
  };

  // Confirm batch delete from modal
  const handleConfirmBatchDelete = async () => {
    // Use itemsToDisplay instead of currentDocuments to get ALL selected docs, not just current page
    const selectedDocs = itemsToDisplay.filter(doc =>
      selectedDocIds.has(doc.id) && isDocumentArchived(doc)
    );

    console.log('Selected docs for deletion:', selectedDocs);
    console.log('Selected doc IDs:', selectedDocs.map(d => ({ id: d.id, backendId: (d as any).backendId })));

    const backendIds = selectedDocs
      .map(doc => (doc as any).backendId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    console.log('Backend IDs to delete:', backendIds);

    if (backendIds.length === 0) {
      alert(t('DocumentsPage.errors.no_valid_documents_for_delete'));
      return;
    }

    setIsDeletingBatch(true);
    try {
      const result = await deleteMultipleDocuments(backendIds);

      if (result.success > 0) {
        // Remove from archivedDocIds
        setArchivedDocIds(prev => {
          const newSet = new Set(prev);
          backendIds.forEach(id => newSet.delete(id));
          return newSet;
        });

        // Remove from archived documents list
        setArchivedDocuments(prev =>
          prev.filter(doc => !backendIds.includes((doc as any).backendId))
        );

        setSelectedDocIds(new Set());

        // Force refresh archived list
        setHasLoadedArchived(false);

        // Dispatch event to refresh parent's document list
        window.dispatchEvent(new CustomEvent('documents-deleted', {
          detail: { count: result.success, documentIds: backendIds }
        }));

        // Fetch updated archived documents
        await fetchArchivedDocuments(true);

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
  const isEmptyFolder = isInFolder && itemsToDisplay.length === 0 && activeTab !== 'archived' && activeTab !== 'shared';

  // Handle document deletion - opens the delete modal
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
          throw new Error(t('DocumentsPage.errors.delete_handler_not_available'));
        }

        console.log('Document deleted successfully from parent handler');
      } catch (error) {
        console.error('Failed to delete document in handleConfirmDelete:', error);
        // Show error but don't close modal if deletion failed
        const errorMessage = error instanceof Error ? error.message : t('DocumentsPage.errors.delete_failed');
        alert(`${t('DocumentsPage.errors.delete_failed_prefix')}: ${errorMessage}`);
        // Don't close modal on error, let user try again
        return;
      } finally {
        // Only close modal if deletion was successful
        setIsDeleteModalOpen(false);
        setDocumentToDelete(null);
      }
    }
  };

  // Handle folder deletion 
  const handleDeleteFolder = (folder: GeneratedDocument) => {
    if (onDeleteFolder) {
      onDeleteFolder(folder);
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
                  onClick={() => {
                    onCreateProject?.();
                    setShowNewButtons(false);
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3 border-b border-border"
                  style={{ fontFamily: 'Inter, sans-serif' }}
                >
                  <FolderPlusIcon />
                  <span className="text-foreground font-medium text-xs">
                    {t("DocumentsPage.new_button.project_label")}
                  </span>
                </button>

                <button
                  onClick={() => {
                    onNewDocument?.();
                    setShowNewButtons(false);
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3"
                  style={{ fontFamily: 'Inter, sans-serif' }}
                >
                  <DocumentPlusIcon />
                  <span className="text-foreground font-medium text-xs">
                    {t("DocumentsPage.new_button.document_label")}
                  </span>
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
              {t('DocumentsPage.selection_bar.selected_count', {
                count: selectedDocIds.size.toString(),
                plural: selectedDocIds.size !== 1 ? 's' : ''
              })}
            </span>
            <button
              onClick={clearSelection}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('DocumentsPage.selection_bar.clear_selection')}
            </button>
          </div>
          <div className="flex items-center gap-2">
            {/* Show Archive button if any non-archived documents are selected */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id) && !isDocumentArchived(doc)) && (
              <button
                onClick={handleBatchArchive}
                disabled={isArchivingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-[#9B9A30] text-white rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
              >
                {isArchivingBatch ? (
                  <>
                    <SpinnerIcon />
                    {t('DocumentsPage.selection_bar.archiving')}
                  </>
                ) : (
                  <>
                    <ArchiveIconSmall />
                    {t('DocumentsPage.selection_bar.archive_selected')}
                  </>
                )}
              </button>
            )}

            {/* Show Unarchive button if any archived documents are selected */}
            {currentDocuments.some(doc => selectedDocIds.has(doc.id) && isDocumentArchived(doc)) && (
              <button
                onClick={handleBatchUnarchive}
                disabled={isUnarchivingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
              >
                {isUnarchivingBatch ? (
                  <>
                    <SpinnerIcon />
                    {t('DocumentsPage.selection_bar.unarchiving')}
                  </>
                ) : (
                  <>
                    <UnarchiveIconSmall />
                    {t('DocumentsPage.selection_bar.unarchive_selected')}
                  </>
                )}
              </button>
            )}

            {/* Show Delete button only on archived tab when archived documents are selected */}
            {activeTab === 'archived' && currentDocuments.some(doc => selectedDocIds.has(doc.id) && isDocumentArchived(doc)) && (
              <button
                onClick={handleBatchDelete}
                disabled={isDeletingBatch}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
              >
                {isDeletingBatch ? (
                  <>
                    <SpinnerIcon />
                    {t('DocumentsPage.selection_bar.deleting')}
                  </>
                ) : (
                  <>
                    <TrashIconSmall />
                    {t('DocumentsPage.selection_bar.delete_selected')}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading state for archived */}
      {activeTab === 'archived' && isLoadingArchived && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-3 text-muted-foreground">
            {t('DocumentsPage.loading_archived_documents')}
          </span>
        </div>
      )}

      {/* Empty archived state */}
      {activeTab === 'archived' && !isLoadingArchived && itemsToDisplay.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <ArchiveIconLarge />
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
            {t('DocumentsPage.table.empty_archived.title')}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {t('DocumentsPage.table.empty_archived.message')}
          </p>
        </div>
      )}

      {/* empty shared with me state  */}
      {activeTab === 'shared' && itemsToDisplay.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Users size={32} className="text-muted-foreground" />
          </div>
          <p className="text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
            {t('DocumentsPage.table.empty_shared.title')}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {t('DocumentsPage.table.empty_shared.message')}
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
      {!isEmptyFolder && !(isLoadingArchived) && itemsToDisplay.length > 0 && (
        <>
          {/* Show header only in list view */}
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

          {/* List View */}
          {viewMode === 'list' && (
            <div className="w-full bg-card rounded-lg shadow-sm mb-6">
              {itemsToDisplay.length === 0 && !isInFolder ? (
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
                        const newSet = new Set(prev);
                        if (newSet.has(documentId)) {
                          newSet.delete(documentId);
                        } else {
                          newSet.add(documentId);
                        }
                        return newSet;
                      });
                    }}
                    showCheckbox={true}
                  />
                ))
              )}
            </div>
          )}

          {/* Tile View */}
          {viewMode === 'tile' && (
            <div className="w-full mb-6">
              {itemsToDisplay.length === 0 && !isInFolder ? (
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
              )}
            </div>
          )}

          {/* Pagination */}
          {itemsToDisplay.length > documentsPerPage && (
            <div className="flex items-center justify-between px-4 py-3 bg-card border-t border-border">
              <div className="text-sm text-muted-foreground">
                {t("DocumentsPage.document_list.showing")} {startIndex + 1}-
                {Math.min(startIndex + documentsPerPage, itemsToDisplay.length)} {t("DocumentsPage.document_list.of")}{' '}
                {itemsToDisplay.length} {t("DocumentsPage.document_list.documents")}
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
      {!isInFolder && activeTab !== 'archived' && activeTab !== 'shared' && itemsToDisplay.length === 0 && !isLoadingArchived && (
        <EmptyDocumentState
          documentsCount={documents.length}
          isInFolder={isInFolder}
          folderName={currentFolder?.fileName}
        />
      )}

      {/* Keyboard shortcut hint */}
      {activeTab !== 'archived' && itemsToDisplay.length > 0 && (
        <div className="mt-4 text-xs text-muted-foreground text-center">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Ctrl</kbd>
          {' + '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">A</kbd>
          {' '}{t('DocumentsPage.keyboard_shortcuts.select_all')}{' • '}
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Esc</kbd>
          {' '}{t('DocumentsPage.keyboard_shortcuts.clear_selection')}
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

      {/* Bulk Delete Modal */}
      <BulkDeleteModal
        isOpen={showBulkDeleteModal}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirmDelete={handleConfirmBatchDelete}
        selectedCount={selectedDocIds.size}
        documentNames={itemsToDisplay
          .filter(doc => selectedDocIds.has(doc.id))
          .map(doc => doc.fileName)
        }
      />

      {/* Move Modal */}
      <DocumentMoveModal
        isOpen={showMoveModal}
        onClose={() => {
          setShowMoveModal(false);
          setDocumentToMove(null);
        }}
        onMove={handleConfirmMove}
        document={documentToMove}
        projects={projects}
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
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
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

export default DocumentList;