import React from 'react';
import { FileX, FolderOpen, Archive, Users } from 'lucide-react';
import { useLanguageContext } from '../../context/LanguageContext';

interface EmptyDocumentStateProps {
  documentsCount?: number;
  isInFolder?: boolean;
  folderName?: string;
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

// FIX: all strings now go through t() — no more hardcoded English
const EmptyDocumentState: React.FC<EmptyDocumentStateProps> = ({
  documentsCount,
  isInFolder = false,
  folderName,
  icon,
  title,
  description,
  action,
}) => {
  const { t } = useLanguageContext();

  // Unified mode: caller provides explicit icon/title/description
  if (icon || title) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 font-sans">
        {icon && <div className="text-muted-foreground/30">{icon}</div>}
        {title && <p className="font-semibold text-foreground text-sm">{title}</p>}
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    );
  }

  // Legacy folder mode
  if (isInFolder && folderName) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 font-sans">
        <div className="text-muted-foreground/30"><FolderOpen size={44} /></div>
        <p className="font-semibold text-foreground text-sm">
          {t('DocumentsPage.empty_folder_state.title', { folderName })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('DocumentsPage.empty_folder_state.message')}
        </p>
      </div>
    );
  }

  // Default root empty state
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 font-sans">
      <div className="text-muted-foreground/30"><FileX size={44} /></div>
      <p className="font-semibold text-foreground text-sm">
        {documentsCount === 0
          ? t('DocumentsPage.table.no_documents')
          : t('DocumentsPage.table.no_documents')}
      </p>
      <p className="text-xs text-muted-foreground">
        {t('DocumentsPage.document_list.documents')}
      </p>
    </div>
  );
};

// Named re-exports — all strings fully i18n-compliant
export const EmptyArchivedState: React.FC = () => {
  const { t } = useLanguageContext();
  return (
    <EmptyDocumentState
      icon={<Archive size={44} />}
      title={t('DocumentsPage.table.empty_archived.title')}
      description={t('DocumentsPage.table.empty_archived.message')}
    />
  );
};

export const EmptySharedState: React.FC = () => {
  const { t } = useLanguageContext();
  return (
    <EmptyDocumentState
      icon={<Users size={44} />}
      title={t('DocumentsPage.table.empty_shared.title')}
      description={t('DocumentsPage.table.empty_shared.message')}
    />
  );
};

export default EmptyDocumentState;