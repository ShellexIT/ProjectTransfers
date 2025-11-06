import React from 'react';
import DocumentCreationWizard from '../components/MyDocuments/DocumentCreationWizard';
import Sidebar from '../components/ui/Sidebar';

const MyDocumentsPage: React.FC = () => {
  return (
    <div className="flex flex-row">
      <div className="flex min-h-screen">
        <Sidebar />
      </div>
      <DocumentCreationWizard />
    </div>
  );
};

export default MyDocumentsPage;