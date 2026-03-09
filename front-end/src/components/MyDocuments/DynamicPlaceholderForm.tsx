import React, { useState, useMemo, useCallback } from "react";
import { useAutoSave } from "../../hooks/useAutoSave";
import {
  CheckCircle2, Info, Wand2, Eye,
  Type, Hash, Calendar, ChevronDown, ToggleLeft, AlignLeft,
} from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";
import type { PlaceholderFieldMeta } from "../../types/document";

interface DynamicPlaceholderFormProps {
  placeholders: string[];
  placeholderMeta?: PlaceholderFieldMeta[] | null;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (data: Record<string, string>) => void;
  onCancel: () => void;
  templateName: string;
  isSubmitting?: boolean;
  isPreviewing?: boolean;
  // eslint-disable-next-line no-unused-vars
  onPreview?: (data: Record<string, string>) => void;
  currentUserName?: string;
  language?: string;
  initialData?: Record<string, string>;
  selectedDocumentFormData?: any;
  initialDraftId?: number | null;
  batchContext?: {
    templates: Array<{ id: string; name: string; formData: any }>;
    currentIndex: number;
    allData?: Record<number, Record<string, string>>;
  };
  enableAutoSave?: boolean;
  // eslint-disable-next-line no-unused-vars
  onDraftChange?: (id: number) => void;
}


const FIELD_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  text: Type, number: Hash, date: Calendar,
  dropdown: ChevronDown, checkbox: ToggleLeft, textarea: AlignLeft,
};

const FIELD_TYPE_COLORS: Record<string, string> = {
  text: "hsl(217, 91%, 60%)", number: "hsl(160, 84%, 39%)",
  date: "hsl(38, 92%, 50%)", dropdown: "hsl(271, 76%, 53%)",
  checkbox: "hsl(347, 77%, 50%)", textarea: "hsl(189, 94%, 43%)",
};


const buildMetaMap = (meta: PlaceholderFieldMeta[] | null | undefined): Map<string, PlaceholderFieldMeta> => {
  const map = new Map<string, PlaceholderFieldMeta>();
  if (meta) meta.forEach((m) => map.set(m.key, m));
  return map;
};

const resolveFieldType = (placeholder: string, metaMap: Map<string, PlaceholderFieldMeta>): PlaceholderFieldMeta["fieldType"] => {
  const meta = metaMap.get(placeholder);
  if (meta) return meta.fieldType;
  const lower = placeholder.toLowerCase();
  if (lower.includes("date")) return "date";
  if (lower.includes("description") || lower.includes("address") || lower.includes("notes") || lower.includes("comments")) return "textarea";
  if ((lower.includes("number") || lower.includes("amount") || lower.includes("price")) && !lower.includes("project")) return "number";
  return "text";
};

const getLegacyInputType = (placeholder: string): string => {
  const lower = placeholder.toLowerCase();
  if (lower.includes("email")) return "email";
  if (lower.includes("phone") || lower.includes("tel")) return "tel";
  if (lower.includes("url") || lower.includes("website")) return "url";
  return "text";
};

const getDateFieldType = (placeholder: string): "year" | "month" | "day" | null => {
  const lower = placeholder.toLowerCase();
  if (lower.includes("year")) return "year";
  if (lower.includes("month")) return "month";
  if (lower.includes("day")) return "day";
  return null;
};

const getMonthName = (month: number, language?: string, format: "long" | "short" = "long"): string => {
  try {
    const locale = (language || "").toLowerCase().startsWith("fr") ? "fr-FR" : "en-US";
    return new Date(2000, month - 1).toLocaleString(locale, { month: format });
  } catch { return month.toString().padStart(2, "0"); }
};

