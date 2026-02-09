// components/TemplateBuilder/PlaceholderDialog.tsx
import { useState, useEffect, useRef } from "react";
import { X, Info, Sparkles, Check } from "lucide-react";

export interface PlaceholderConfig {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];
  helpText: string;
}

interface PlaceholderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (config: PlaceholderConfig) => void;
  initialData?: Partial<PlaceholderConfig>;
  existingKeys?: string[];
}

const FIELD_TYPES = [
  { 
    value: "text" as const, 
    label: "Text", 
    icon: "Aa",
    description: "Single line text input",
    color: "from-blue-500 to-blue-600"
  },
  { 
    value: "number" as const, 
    label: "Number", 
    icon: "#",
    description: "Numeric input only",
    color: "from-emerald-500 to-emerald-600"
  },
  { 
    value: "date" as const, 
    label: "Date", 
    icon: "📅",
    description: "Date picker",
    color: "from-amber-500 to-amber-600"
  },
  { 
    value: "dropdown" as const, 
    label: "Dropdown", 
    icon: "▾",
    description: "Select from list",
    color: "from-purple-500 to-purple-600"
  },
  { 
    value: "checkbox" as const, 
    label: "Checkbox", 
    icon: "☑",
    description: "Yes/No toggle",
    color: "from-rose-500 to-rose-600"
  },
  { 
    value: "textarea" as const, 
    label: "Long Text", 
    icon: "¶",
    description: "Multi-line text",
    color: "from-cyan-500 to-cyan-600"
  },
] as const;

