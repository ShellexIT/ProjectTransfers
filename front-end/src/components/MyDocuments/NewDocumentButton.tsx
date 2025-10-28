import React from 'react';

interface NewDocumentButtonProps {
  onClick: () => void;
  label?: string;
  className?: string;
}

const NewDocumentButton: React.FC<NewDocumentButtonProps> = ({ 
  onClick, 
  label = "New Document",
  className = ""
}) => {
  return (
    <button
      onClick={onClick}
      className={`w-52 h-10 flex items-center justify-center gap-3.5 bg-[#9B9A30] text-white rounded-lg px-1.5 py-0.75 hover:opacity-90 transition-colors shadow-md font-medium ${className}`}
      style={{ fontFamily: 'Inter, sans-serif' }}
      type="button"
    >
      <PlusIcon />
      {label}
    </button>
  );
};

const PlusIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);

export default NewDocumentButton;