const groupPlaceholders = (placeholders: string[], metaMap: Map<string, PlaceholderFieldMeta>) => {
  const dateFields: { year?: string; month?: string; day?: string } = {};
  const otherFields: string[] = [];
  placeholders.forEach((p) => {
    if (metaMap.has(p)) { otherFields.push(p); return; }
    const dt = getDateFieldType(p);
    if (dt && !dateFields[dt]) { dateFields[dt] = p; } else { otherFields.push(p); }
  });
  if (!dateFields.year) {
    if (dateFields.month) { otherFields.push(dateFields.month); delete dateFields.month; }
    if (dateFields.day) { otherFields.push(dateFields.day); delete dateFields.day; }
  }
  return { dateFields, otherFields };
};

const getInitialDateValue = (placeholders: string[], metaMap: Map<string, PlaceholderFieldMeta>, initialData?: Record<string, string>): string => {
  const { dateFields } = groupPlaceholders(placeholders, metaMap);
  if (initialData) {
    if (dateFields.year && dateFields.month && dateFields.day) {
      const y = initialData[dateFields.year], m = initialData[dateFields.month], d = initialData[dateFields.day];
      if (y && m && d) return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    } else if (dateFields.year && dateFields.month) {
      const y = initialData[dateFields.year], m = initialData[dateFields.month];
      if (y && m) return `${y}-${m.padStart(2, "0")}`;
    } else if (dateFields.year && initialData[dateFields.year]) return initialData[dateFields.year];
  }
  const today = new Date();
  if (dateFields.year && dateFields.month && dateFields.day) return `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`;
  if (dateFields.year && dateFields.month) return `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}`;
  if (dateFields.year) return today.getFullYear().toString();
  return "";
};

const getInitialFormData = (placeholders: string[], metaMap: Map<string, PlaceholderFieldMeta>, userName?: string, language?: string): Record<string, string> => {
  const data: Record<string, string> = {};
  const today = new Date();
  placeholders.forEach((p) => {
    const meta = metaMap.get(p);
    if (meta?.defaultValue) { data[p] = meta.fieldType === "checkbox" ? (meta.defaultValue === "true" || meta.defaultValue === "Yes" ? "Yes" : "No") : meta.defaultValue; return; }
    if (meta?.fieldType === "checkbox") { data[p] = "No"; return; }
    if (meta?.fieldType === "date") { data[p] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`; return; }
    data[p] = "";
  });
  const { dateFields } = groupPlaceholders(placeholders, metaMap);
  if (dateFields.year && !metaMap.has(dateFields.year)) data[dateFields.year] = today.getFullYear().toString();
  if (dateFields.month && !metaMap.has(dateFields.month)) {
    const lower = dateFields.month.toLowerCase();
    data[dateFields.month] = lower.includes("full") || lower.includes("name") ? getMonthName(today.getMonth()+1,language,"long") : lower.includes("short") ? getMonthName(today.getMonth()+1,language,"short") : (today.getMonth()+1).toString().padStart(2,"0");
  }
  if (dateFields.day && !metaMap.has(dateFields.day)) data[dateFields.day] = today.getDate().toString().padStart(2,"0");
  if (userName) placeholders.forEach((p) => { const l = p.toLowerCase(); if ((l.includes("creator") && l.includes("name")) || l === "author" || l === "created_by" || l === "user_name") data[p] = userName; });
  return data;
};

const formatLabel = (placeholder: string, metaMap: Map<string, PlaceholderFieldMeta>): string => {
  const meta = metaMap.get(placeholder);
  if (meta?.label) return meta.label;
  return placeholder.replace(/_/g, " ").replace(/([A-Z])/g, " $1").split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ").trim();
};

// ─── Hover Tooltip ──────────────────────────────────────────────────────

function HelpTooltip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex ml-1 group/tooltip">
      <Info className="w-3.5 h-3.5 text-muted-foreground cursor-help" />
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 text-xs text-popover-foreground bg-popover border border-border rounded-lg shadow-lg whitespace-normal max-w-[220px] w-max opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all duration-150 z-50 pointer-events-none">
        {text}
        <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-border" />
      </span>
    </span>
  );
}

// ─── Component ──────────────────────────────────────────────────────────

const DynamicPlaceholderForm: React.FC<DynamicPlaceholderFormProps> = ({
  placeholders, placeholderMeta, onSubmit, onCancel, templateName,
  isSubmitting = false, isPreviewing = false, onPreview,
  currentUserName, language, initialData,
  selectedDocumentFormData, batchContext, initialDraftId,
  enableAutoSave = true, onDraftChange,
}) => {
  const { t } = useLanguageContext();
  const metaMap = useMemo(() => buildMetaMap(placeholderMeta), [placeholderMeta]);
  const isBuilderTemplate = metaMap.size > 0;

  const [formData, setFormData] = useState<Record<string, string>>(() =>
    initialData || getInitialFormData(placeholders, metaMap, currentUserName, language)
  );
  const [dateValue, setDateValue] = useState<string>(() =>
    getInitialDateValue(placeholders, metaMap, initialData)
  );
  const [draftId, setDraftId] = useState<number | null>(initialDraftId || null);

  const currentFormDataForSave = useMemo(() => {
    if (batchContext) {
      return { type: 'batch-separate', templates: batchContext.templates, currentIndex: batchContext.currentIndex,
        data: { ...(batchContext.allData || {}), [batchContext.currentIndex]: formData }, lastModified: new Date().toISOString() };
    }
    return { type: 'single', templateName, data: formData, selectedDocumentFormData, lastModified: new Date().toISOString() };
  }, [formData, templateName, selectedDocumentFormData, batchContext]);

  const handleDraftCreated = useCallback((id: number) => { setDraftId(id); onDraftChange?.(id); }, [onDraftChange]);
  const { status: saveStatus, lastSaved } = useAutoSave({ formData: currentFormDataForSave, enabled: enableAutoSave, draftId, onDraftCreated: handleDraftCreated });

  const handleChange = (p: string, v: string) => setFormData((prev) => ({ ...prev, [p]: v }));

  const handleDateChange = (value: string, dateFields: { year?: string; month?: string; day?: string }) => {
    setDateValue(value);
    if (!value) return;
    const updates: Record<string, string> = {};
    if (dateFields.year && dateFields.month && dateFields.day && value.includes("-")) {
      const d = new Date(value); updates[dateFields.year] = d.getFullYear().toString(); updates[dateFields.month] = (d.getMonth()+1).toString().padStart(2,"0"); updates[dateFields.day] = d.getDate().toString().padStart(2,"0");
    } else if (dateFields.year && dateFields.month && !dateFields.day && value.includes("-")) {
      const [y, m] = value.split("-"); updates[dateFields.year] = y; updates[dateFields.month] = m;
    } else if (dateFields.year) { updates[dateFields.year] = value; }
    setFormData((prev) => ({ ...prev, ...updates }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const empty = placeholders.filter((p) => {
      const meta = metaMap.get(p);
      if (meta?.fieldType === "checkbox") return false;
      if (meta && !meta.required) return false;
      return !formData[p]?.trim();
    });
    if (empty.length > 0) {
      alert(t('DocumentsPage.placeholder_form.validation_doc.required_fields', { fields: empty.map(f => formatLabel(f, metaMap)).join(", ") }));
      return;
    }
    onSubmit(formData);
  };

  const { dateFields, otherFields } = useMemo(() => groupPlaceholders(placeholders, metaMap), [placeholders, metaMap]);
  const hasLegacyDateFields = !isBuilderTemplate && Object.keys(dateFields).length > 0;

  // ─── Render field ─────────────────────────────────────────────────────

  const renderField = (placeholder: string) => {
    const meta = metaMap.get(placeholder);
    const fieldType = resolveFieldType(placeholder, metaMap);
    const label = formatLabel(placeholder, metaMap);
    const isRequired = meta ? meta.required : true;
    const helpText = meta?.helpText || "";
    const accentColor = FIELD_TYPE_COLORS[fieldType] || FIELD_TYPE_COLORS.text;
    const FieldIcon = FIELD_ICON_MAP[fieldType] || Type;

    return (
      <div key={placeholder} className="form-group">
        <label htmlFor={`field-${placeholder}`} className="flex items-center gap-2 text-sm font-medium text-foreground mb-1.5">
          {meta && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ backgroundColor: accentColor }}>
              <FieldIcon className="w-3 h-3" />
              <span className="capitalize">{fieldType}</span>
            </span>
          )}
          <span>{label}</span>
          {isRequired && <span className="text-destructive">*</span>}
          {helpText && <HelpTooltip text={helpText} />}
        </label>

        {/* Dropdown */}
        {fieldType === "dropdown" && meta?.options && meta.options.length > 0 ? (
          <select id={`field-${placeholder}`} value={formData[placeholder] || ""}
            onChange={(e) => handleChange(placeholder, e.target.value)}
            className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
            required={isRequired}>
            <option value="">{t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })}</option>
            {meta.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        ) : /* Checkbox */
        fieldType === "checkbox" ? (
          <label htmlFor={`field-${placeholder}`}
            className="inline-flex items-center gap-3 h-10 px-3 py-2 rounded-md border border-border bg-card cursor-pointer hover:bg-muted/50 transition-colors select-none">
            <button id={`field-${placeholder}`} type="button"
              onClick={() => handleChange(placeholder, formData[placeholder] === "Yes" ? "No" : "Yes")}
              className={`relative w-10 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${
                formData[placeholder] === "Yes" ? "bg-green-500" : "bg-muted"
              }`}>
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                formData[placeholder] === "Yes" ? "translate-x-[18px]" : "translate-x-0.5"
              }`} />
            </button>
            <span className="text-sm text-foreground font-medium min-w-[24px]">
              {formData[placeholder] === "Yes" ? "Yes" : "No"}
            </span>
          </label>
        ) : /* Date */
        fieldType === "date" && meta ? (
          <input id={`field-${placeholder}`} type="date" value={formData[placeholder] || ""}
            onChange={(e) => handleChange(placeholder, e.target.value)}
            className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
            required={isRequired} />
        ) : /* Number */
        fieldType === "number" && meta ? (
          <input id={`field-${placeholder}`} type="number" value={formData[placeholder] || ""}
            onChange={(e) => handleChange(placeholder, e.target.value)}
            className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
            placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })}
            required={isRequired} />
        ) : /* Textarea */
        fieldType === "textarea" ? (
          <textarea id={`field-${placeholder}`} value={formData[placeholder] || ""}
            onChange={(e) => handleChange(placeholder, e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground resize-y min-h-[80px] placeholder:text-muted-foreground"
            placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })}
            required={isRequired} />
        ) : /* Text */
        (
          <input id={`field-${placeholder}`} type={meta ? "text" : getLegacyInputType(placeholder)}
            value={formData[placeholder] || ""}
            onChange={(e) => handleChange(placeholder, e.target.value)}
            className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground placeholder:text-muted-foreground"
            placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })}
            required={isRequired} />
        )}

        <p className="text-xs text-muted-foreground mt-1">
          {t('DocumentsPage.placeholder_form.placeholder_label')}{" "}
          <code className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded">${"{" + placeholder + "}"}</code>
        </p>
      </div>
    );
  };

  // ─── Main ─────────────────────────────────────────────────────────────

  return (
    <div className="w-full bg-card rounded-lg shadow-lg border border-border p-6" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-2xl font-bold text-foreground">
            {placeholders.length === 0 ? t("DocumentsPage.placeholder_form.no_placeholders.title") : t("DocumentsPage.placeholder_form.title")}
          </h2>
          {enableAutoSave && (
            <div className="text-sm text-muted-foreground">
              {saveStatus === "saving" && (
                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#9B9A30]" />
                  {t('DocumentsPage.placeholder_form.auto_save_doc.saving')}
                </span>
              )}
              {saveStatus === "saved" && lastSaved && (
                <span className="text-green-600">
                  {t('DocumentsPage.placeholder_form.auto_save_doc.saved', { time: new Date(lastSaved).toLocaleTimeString() })}
                </span>
              )}
              {saveStatus === "error" && <span className="text-destructive">{t('DocumentsPage.placeholder_form.auto_save_doc.error')}</span>}
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t('DocumentsPage.placeholder_form.template_label')}{" "}
          <span className="font-medium text-foreground">{templateName}</span>
        </p>
        {placeholders.length > 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            {t('DocumentsPage.placeholder_form.instructions', { count: placeholders.length.toString(), plural: placeholders.length !== 1 ? 's' : '' })}
          </p>
        )}
        {isBuilderTemplate && (
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 bg-primary/5 border border-primary/20 rounded-lg">
            <Wand2 className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-semibold text-primary">Template Builder</span>
            <span className="text-xs text-primary/70">Rich field types enabled</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        {placeholders.length === 0 ? (
          <div className="flex flex-col text-xl text-center items-center text-muted-foreground py-10">
            <CheckCircle2 className="w-12 h-12 text-green-600" />
            <span>{t('DocumentsPage.placeholder_form.no_placeholders.main')}</span>
            <span>{t('DocumentsPage.placeholder_form.no_placeholders.sub')}</span>
          </div>
        ) : (
          <div className="space-y-4 mb-6">
            {isBuilderTemplate ? (
              <>{placeholders.map((p) => renderField(p))}</>
            ) : (
              <>
                {hasLegacyDateFields && (
                  <div className="form-group">
                    <label htmlFor="date-picker" className="block text-sm font-medium text-foreground mb-1">
                      {t('DocumentsPage.placeholder_form.date_label')}<span className="text-destructive ml-1">*</span>
                    </label>
                    {dateFields.year && dateFields.month && dateFields.day ? (
                      <input id="date-picker" type="date" value={dateValue} onChange={(e) => handleDateChange(e.target.value, dateFields)}
                        className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                    ) : dateFields.year && dateFields.month ? (
                      <input id="date-picker" type="month" value={dateValue} onChange={(e) => handleDateChange(e.target.value, dateFields)}
                        className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                    ) : dateFields.year ? (
                      <input id="date-picker" type="number" min="1900" max="2100" value={dateValue} onChange={(e) => handleDateChange(e.target.value, dateFields)}
                        className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" placeholder="YYYY" required />
                    ) : null}
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('DocumentsPage.placeholder_form.placeholders_label')}{" "}
                      {[dateFields.year, dateFields.month, dateFields.day].filter(Boolean).map((k) => (
                        <code key={k} className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded mr-1">${"{" + k + "}"}</code>
                      ))}
                    </p>
                  </div>
                )}
                {otherFields.map((p) => renderField(p))}
              </>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-border pt-6">
          <button type="button" onClick={onCancel} disabled={isSubmitting}
            className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {t('DocumentsPage.placeholder_form.cancel_button')}
          </button>

          <button type="button" onClick={() => onPreview?.(formData)}
            disabled={isSubmitting || isPreviewing || !onPreview}
            className="w-full sm:w-48 h-10 border border-[#9B9A30]/50 text-[#9B9A30] bg-card rounded-lg font-medium hover:bg-[#9B9A30]/10 hover:border-[#9B9A30] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {isPreviewing ? (
              <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-foreground" />{t("DocumentsPage.preview_modal.loading")}</>
            ) : (
              <><Eye className="w-4 h-4" />{t("DocumentsPage.table.preview")}</>
            )}
          </button>

          <button type="submit" disabled={isSubmitting}
            className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {isSubmitting ? (
              <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />{t('DocumentsPage.placeholder_form.generating_button')}</>
            ) : t('DocumentsPage.placeholder_form.generate_button')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DynamicPlaceholderForm;