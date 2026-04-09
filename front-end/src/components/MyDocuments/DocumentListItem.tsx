import React, { useState, useRef, useEffect } from 'react';
import type { GeneratedDocument } from '../../types/document';
import { archiveDocument, unarchiveDocument } from '../../api/archiveApi';
import { useLanguageContext } from '../../context/LanguageContext';
import { useToast } from '../ui/Toaster';
import { SharingDocumentModal } from './SharingDocumentModal';
import { MoreVertical } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../ui/alert-dialog';

/**
 * Local helper to format bytes into a human-readable string.
 * Accepts undefined/null and returns 'N/A' for missing values.
 */
const formatBytes = (bytes?: number): string => {
  if (bytes == null) return 'N/A';
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${parseFloat(value.toFixed(2))} ${sizes[i]}`;
};

type BackendDocument = GeneratedDocument & { backendId?: number; archived?: boolean };

export interface DocumentListItemProps {
  document: GeneratedDocument;
  onDownload: (_doc: GeneratedDocument) => void;
  onPreview: (_doc: GeneratedDocument) => void;
  onFolderClick: (_folder: GeneratedDocument) => void;
  onDeleteFolder?: (_folder: GeneratedDocument) => void;
  onDeleteDocument?: (_doc: GeneratedDocument) => void;
  onArchiveSuccess?: (_documentId: string) => void;
  onUnarchiveSuccess?: (_documentId: string) => void;
  onMove?: (_document: GeneratedDocument) => void;
  isArchived?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (_documentId: string) => void;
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
  showCheckbox = false,
}) => {
  const { t } = useLanguageContext();
  const { addToast } = useToast();

  const [isArchiving, setIsArchiving]               = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [showKebabMenu, setShowKebabMenu]           = useState(false);
  const [showSharingModal, setShowSharingModal]     = useState(false);
  const [kebabAbove, setKebabAbove]                 = useState(false);

  const kebabMenuRef = useRef<HTMLDivElement>(null);
  const kebabBtnRef  = useRef<HTMLButtonElement>(null);
  const backendDoc   = document as BackendDocument;

  useEffect(() => {
    if (!showKebabMenu) return;
    const handle = (e: MouseEvent) => {
      if (kebabMenuRef.current && !kebabMenuRef.current.contains(e.target as Node))
        setShowKebabMenu(false);
    };
    globalThis.document.addEventListener('mousedown', handle);
    return () => globalThis.document.removeEventListener('mousedown', handle);
  }, [showKebabMenu]);

  const handleKebabOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (kebabBtnRef.current) {
      const rect = kebabBtnRef.current.getBoundingClientRect();
      setKebabAbove(rect.bottom + 200 > window.innerHeight);
    }
    setShowKebabMenu(prev => !prev);
  };

  const isFolder        = document.type === 'folder';
  const isOwner         = document.permission === 'owner';
  const showSharedBadge = !isFolder && document.permission === 'viewer';

  const getDisplaySize = (): string => {
    if (document.sizeFormatted) return document.sizeFormatted;
    if (document.blob?.size != null) return formatBytes(document.blob.size);
    if (typeof document.fileSize === 'number') return formatBytes(document.fileSize);
    return 'N/A';
  };

  const formatDate = (date: Date | string | undefined) =>
    date ? new Date(date).toLocaleString() : '';

  const handleRowClick = () => {
    if (isFolder) { onFolderClick(document); return; }
    if (showCheckbox && onSelectionChange && !isArchived) onSelectionChange(document.id);
  };

  const handleConfirmArchive = async () => {
    if (!backendDoc.backendId) { setShowArchiveConfirm(false); return; }
    setIsArchiving(true);
    try {
      await archiveDocument(backendDoc.backendId);
      setShowArchiveConfirm(false);
      onArchiveSuccess?.(document.id);
      addToast(t('DocumentsPage.archive_modal.batch_success', { count: '1' }), 'success');
    } catch {
      addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
    } finally {
      setIsArchiving(false);
    }
  };

  const handleUnarchive = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!backendDoc.backendId) return;
    setIsArchiving(true);
    try {
      await unarchiveDocument(backendDoc.backendId);
      onUnarchiveSuccess?.(document.id);
      addToast(t('DocumentsPage.document_list_item.tooltips.restore_from_archive'), 'success');
    } catch {
      addToast(t('DocumentsPage.sharing_modal.error.archive_failed'), 'error');
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <>
      <div
        onClick={handleRowClick}
        className={cn(
          'w-full min-h-[64px] border-b border-border/40 px-3 flex items-center transition-colors duration-100 border-l-2',
          isSelected
            ? 'bg-[color:var(--tab-highlight)]/5 border-l-[color:var(--tab-highlight)]'
            : 'border-l-transparent',
          isFolder && 'cursor-pointer hover:bg-hovering',
          isArchived && 'bg-muted/10 dark:bg-muted/20',
          !isFolder && showCheckbox && !isArchived && 'cursor-pointer hover:bg-muted/30'
        )}
      >
        {/* Checkbox */}
        <div className="w-10 flex items-center justify-center shrink-0">
          {showCheckbox && !isFolder && (
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => { e.stopPropagation(); onSelectionChange?.(document.id); }}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Select ${document.fileName}`}
              className="w-4 h-4 rounded cursor-pointer accent-[color:var(--tab-highlight)]"
            />
          )}
        </div>

        {/* Name + badges + date */}
        <div className="flex-[2] min-w-0 flex items-center gap-3 pl-3 pr-4">
          {isFolder ? <FolderIcon /> : <FileIcon />}
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn('text-sm font-medium truncate', isArchived ? 'text-muted-foreground' : 'text-foreground')}
                title={document.fileName}
              >
                {document.fileName}
              </span>
              {isArchived && (
                <span className="px-2 py-0.5 text-xs rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 font-medium whitespace-nowrap">
                  {t('DocumentsPage.table.badge_archived')}
                </span>
              )}
              {showSharedBadge && (
                <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 font-medium whitespace-nowrap">
                  {t('DocumentsPage.table.badge_shared')}
                </span>
              )}
            </div>
            {!isFolder && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                {isArchived && document.archivedAt ? (
                  <>
                    <span>{t('DocumentsPage.table.datetime_labels.created')} {formatDate(document.createdAt)}</span>
                    <span>·</span>
                    <span>{t('DocumentsPage.table.datetime_labels.archived')} {formatDate(document.archivedAt)}</span>
                  </>
                ) : showSharedBadge && document.sharedAt ? (
                  <span>{t('DocumentsPage.table.datetime_labels.shared')} {formatDate(document.sharedAt)}</span>
                ) : (
                  <span>{formatDate(document.createdAt)}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Type */}
        <div className="flex-1 min-w-0 text-center">
          <span className="text-sm text-muted-foreground truncate block">
            {isFolder ? t('DocumentsPage.document_list_item.file_type_folder') : (document.fileType || '—')}
          </span>
        </div>

        {/* Size */}
        <div className="flex-1 min-w-0 text-center">
          <span className="text-sm text-muted-foreground truncate block">{getDisplaySize()}</span>
        </div>

        {/* Preview */}
        <div className="w-24 flex justify-center items-center">
          {!isFolder && (
            <button
              onClick={(e) => { e.stopPropagation(); if (!isArchived) onPreview(document); }}
              disabled={isArchived}
              aria-label={`Preview ${document.fileName}`}
              title={isArchived ? t('DocumentsPage.preview_modal.unsupported') : t('DocumentsPage.table.preview')}
              className={cn(
                'p-1.5 rounded-md flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]',
                isArchived
                  ? 'opacity-40 cursor-not-allowed text-muted-foreground'
                  : 'text-muted-foreground hover:text-[color:var(--tab-highlight)] hover:bg-[color:var(--tab-highlight)]/10 cursor-pointer'
              )}
            >
              <PreviewIcon />
            </button>
          )}
        </div>

        {/* Download */}
        <div className="w-24 flex justify-center items-center">
          {!isFolder && (
            <button
              onClick={(e) => { e.stopPropagation(); onDownload(document); }}
              aria-label={`Download ${document.fileName}`}
              title={t('DocumentsPage.document_list_item.tooltips.download_document')}
              className="p-1.5 rounded-md flex items-center justify-center transition-all duration-150 text-muted-foreground hover:text-[color:var(--tab-highlight)] hover:bg-[color:var(--tab-highlight)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] cursor-pointer"
            >
              <DownloadIcon />
            </button>
          )}
        </div>

        {/* Actions */}
        <div className="w-24 flex justify-center items-center">
          {isFolder ? (
            <button
              onClick={(e) => { e.stopPropagation(); onDeleteFolder?.(document); }}
              aria-label={`Delete folder ${document.fileName}`}
              title={t('DocumentsPage.document_list_item.tooltips.delete_folder')}
              className="p-1.5 rounded-md flex items-center justify-center transition-all duration-150 text-muted-foreground hover:text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive cursor-pointer"
            >
              <DeleteIcon />
            </button>
          ) : (
            <div className="relative" ref={kebabMenuRef}>
              <button
                ref={kebabBtnRef}
                onClick={handleKebabOpen}
                aria-label={t('DocumentsPage.table.actions')}
                title="More options"
                data-testid="more-options-button"
                className="p-1.5 rounded-md flex items-center justify-center transition-all duration-150 text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] cursor-pointer"
              >
                <MoreVertical size={15} />
              </button>

              {showKebabMenu && (
                <div className={cn(
                  'absolute right-0 w-48 bg-card border border-border rounded-lg shadow-lg z-50 py-1',
                  kebabAbove ? 'bottom-full mb-1' : 'top-full mt-1'
                )}>
                  {isArchived ? (
                    <KebabItem icon={<RestoreIcon />} label={t('DocumentsPage.document_list_item.tooltips.restore_from_archive')} disabled={isArchiving}
                      onClick={(e) => { setShowKebabMenu(false); handleUnarchive(e); }} />
                  ) : (
                    <KebabItem icon={<ArchiveIcon />} label={t('DocumentsPage.document_list_item.tooltips.archive_document')} disabled={isArchiving}
                      onClick={(e) => { e.stopPropagation(); setShowKebabMenu(false); setShowArchiveConfirm(true); }} />
                  )}
                  {isOwner && !isArchived && (
                    <KebabItem icon={<MoveIcon />} label={t('DocumentsPage.document_list_item.tooltips.move_document')}
                      onClick={(e) => { e.stopPropagation(); setShowKebabMenu(false); onMove?.(document); }} />
                  )}
                  <KebabItem icon={<ShareIcon />}
                    label={isOwner ? t('DocumentsPage.table.share') : t('DocumentsPage.document_list_item.tooltips.disabled_share_document')}
                    disabled={isArchived || !isOwner}
                    data-testid="kebab-menu-share-button"
                    onClick={(e) => { e.stopPropagation(); setShowKebabMenu(false); if (!isArchived && isOwner) setShowSharingModal(true); }} />
                  <KebabItem icon={<DeleteIcon />} label={t('DocumentsPage.document_list_item.tooltips.delete_document')} danger
                    onClick={(e) => { e.stopPropagation(); setShowKebabMenu(false); onDeleteDocument?.(document); }} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Archive confirm dialog */}
      <AlertDialog open={showArchiveConfirm} onOpenChange={setShowArchiveConfirm}>
        <AlertDialogContent className="bg-card text-card-foreground border border-border shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground text-base font-semibold">
              {t('DocumentsPage.archive_modal.title')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-sm leading-relaxed">
              {t('DocumentsPage.archive_modal.question')}{' '}
              <span className="font-medium text-foreground">&ldquo;{document.fileName}&rdquo;</span>
              {'. '}{t('DocumentsPage.archive_modal.message')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2">
            <AlertDialogCancel onClick={() => setShowArchiveConfirm(false)} disabled={isArchiving} className="h-9 px-4 text-sm">
              {t('DocumentsPage.archive_modal.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmArchive} disabled={isArchiving}
              className="h-9 px-4 text-sm bg-[color:var(--action-primary)] text-[color:var(--action-primary-foreground)] hover:opacity-90">
              {isArchiving ? <><SpinnerIcon />{t('DocumentsPage.document_list_item.archiving_text')}</> : t('DocumentsPage.archive_modal.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SharingDocumentModal document={document} isOpen={showSharingModal} onClose={() => setShowSharingModal(false)} />
    </>
  );
};

const KebabItem: React.FC<{
  icon: React.ReactNode; label: string; disabled?: boolean; danger?: boolean;
  'data-testid'?: string;
  onClick: (_e: React.MouseEvent) => void;
}> = ({ icon, label, disabled, danger, 'data-testid': dataTestId, onClick }) => (
  <button onClick={onClick} disabled={disabled} data-testid={dataTestId}
    className={cn(
      'w-full px-4 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-100 disabled:opacity-50 disabled:cursor-not-allowed',
      danger ? 'text-destructive hover:bg-destructive/10' : 'text-foreground hover:bg-muted'
    )}
  >
    {icon}<span>{label}</span>
  </button>
);

const FolderIcon  = () => <svg className="w-5 h-5 text-[color:var(--action-primary)] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>;
const FileIcon    = () => <svg className="w-5 h-5 text-muted-foreground shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
const PreviewIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /><circle cx="12" cy="12" r="3" /></svg>;
const DownloadIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
const DeleteIcon  = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
const ArchiveIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>;
const RestoreIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>;
const MoveIcon    = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" /></svg>;
const ShareIcon   = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>;
const SpinnerIcon = () => <svg className="w-4 h-4 animate-spin mr-1.5" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>;

export default DocumentListItem;