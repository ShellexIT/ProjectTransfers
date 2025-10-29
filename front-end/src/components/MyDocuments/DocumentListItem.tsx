import React from 'react';
import type { Document } from '../../types/document';

export interface DocumentListItemProps {
  document: Document;
  // eslint-disable-next-line no-unused-vars
  onDownload: (doc: Document) => void;
}

const DocumentListItem: React.FC<DocumentListItemProps> = ({ document, onDownload }) => {
  const handleDownloadClick = () => {
    onDownload(document);
  };

  return (
    <div className="w-full min-h-[72px] border-b border-[#00000014] px-6 sm:px-7 flex items-center">
      {/* File Name with Icon */}
      <div className="flex-1 min-w-0 flex items-center gap-3">
        <FileIcon />
        <span 
          className="font-normal text-base text-[#303030] block truncate flex-1" 
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={document.fileName} 
        >
          {document.fileName}
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-normal text-base text-[#303030] block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={document.fileType} 
        >
          {document.fileType}
        </span>
      </div>

      {/* File Size - Added this column */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-normal text-base text-[#303030] block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
          title={document.sizeFormatted} 
        >
          {document.sizeFormatted || 'N/A'}
        </span>
      </div>

      {/* Download Icon */}
      <div className="flex-1 min-w-0 flex justify-center">
        <button 
          onClick={handleDownloadClick}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded transition-colors"
          title="Download document"
        >
          <DownloadIcon />
        </button>
      </div>
    </div>
  );
};

const DownloadIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="#1E1E1E" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const FileIcon: React.FC = () => (
  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

export default DocumentListItem;