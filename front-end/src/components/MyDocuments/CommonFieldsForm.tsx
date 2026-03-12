import React, { useState } from 'react';
import {
  Info, Type, Hash, Calendar, ChevronDown, ToggleLeft, AlignLeft,
} from "lucide-react";
import type { RepeatedField, PlaceholderFieldMeta } from '../../types/document';

interface CommonFieldsFormProps {
  repeatedFields: RepeatedField[];
  placeholderMeta?: PlaceholderFieldMeta[] | null;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (data: Record<string, string>) => void;
  onCancel: () => void;
  templateNames: string[];
  currentUserName?: string;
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

const getLegacyInputType = (p: string): string => {
  const l = p.toLowerCase();
  if (l.includes('email')) return 'email'; if (l.includes('phone') || l.includes('tel')) return 'tel';
  if (l.includes('date')) return 'date';
  if (l.includes('number') || l.includes('amount') || l.includes('price')) return 'number';
  if (l.includes('url') || l.includes('website')) return 'url';
  return 'text';
};

const shouldUseLegacyTextarea = (p: string): boolean => {
  const l = p.toLowerCase();
  return l.includes('description') || l.includes('address') || l.includes('notes') || l.includes('comments');
};

const formatLabel = (p: string, m: Map<string, PlaceholderFieldMeta>): string => {
  const meta = m.get(p); if (meta?.label) return meta.label;
  return p.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ').trim();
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

const CommonFieldsForm: React.FC<CommonFieldsFormProps> = ({
  repeatedFields, placeholderMeta, onSubmit, onCancel, templateNames, currentUserName
}) => {
  const metaMap = React.useMemo(() => buildMetaMap(placeholderMeta), [placeholderMeta]);

  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const data: Record<string, string> = {};
    const today = new Date();
    repeatedFields.forEach(field => {
      const meta = metaMap.get(field.placeholder); const l = field.placeholder.toLowerCase();
      if (meta?.defaultValue) { data[field.placeholder] = meta.fieldType === "checkbox" ? (meta.defaultValue === "true" || meta.defaultValue === "Yes" ? "Yes" : "No") : meta.defaultValue; return; }
      if (meta?.fieldType === "checkbox") { data[field.placeholder] = "No"; return; }
      if (meta?.fieldType === "date") { data[field.placeholder] = `${today.getFullYear()}-${(today.getMonth()+1).toString().padStart(2,"0")}-${today.getDate().toString().padStart(2,"0")}`; return; }
      if (currentUserName && (l.includes('creator') || l.includes('author'))) { data[field.placeholder] = currentUserName; return; }
      data[field.placeholder] = '';
    });
    return data;
  });

  const handleChange = (p: string, v: string) => setFormData(prev => ({ ...prev, [p]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const empty = repeatedFields.filter(f => { const m = metaMap.get(f.placeholder); if (m?.fieldType === "checkbox") return false; if (m && !m.required) return false; return !formData[f.placeholder]?.trim(); });
    if (empty.length > 0) { alert(`Please fill in all required fields: ${empty.map(f => f.placeholder).join(', ')}`); return; }
    onSubmit(formData);
  };

  return (
    <div className="w-full bg-card rounded-lg shadow-lg border border-border p-6" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-foreground mb-2">Common Fields</h2>
        <p className="text-sm text-muted-foreground">These fields appear in multiple templates. Fill them once and they will be applied to all selected templates.</p>
        <div className="mt-3 p-3 bg-muted/30 border border-border rounded-lg">
          <p className="text-sm text-foreground font-medium">Templates affected:</p>
          <ul className="text-sm text-muted-foreground mt-1 list-disc list-inside">
            {templateNames.map(name => <li key={name}>{name}</li>)}
          </ul>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="space-y-4 mb-6">
          {repeatedFields.map((field) => {
            const meta = metaMap.get(field.placeholder);
            const label = formatLabel(field.placeholder, metaMap);
            const isRequired = meta ? meta.required : true;
            const helpText = meta?.helpText || "";
            const value = formData[field.placeholder] || "";

            return (
              <div key={field.placeholder} className="form-group">
                <label htmlFor={`field-${field.placeholder}`} className="flex items-center gap-2 text-sm font-medium text-foreground mb-1.5">
                  {meta && (() => { const FieldIcon = FIELD_ICON_MAP[meta.fieldType] || Type; return (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white" style={{ backgroundColor: FIELD_TYPE_COLORS[meta.fieldType] || FIELD_TYPE_COLORS.text }}>
                      <FieldIcon className="w-3 h-3" /><span className="capitalize">{meta.fieldType}</span>
                    </span>
                  ); })()}
                  <span>{label}</span>
                  {isRequired && <span className="text-destructive">*</span>}
                  {helpText && <HelpTooltip text={helpText} />}
                </label>

                {meta?.fieldType === "dropdown" && meta.options.length > 0 ? (
                  <select id={`field-${field.placeholder}`} value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required={isRequired}>
                    <option value="">Select {label.toLowerCase()}</option>
                    {meta.options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : meta?.fieldType === "checkbox" ? (
                  <label className="inline-flex items-center gap-3 h-10 px-3 py-2 rounded-md border border-border bg-card cursor-pointer hover:bg-muted/50 transition-colors select-none">
                    <button type="button" onClick={() => handleChange(field.placeholder, value === "Yes" ? "No" : "Yes")}
                      className={`relative w-10 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${value === "Yes" ? "bg-green-500" : "bg-muted"}`}>
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${value === "Yes" ? "translate-x-[18px]" : "translate-x-0.5"}`} />
                    </button>
                    <span className="text-sm text-foreground font-medium min-w-[24px]">{value === "Yes" ? "Yes" : "No"}</span>
                  </label>
                ) : meta?.fieldType === "date" ? (
                  <input id={`field-${field.placeholder}`} type="date" value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground" required={isRequired} />
                ) : meta?.fieldType === "number" ? (
                  <input id={`field-${field.placeholder}`} type="number" value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground"
                    placeholder={`Enter ${label.toLowerCase()}`} required={isRequired} />
                ) : meta?.fieldType === "textarea" ? (
                  <textarea id={`field-${field.placeholder}`} value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground resize-y min-h-[80px]"
                    placeholder={`Enter ${label.toLowerCase()}`} required={isRequired} />
                ) : shouldUseLegacyTextarea(field.placeholder) ? (
                  <textarea id={`field-${field.placeholder}`} value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground resize-y min-h-[80px]"
                    placeholder={`Enter ${label.toLowerCase()}`} required />
                ) : (
                  <input id={`field-${field.placeholder}`} type={getLegacyInputType(field.placeholder)} value={value} onChange={(e) => handleChange(field.placeholder, e.target.value)}
                    className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground"
                    placeholder={`Enter ${label.toLowerCase()}`} required />
                )}

                <p className="text-xs text-muted-foreground mt-1">
                  Used in: {field.templates.slice(0, 3).join(', ')}
                  {field.templates.length > 3 && ` and ${field.templates.length - 3} more`}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-border pt-6">
          <button type="button" onClick={onCancel} className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors">Cancel</button>
          <button type="submit" className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2">Save Common Fields</button>
        </div>
      </form>
    </div>
  );
};

export default CommonFieldsForm;