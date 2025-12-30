import React from 'react';

interface EmptyFolderStateProps {
  folderName: string;
  onSelectTemplate: () => void;
}

const EmptyFolderState: React.FC<EmptyFolderStateProps> = ({ 
  folderName, 
  onSelectTemplate 
}) => {
  return (
    <div className="w-full py-16 text-center">
      <div className="max-w-md mx-auto">
        {/* Folder Icon */}
        <div className="flex justify-center mb-6">
          <FolderIcon />
        </div>
        
        {/* Message */}
        <h3 className="text-lg font-semibold text-foreground mb-2" style={{ fontFamily: 'Inter, sans-serif' }}>
          {folderName} is empty
        </h3>
        <p className="text-muted-foreground mb-8" style={{ fontFamily: 'Inter, sans-serif' }}>
          Select a template to start working in this folder
        </p>
        
        {/* Select Template Button */}
        <button
          onClick={onSelectTemplate}
          className="h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors px-6"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Select Template
        </button>
      </div>
    </div>
  );
};

const FolderIcon: React.FC = () => (
  <svg className="w-16 h-16 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
  </svg>
);

export default EmptyFolderState;