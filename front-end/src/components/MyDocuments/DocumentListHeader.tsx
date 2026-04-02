import React from 'react';
import { useLanguageContext } from '../../context/LanguageContext';
import { cn } from '../../lib/utils';

export type ViewMode = 'list' | 'tile';

export interface DocumentListHeaderProps {
  showCheckbox?: boolean;
  allSelected?: boolean | 'indeterminate';
  onSelectAll?: () => void;
}


const DocumentListHeader: React.FC<DocumentListHeaderProps> = ({
  showCheckbox = false,
  allSelected = false,
  onSelectAll,
}) => {
  const { t } = useLanguageContext();

  const headCell = 'bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide px-3 py-2.5 font-sans';

  return (
    <div className="w-full flex items-center border-b-2 border-border/60 mb-0 select-none">

      {/* Checkbox */}
      {showCheckbox && (
        <div className={cn(headCell, 'w-10 flex items-center justify-center')}>
          <input
            type="checkbox"
            checked={allSelected === true}
            ref={(el) => { if (el) el.indeterminate = allSelected === 'indeterminate'; }}
            onChange={onSelectAll}
            className="w-4 h-4 rounded cursor-pointer accent-[color:var(--tab-highlight)]"
            title={t('DocumentsPage.table.select_all')}
            aria-label={t('DocumentsPage.table.select_all')}
          />
        </div>
      )}
      {!showCheckbox && <div className={cn(headCell, 'w-10')} />}

      <div className={cn(headCell, 'flex-[2] min-w-0 pl-6')}>
        {t('DocumentsPage.table.name')}
      </div>

      {/* Type */}
      <div className={cn(headCell, 'flex-1 min-w-0 text-center')}>
        {t('DocumentsPage.table.type')}
      </div>

      <div className={cn(headCell, 'flex-1 min-w-0 text-center')}>
        {t('DocumentsPage.table.size')}
      </div>

      <div className={cn(headCell, 'w-24 text-center')}>
        {t('DocumentsPage.table.preview')}
      </div>

      <div className={cn(headCell, 'w-24 text-center')}>
        {t('DocumentsPage.table.download')}
      </div>

      <div className={cn(headCell, 'w-24 text-center')}>
        {t('DocumentsPage.table.actions')}
      </div>
    </div>
  );
};

export default DocumentListHeader;