import React, { useState, useRef, useEffect } from 'react';
import type { GeneratedDocument } from '../../types/document';
import { archiveDocument, unarchiveDocument } from '../../api/archiveApi';
import { useLanguageContext } from '../../context/LanguageContext';
import { SharingDocumentModal } from './SharingDocumentModal';
import { MoreVertical } from 'lucide-react';

export interface DocumentListItemProps {
  document: GeneratedDocument;
  // eslint-disable-next-line no-unused-vars
  onDownload: (doc: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onPreview: (doc: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onFolderClick: (folder: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onDeleteFolder?: (folder: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onDeleteDocument?: (doc: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onArchiveSuccess?: (documentId: string) => void;
  // eslint-disable-next-line no-unused-vars
  onUnarchiveSuccess?: (documentId: string) => void;
  // eslint-disable-next-line no-unused-vars
  onMove?: (document: GeneratedDocument) => void;
  isArchived?: boolean;
  isSelected?: boolean;
  // eslint-disable-next-line no-unused-vars
  onSelectionChange?: (documentId: string) => void;
  showCheckbox?: boolean;
}

const DocumentListItem: React.FC<DocumentListItemProps> = ({
  document,
  onDownload,
  onPreview,
  onFolderClick,
  onDeleteFolder,
  onDeleteDocument,
  onArchiveSuccess,
  onUnarchiveSuccess,
  onMove,
  isArchived = false,
  isSelected = false,
  onSelectionChange,
  showCheckbox = false
}) => {
  const [isArchiving, setIsArchiving] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [showKebabMenu, setShowKebabMenu] = useState(false);
  const kebabMenuRef = useRef<HTMLDivElement>(null);

  const { t } = useLanguageContext();
  const [showSharingModal, setShowSharingModal] = React.useState(false);

  // Close kebab menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (kebabMenuRef.current && !kebabMenuRef.current.contains(event.target as Node)) {
        setShowKebabMenu(false);
      }
    };

    if (showKebabMenu) {
      globalThis.document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      globalThis.document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showKebabMenu]);


  const handleDownloadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownload(document);
  };

  const handleFolderClick = () => {
    if (document.type === 'folder') {
      onFolderClick(document);
    }
  };

  const handleDeleteFolderClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (document.type === 'folder' && onDeleteFolder) {
      onDeleteFolder(document);
    }
  };

