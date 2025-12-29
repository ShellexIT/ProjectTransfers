import React from 'react';
import type { GeneratedDocument } from '../../types/document';

export interface DocumentListItemProps {
  document: GeneratedDocument;
  // eslint-disable-next-line no-unused-vars
  onDownload: (doc: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onFolderClick: (folder: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onDeleteFolder?: (folder: GeneratedDocument) => void;
}

const DocumentListItem: React.FC<DocumentListItemProps> = ({
  document,
  onDownload,
  onFolderClick,
  onDeleteFolder
}) => {
  const handleDownloadClick = () => {
    onDownload(document);
  };

  const handleFolderClick = () => {
    if (document.type === 'folder') {
      onFolderClick(document);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (document.type === 'folder' && onDeleteFolder) {
      onDeleteFolder(document);
    }
  };

  const isFolder = document.type === 'folder';

  return (
    <div
      className={`w-full min-h-[72px] border-b border-border px-6 sm:px-7 flex items-center ${isFolder ? 'cursor-pointer hover:bg-muted/50' : ''
        }`}
      onClick={isFolder ? handleFolderClick : undefined}
    >
      {/* File/Folder Name with Icons */}
      <div className="flex-1 min-w-0 flex items-center gap-3 pl-4">
        {isFolder ? <FolderIcon /> : <FileIcon />}
        <span
          className="font-normal text-base text-foreground block truncate flex-1"
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={document.fileName}
        >
          {document.fileName}
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span
          className="font-normal text-base text-foreground block truncate"
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={isFolder ? 'Folder' : document.fileType}
        >
          {isFolder ? 'Folder' : (document.fileType || '—')}
        </span>
      </div>

      {/* File Size */}
      <div className="flex-1 min-w-0 text-center">
        <span
          className="font-normal text-base text-foreground block truncate"
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={isFolder ? '' : document.sizeFormatted}
        >
          {isFolder ? '—' : (document.sizeFormatted || 'N/A')}
        </span>
      </div>

      {/* Actions Column */}
      <div className="flex-1 min-w-0 flex justify-center items-center gap-2">
        {isFolder ? (
          <>
            {/* Delete Folder Button */}
            <button
              onClick={handleDeleteClick}
              className="w-8 h-8 flex items-center justify-center hover:bg-destructive/10 rounded transition-colors text-destructive"
              title="Delete folder"
            >
              <DeleteIcon />
            </button>
          </>
        ) : (
          /* Download Button */
          <button
            onClick={handleDownloadClick}
            className="w-8 h-8 flex items-center justify-center hover:bg-muted rounded transition-colors"
            title="Download document"
          >
            <DownloadIcon />
          </button>
        )}
      </div>
    </div>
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

export default DocumentListItem;