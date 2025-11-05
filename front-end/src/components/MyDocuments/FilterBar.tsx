import React from 'react';
import type { FilterBarProps } from '../../types/document';

interface FilterBarPropsWithActions extends FilterBarProps {
  showNewButtons?: boolean;
  setShowNewButtons?: (show: boolean) => void;
  onNewDocument?: () => void;
  onNewProject?: () => void;
  currentFolderId?: string | null;
}

const FilterBar: React.FC<FilterBarPropsWithActions> = ({
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab,
  setActiveTab,
  showNewButtons,
  setShowNewButtons, // eslint-disable-next-line no-unused-vars
  onNewDocument,
  onNewProject
}) => {
  const handleNewDocument = () => {
    onNewDocument?.();
    setShowNewButtons?.(false);
  };

  const handleNewProject = () => {
    onNewProject?.();
    setShowNewButtons?.(false);
  };

  return (
    <div className="w-full py-0.25 px-3 gap-3.25 flex flex-col sm:flex-row items-start sm:items-center justify-start mb-8">
      {/* Filter Tabs Container */}
      <div className="w-full sm:w-64 h-9 border-b border-[#1D1B2029] mb-2 sm:mb-0 sm:mr-6">
        <div className="flex items-center h-full">
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${activeTab === 'all'
                ? 'text-[#303030] bg-white'
                : 'text-[#303030] hover:bg-white'
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('all')}
          >
            All
          </button>
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${activeTab === 'active'
                ? 'text-[#303030] bg-white'
                : 'text-[#303030] hover:bg-white'
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('active')}
          >
            Active
          </button>
          <button
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${activeTab === 'archived'
                ? 'text-[#303030] bg-white'
                : 'text-[#303030] hover:bg-white'
              }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('archived')}
          >
            Archived
          </button>
        </div>
      </div>

      {/* Search Input - Made wider */}
      <div className="w-full sm:flex-1 max-w-lg sm:mr-6">
        <input
          type="text"
          placeholder="Search through your projects"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full h-9 rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 text-base opacity-90 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          style={{ fontFamily: 'Inter, sans-serif' }}
        />
      </div>

      {/* File Types Dropdown */}
      <select
        value={selectedFileType}
        onChange={(e) => setSelectedFileType(e.target.value)}
        className="w-full sm:w-40 h-9 rounded-lg border border-[#1D1B2029] bg-white py-1.25 px-4 font-normal text-base text-black focus:outline-none focus:ring-2 focus:ring-blue-500 mr-6"
        style={{ fontFamily: 'Inter, sans-serif' }}
      >
        <option value="">All types</option>
        <option value="quote">Quote</option>
        <option value="contract">Contract</option>
        <option value="proposal">Proposal</option>
        <option value="agreement">Agreement</option>
        <option value="report">Report</option>
        <option value="invoice">Invoice</option>
        <option value="nda">NDA</option>
      </select>

      {/* Create New Project and Document Buttons Container */}
      {showNewButtons && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm flex flex-col w-[192px]">
          {/* Create New Project Button */}
          <button
            onClick={handleNewProject}
            className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center gap-3 border-b border-gray-200"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            <FolderPlusIcon />
            <span className="text-black font-medium text-xs">
              Create New Project
            </span>
          </button>

          {/* Create New Document Button */}
          <button
            onClick={handleNewDocument}
            className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center gap-3"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            <DocumentPlusIcon />
            <span className="text-black font-medium text-xs">
              Create New Document
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

// Icons
const FolderPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
  </svg>
);

const DocumentPlusIcon: React.FC = () => (
  <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

export default FilterBar;