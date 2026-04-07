import React from 'react';
import { Search, X } from 'lucide-react';
import type { FilterBarProps } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import { cn } from '../../lib/utils';
import type { ViewMode } from './DocumentListHeader';

interface FilterBarPropsWithViewMode extends FilterBarProps {
  showNewButtons?: boolean;
  // eslint-disable-next-line no-unused-vars
  setShowNewButtons?: (show: boolean) => void;
  onNewDocument?: () => void;
  onNewProject?: () => void;
  currentFolderId?: string | null;
  viewMode?: ViewMode;
  // eslint-disable-next-line no-unused-vars
  onViewModeChange?: (mode: ViewMode) => void;
}

const TABS = [
  { key: 'all',      label: 'DocumentsPage.tabs.all' },
  { key: 'active',   label: 'DocumentsPage.tabs.active' },
  { key: 'archived', label: 'DocumentsPage.tabs.archived' },
  { key: 'shared',   label: 'DocumentsPage.tabs.shared' },
] as const;

const FilterBar: React.FC<FilterBarPropsWithViewMode> = ({
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab,
  setActiveTab,
  viewMode,
  onViewModeChange,
}) => {
  const { t } = useLanguageContext();

  return (
    <div className="w-full flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6 font-sans">

      {/* Tab pills */}
      <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 shrink-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as typeof activeTab)}
            className={cn(
              'px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]',
              activeTab === key
                ? 'bg-card text-[color:var(--tab-highlight)] shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="flex flex-1 items-center gap-2 bg-muted/40 border border-border rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-[color:var(--tab-highlight)]/30 focus-within:border-[color:var(--tab-highlight)]/50 transition-all duration-200 min-w-0">
        <Search
          size={15}
          className={cn(
            'flex-shrink-0 transition-colors duration-150',
            searchTerm ? 'text-[color:var(--tab-highlight)]' : 'text-muted-foreground'
          )}
        />
        <input
          type="text"
          placeholder={t('DocumentsPage.search_placeholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground/60"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            aria-label="Clear search"
            className="text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] rounded"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* File type filter */}
      <select
        value={selectedFileType}
        onChange={(e) => setSelectedFileType(e.target.value)}
        className="h-9 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[color:var(--tab-highlight)]/40 focus:border-[color:var(--tab-highlight)]/50 transition-all duration-200 shrink-0"
      >
        <option value="">{t('DocumentsPage.filters.all')}</option>
        <option value="docx">{t('DocumentsPage.filters.documents')}</option>
        <option value="folder">{t('DocumentsPage.filters.folders')}</option>
      </select>

      {/* View toggle */}
      {viewMode && onViewModeChange && (
        <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 shrink-0">
          <button
            onClick={() => onViewModeChange('list')}
            title="List view"
            className={cn(
              'p-1.5 rounded-md transition-all duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]',
              viewMode === 'list'
                ? 'bg-card text-[color:var(--tab-highlight)] shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ListIcon />
          </button>
          <button
            onClick={() => onViewModeChange('tile')}
            title="Tile view"
            className={cn(
              'p-1.5 rounded-md transition-all duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]',
              viewMode === 'tile'
                ? 'bg-card text-[color:var(--tab-highlight)] shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <GridIcon />
          </button>
        </div>
      )}
    </div>
  );
};

const ListIcon: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

const GridIcon: React.FC = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
);

export default FilterBar;