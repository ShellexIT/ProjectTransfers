import React from "react";

interface EmptyDocumentStateProps {
  documentsCount: number;
  isInFolder?: boolean;
  folderName?: string;
}

const EmptyDocumentState: React.FC<EmptyDocumentStateProps> = ({
  documentsCount,
  isInFolder = false,
  folderName
}) => {
  if (isInFolder && folderName) {
    return (
      <div className="text-center py-12 text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
        No documents in the "{folderName}" folder.
      </div>
    );
  }

  return (
    <div className="text-center py-12 text-muted-foreground" style={{ fontFamily: 'Inter, sans-serif' }}>
      {documentsCount === 0
        ? 'No documents yet. Create your first document!'
        : 'No documents match your search criteria.'
      }
    </div>
  );
};

export default EmptyDocumentState;