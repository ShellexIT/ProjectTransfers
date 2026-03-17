import React from 'react';
import { useLanguageContext } from '../../context/LanguageContext';
import { RepeatedFieldsState } from '../../types/document';

interface RepeatedFieldsModalProps {
  repeatedFieldsState: RepeatedFieldsState;
  onCancel: () => void;
  onFillSeparately: () => void;
  onFillOnce: () => void;
}

const RepeatedFieldsModal: React.FC<RepeatedFieldsModalProps> = ({
  repeatedFieldsState,
  onCancel,
  onFillSeparately,
  onFillOnce,
}) => {
  const { t } = useLanguageContext();

  return (
    <div className="p-6 border-b border-border">
      <div className="mb-6 bg-card border border-border rounded-lg p-6 shadow-sm">
        <h3 className="font-semibold text-foreground mb-3 text-lg">
          {t("DocumentsPage.selection_form.common_fields.title")}
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          {t("DocumentsPage.selection_form.common_fields.description", { count: String(repeatedFieldsState.fields.length) })}
        </p>

        <div className="bg-muted/50 rounded-lg border border-border p-4 mb-6">
          <h4 className="font-medium text-foreground mb-3">{t("DocumentsPage.selection_form.common_fields.section_title")}</h4>
          <ul className="text-sm text-muted-foreground space-y-2">
            {repeatedFieldsState.fields.map((field) => (
              <li key={field.placeholder} className="flex items-start">
                <code className="bg-muted dark:bg-foreground/10 px-2 py-1 rounded mr-3 font-mono text-xs text-foreground">
                  {"${" + field.placeholder + "}"}
                </code>
                <span className="text-muted-foreground">
                  {t("DocumentsPage.selection_form.common_fields.appears_in", { count: String(field.templates.length) })}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-end">
          <button
            onClick={onCancel}
            className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
          >
            {t("DocumentsPage.selection_form.common_fields.cancel")}
          </button>
          <button
            onClick={onFillSeparately}
            className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
          >
            {t("DocumentsPage.selection_form.common_fields.fill_separately")}
          </button>
          <button
            onClick={onFillOnce}
            className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors"
          >
            {t("DocumentsPage.selection_form.common_fields.fill_once")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RepeatedFieldsModal;
