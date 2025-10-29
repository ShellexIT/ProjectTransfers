import React from 'react';

const DocumentListHeader: React.FC = () => {
  return (
    <div className="w-full h-10 bg-[#B2B2B24D] px-6 sm:px-7 flex items-center mb-4">
      {/* File Name */}
      <div className="flex-1 min-w-0">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Name
        </span>
      </div>

      {/* File Type */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Type
        </span>
      </div>

      {/* File Size - Added this column */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Size
        </span>
      </div>

      {/* Download */}
      <div className="flex-1 min-w-0 text-center">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Download
        </span>
      </div>
    </div>
  );
};

export default DocumentListHeader;