import React from 'react';
import { useLanguageContext } from '../../context/LanguageContext';

export type ViewMode = 'list' | 'tile';

interface DocumentListHeaderProps {
  viewMode: ViewMode;
  // eslint-disable-next-line no-unused-vars
  onViewModeChange: (mode: ViewMode) => void;
}

const DocumentListHeader: React.FC<DocumentListHeaderProps> = ({ viewMode, onViewModeChange }) => {
  const { t } = useLanguageContext();

  return (
    <div className="w-full h-10 bg-muted/30 px-6 sm:px-7 flex items-center mb-4">
      {/* File Name */}
      <div className="flex-1 min-w-0">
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

      {/* Download/Actions Column with View Toggle */}
      <div className="flex-[0.8] min-w-0 flex items-center justify-center gap-4">
        <span
          className="font-semibold text-base text-foreground"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          {t('DocumentsPage.table.download')}
        </span>

        {/* View Toggle Buttons */}
        <div className="flex items-center gap-1 ml-4 bg-muted rounded-md p-1">
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded transition-colors ${
              viewMode === 'list'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            title="List View"
          >
            <ListIcon />
          </button>
          <button
            onClick={() => onViewModeChange('tile')}
            className={`p-1.5 rounded transition-colors ${
              viewMode === 'tile'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Tile View"
          >
            <GridIcon />
          </button>
        </div>
      </div>

      {/* Delete */}
      <div className="flex-[0.8] min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Delete
        </span>
      </div>
    </div>
  );
};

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
      // To display the tiles 
      // M4 6     → Move to position (4, 6)
      // a2 2...  → Draw an arc (rounded corner)
      // h2       → Draw horizontal line 2 units
      // a2 2...  → Another arc (rounded corner)
      // v2       → Draw vertical line 2 units
      d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
    />
  </svg>
);

export default DocumentListHeader;