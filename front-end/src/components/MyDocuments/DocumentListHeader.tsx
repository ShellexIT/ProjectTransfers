import React from 'react';
import { useLanguageContext } from '../../context/LanguageContext';

export type ViewMode = 'list' | 'tile';

const DocumentListHeader: React.FC = () => {
  const { t } = useLanguageContext();
  
  return (
    <div className="w-full h-10 bg-muted/30 px-6 sm:px-7 flex items-center mb-4">
      
      {/* File Name */}
      <div className="flex-[2] px-6 min-w-0">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.name')}
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.type')}
        </span>
      </div>

      {/* File Size */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.size')}
        </span>
      </div>

      {/* Download */}
      <div className="w-20 text-center">
        <span
          className="font-semibold text-base text-foreground"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.download')}
        </span>
      </div>
      <div className="w-20 text-center">
        <span
          className="font-semibold text-base text-foreground"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Archive
        </span>
      </div>
      {/* Delete */}
      <div className="w-20 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Delete
        </span>
      </div>

      <div className="w-24 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.share')}
        </span>
      </div>
    </div>
  );
};

export default DocumentListHeader;