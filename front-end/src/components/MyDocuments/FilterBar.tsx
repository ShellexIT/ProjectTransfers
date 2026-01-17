import React from 'react';
import type { FilterBarProps } from '../../types/document';
import { useLanguageContext } from '../../context/LanguageContext';
import type { ViewMode } from './DocumentListHeader';
import { PanelBottomInactiveIcon } from 'lucide-react';

interface FilterBarPropsWithActions extends FilterBarProps {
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

const FilterBar: React.FC<FilterBarPropsWithActions> = ({
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab,
  setActiveTab,
  showNewButtons,
  setShowNewButtons,
  onNewDocument,
  onNewProject,
  viewMode,
  onViewModeChange
}) => {
  const { t } = useLanguageContext();
  const handleNewDocument = () => {
    onNewDocument?.();
    setShowNewButtons?.(false);
  };

  const handleNewProject = () => {
    onNewProject?.();
    setShowNewButtons?.(false);
  };

  const isActive = 'border-b-2 border-blue-500 text-foreground bg-card';
  const inactive = 'text-foreground hover:bg-muted';

  return (
    <div className="w-full py-0.25 px-3 gap-3.25 flex flex-col sm:flex-row items-start sm:items-center justify-start mb-8">
      {/* Filter Tabs Container */}
      <div className="w-full sm:w-80 h-9 border-b border-border mb-2 sm:mb-0 sm:mr-6">
        <div className="flex items-center h-full">
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center transition-colors ${activeTab === 'all'
              ? isActive
              : inactive
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('all')}
          >
            {t("DocumentsPage.tabs.all")}
          </button>
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center transition-colors ${activeTab === 'active'
              ? isActive
              : inactive
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('active')}
          >
            {t("DocumentsPage.tabs.active")}
          </button>
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center transition-colors ${activeTab === 'archived'
              ? isActive
              : inactive
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('archived')}
          >
            {t("DocumentsPage.tabs.archived")}
          </button>
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center transition-colors ${activeTab === 'shared'
              ? isActive
              : inactive
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('shared')}
          >
            {t("DocumentsPage.tabs.shared")}
          </button>
          
        </div>
      </div>

      {/* Search Input - Made wider */}
      <div className="w-full sm:flex-1 max-w-lg sm:mr-6">
        <input
          type="text"
          placeholder={t("DocumentsPage.search_placeholder")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full h-9 rounded-lg border border-border bg-card px-4 py-3 text-foreground text-base opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground"
          style={{ fontFamily: 'Inter, sans-serif' }}
        />
      </div>

      {/* File Types Dropdown */}
      <select
        value={selectedFileType}
        onChange={(e) => setSelectedFileType(e.target.value)}
        className="w-full sm:w-42 h-9 rounded-lg border border-border bg-card py-1.25 px-4 font-normal text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring mr-6"
        style={{ fontFamily: 'Inter, sans-serif' }}
      >
        <option value="">{t("DocumentsPage.filters.all")}</option>
        <option value="quote">{t("DocumentsPage.filters.quotes")}</option>
        <option value="contract">{t("DocumentsPage.filters.contracts")} </option>
        <option value="proposal"> {t("DocumentsPage.filters.proposals")} </option>
        <option value="agreement">{t("DocumentsPage.filters.agreements")}</option>
        <option value="report">{t("DocumentsPage.filters.reports")}</option>
        <option value="invoice"> {t("DocumentsPage.filters.invoices")}</option>
        <option value="nda">{t("DocumentsPage.filters.nda")}</option>
      </select>

      {/* View Toggle Buttons */}
      {viewMode && onViewModeChange && (
        <div className="flex items-center gap-1 bg-muted rounded-md p-1">
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded transition-colors ${viewMode === 'list'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
              }`}
            title="List View"
          >
            <ListIcon />
          </button>
          <button
            onClick={() => onViewModeChange('tile')}
            className={`p-1.5 rounded transition-colors ${viewMode === 'tile'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
              }`}
            title="Tile View"
          >
            <GridIcon />
          </button>
        </div>
      )}

      {/* Create New Project and Document Buttons Container */}
      {showNewButtons && (
        <div className="bg-card rounded-lg border border-border shadow-sm flex flex-col ">
          {/* Create New Project Button */}
          <button
            onClick={handleNewProject}
            className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3 border-b border-border"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            <FolderPlusIcon />
            <span className="text-foreground font-medium text-xs">
              {t("DocumentsPage.new_button.project_label")}
            </span>
          </button>

          {/* Create New Document Button */}
          <button
            onClick={handleNewDocument}
            className="w-full px-4 py-3 text-left hover:bg-muted flex items-center gap-3"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            <DocumentPlusIcon />
            <span className="text-foreground font-medium text-xs">
              {t("DocumentsPage.new_button.document_label")}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

// Icons
const FolderPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
  </svg>
);

const DocumentPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

// View Toggle Icons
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

const GridIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
    />
  </svg>
);

export default FilterBar;