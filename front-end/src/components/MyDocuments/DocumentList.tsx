import React, { useState } from 'react';
import NewDocumentButton from './NewDocumentButton';
import FilterBar from './FilterBar';
import DocumentListHeader from './DocumentListHeader';
import DocumentListItem from './DocumentListItem';
import EmptyDocumentState from './EmptyDocumentState';
import type { DocumentListProps } from '../../types/document';

const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  searchTerm,
  setSearchTerm,
  selectedFileType,
  setSelectedFileType,
  activeTab,
  setActiveTab,
  onNewDocument,
  onDownload
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const documentsPerPage = 5;

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFileType = selectedFileType === '' || doc.fileType === selectedFileType;
    const matchesTab = activeTab === 'all' || 
                      (activeTab === 'active' && true) ||
                      (activeTab === 'archived' && false);
    
    return matchesSearch && matchesFileType && matchesTab;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(startIndex, startIndex + documentsPerPage);

  // Reset to first page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFileType, activeTab]);

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handlePageClick = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      {/* Header Container */}
      <div className="w-full h-[54px] border-b border-[#00000014] px-5 py-4 gap-2.5 flex items-center justify-between mb-8">
        <h1 className="text-xl font-bold" style={{ fontFamily: 'Inter, sans-serif' }}>
          My Documents
        </h1>
        <NewDocumentButton onClick={onNewDocument} />
      </div>

      {/* Filter Bar */}
      <FilterBar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedFileType={selectedFileType}
        setSelectedFileType={setSelectedFileType}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* File Header Container */}
      <DocumentListHeader />

      {/* Files Container */}
      <div className="w-full bg-white rounded-lg shadow-sm mb-6">
        {filteredDocuments.length === 0 ? (
          <EmptyDocumentState documentsCount={documents.length} />
        ) : (
          currentDocuments.map((doc) => (
            <DocumentListItem 
              key={doc.id} 
              document={doc} 
              onDownload={onDownload}
            />
          ))
        )}
      </div>

      {/* Pagination Controls - Only show if there are more than 5 documents */}
      {filteredDocuments.length > documentsPerPage && (
        <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200">
          {/* Page Info */}
          <div className="text-sm text-gray-700">
            Showing {startIndex + 1}-{Math.min(startIndex + documentsPerPage, filteredDocuments.length)} of {filteredDocuments.length} documents
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center space-x-2">
            {/* Previous Button */}
            <button
              onClick={handlePrevPage}
              disabled={currentPage === 1}
              className={`px-3 py-1 rounded border ${
                currentPage === 1 
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                  : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-300'
              }`}
            >
              Previous
            </button>

            {/* Page Numbers */}
            <div className="flex space-x-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => handlePageClick(page)}
                  className={`w-8 h-8 rounded text-sm ${
                    currentPage === page
                      ? 'bg-[#9B9A30] text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>

            {/* Next Button */}
            <button
              onClick={handleNextPage}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 rounded border ${
                currentPage === totalPages
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-300'
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Simple Mobile-friendly Pagination Alternative */}
      {filteredDocuments.length > documentsPerPage && (
        <div className="flex items-center justify-between px-4 py-3 bg-gray-50 rounded-lg sm:hidden">
          <button
            onClick={handlePrevPage}
            disabled={currentPage === 1}
            className={`px-4 py-2 rounded-lg ${
              currentPage === 1
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
            }`}
          >
            ← Prev
          </button>
          
          <span className="text-sm text-gray-600">
            Page {currentPage} of {totalPages}
          </span>
          
          <button
            onClick={handleNextPage}
            disabled={currentPage === totalPages}
            className={`px-4 py-2 rounded-lg ${
              currentPage === totalPages
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
            }`}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
};

export default DocumentList;