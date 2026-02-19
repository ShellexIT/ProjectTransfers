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
    <div className="w-full h-10 bg-muted/30 px-6 sm:px-7 flex items-center mb-4">
      {/* Select All Checkbox */}
      {showCheckbox && (
        <div className="w-8 mr-2 flex items-center justify-center">
          <input
            type="checkbox"
            checked={allSelected === true}
            ref={(input) => {
              if (input) {
                input.indeterminate = allSelected === 'indeterminate';
              }
            }}
            onChange={onSelectAll}
            className="w-4 h-4 rounded border-border cursor-pointer accent-[#9B9A30]"
            title={t('DocumentsPage.table.select_all')}
          />
        </div>
      )}
      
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