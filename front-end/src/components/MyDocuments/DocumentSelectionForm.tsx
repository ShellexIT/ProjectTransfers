import React, { useState, useEffect } from 'react';
import { useDocuments } from '../../hooks/useDocuments';
import type { DocumentSelectionFormProps, SourceDocument } from '../../types/document';

const DocumentSelectionForm: React.FC<DocumentSelectionFormProps> = ({
  onNext,
  onCancel,
  formData,
  setFormData
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const documentsPerPage = 5;
  
  const { documents, folders, languages, isLoading, error, fetchByFolder, fetchByLanguage } = useDocuments();

  const filteredDocuments = documents.filter(document => {
    const matchesSearch = document.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (document.description && document.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesLanguage = selectedLanguage === 'all' || document.language === selectedLanguage;
    const matchesFolder = selectedFolder === 'all' || document.folder === selectedFolder;
    
    return matchesSearch && matchesLanguage && matchesFolder;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(startIndex, startIndex + documentsPerPage);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedLanguage, selectedFolder]);

  const handleChange = (field: keyof typeof formData, value: string): void => {
    const newFormData = {
      ...formData,
      [field]: value
    };
    setFormData(newFormData);
  };

  const handleDocumentSelect = (sourceDocument: SourceDocument): void => {
    console.log('🔍 Selected source document details:', {
      id: sourceDocument.id,
      fileName: sourceDocument.fileName, 
      filePath: sourceDocument.filePath,
      size: sourceDocument.size,
      language: sourceDocument.language,
      folder: sourceDocument.folder,
      sizeFormatted: sourceDocument.sizeFormatted
    });
    
    const newFormData = {
      ...formData,
      fileName: sourceDocument.fileName,
      fileType: sourceDocument.fileType,
      documentType: sourceDocument.documentType,
      language: sourceDocument.language
    };
    setFormData(newFormData);
  };

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (formData.fileName && formData.fileType && formData.documentType) {
      const selectedSourceDocument = documents.find(
        d => d.fileName === formData.fileName && d.documentType === formData.documentType
      );
      
      if (selectedSourceDocument) {
        onNext(selectedSourceDocument);
      } else {
        alert('Please select a valid source document from the list');
      }
    } else {
      alert('Please select a source document and fill all required fields');
    }
  };

  const handleLanguageFilter = (language: string) => {
    setSelectedLanguage(language);
    fetchByLanguage(language === 'all' ? undefined : language);
  };

  const handleFolderFilter = (folder: string) => {
    setSelectedFolder(folder);
    fetchByFolder(folder === 'all' ? undefined : folder);
  };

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

  if (isLoading) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
          <span className="ml-4 text-gray-600">Loading source documents...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="text-center text-red-500 py-12">
          <p className="text-lg font-semibold">Error loading source documents</p>
          <p className="mt-2">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-[#9B9A30] text-white rounded hover:opacity-90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Header Section */}
      <div className="w-full h-[54px] border-b border-[#00000014] px-5 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Select Source Document</h1>
        <div className="text-sm text-gray-500">
          Showing {startIndex + 1}-{Math.min(startIndex + documentsPerPage, filteredDocuments.length)} of {filteredDocuments.length} source documents
        </div>
      </div>

      {/* Search and Filter Section */}
      <div className="w-full py-6 px-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          {/* Folder Filter */}
          <div className="w-full sm:w-48">
            <select
              value={selectedFolder}
              onChange={(e) => handleFolderFilter(e.target.value)}
              className="w-full h-10 rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Folders</option>
              {folders.map(folder => (
                <option key={folder} value={folder}>
                  {folder || 'Root'}
                </option>
              ))}
            </select>
          </div>

          {/* Language Filter */}
          <div className="w-full sm:w-48">
            <select
              value={selectedLanguage}
              onChange={(e) => handleLanguageFilter(e.target.value)}
              className="w-full h-10 rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Languages</option>
              {languages.map(language => (
                <option key={language} value={language}>
                  {language.charAt(0).toUpperCase() + language.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search source documents by name or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 rounded-lg border border-gray-300 bg-white px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        <form onSubmit={handleSubmit}>
          {/* Source Documents Grid */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">
              Available Source Documents
            </h2>
            
            {filteredDocuments.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                No source documents found. Try a different search or filter.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                  {currentDocuments.map(sourceDocument => (
                    <div
                      key={sourceDocument.id}
                      className={`border rounded-lg p-4 cursor-pointer transition-all hover:shadow-md ${
                        formData.fileName === sourceDocument.fileName && formData.documentType === sourceDocument.documentType
                          ? 'border-[#9B9A30] bg-[#9B9A30]/5' 
                          : 'border-gray-200'
                      }`}
                      onClick={() => handleDocumentSelect(sourceDocument)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-gray-800">
                          {sourceDocument.fileName}
                        </h3>
                        <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                          .docx
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        {sourceDocument.description}
                      </p>
                      <div className="flex justify-between items-center text-xs text-gray-500 mb-2">
                        <span className="bg-gray-100 px-2 py-1 rounded">
                          {sourceDocument.folder}
                        </span>
                        <span>{sourceDocument.sizeFormatted}</span>
                      </div>
                      <div className="text-xs text-gray-400 mb-1">
                        Language: {sourceDocument.language}
                      </div>
                      <div className="text-xs text-gray-400">
                        Updated: {new Date(sourceDocument.lastModified).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination Controls */}
                {filteredDocuments.length > documentsPerPage && (
                  <div className="flex items-center justify-between px-4 py-3 bg-gray-50 rounded-lg">
                    <button
                      onClick={handlePrevPage}
                      disabled={currentPage === 1}
                      className={`px-4 py-2 rounded-lg ${
                        currentPage === 1
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                      }`}
                    >
                      ← Previous
                    </button>

                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600 mx-4">
                        Page {currentPage} of {totalPages}
                      </span>
                      <div className="flex space-x-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          return (
                            <button
                              key={pageNum}
                              onClick={() => handlePageClick(pageNum)}
                              className={`w-8 h-8 rounded text-sm ${
                                currentPage === pageNum
                                  ? 'bg-[#9B9A30] text-white'
                                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>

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
              </>
            )}
          </div>

          {/* Selected Source Document Info */}
          {formData.fileName && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <h3 className="font-semibold text-green-800 mb-2">Selected Source Document:</h3>
              <p className="text-green-700">
                <strong>Name:</strong> {formData.fileName}<br />
                <strong>Type:</strong> {formData.fileType}<br />
                <strong>Language:</strong> {formData.language}<br />
                <strong>Document Type:</strong> {formData.documentType}
              </p>
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Output File Name *
              </label>
              <input
                type="text"
                value={formData.fileName}
                onChange={(e) => handleChange('fileName', e.target.value)}
                className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                placeholder="Enter output file name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                File Type *
              </label>
              <select
                value={formData.fileType}
                onChange={(e) => handleChange('fileType', e.target.value)}
                className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                required
              >
                <option value="">Select file type</option>
                <option value="quote">Quote</option>
                <option value="contract">Contract</option>
                <option value="proposal">Proposal</option>
                <option value="agreement">Agreement</option>
                <option value="report">Report</option>
                <option value="invoice">Invoice</option>
                <option value="nda">NDA</option>
              </select>
            </div>

            {/* Language Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Language *
              </label>
              <select
                value={formData.language || ''}
                onChange={(e) => handleChange('language', e.target.value)}
                className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                required
              >
                <option value="">Select language</option>
                {languages.map(language => (
                  <option key={language} value={language}>
                    {language.charAt(0).toUpperCase() + language.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!formData.fileName || !formData.fileType || !formData.documentType || !formData.language}
              className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Generate Document
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DocumentSelectionForm;