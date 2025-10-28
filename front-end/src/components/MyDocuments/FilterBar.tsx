import React from 'react';
import type { FilterBarProps } from '../../types/document';

const FilterBar: React.FC<FilterBarProps> = ({
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab,
  setActiveTab
}) => {
  return (
    <div className="w-full h-10 py-0.25 px-3 gap-3.25 flex flex-col sm:flex-row items-start sm:items-center justify-start mb-8">
      {/* Filter Tabs Container */}
      <div className="w-full sm:w-52 h-9 border-b border-[#1D1B2029] mb-2 sm:mb-0 sm:mr-4">
        <div className="flex items-center h-full">
          <button 
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${
              activeTab === 'all' 
                ? 'text-[#303030] bg-white' 
                : 'text-[#303030] hover:bg-white'
            }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('all')}
          >
            All
          </button>
          <button 
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${
              activeTab === 'active' 
                ? 'text-[#303030] bg-white' 
                : 'text-[#303030] hover:bg-white'
            }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
            onClick={() => setActiveTab('active')}
          >
            Active
          </button>
          <button 
            className={`flex-1 h-9 rounded-tl rounded-tr py-1 px-3 font-normal text-base flex items-center justify-center ${
              activeTab === 'archived' 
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

      {/* Search Input */}
      <div className="w-full sm:flex-1 max-w-md sm:mr-4">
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
        className="w-full sm:w-32 h-9 rounded-lg border border-[#1D1B2029] bg-white py-1.25 px-4 font-normal text-base text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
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
    </div>
  );
};

export default FilterBar;
