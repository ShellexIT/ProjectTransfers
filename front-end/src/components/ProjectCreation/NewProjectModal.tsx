import React, { useState, useEffect } from 'react';
import { useLanguageContext } from '../../context/LanguageContext';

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
  const { t } = useLanguageContext();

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
        className={`fixed inset-0 bg-black/40 transition-opacity duration-300 z-40 ${isOpen ? 'opacity-100' : 'opacity-0'
          }`}
        onClick={onClose}
      />

      {/* Modal container */}
      <div
        className={`fixed inset-0 flex items-center justify-center z-50 transition-transform duration-300 ${isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
      >
        <div
          className="bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
          onClick={(e) => e.stopPropagation()}
        >
          <h2
            className="text-xl font-bold text-foreground mb-6"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            {t('DocumentsPage.new_project_modal.title')}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t("DocumentsPage.new_project_modal.input_label")} *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground placeholder:text-muted-foreground"
                  placeholder={t("DocumentsPage.new_project_modal.input_placeholder")}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
                style={{ fontFamily: 'Inter, sans-serif' }}
              >
                {t("DocumentsPage.new_project_modal.cancel")}
              </button>
              <button
                type="submit"
                className="flex-1 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50"
                style={{ fontFamily: 'Inter, sans-serif' }}
                disabled={!projectName.trim()}
              >
                {t("DocumentsPage.new_project_modal.create")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default NewProjectModal;