import React, { useState } from 'react';
import DocumentSelectionForm from './DocumentSelectionForm';
import DocumentList from './DocumentList';
import type { DocumentFormData, SourceDocument } from '../../types/document';
import { useDocumentCreation, type CreatedDocument } from '../../hooks/useDocumentCreation';

const DocumentCreationWizard: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<'idle' | 'initial'>('idle');
  const [selectedSourceDocument, setSelectedSourceDocument] = useState<SourceDocument | null>(null);
  const [formData, setFormData] = useState<DocumentFormData>({
    fileName: '',
    fileType: '',
    documentType: '', // Changed from templateType
  });
  const [documents, setDocuments] = useState<CreatedDocument[]>([]);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFileType, setSelectedFileType] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'archived'>('all');

  const { createDocument, downloadDocument, isLoading, error } = useDocumentCreation();

  const handleNewDocument = (): void => {
    setCurrentStep('initial');
    setSelectedSourceDocument(null);
    setFormData({ fileName: '', fileType: '', documentType: '' }); // Changed from templateType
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30] mx-auto"></div>
            <p className="mt-4 text-gray-600">Creating document...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentCreationWizard;