import React, { useState } from "react";
import {
  Info, Wand2,
  Type, Hash, Calendar, ChevronDown, ToggleLeft, AlignLeft,
} from "lucide-react";
import type { RepeatedField, PlaceholderFieldMeta } from "../../types/document";
import { useAutoSave } from "../../hooks/useAutoSave";
import { useLanguageContext } from "../../context/LanguageContext";


interface DocumentPlaceholders {
  documentId: string;
  documentName: string;
  placeholders: string[];
  placeholderMeta?: PlaceholderFieldMeta[] | null;
  uniquePlaceholders: string[];
  formData: any;
  language?: string;
}

interface ConsolidatedPlaceholderFormProps {
  commonFields: RepeatedField[];
  documents: DocumentPlaceholders[];
  // eslint-disable-next-line no-unused-vars
  onSubmit: (allData: Record<string, Record<string, string>>) => void;
  onCancel: () => void;
  // eslint-disable-next-line no-unused-vars
  onPreviewDocument?: (documentId: string, data: Record<string, string>) => void | Promise<void>;
  isPreviewingDocumentId?: string | null;
  currentUserName?: string;
  initialData?: { common: Record<string, string>; documents: Record<string, Record<string, string>> };
  draftId?: number;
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


const buildCombinedMetaMap = (documents: DocumentPlaceholders[]): Map<string, PlaceholderFieldMeta> => {
  const map = new Map<string, PlaceholderFieldMeta>();
  documents.forEach((doc) => { if (doc.placeholderMeta) doc.placeholderMeta.forEach((m) => { if (!map.has(m.key)) map.set(m.key, m); }); });
  return map;
};

const getDateFieldType = (p: string): "year" | "month" | "day" | null => {
  const l = p.toLowerCase();
  if (l.includes("year")) return "year"; if (l.includes("month")) return "month"; if (l.includes("day")) return "day";
  return null;
};

const getMonthName = (month: number, language?: string, format: "long" | "short" = "long"): string => {
  try { return new Date(2000, month - 1).toLocaleString((language || "").toLowerCase().startsWith("fr") ? "fr-FR" : "en-US", { month: format }); }
  catch { return month.toString().padStart(2, "0"); }
};

const groupPlaceholders = (placeholders: string[], metaMap: Map<string, PlaceholderFieldMeta>) => {
  const dateFields: { year?: string; month?: string; day?: string } = {};
  const otherFields: string[] = [];
  placeholders.forEach((p) => { if (metaMap.has(p)) { otherFields.push(p); return; } const dt = getDateFieldType(p); if (dt && !dateFields[dt]) dateFields[dt] = p; else otherFields.push(p); });
  if (!dateFields.year) { if (dateFields.month) { otherFields.push(dateFields.month); delete dateFields.month; } if (dateFields.day) { otherFields.push(dateFields.day); delete dateFields.day; } }
  return { dateFields, otherFields };
};

const getLegacyInputType = (p: string): string => {
  const l = p.toLowerCase();
  if (l.includes("email")) return "email"; if (l.includes("phone") || l.includes("tel")) return "tel";
  if (l.includes("url") || l.includes("website")) return "url";
  if ((l.includes("number") || l.includes("amount") || l.includes("price")) && !l.includes("project")) return "number";
  return "text";
};

const shouldUseLegacyTextarea = (p: string): boolean => {
  const l = p.toLowerCase();
  return l.includes("description") || l.includes("address") || l.includes("notes") || l.includes("comments");
};

const formatLabel = (p: string, m: Map<string, PlaceholderFieldMeta>): string => {
  const meta = m.get(p); if (meta?.label) return meta.label;
  return p.replace(/_/g, " ").replace(/([A-Z])/g, " $1").split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ").trim();
};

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


const ConsolidatedPlaceholderForm: React.FC<ConsolidatedPlaceholderFormProps> = ({
  commonFields, documents, onSubmit, onCancel, onPreviewDocument, isPreviewingDocumentId,
  currentUserName, initialData, draftId, enableAutoSave, onDraftChange,
}) => {
  const { t } = useLanguageContext();
  const metaMap = React.useMemo(() => buildCombinedMetaMap(documents), [documents]);
  const hasAnyBuilderMeta = metaMap.size > 0;

  // ── State init ────────────────────────────────────────────────────────

  const [commonFormData, setCommonFormData] = useState<Record<string, string>>(() => {
    const data: Record<string, string> = {};
    const today = new Date();
    commonFields.forEach(({ placeholder }) => {
      const meta = metaMap.get(placeholder); const l = placeholder.toLowerCase();
      if (meta?.defaultValue) { data[placeholder] = meta.fieldType === "checkbox" ? (meta.defaultValue === "true" || meta.defaultValue === "Yes" ? "Yes" : "No") : meta.defaultValue; return; }
      if (meta?.fieldType === "checkbox") { data[placeholder] = "No"; return; }
      if (meta?.fieldType === "date") { data[placeholder] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`; return; }
      if (currentUserName && (l.includes("creator") || l.includes("author"))) { data[placeholder] = currentUserName; return; }
      if (l.includes("year")) { data[placeholder] = today.getFullYear().toString(); return; }
      if (l.includes("month")) { data[placeholder] = (today.getMonth()+1).toString().padStart(2,"0"); return; }
      if (l.includes("day")) { data[placeholder] = today.getDate().toString().padStart(2,"0"); return; }
      data[placeholder] = "";
    });
    if (initialData?.common) Object.entries(initialData.common).forEach(([k,v]) => { if (v) data[k] = v; });
    return data;
  });

  const [documentFormData, setDocumentFormData] = useState<Record<string, Record<string, string>>>(() => {
    const data: Record<string, Record<string, string>> = {};
    const today = new Date();
    documents.forEach((doc) => {
      data[doc.documentId] = {};
      doc.uniquePlaceholders.forEach((p) => {
        const meta = metaMap.get(p); const l = p.toLowerCase();
        if (meta?.defaultValue) { data[doc.documentId][p] = meta.fieldType === "checkbox" ? (meta.defaultValue === "Yes" ? "Yes" : "No") : meta.defaultValue; return; }
        if (meta?.fieldType === "checkbox") { data[doc.documentId][p] = "No"; return; }
        if (meta?.fieldType === "date") { data[doc.documentId][p] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`; return; }
        if (currentUserName && (l.includes("creator") || l.includes("author"))) { data[doc.documentId][p] = currentUserName; return; }
        data[doc.documentId][p] = "";
      });
      if (initialData?.documents?.[doc.documentId]) Object.entries(initialData.documents[doc.documentId]).forEach(([k,v]) => { if (v) data[doc.documentId][k] = v; });
    });
    return data;
  });

  // Legacy date values
  const [commonDateValue, setCommonDateValue] = useState<string>(() => {
    const { dateFields } = groupPlaceholders(commonFields.map(f => f.placeholder), metaMap);
    const today = new Date();
    if (dateFields.year && dateFields.month && dateFields.day) return `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`;
    if (dateFields.year && dateFields.month) return `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}`;
    if (dateFields.year) return today.getFullYear().toString();
    return "";
  });

  const [documentDateValues, setDocumentDateValues] = useState<Record<string, string>>(() => {
    const dates: Record<string, string> = {};
    const today = new Date();
    documents.forEach((doc) => {
      const { dateFields } = groupPlaceholders(doc.uniquePlaceholders, metaMap);
      if (dateFields.year && dateFields.month && dateFields.day) dates[doc.documentId] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`;
      else if (dateFields.year && dateFields.month) dates[doc.documentId] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}`;
      else if (dateFields.year) dates[doc.documentId] = today.getFullYear().toString();
    });
    return dates;
  });

  // Auto-save
  const [localDraftId, setLocalDraftId] = useState<number | null>(draftId || null);
  const currentFormDataForSave = React.useMemo(() => ({ type: 'consolidated', templates: documents.map(d => ({ id: d.documentId, name: d.documentName, formData: d.formData })), data: { common: commonFormData, documents: documentFormData }, lastModified: new Date().toISOString() }), [commonFormData, documentFormData, documents]);
  const handleDraftCreated = React.useCallback((id: number) => { setLocalDraftId(id); onDraftChange?.(id); }, [onDraftChange]);
  const { status: saveStatus, lastSaved } = useAutoSave({ draftId: localDraftId, formData: currentFormDataForSave, enabled: enableAutoSave, onDraftCreated: handleDraftCreated });

  // Handlers
  const handleCommonFieldChange = (p: string, v: string) => setCommonFormData((prev) => ({ ...prev, [p]: v }));
  const handleDocumentFieldChange = (docId: string, p: string, v: string) => setDocumentFormData((prev) => ({ ...prev, [docId]: { ...prev[docId], [p]: v } }));

  const handleCommonDateChange = (value: string) => {
    const { dateFields } = groupPlaceholders(commonFields.map(f => f.placeholder), metaMap);
    setCommonDateValue(value);
    if (!value) return;
    const updates: Record<string, string> = {};
    if (dateFields.year && dateFields.month && dateFields.day && value.includes("-")) { const d = new Date(value); updates[dateFields.year] = d.getFullYear().toString(); updates[dateFields.month] = (d.getMonth()+1).toString().padStart(2,"0"); updates[dateFields.day] = d.getDate().toString().padStart(2,"0"); }
    else if (dateFields.year && dateFields.month && value.includes("-")) { const [y,m] = value.split("-"); updates[dateFields.year] = y; updates[dateFields.month] = m; }
    else if (dateFields.year) updates[dateFields.year] = value;
    setCommonFormData((prev) => ({ ...prev, ...updates }));
  };

  const handleDocumentDateChange = (docId: string, value: string) => {
    const doc = documents.find(d => d.documentId === docId); if (!doc) return;
    const { dateFields } = groupPlaceholders(doc.uniquePlaceholders, metaMap);
    setDocumentDateValues((prev) => ({ ...prev, [docId]: value }));
    if (!value) return;
    const updates: Record<string, string> = {};
    if (dateFields.year && dateFields.month && dateFields.day && value.includes("-")) { const d = new Date(value); updates[dateFields.year] = d.getFullYear().toString(); updates[dateFields.month] = (d.getMonth()+1).toString().padStart(2,"0"); updates[dateFields.day] = d.getDate().toString().padStart(2,"0"); }
    else if (dateFields.year && dateFields.month && value.includes("-")) { const [y,m] = value.split("-"); updates[dateFields.year] = y; updates[dateFields.month] = m; }
    else if (dateFields.year) updates[dateFields.year] = value;
    setDocumentFormData((prev) => ({ ...prev, [docId]: { ...prev[docId], ...updates } }));
  };

  const buildAllData = () => {
    const allData: Record<string, Record<string, string>> = {};
    documents.forEach((doc) => {
      allData[doc.documentId] = { ...commonFormData, ...documentFormData[doc.documentId] };
    });
    return allData;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emptyCommon = commonFields.filter(f => { const m = metaMap.get(f.placeholder); if (m?.fieldType === "checkbox") return false; if (m && !m.required) return false; return !commonFormData[f.placeholder]?.trim(); });
    if (emptyCommon.length > 0) { alert(t("DocumentsPage.placeholder_form.validation.empty_common_fields", { fields: emptyCommon.map(f => f.placeholder).join(", ") })); return; }
    for (const doc of documents) {
      const empty = doc.uniquePlaceholders.filter(p => { const m = metaMap.get(p); if (m?.fieldType === "checkbox") return false; if (m && !m.required) return false; return !documentFormData[doc.documentId]?.[p]?.trim(); });
      if (empty.length > 0) { alert(t("DocumentsPage.placeholder_form.validation.empty_document_fields", { documentName: doc.documentName, fields: empty.join(", ") })); return; }
    }
    onSubmit(buildAllData());
  };

  // ─── Render a rich field ──────────────────────────────────────────────

  const renderRichField = (placeholder: string, value: string, onChange: (v: string) => void, fieldMetaMap: Map<string, PlaceholderFieldMeta>) => {
    const meta = fieldMetaMap.get(placeholder);
    const label = formatLabel(placeholder, fieldMetaMap);
    const isRequired = meta ? meta.required : true;
    const helpText = meta?.helpText || "";

    if (meta) {
      const accentColor = FIELD_TYPE_COLORS[meta.fieldType] || FIELD_TYPE_COLORS.text;
      const FieldIcon = FIELD_ICON_MAP[meta.fieldType] || Type;
      return (
        <div key={placeholder} className="form-group">
          <label htmlFor={`field-${placeholder}`} className="flex items-center gap-2 text-sm font-medium text-foreground mb-1.5">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ backgroundColor: accentColor }}>
              <FieldIcon className="w-3 h-3" /><span className="capitalize">{meta.fieldType}</span>
            </span>
            <span>{label}</span>
            {isRequired && <span className="text-destructive">*</span>}
            {helpText && <HelpTooltip text={helpText} />}
          </label>
          {meta.fieldType === "dropdown" && meta.options.length > 0 ? (
            <select id={`field-${placeholder}`} value={value} onChange={(e) => onChange(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required={isRequired}>
              <option value="">{t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })}</option>
              {meta.options.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : meta.fieldType === "checkbox" ? (
            <label className="inline-flex items-center gap-3 h-10 px-3 py-2 rounded-md border border-border bg-card cursor-pointer hover:bg-muted/50 transition-colors select-none">
              <button type="button" onClick={() => onChange(value === "Yes" ? "No" : "Yes")}
                className={`relative w-10 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${value === "Yes" ? "bg-green-500" : "bg-muted"}`}>
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${value === "Yes" ? "translate-x-[18px]" : "translate-x-0.5"}`} />
              </button>
              <span className="text-sm text-foreground font-medium min-w-[24px]">{value === "Yes" ? "Yes" : "No"}</span>
            </label>
          ) : meta.fieldType === "date" ? (
            <input id={`field-${placeholder}`} type="date" value={value} onChange={(e) => onChange(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required={isRequired} />
          ) : meta.fieldType === "number" ? (
            <input id={`field-${placeholder}`} type="number" value={value} onChange={(e) => onChange(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground"
              placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })} required={isRequired} />
          ) : meta.fieldType === "textarea" ? (
            <textarea id={`field-${placeholder}`} value={value} onChange={(e) => onChange(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground resize-y min-h-[80px]"
              placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })} required={isRequired} />
          ) : (
            <input id={`field-${placeholder}`} type="text" value={value} onChange={(e) => onChange(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground"
              placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })} required={isRequired} />
          )}
          <p className="text-xs text-muted-foreground mt-1"><code className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded">${"{" + placeholder + "}"}</code></p>
        </div>
      );
    }

    // Legacy
    return (
      <div key={placeholder} className="form-group">
        <label htmlFor={`field-${placeholder}`} className="block text-sm font-medium text-foreground mb-1">{label}<span className="text-destructive ml-1">*</span></label>
        {shouldUseLegacyTextarea(placeholder) ? (
          <textarea id={`field-${placeholder}`} value={value} onChange={(e) => onChange(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground resize-y min-h-[80px]"
            placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })} required />
        ) : (
          <input id={`field-${placeholder}`} type={getLegacyInputType(placeholder)} value={value} onChange={(e) => onChange(e.target.value)}
            className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground"
            placeholder={t('DocumentsPage.placeholder_form.placeholder_text', { field: label.toLowerCase() })} required />
        )}
        <p className="text-xs text-muted-foreground mt-1"><code className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded">${"{" + placeholder + "}"}</code></p>
      </div>
    );
  };

  // ─── Layout ───────────────────────────────────────────────────────────

  const commonPlaceholders = commonFields.map(f => f.placeholder);
  const { dateFields: commonDateFields, otherFields: commonOtherFields } = groupPlaceholders(commonPlaceholders, metaMap);
  const hasCommonLegacyDateFields = !hasAnyBuilderMeta && Object.keys(commonDateFields).length > 0;

  return (
    <div className="w-full bg-card rounded-lg shadow-lg border border-border p-6" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="mb-6 flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-foreground mb-2">{t("DocumentsPage.placeholder_form.consolidated.title")}</h2>
          <p className="text-muted-foreground">{t("DocumentsPage.placeholder_form.consolidated.description")}</p>
          {hasAnyBuilderMeta && (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 bg-primary/5 border border-primary/20 rounded-lg">
              <Wand2 className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold text-primary">Template Builder</span>
              <span className="text-xs text-primary/70">Rich field types enabled</span>
            </div>
          )}
        </div>
        {enableAutoSave && (
          <div className="text-sm text-muted-foreground italic mt-1">
            {saveStatus === 'saving' && t("DocumentsPage.placeholder_form.auto_save.saving")}
            {saveStatus === 'saved' && lastSaved && <span className="text-green-600">({t("DocumentsPage.placeholder_form.auto_save.saved", { time: lastSaved.toLocaleTimeString() })})</span>}
            {saveStatus === 'error' && <span className="text-destructive">{t("DocumentsPage.placeholder_form.auto_save.error")}</span>}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Common fields */}
        {commonFields.length > 0 && (
          <div className="border border-primary/20 rounded-lg p-5 bg-primary/5">
            <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {t("DocumentsPage.placeholder_form.consolidated.common_fields_title")}
            </h3>
            <div className="space-y-4">
              {hasCommonLegacyDateFields && (
                <div className="form-group">
                  <label className="block text-sm font-medium text-foreground mb-1">{t("DocumentsPage.placeholder_form.consolidated.date_label")}<span className="text-destructive ml-1">*</span></label>
                  {commonDateFields.year && commonDateFields.month && commonDateFields.day ? (
                    <input type="date" value={commonDateValue} onChange={(e) => handleCommonDateChange(e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                  ) : commonDateFields.year && commonDateFields.month ? (
                    <input type="month" value={commonDateValue} onChange={(e) => handleCommonDateChange(e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                  ) : commonDateFields.year ? (
                    <input type="number" min="1900" max="2100" value={commonDateValue} onChange={(e) => handleCommonDateChange(e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" placeholder="YYYY" required />
                  ) : null}
                  <p className="text-xs text-muted-foreground mt-1">{t("DocumentsPage.placeholder_form.consolidated.applied_to_all_templates")}</p>
                </div>
              )}
              {commonOtherFields.map((p) => {
                const field = commonFields.find(f => f.placeholder === p);
                if (!field) return null;
                return renderRichField(p, commonFormData[p] || "", (v) => handleCommonFieldChange(p, v), metaMap);
              })}
            </div>
          </div>
        )}

        {/* Preview buttons */}
        {onPreviewDocument && (
          <div className="flex flex-wrap gap-2">
            {documents.map((doc) => (
              <button
                key={doc.documentId}
                type="button"
                onClick={() => {
                  const allData = buildAllData();
                  onPreviewDocument(doc.documentId, allData[doc.documentId] || {});
                }}
                disabled={isPreviewingDocumentId === doc.documentId}
                className="h-9 px-3 border border-[#9B9A30]/50 text-[#9B9A30] rounded-md hover:bg-[#9B9A30]/10 disabled:opacity-50"
              >
                {isPreviewingDocumentId === doc.documentId
                  ? t("DocumentsPage.preview_modal.loading_for_document", { documentName: doc.documentName })
                  : t("DocumentsPage.preview_modal.preview_document", { documentName: doc.documentName })}
              </button>
            ))}
          </div>
        )}

        {/* Document-specific fields */}
        {documents.map((doc, i) => {
          if (doc.uniquePlaceholders.length === 0) return null;
          const docMetaMap = new Map([...metaMap]);
          if (doc.placeholderMeta) doc.placeholderMeta.forEach(m => docMetaMap.set(m.key, m));
          const hasDocMeta = docMetaMap.size > 0;
          const { dateFields, otherFields } = groupPlaceholders(doc.uniquePlaceholders, docMetaMap);
          const hasLegacyDate = !hasDocMeta && Object.keys(dateFields).length > 0;

          return (
            <div key={doc.documentId} className="border border-border rounded-lg p-5 bg-muted/20">
              <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-muted text-foreground text-sm font-bold">{i + 1}</span>
                {doc.documentName}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">{t("DocumentsPage.placeholder_form.consolidated.additional_fields", { count: doc.uniquePlaceholders.length.toString(), plural: doc.uniquePlaceholders.length !== 1 ? "s" : "" })}</p>
              <div className="space-y-4">
                {hasLegacyDate && (
                  <div className="form-group">
                    <label className="block text-sm font-medium text-foreground mb-1">{t("DocumentsPage.placeholder_form.consolidated.date_label")}<span className="text-destructive ml-1">*</span></label>
                    {dateFields.year && dateFields.month && dateFields.day ? (
                      <input type="date" value={documentDateValues[doc.documentId] || ""} onChange={(e) => handleDocumentDateChange(doc.documentId, e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                    ) : dateFields.year && dateFields.month ? (
                      <input type="month" value={documentDateValues[doc.documentId] || ""} onChange={(e) => handleDocumentDateChange(doc.documentId, e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required />
                    ) : dateFields.year ? (
                      <input type="number" min="1900" max="2100" value={documentDateValues[doc.documentId] || ""} onChange={(e) => handleDocumentDateChange(doc.documentId, e.target.value)} className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" placeholder="YYYY" required />
                    ) : null}
                  </div>
                )}
                {otherFields.map(p => renderRichField(p, documentFormData[doc.documentId]?.[p] || "", (v) => handleDocumentFieldChange(doc.documentId, p, v), docMetaMap))}
              </div>
            </div>
          );
        })}

        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-border pt-6 mt-6">
          <button type="button" onClick={onCancel} className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors">{t("DocumentsPage.placeholder_form.consolidated.cancel_button")}</button>
          <button type="submit" className="w-full sm:w-auto px-6 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors">{t("DocumentsPage.placeholder_form.consolidated.generate_button", { count: documents.length.toString() })}</button>
        </div>
      </form>
    </div>
  );
};

export default ConsolidatedPlaceholderForm;