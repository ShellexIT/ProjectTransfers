import React, { useState, useEffect } from 'react';
import { useTemplates } from '../../hooks/useTemplates';
import type { DocumentSelectionFormProps, SourceDocument, Project, DocumentFormData } from '../../types/document';
import { templateApiService, type PlaceholdersResponse } from '../../services/dataFetchingApi';
import DynamicPlaceholderForm from './DynamicPlaceholderForm';
import { useAuthContext } from '../../context/authContext';

interface DocumentSelectionFormPropsWithProjects extends DocumentSelectionFormProps {
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
  // eslint-disable-next-line no-unused-vars
  getFolderIdForProject?: (projectId: string) => string | undefined;
}

// Interface for tracking individual document states 
interface DocumentProcessingState {
  document: SourceDocument;
  isSelected: boolean;
  placeholders: string[];
  placeholderData: Record<string, string>;
  showForm: boolean;
  isExtracting: boolean;
  formData: DocumentFormData;
  isCompleted: boolean;
}

// Extended onNext prop to handle multiple documents
interface ExtendedDocumentSelectionFormProps extends DocumentSelectionFormProps {
  // eslint-disable-next-line no-unused-vars
  onNextMultiple?: (documents: Array<{
    sourceDocument: SourceDocument;
    formData: DocumentFormData;
    placeholderData: Record<string, string>;
  }>) => void;
}

