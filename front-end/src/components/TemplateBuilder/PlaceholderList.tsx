// components/TemplateBuilder/PlaceholderList.tsx
import { Pencil, Trash2, Sparkles } from "lucide-react";

interface PlaceholderField {
  key: string;
  label: string;
  fieldType: string;
  required: boolean;
  defaultValue: string;
  options: string[];
  helpText: string;
}

interface PlaceholderListProps {
  placeholders: PlaceholderField[];
  onEdit: (key: string) => void;
  onRemove: (key: string) => void;
}

const TYPE_CONFIG: Record<string, { color: string; gradient: string; icon: string; label: string }> = {
  text: { 
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", 
    gradient: "from-blue-500 to-blue-600",
    icon: "Aa",
    label: "Text" 
  },
  number: { 
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", 
    gradient: "from-emerald-500 to-emerald-600",
    icon: "#",
    label: "Number" 
  },
  date: { 
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300", 
    gradient: "from-amber-500 to-amber-600",
    icon: "📅",
    label: "Date" 
  },
  dropdown: { 
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300", 
    gradient: "from-purple-500 to-purple-600",
    icon: "▾",
    label: "Dropdown" 
  },
  checkbox: { 
    color: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300", 
    gradient: "from-rose-500 to-rose-600",
    icon: "☑",
    label: "Checkbox" 
  },
  textarea: { 
    color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300", 
    gradient: "from-cyan-500 to-cyan-600",
    icon: "¶",
    label: "Long Text" 
  },
};

export default function PlaceholderList({ placeholders, onEdit, onRemove }: PlaceholderListProps) {
  if (placeholders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center h-64">
        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4">
          <Sparkles className="w-10 h-10 text-slate-400 dark:text-slate-600" />
        </div>
        <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
          No Dynamic Fields Yet
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          Click the <span className="font-semibold text-blue-600 dark:text-blue-400">"Insert Field"</span> button in the toolbar to add dynamic placeholders to your template.
        </p>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2">
      {placeholders.map((field) => {
        const config = TYPE_CONFIG[field.fieldType] || TYPE_CONFIG.text;

        return (
          <div
            key={field.key}
            className="group relative bg-white dark:bg-slate-800 rounded-xl border-2 border-slate-200 dark:border-slate-700 p-3 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md transition-all duration-150"
          >
            {/* Color accent bar */}
            <div className={`absolute top-0 left-0 w-1 h-full rounded-l-xl bg-gradient-to-b ${config.gradient}`} />
            
            <div className="pl-2">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {field.label}
                    </span>
                    {field.required && (
                      <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/30 rounded border border-red-200 dark:border-red-900">
                        REQUIRED
                      </span>
                    )}
                  </div>
                  
                  {/* Key */}
                  <code className="text-xs text-slate-600 dark:text-slate-400 font-mono bg-slate-100 dark:bg-slate-900 px-2 py-1 rounded">
                    ${"{" + field.key + "}"}
                  </code>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onEdit(field.key)}
                    className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    title="Edit field"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Remove field "${field.label}"?`)) {
                        onRemove(field.key);
                      }
                    }}
                    className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    title="Remove field"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Type Badge */}
              <div className="flex items-center gap-2 mb-2">
                <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold ${config.color}`}>
                  <span>{config.icon}</span>
                  <span>{config.label}</span>
                </span>
              </div>

              {/* Additional Info */}
              {(field.defaultValue || field.helpText || field.options.length > 0) && (
                <div className="space-y-1.5 text-xs">
                  {field.defaultValue && (
                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-medium min-w-[60px]">Default:</span>
                      <span className="text-slate-700 dark:text-slate-300 truncate flex-1">
                        {field.defaultValue}
                      </span>
                    </div>
                  )}
                  
                  {field.options.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-medium min-w-[60px]">Options:</span>
                      <span className="text-slate-700 dark:text-slate-300 truncate flex-1">
                        {field.options.slice(0, 3).join(", ")}
                        {field.options.length > 3 && ` +${field.options.length - 3} more`}
                      </span>
                    </div>
                  )}
                  
                  {field.helpText && (
                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-medium min-w-[60px]">Help:</span>
                      <span className="text-slate-600 dark:text-slate-400 truncate flex-1 italic">
                        {field.helpText}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Summary Footer */}
      <div className="pt-3 mt-2 border-t-2 border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Total Fields
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {placeholders.length}
          </span>
        </div>
        
        <div className="flex items-center justify-between px-3 py-2 mt-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Required
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {placeholders.filter(p => p.required).length}
          </span>
        </div>
      </div>
    </div>
  );
}