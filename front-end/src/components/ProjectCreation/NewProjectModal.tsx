import React, { useState, useEffect } from 'react';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  // eslint-disable-next-line no-unused-vars
  onCreateProject: (projectName: string) => void;
}

const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  onClose,
  onCreateProject
}) => {
  const [projectName, setProjectName] = useState('');

  useEffect(() => {
    if (isOpen) {
      setProjectName('');
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (projectName.trim()) {
      onCreateProject(projectName.trim());
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40  transition-opacity duration-300 z-40 ${isOpen ? 'opacity-100' : 'opacity-0'
          }`}
        onClick={onClose}
      />

      {/* Modal container */}
      <div
        className={`fixed inset-0 flex items-center justify-center z-50 transition-transform duration-300 ${isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-gray-200"
          onClick={(e) => e.stopPropagation()}
        >
          <h2
            className="text-xl font-bold mb-6"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            Create New Project
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#9B9A30] bg-white"
                  placeholder="Enter project name"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                style={{ fontFamily: 'Inter, sans-serif' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50"
                style={{ fontFamily: 'Inter, sans-serif' }}
                disabled={!projectName.trim()}
              >
                Create
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default NewProjectModal;