export default function PlaceholderDialog({
  isOpen, onClose, onSubmit, initialData, existingKeys = [],
}: PlaceholderDialogProps) {
  const [config, setConfig] = useState<PlaceholderConfig>({
    key: "", label: "", fieldType: "text", required: true, defaultValue: "", options: [], helpText: "",
  });
  const [optionsText, setOptionsText] = useState("");
  const [error, setError] = useState("");
  const labelRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setConfig({
          key: initialData.key || "", 
          label: initialData.label || "",
          fieldType: initialData.fieldType || "text", 
          required: initialData.required ?? true,
          defaultValue: initialData.defaultValue || "", 
          options: initialData.options || [],
          helpText: initialData.helpText || "",
        });
        setOptionsText((initialData.options || []).join("\n"));
      } else {
        setConfig({ 
          key: "", label: "", fieldType: "text", required: true, 
          defaultValue: "", options: [], helpText: "" 
        });
        setOptionsText("");
      }
      setError("");
      setTimeout(() => labelRef.current?.focus(), 100);
    }
  }, [isOpen, initialData]);

  const handleLabelChange = (label: string) => {
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, "_")
      .substring(0, 50);
    setConfig((prev) => ({ 
      ...prev, 
      label, 
      key: !initialData?.key ? key : prev.key 
    }));
  };

  const handleSubmit = () => {
    if (!config.label.trim()) { 
      setError("Label is required"); 
      return; 
    }
    if (!config.key.trim()) { 
      setError("Key is required"); 
      return; 
    }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.key)) {
      setError("Key must start with a letter and contain only letters, numbers, and underscores"); 
      return;
    }
    if (!initialData?.key && existingKeys.includes(config.key)) { 
      setError("This key already exists. Please use a different name."); 
      return; 
    }
    if (config.fieldType === "dropdown") {
      const opts = optionsText.split("\n").map((o) => o.trim()).filter(Boolean);
      if (opts.length === 0) { 
        setError("Dropdown fields need at least one option"); 
        return; 
      }
      config.options = opts;
    }
    onSubmit(config);
    onClose();
  };

  if (!isOpen) return null;

  const selectedType = FIELD_TYPES.find(t => t.value === config.fieldType) || FIELD_TYPES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200">
        {/* Header with gradient */}
        <div className={`bg-gradient-to-r ${selectedType.color} p-6 text-white relative overflow-hidden`}>
          <div className="absolute inset-0 bg-white/10 backdrop-blur-sm" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl">
                {selectedType.icon}
              </div>
              <div>
                <h3 className="text-xl font-bold">
                  {initialData?.key ? "Edit Dynamic Field" : "Insert Dynamic Field"}
                </h3>
                <p className="text-white/80 text-sm mt-0.5">
                  {selectedType.description}
                </p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-12rem)]">
          {/* Label */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Field Label <span className="text-red-500">*</span>
            </label>
            <input
              ref={labelRef} 
              type="text" 
              value={config.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="e.g., Client Name, Invoice Number, Due Date"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Key */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Variable Key <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500 dark:text-slate-400 font-mono font-semibold">${"{"}</span>
              <input
                type="text" 
                value={config.key}
                onChange={(e) => setConfig((prev) => ({ ...prev, key: e.target.value }))}
                placeholder="client_name"
                className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
              <span className="text-sm text-slate-500 dark:text-slate-400 font-mono font-semibold">{"}"}</span>
            </div>
            <div className="flex items-start gap-2 mt-2 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-100 dark:border-blue-900">
              <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-700 dark:text-blue-300">
                This is how the field will appear in your template: <code className="font-mono font-semibold">${"{" + (config.key || "field_name") + "}"}</code>
              </p>
            </div>
          </div>

          {/* Field Type */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Field Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {FIELD_TYPES.map((type) => (
                <button
                  key={type.value} 
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, fieldType: type.value }))}
                  className={`
                    relative p-4 rounded-xl border-2 text-left transition-all duration-150
                    ${config.fieldType === type.value
                      ? `border-transparent bg-gradient-to-br ${type.color} text-white shadow-lg scale-105`
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:scale-102"
                    }
                  `}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{type.icon}</span>
                    <span className="font-semibold text-sm">{type.label}</span>
                  </div>
                  <p className={`text-xs ${config.fieldType === type.value ? "text-white/80" : "text-slate-500 dark:text-slate-400"}`}>
                    {type.description}
                  </p>
                  {config.fieldType === type.value && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-white/30 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Dropdown options */}
          {config.fieldType === "dropdown" && (
            <div className="animate-in slide-in-from-top duration-200">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Dropdown Options <span className="text-red-500">*</span>
              </label>
              <textarea
                value={optionsText} 
                onChange={(e) => setOptionsText(e.target.value)}
                placeholder={"Option 1\nOption 2\nOption 3"}
                rows={5}
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all resize-none font-mono"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Enter one option per line
              </p>
            </div>
          )}

          {/* Required toggle */}
          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-amber-500 mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Required Field
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Users must fill this field before generating the document
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfig((prev) => ({ ...prev, required: !prev.required }))}
              className={`
                relative w-14 h-7 rounded-full transition-colors duration-200 ease-in-out
                ${config.required ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"}
              `}
            >
              <span className={`
                absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out
                ${config.required ? "translate-x-7" : "translate-x-0.5"}
              `} />
            </button>
          </div>

          {/* Default value */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Default Value <span className="text-slate-400 text-xs font-normal">(Optional)</span>
            </label>
            <input
              type="text" 
              value={config.defaultValue}
              onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
              placeholder="Pre-fill with this value"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Help text */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Help Text <span className="text-slate-400 text-xs font-normal">(Optional)</span>
            </label>
            <input
              type="text" 
              value={config.helpText}
              onChange={(e) => setConfig((prev) => ({ ...prev, helpText: e.target.value }))}
              placeholder="Helpful instructions or examples"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 border-2 border-red-200 dark:border-red-900 rounded-xl animate-in slide-in-from-top duration-200">
              <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <button 
            type="button" 
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-semibold rounded-xl border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button 
            type="button" 
            onClick={handleSubmit}
            className={`
              px-6 py-2.5 text-sm font-semibold rounded-xl text-white transition-all
              bg-gradient-to-r ${selectedType.color} hover:shadow-lg hover:scale-105
            `}
          >
            {initialData?.key ? "Update Field" : "Insert Field"}
          </button>
        </div>
      </div>
    </div>
  );
}