const DocumentSelectionForm: React.FC<DocumentSelectionFormPropsWithProjects & ExtendedDocumentSelectionFormProps> = ({
  onNext,
  onCancel,
  formData: initialFormData,
  setFormData,
  projects,
  currentFolderId,
  currentFolderName,
  getFolderIdForProject,
  onNextMultiple
}) => {
  const { user } = useAuthContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const documentsPerPage = 5;
  const { templates: documents, folders, isLoading, error } = useTemplates();
  const [documentsProcessingState, setDocumentsProcessingState] = useState<DocumentProcessingState[]>([]);
  const [currentFormIndex, setCurrentFormIndex] = useState<number>(-1);
  const [isProcessingCompletion, setIsProcessingCompletion] = useState(false);




  // Initialize documents state when documents are loaded
  useEffect(() => {
    if (documents.length > 0 && documentsProcessingState.length === 0) {
      const initialDocumentsState = documents.map(doc => ({
        document: doc,
        isSelected: false,
        placeholders: [],
        placeholderData: {},
        showForm: false,
        isExtracting: false,
        isCompleted: false,
        formData: {
          ...initialFormData,
          fileName: doc.fileName.replace('.docx', '_generated.docx'),
          fileType: doc.fileType || initialFormData.fileType,
          documentType: doc.documentType || initialFormData.documentType
        }
      }));
      setDocumentsProcessingState(initialDocumentsState);
    }
  }, [documents, documentsProcessingState.length, initialFormData]);

  // Show folder context in project selection
  useEffect(() => {
    if (currentFolderName) {
      console.log(`Creating document in folder: ${currentFolderName}`);
    }
  }, [currentFolderName]);

  // Watch for all selected documents being completed
  useEffect(() => {
    const selectedDocuments = getSelectedDocuments();
    if (selectedDocuments.length > 0 && selectedDocuments.every(doc => doc.isCompleted)) {
      if (!isProcessingCompletion) {
        setIsProcessingCompletion(true);
        processCompletedDocuments(selectedDocuments);
      }
    }
  }, [documentsProcessingState]);


  useEffect(() => {
    const selectedDocuments = getSelectedDocuments();
    if (currentFormIndex < 0 || currentFormIndex >= selectedDocuments.length) return;

    const docState = selectedDocuments[currentFormIndex];
    if (!docState.showForm && !docState.isCompleted && !docState.isExtracting) {
      handleExtractPlaceholders(docState.document);
    }
  }, [currentFormIndex, documentsProcessingState]);

  const filteredDocuments = documentsProcessingState.filter(docState => {
    const document = docState.document;
    const matchesSearch = document.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (document.description && document.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesFolder = selectedFolder === 'all' || document.folder === selectedFolder;

    return matchesSearch && matchesFolder;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(startIndex, startIndex + documentsPerPage);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFolder]);

  // Get document state by document ID
  const getDocumentState = (documentId: string): DocumentProcessingState | undefined => {
    return documentsProcessingState.find(docState => docState.document.id === documentId);
  };

  // Update document state
  const updateDocumentState = (documentId: string, updates: Partial<DocumentProcessingState>) => {
    setDocumentsProcessingState(prev => {
      const updated = prev.map(docState =>
        docState.document.id === documentId
          ? { ...docState, ...updates }
          : docState
      );
      return updated;
    });
  };

  // Get selected documents in order
  const getSelectedDocuments = (): DocumentProcessingState[] => {
    return documentsProcessingState.filter(doc => doc.isSelected);
  };

  const handleDocumentSelect = (sourceDocument: SourceDocument): void => {
    const currentState = getDocumentState(sourceDocument.id);
    if (currentState) {
      updateDocumentState(sourceDocument.id, {
        isSelected: !currentState.isSelected
      });
    }
  };

  // Handle individual document settings change
  const handleDocumentSettingChange = (documentId: string, field: keyof DocumentFormData, value: string) => {
    const currentState = getDocumentState(documentId);
    if (!currentState) return;

    const updatedFormData = {
      ...currentState.formData,
      [field]: value
    };

    if (field === 'projectId' && getFolderIdForProject) {
      const folderId = getFolderIdForProject(value);
      updatedFormData.parentId = folderId;
    }

    updateDocumentState(documentId, { formData: updatedFormData });
  };

  // Start generating forms
  const handleGenerateForms = () => {
    const selectedDocuments = getSelectedDocuments();
    if (selectedDocuments.length === 0) {
      alert('Please select at least one template first');
      return;
    }


    setCurrentFormIndex(0);
    setIsProcessingCompletion(false);
  };


  // Extract placeholders for a specific document
  const handleExtractPlaceholders = async (document: SourceDocument): Promise<void> => {
    const documentState = getDocumentState(document.id);
    if (!documentState) return;

    updateDocumentState(document.id, { isExtracting: true });

    try {
      const result: PlaceholdersResponse = await templateApiService.getPlaceholdersForTemplate(
        document.fileName,
        document.language
      );

      updateDocumentState(document.id, {
        placeholders: result.placeholders,
        showForm: true,
        isExtracting: false,
        isCompleted: false
      });

    } catch (err) {
      console.error('Failed to extract placeholders:', err);
      alert(`Failed to extract placeholders from template "${document.fileName}". Please try again.`);
      updateDocumentState(document.id, { isExtracting: false });

      // Handle moving to next form on error
      const selectedDocuments = getSelectedDocuments();
      const nextIndex = currentFormIndex + 1;

      if (nextIndex < selectedDocuments.length) {
        setCurrentFormIndex(nextIndex);
        const nextDocument = selectedDocuments[nextIndex];
        handleExtractPlaceholders(nextDocument.document);
      } else {

        console.log('Last document failed placeholder extraction - processing completed documents');
        processCompletedDocuments(selectedDocuments.filter(doc => doc.isCompleted));
      }
    }
  };


  // Handle form submission
  const handleDynamicFormSubmit = (documentId: string, placeholderData: Record<string, string>) => {

    updateDocumentState(documentId, {
      placeholderData,
      showForm: false,
      isCompleted: true
    });


    const selectedDocuments = getSelectedDocuments();
    const currentIndex = selectedDocuments.findIndex(doc => doc.document.id === documentId);
    if (currentIndex + 1 < selectedDocuments.length) {
      setCurrentFormIndex(currentIndex + 1);
    }
  };

  // duplicate prevention
  const processCompletedDocuments = (selectedDocuments: DocumentProcessingState[]) => {

    if (isProcessingCompletion) {
      console.log('Already processing completion, skipping duplicate call');
      return;
    }

    setIsProcessingCompletion(true);

    try {
      if (selectedDocuments.length === 1) {
        const singleDoc = selectedDocuments[0];
        setFormData(singleDoc.formData);
        onNext(singleDoc.document, singleDoc.placeholderData);
      } else if (onNextMultiple) {
        const documentsToProcess = selectedDocuments.map(doc => ({
          sourceDocument: doc.document,
          formData: doc.formData,
          placeholderData: doc.placeholderData
        }));
        onNextMultiple(documentsToProcess);
      } else {
        const firstDoc = selectedDocuments[0];
        setFormData(firstDoc.formData);
        onNext(firstDoc.document, firstDoc.placeholderData);
      }
    } finally {

      setCurrentFormIndex(-1);
      setIsProcessingCompletion(false);
    }
  };

  // Handle canceling the dynamic form for a specific document
  const handleDynamicFormCancel = (documentId: string) => {
    updateDocumentState(documentId, {
      showForm: false,
      placeholders: [],
      isCompleted: false
    });
    setCurrentFormIndex(-1);
    setIsProcessingCompletion(false);
  };


  const getCurrentDocument = (): DocumentProcessingState | null => {
    const selectedDocuments = getSelectedDocuments();
    return selectedDocuments[currentFormIndex] || null;
  };


  const getFormProgress = (): { current: number; total: number } => {
    const selectedDocuments = getSelectedDocuments();
    return {
      current: currentFormIndex + 1,
      total: selectedDocuments.length
    };
  };

  const handleFolderFilter = (folder: string) => {
    setSelectedFolder(folder);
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

  // Dynamic pagination display 
  const getVisiblePages = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);

      if (currentPage <= 2) {
        end = 3;
      }

      if (currentPage >= totalPages - 1) {
        start = totalPages - 2;
      }

      if (start > 2) {
        pages.push('...');
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push('...');
      }

      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  };

  // Get selected documents count
  const selectedCount = documentsProcessingState.filter(doc => doc.isSelected).length;


  const shouldShowFormSequence = currentFormIndex >= 0;
  const currentDocument = getCurrentDocument();
  const progress = getFormProgress();

  if (isLoading) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
          <span className="ml-4 text-gray-600">Loading templates...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="text-center text-red-500 py-12">
          <p className="text-lg font-semibold">Error loading templates</p>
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
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold">
            {shouldShowFormSequence
              ? `Fill Template Data (${progress.current} of ${progress.total})`
              : `Select Template${selectedCount > 0 ? ` (${selectedCount} selected)` : ''}`
            }
          </h1>
          {currentFolderName && !shouldShowFormSequence && (
            <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              Creating in: {currentFolderName}
            </span>
          )}
        </div>
        <div className="text-sm text-gray-500">
          {shouldShowFormSequence ? (
            <span className="font-medium">Document {progress.current} of {progress.total}</span>
          ) : (
            `Showing ${startIndex + 1}-${Math.min(startIndex + documentsPerPage, filteredDocuments.length)} of ${filteredDocuments.length} templates`
          )}
        </div>
      </div>

      {/* Show form sequence OR template selection */}
      {shouldShowFormSequence && currentDocument ? (
        <div className="p-6">
          {/* Progress indicator - Matched to your design system */}
          <div className="mb-6 bg-gray-50 border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-900">
                Processing: {currentDocument.document.fileName}
              </h3>
              <span className="text-sm bg-[#9B9A30] text-white px-3 py-1 rounded-full font-medium">
                {progress.current} of {progress.total}
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
              <div
                className="bg-[#9B9A30] h-2 rounded-full transition-all duration-300"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              ></div>
            </div>

            <p className="text-sm text-gray-600">
              Please fill in the form data for this template. You'll proceed to the next document after submitting.
            </p>
          </div>

          {/* Dynamic Form for current document */}
          {currentDocument.showForm && currentDocument.placeholders.length > 0 ? (
            <DynamicPlaceholderForm
              placeholders={currentDocument.placeholders}
              onSubmit={(data) => handleDynamicFormSubmit(currentDocument.document.id, data)}
              onCancel={() => handleDynamicFormCancel(currentDocument.document.id)}
              templateName={currentDocument.document.fileName}
              isSubmitting={isLoading}
              currentUserName={user?.username || ''}
            />
          ) : (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto mb-4"></div>
              <p className="text-gray-600">Extracting placeholders from {currentDocument.document.fileName}...</p>
            </div>
          )}
        </div>
      ) : (
        <>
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

              {/* Search Input */}
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Search templates by name or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-10 rounded-lg border border-gray-300 bg-white px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Main Content - Template Selection */}
          <div className="p-6">
            <form onSubmit={(e) => e.preventDefault()}>
              {/* Templates Grid */}
              <div className="mb-8">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">
                  Available Templates {selectedCount > 0 && `(${selectedCount} selected)`}
                </h2>

                {filteredDocuments.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    No templates found. Try a different search or filter.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                      {currentDocuments.map(docState => {
                        const template = docState.document;
                        const isSelected = docState.isSelected;

                        return (
                          <div
                            key={template.id}
                            className={`border rounded-lg p-4 cursor-pointer transition-all hover:shadow-md ${isSelected
                              ? 'border-[#9B9A30] bg-[#9B9A30]/5 ring-2 ring-[#9B9A30] ring-opacity-50'
                              : 'border-gray-200'
                              }`}
                            onClick={() => handleDocumentSelect(template)}
                          >
                            {/* Selection indicator */}
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected
                                  ? 'bg-[#9B9A30] border-[#9B9A30]'
                                  : 'bg-white border-gray-300'
                                  }`}>
                                  {isSelected && (
                                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </div>
                                <h3 className="font-semibold text-gray-800">
                                  {template.fileName}
                                </h3>
                              </div>
                              <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                                .docx
                              </span>
                            </div>

                            <p className="text-sm text-gray-600 mb-2">
                              {template.description}
                            </p>

                            {/* Individual settings for each selected document */}
                            {isSelected && (
                              <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Output File Name *
                                  </label>
                                  <input
                                    type="text"
                                    value={docState.formData.fileName.replace('.docx', '')}
                                    onChange={(e) => handleDocumentSettingChange(template.id, 'fileName', e.target.value + '.docx')}
                                    className="w-full text-xs h-7 px-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                                    placeholder="File name"
                                    onClick={(e) => e.stopPropagation()}
                                    required
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Project & Location *
                                  </label>
                                  <select
                                    value={docState.formData.projectId}
                                    onChange={(e) => handleDocumentSettingChange(template.id, 'projectId', e.target.value)}
                                    className="w-full text-xs h-7 px-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                                    onClick={(e) => e.stopPropagation()}
                                    required
                                  >
                                    <option value="">Select project</option>
                                    {!currentFolderId && (
                                      <option value="default">Root (General)</option>
                                    )}
                                    {projects
                                      .filter(project => project.id !== 'default')
                                      .map(project => (
                                        <option key={project.id} value={project.id}>
                                          {project.name}
                                        </option>
                                      ))
                                    }
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    File Type *
                                  </label>
                                  <select
                                    value={docState.formData.fileType}
                                    onChange={(e) => handleDocumentSettingChange(template.id, 'fileType', e.target.value)}
                                    className="w-full text-xs h-7 px-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                                    onClick={(e) => e.stopPropagation()}
                                    required
                                  >
                                    <option value="">Select type</option>
                                    <option value="quote">Quote</option>
                                    <option value="contract">Contract</option>
                                    <option value="proposal">Proposal</option>
                                    <option value="agreement">Agreement</option>
                                    <option value="report">Report</option>
                                    <option value="invoice">Invoice</option>
                                    <option value="nda">NDA</option>
                                  </select>
                                </div>
                              </div>
                            )}

                            <div className="flex justify-between items-center text-xs text-gray-500 mb-2 mt-2">
                              <span className="bg-gray-100 px-2 py-1 rounded">
                                {template.folder}
                              </span>
                              <span>{template.sizeFormatted}</span>
                            </div>
                            <div className="text-xs text-gray-400">
                              Updated: {template.lastModified ? new Date(template.lastModified).toLocaleDateString() : 'Unknown date'}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Pagination Controls */}
                    {filteredDocuments.length > documentsPerPage && (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 bg-gray-50 rounded-lg">
                        <div className="text-sm text-gray-600">
                          Page {currentPage} of {totalPages}
                        </div>

                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={handlePrevPage}
                            disabled={currentPage === 1}
                            className={`px-4 py-2 rounded-lg text-sm font-medium ${currentPage === 1
                              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                              : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                              }`}
                          >
                            ← Previous
                          </button>

                          <div className="flex items-center gap-1">
                            {getVisiblePages().map((page, index) => (
                              page === '...' ? (
                                <span
                                  key={`ellipsis-${index}`}
                                  className="w-8 h-8 flex items-center justify-center text-gray-500 text-sm"
                                >
                                  ...
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  key={page}
                                  onClick={() => handlePageClick(page as number)}
                                  className={`w-8 h-8 rounded text-sm font-medium transition-colors ${currentPage === page
                                    ? 'bg-[#9B9A30] text-white border border-[#9B9A30]'
                                    : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                                    }`}
                                >
                                  {page}
                                </button>
                              )
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={handleNextPage}
                            disabled={currentPage === totalPages}
                            className={`px-4 py-2 rounded-lg text-sm font-medium ${currentPage === totalPages
                              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                              : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                              }`}
                          >
                            Next →
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 justify-end">
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>

                {/* Generate Forms button for multiple documents */}
                {selectedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleGenerateForms}
                    className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Generate Forms ({selectedCount})
                  </button>
                )}
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
};

export default DocumentSelectionForm; 