  const handleDeleteDocumentClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (document.type === 'document' && onDeleteDocument) {
      onDeleteDocument(document);
    }
  };

  const handleArchiveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowArchiveConfirm(true);
  };

  const handlePreviewClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isArchived) {
      onPreview(document);
    }
  };

  const handleConfirmArchive = async () => {
    const backendId = (document as any).backendId;
    if (!backendId) {
      console.error('Cannot archive document without backend ID');
      setShowArchiveConfirm(false);
      return;
    }

    setIsArchiving(true);
    try {
      const result = await archiveDocument(backendId,);
      console.log('Archive result:', result);
      setShowArchiveConfirm(false);
      onArchiveSuccess?.(document.id);
    } catch (error) {
      console.error('Failed to archive document:', error);
      alert(t('DocumentsPage.errors.archive_failed'));
    } finally {
      setIsArchiving(false);
    }
  };
  const handleUnarchive = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const backendId = (document as any).backendId;
    if (!backendId) {
      console.error('Cannot unarchive document without backend ID');
      return;
    }

    setIsArchiving(true);
    try {
      await unarchiveDocument(backendId);
      onUnarchiveSuccess?.(document.id);
    } catch (error) {
      console.error('Failed to unarchive document:', error);
      alert(t('DocumentsPage.errors.archive_failed'));
    } finally {
      setIsArchiving(false);
    }
  };

  const handleRowClick = () => {
    if (document.type === 'folder') {
      handleFolderClick();
    } else if (showCheckbox && onSelectionChange && !isArchived) {
      onSelectionChange(document.id);
    }
  };

  const onShare = () => {
    setShowSharingModal(true);
  };



  const isFolder = document.type === 'folder';

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getDisplaySize = (): string => {
    if (document.sizeFormatted) return document.sizeFormatted;
    if (document.blob && typeof document.blob.size === 'number') {
      return formatBytes(document.blob.size);
    }
    if (typeof document.fileSize === 'number') {
      return formatBytes(document.fileSize);
    }
    return 'N/A';
  };
  const isOwner = document.permission === 'owner';
  const showSharedBadge = !isFolder && document.permission === 'viewer';

  const PreviewIcon: React.FC = () => (
    <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

  return (
    <>
      <div
        className={`w-full min-h-[72px] border border-border px-6 sm:px-7 flex items-center transition-colors
          ${isFolder ? 'cursor-pointer hover:bg-muted/50' : ''} 
          ${isArchived ? 'bg-muted/20  dark:bg-muted/60' : ''}
          ${isSelected ? 'bg-[#9B9A30]/10 border-l-2 border-l-(--tab-highlight)' : ''}
          ${!isFolder && showCheckbox && !isArchived ? 'cursor-pointer hover:bg-muted/30' : ''}
        `}
        onClick={handleRowClick}
      >
        {/* Checkbox - only show for non-archived documents */}
        {showCheckbox && !isFolder && (
          <div className="w-8 mr-2">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                e.stopPropagation();
                if (onSelectionChange) {
                  onSelectionChange(document.id);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded border-border cursor-pointer accent-[#9B9A30]"
            />
          </div>
        )}
        {showCheckbox && isFolder && (
          <div className="w-8 mr-2" />
        )}

        {/* File/Folder Name with Icons */}
        <div className="flex-[2] min-w-0 flex items-center gap-3 px-6">
          {isFolder ? <FolderIcon /> : <FileIcon />}


          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`font-normal text-base block truncate ${isArchived ? 'text-muted-foreground' : 'text-foreground'}`}
                style={{ fontFamily: 'Inter, sans-serif' }}
                title={document.fileName}
              >
                {document.fileName}
              </span>
              {/* Archived Badge */}
              {isArchived && (
                <span className="px-2 py-0.5 text-xs rounded-full truncate bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 font-medium whitespace-nowrap">
                  {t('DocumentsPage.table.badge_archived')}
                </span>
              )}
              {/* Shared Badge */}
              {showSharedBadge && (
                <span className="px-2 py-0.5 text-xs rounded-full truncate bg-blue-100 text-blue-700 dark:bg-orange-900/30 dark:text-blue-400 font-medium whitespace-nowrap">
                  {t('DocumentsPage.table.badge_shared')}
                </span>
              )}
            </div>

            {/* Date Display */}
            {!isFolder && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                {(() => {
                  const formatDate = (date: Date | string | undefined) => {
                    if (!date) return '';
                    return new Date(date).toLocaleString();
                  };

                  if (isArchived && document.archivedAt) {
                    return (
                      <>
                        <span>{t('DocumentsPage.table.datetime_labels.created')} {formatDate(document.createdAt)}</span>
                        <span>•</span>
                        <span>{t('DocumentsPage.table.datetime_labels.archived')} {formatDate(document.archivedAt)}</span>
                      </>
                    );
                  }

                  if (showSharedBadge && document.sharedAt) {
                    return (
                      <span>{t('DocumentsPage.table.datetime_labels.shared')} {formatDate(document.sharedAt)}</span>
                    );
                  }

                  return <span>{formatDate(document.createdAt)}</span>;
                })()}
              </div>
            )}
          </div>

        </div>

        {/* File Type */}
        <div className="flex-1 min-w-0 text-center">
          <span
            className={`font-normal text-base block truncate ${isArchived ? 'text-muted-foreground' : 'text-foreground'}`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            title={isFolder ? t('DocumentsPage.document_list_item.file_type_folder') : document.fileType}
          >
            {isFolder ? t('DocumentsPage.document_list_item.file_type_folder') : (document.fileType || '—')}
          </span>
        </div>

        {/* File Size */}
        <div className="flex-1 min-w-0 text-center">
          <span
            className={`font-normal text-base block truncate ${isArchived ? 'text-muted-foreground' : 'text-foreground'}`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            title={(document.sizeFormatted || (document.blob ? `${document.blob.size} bytes` : ''))}
          >
            {getDisplaySize()}
          </span>
        </div>

        {/* Preview Column */}
        <div className="w-24 flex justify-center items-center">
          {!isFolder && (
            <button
              onClick={handlePreviewClick}
              disabled={isArchived}
              className="w-8 h-8 flex items-center justify-center hover:bg-muted rounded transition-colors disabled:opacity-50"
              title={isArchived ? "Preview unavailable for archived document" : "Preview document"}
            >
              <PreviewIcon />
            </button>
          )}
        </div>

        {/* Download Column */}
        <div className="w-24 flex justify-center items-center">
          {!isFolder && (
            <button
              onClick={handleDownloadClick}
              className="w-8 h-8 flex items-center justify-center hover:bg-muted rounded transition-colors"
              title={t('DocumentsPage.document_list_item.tooltips.download_document')}
            >
              <DownloadIcon />
            </button>
          )}
        </div>

        {/* Kebab Menu */}
        <div className="w-24 flex justify-center items-center">
          {isFolder ? (
            <button
              onClick={handleDeleteFolderClick}
              className="w-8 h-8 flex items-center justify-center hover:bg-destructive/10 rounded transition-colors text-destructive"
              title={t('DocumentsPage.document_list_item.tooltips.delete_folder')}
            >
              <DeleteIcon />
            </button>
          ) : (
            <div className="relative" ref={kebabMenuRef}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowKebabMenu(!showKebabMenu);
                }}
                className="w-8 h-8 flex items-center justify-center hover:bg-muted rounded transition-colors"
                title="More options"
              >
                <MoreVertical className="w-5 h-5 text-foreground" />
              </button>

              {/* Dropdown Menu */}
              {showKebabMenu && (
                <div className="absolute right-0 top-10 w-48 bg-card border border-border rounded-lg shadow-lg z-50 py-1">
                  {/* Archive/Restore */}
                  {isArchived ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowKebabMenu(false);
                        handleUnarchive(e);
                      }}
                      disabled={isArchiving}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
                    >
                      {isArchiving ? <SpinnerIcon /> : <RestoreIcon />}
                      <span>{t('DocumentsPage.document_list_item.tooltips.restore_from_archive')}</span>
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowKebabMenu(false);
                        handleArchiveClick(e);
                      }}
                      disabled={isArchiving}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50"
                    >
                      {isArchiving ? <SpinnerIcon /> : <ArchiveIcon />}
                      <span>{t('DocumentsPage.document_list_item.tooltips.archive_document')}</span>
                    </button>
                  )}

                  {/* Move Option */}
                  {isOwner && !isArchived && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowKebabMenu(false);
                        onMove?.(document);
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2"
                    >
                      <MoveIcon />
                      <span>{t('DocumentsPage.document_list_item.tooltips.move_document')}</span>
                    </button>
                  )}

                  {/* Share */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowKebabMenu(false);
                      if (!isArchived && isOwner) onShare();
                    }}
                    disabled={isArchived || !isOwner}
                    data-testid="kebab-menu-share-button"
                    className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    <span>
                      {!isOwner
                        ? t('DocumentsPage.document_list_item.tooltips.disabled_share_document')
                        : t('DocumentsPage.table.share')}
                    </span>
                  </button>

                  {/* Delete */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowKebabMenu(false);
                      handleDeleteDocumentClick(e);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-destructive/10 flex items-center gap-2 text-destructive"
                  >
                    <DeleteIcon />
                    <span>{t('DocumentsPage.document_list_item.tooltips.delete_document')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <SharingDocumentModal
          document={document}
          isOpen={showSharingModal}
          onClose={() => setShowSharingModal(false)}
        />
      </div>

      {/* Archive Confirmation Modal */}
      {showArchiveConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={() => setShowArchiveConfirm(false)}
        >
          <div
            className="bg-card rounded-lg shadow-xl p-6 max-w-md w-full border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-full bg-muted">
                <ArchiveIcon />
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                {t('DocumentsPage.archive_modal.title')}
              </h3>
            </div>

            <p className="text-foreground mb-2">
              {t('DocumentsPage.archive_modal.question')}
            </p>
            <p className="text-muted-foreground text-sm mb-4 truncate" title={document.fileName}>
              "{document.fileName}"
            </p>
            <p className="text-sm text-muted-foreground mb-6">
              {t('DocumentsPage.archive_modal.message')}
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowArchiveConfirm(false)}
                disabled={isArchiving}
                className="px-4 py-2 rounded-lg bg-muted text-foreground hover:bg-muted/80 transition-colors disabled:opacity-50"
              >
                {t('DocumentsPage.archive_modal.cancel')}
              </button>
              <button
                onClick={handleConfirmArchive}
                disabled={isArchiving}
                className="px-4 py-2 rounded-lg bg-[#9B9A30] text-white hover:opacity-90 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isArchiving ? (
                  <>
                    <SpinnerIcon />
                    {t('DocumentsPage.document_list_item.archiving_text')}
                  </>
                ) : (
                  <>
                    <ArchiveIcon />
                    {t('DocumentsPage.archive_modal.confirm')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Icons
const FolderIcon: React.FC = () => (
  <svg className="w-5 h-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
  </svg>
);

const FileIcon: React.FC = () => (
  <svg className="w-5 h-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const DownloadIcon: React.FC = () => (
  <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const DeleteIcon: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const ArchiveIcon: React.FC = () => (
  <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
);

const RestoreIcon: React.FC = () => (
  <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
  </svg>
);

const SpinnerIcon: React.FC = () => (
  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

const MoveIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
  </svg>
);

export default DocumentListItem;
