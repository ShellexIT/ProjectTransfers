import React, { useState, useEffect } from 'react';
import { useLanguageContext } from '../../context/LanguageContext';
import { AlertTriangle } from 'lucide-react';

interface BulkDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
  selectedCount: number;
  documentNames: string[];
  titleKey?: string;
  warningKey?: string;
  isActiveDelete?: boolean;
}

const BulkDeleteModal: React.FC<BulkDeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirmDelete,
  selectedCount,
  documentNames,
  titleKey,
  warningKey,
  isActiveDelete = false,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmationChecked, setConfirmationChecked] = useState(false);
  const { t } = useLanguageContext();

  useEffect(() => {
    if (isOpen) {
      setIsDeleting(false);
      setConfirmationChecked(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationChecked) return;
    setIsDeleting(true);
    try {
      await onConfirmDelete();
    } catch (error) {
      console.error('Delete failed:', error);
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  const displayedDocuments = documentNames.slice(0, 5);
  const remainingCount = Math.max(0, documentNames.length - 5);

  const title = titleKey
    ? t(titleKey)
    : t('DocumentsPage.delete_document_modal.bulk_title');
  const question = warningKey
    ? t(warningKey, { count: selectedCount.toString() })
    : t('DocumentsPage.delete_document_modal.bulk_question', { count: selectedCount.toString() });
  const warningText = isActiveDelete
    ? t('DocumentsPage.delete_document_modal.bulk_warning_active')
    : t('DocumentsPage.delete_document_modal.bulk_warning');

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 transition-opacity duration-300 z-50"
        onClick={!isDeleting ? onClose : undefined}
      />

      <div className="fixed inset-0 flex items-center justify-center z-50 px-4">
        <div
          className="bg-card rounded-xl shadow-2xl p-8 max-w-lg w-full border border-border"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Warning Icon */}
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <h2 className="text-xl font-bold text-foreground text-center mb-4" style={{ fontFamily: 'Inter, sans-serif' }}>
            {title}
          </h2>
          <p className="text-foreground/80 text-center mb-4">{question}</p>
          <div className="mb-4 p-4 bg-muted/30 rounded-lg">
            <p className="text-sm font-semibold text-foreground mb-2">
              {t('DocumentsPage.delete_document_modal.bulk_list_label')}
            </p>
            <ul className="text-sm text-foreground/70 space-y-1">
              {displayedDocuments.map((name, index) => (
                <li key={index} className="truncate">• {name}</li>
              ))}
              {remainingCount > 0 && (
                <li className="text-muted-foreground italic">
                  {t('DocumentsPage.delete_document_modal.bulk_more', { count: remainingCount.toString() })}
                </li>
              )}
            </ul>
          </div>

          {/* Warning Banner */}
          <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-800 dark:text-red-300 font-medium text-center">
              ⚠️ {warningText}
            </p>
          </div>

          {/* Confirmation Checkbox */}
          <div className="mb-6">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmationChecked}
                onChange={(e) => setConfirmationChecked(e.target.checked)}
                disabled={isDeleting}
                className="w-5 h-5 rounded border-border cursor-pointer accent-red-600"
              />
              <span className="text-sm text-foreground font-medium">
                {t('DocumentsPage.delete_document_modal.confirmation_checkbox')}
              </span>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: 'Inter, sans-serif' }}
              disabled={isDeleting}
            >
              {t('DocumentsPage.delete_document_modal.bulk_cancel_button')}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!confirmationChecked || isDeleting}
              className="flex-1 h-10 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              {isDeleting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {t('DocumentsPage.selection_bar.deleting')}
                </>
              ) : (
                t('DocumentsPage.delete_document_modal.bulk_confirm_button')
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default BulkDeleteModal;
