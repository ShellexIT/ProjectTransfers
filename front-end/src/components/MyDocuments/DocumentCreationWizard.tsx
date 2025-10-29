import React, { useState } from 'react';
import DocumentSelectionForm from './DocumentSelectionForm';
import DocumentList from './DocumentList';
import type { DocumentFormData, SourceDocument } from '../../types/document';
import { useDocumentCreation, type CreatedDocument } from '../../hooks/useDocumentCreation';

const DocumentCreationWizard: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<'idle' | 'initial'>('idle');
  const [, setSelectedSourceDocument] = useState<SourceDocument | null>(null);
  const [formData, setFormData] = useState<DocumentFormData>({
    fileName: '',
    fileType: '',
    documentType: '',
  });
  const [documents, setDocuments] = useState<CreatedDocument[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFileType, setSelectedFileType] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'archived'>('all');

  const { createDocument, downloadDocument, isLoading } = useDocumentCreation();

  const handleNewDocument = (): void => {
    setCurrentStep('initial');
    setSelectedSourceDocument(null);
    setFormData({ fileName: '', fileType: '', documentType: '' });
  };

  const handleDocumentSelect = async (sourceDocument: SourceDocument): Promise<void> => {
    try {
      const createdDocument = await createDocument(formData, sourceDocument);
      setDocuments(prev => [createdDocument, ...prev]);
      setCurrentStep('idle');
    } catch (err) {
      console.error('Document creation failed:', err);
      alert('Failed to create document. Please try again.');
    }
  };

  const handleDownload = async (document: CreatedDocument): Promise<void> => {
    try {
      await downloadDocument(document);
      console.log('Document downloaded successfully');
    } catch (err) {
      console.error('Download failed:', err);
      alert('Failed to download document. Please try again.');
    }
  };

  const handleCancel = (): void => {
    setCurrentStep('idle');
    setSelectedSourceDocument(null);
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      {currentStep === 'idle' && (
        <DocumentList
          documents={documents}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          selectedFileType={selectedFileType}
          setSelectedFileType={setSelectedFileType}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onNewDocument={handleNewDocument}
          onDownload={handleDownload}
        />
      )}

      {currentStep === 'initial' && (
        <DocumentSelectionForm
          onNext={handleDocumentSelect}
          onCancel={handleCancel}
          formData={formData}
          setFormData={setFormData}
        />
      )}

      {isLoading && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="absolute inset-0 bg-gray-500 bg-opacity-20 backdrop-blur-sm"></div>
          <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4 relative z-10 border border-gray-200">
            <div className="flex flex-col items-center text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#9B9A30] mb-4"></div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2" style={{ fontFamily: 'Inter, sans-serif' }}>
                Creating Document
              </h3>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentCreationWizard;