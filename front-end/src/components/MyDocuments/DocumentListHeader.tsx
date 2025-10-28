import React from 'react';

const DocumentListHeader: React.FC = () => {
  return (
    <div className="w-full h-10 bg-[#B2B2B24D] px-6 sm:px-7 flex items-center mb-4">
      {/* File Name */}
      <div className="flex-[0_0_60%] min-w-0 pr-4">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Name
        </span>
      </div>

      {/* File Type */}
      <div className="flex-[0_0_25%] min-w-0 pr-4">
        <span 
          className="font-semibold text-base text-[#303030]" 
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          File Type
        </span>
      </div>

      {/* Download */}
      <div className="flex-[0_0_15%] flex justify-center">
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
