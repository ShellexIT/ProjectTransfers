import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import type { UnseenShare } from '../../api/documentApi';
import { useLanguageContext } from '../../context/LanguageContext';

interface ShareNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  shares: UnseenShare[];
}

export default function ShareNotificationModal({ isOpen, onClose, shares }: ShareNotificationModalProps) {
  const navigate = useNavigate();
  const { t } = useLanguageContext();

  if (!isOpen) return null;

  const handleViewDocuments = () => {
    onClose();
    navigate('/myDocuments');
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 transition-opacity duration-300 z-50"
        onClick={onClose}
      />
      <div className="fixed inset-0 flex items-center justify-center z-50">
        <div
          className="bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-6">
            <h2
              className="text-xl font-bold text-foreground text-center mb-2"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              {t('Dashboard.notifications.shared_title')}
            </h2>
            <p className="text-sm text-center" style={{ color: 'var(--muted-foreground)' }}>
              {shares.length === 1
                ? t('Dashboard.notifications.shared_subtitle_one')
                : t('Dashboard.notifications.shared_subtitle_other', { count: String(shares.length) })}
            </p>
          </div>
          <ul className="space-y-3 mb-8 max-h-60 overflow-y-auto">
            {shares.map((share) => (
              <li
                key={share.id}
                className="flex items-start gap-3 p-3 rounded-lg"
                style={{ backgroundColor: 'var(--muted)' }}
              >
                <FileText
                  className="w-5 h-5 mt-0.5 shrink-0"
                  style={{ color: 'var(--primary)' }}
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <p
                    className="text-sm font-medium text-foreground truncate"
                    title={share.documentName}
                  >
                    {share.documentName}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>
                    {t('Dashboard.notifications.shared_by', { email: share.ownerUsername })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              {t('Dashboard.notifications.dismiss')}
            </button>
            <button
              type="button"
              onClick={handleViewDocuments}
              className="flex-1 h-10 rounded-lg font-medium transition-colors text-white"
              style={{
                backgroundColor: 'var(--primary)',
                fontFamily: 'Inter, sans-serif',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '0.9';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
            >
              {t('Dashboard.notifications.view_documents')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}