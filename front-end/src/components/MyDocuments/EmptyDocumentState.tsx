import React from 'react';

interface EmptyDocumentStateProps {
  documentsCount: number;
}

const EmptyDocumentState: React.FC<EmptyDocumentStateProps> = ({ documentsCount }) => {
  return (
    <div className="text-center py-12 text-gray-500" style={{ fontFamily: 'Inter, sans-serif' }}>
      {documentsCount === 0 
        ? 'No documents yet. Create your first document!' 
        : 'No documents match your search criteria.'
      }
    </div>
  );
};

export default EmptyDocumentState;
