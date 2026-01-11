import React from 'react';

const DocumentListHeader: React.FC = () => {
  return (
    <div className="w-full h-10 bg-muted/30 px-6 sm:px-7 flex items-center mb-4">
      {/* File Name */}
      <div className="flex-1 min-w-0">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Name
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Type
        </span>
      </div>

      {/* File Size */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Size
        </span>
      </div>

      {/* Download */}
      <div className="flex-[0.8] min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Download
        </span>
      </div>

      {/* Delete */}
      <div className="flex-[0.8] min-w-0 text-center">
        <span 
          className="font-semibold text-base text-foreground" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Delete
        </span>
      </div>
    </div>
  );
};

export default DocumentListHeader;