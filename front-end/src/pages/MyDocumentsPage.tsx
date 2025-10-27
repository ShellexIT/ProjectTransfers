import React from 'react';
import DocumentCreationWizard from '../components/MyDocuments/DocumentCreationWizard';

const MyDocumentsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <DocumentCreationWizard />
      </div>
    </div>
  );
};

export default MyDocumentsPage;