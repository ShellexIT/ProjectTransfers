import React from 'react';
import { useLanguageContext } from '../../context/LanguageContext';

export type ViewMode = 'list' | 'tile';

export interface DocumentListHeaderProps {
  showCheckbox?: boolean;
  allSelected?: boolean | 'indeterminate';
  onSelectAll?: () => void;
}

const DocumentListHeader: React.FC<DocumentListHeaderProps> = ({
  showCheckbox = false,
  allSelected = false,
  onSelectAll
}) => {
  const { t } = useLanguageContext();
  
  return (
    <div className="w-full h-10 bg-table-header sm:px-7 flex items-center border border-border rounded-t-lg">
      
      {/* File Name */}
      <div className="flex-[2] px-6 min-w-0 ">
        <span 
          className="font-semibold text-base text-foreground block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.name')}
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.type')}
        </span>
      </div>

      {/* File Size */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.size')}
        </span>
      </div>

      <div className="w-24 text-center">
        <span
          className="font-semibold text-base text-foreground block truncate"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.preview')}
        </span>
      </div>

      {/* Download */}
      <div className="w-24 text-center">
        <span
          className="font-semibold text-base text-foreground block truncate"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.download')}
        </span>
      </div>

      {/* Actions */}
      <div className="w-24 text-center">
        <span 
          className="font-semibold text-base text-foreground block truncate" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.actions')}
        </span>
      </div>
    </div>
  );
};

export default DocumentListHeader;