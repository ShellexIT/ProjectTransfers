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
  // eslint-disable-next-line no-unused-vars
  onSubmit: (config: PlaceholderConfig) => void;
  initialData?: Partial<PlaceholderConfig>;
  existingKeys?: string[];
}

// Each field type has a unique hue so the dialog header & buttons change color.
// We use HSL inline styles instead of Tailwind gradient classes so they
// respect the theme and don't require hardcoded colors.
const FIELD_TYPES = [
  { value: "text" as const, label: "Text", icon: "Aa", description: "Single line text input",
    hue: "217, 91%, 60%" },       // blue-ish
  { value: "number" as const, label: "Number", icon: "#", description: "Numeric input only",
    hue: "160, 84%, 39%" },       // emerald-ish
  { value: "date" as const, label: "Date", icon: "📅", description: "Date picker",
    hue: "38, 92%, 50%" },        // amber-ish
  { value: "dropdown" as const, label: "Dropdown", icon: "▾", description: "Select from list",
    hue: "271, 76%, 53%" },       // purple-ish
  { value: "checkbox" as const, label: "Checkbox", icon: "☑", description: "Yes/No toggle",
    hue: "347, 77%, 50%" },       // rose-ish
  { value: "textarea" as const, label: "Long Text", icon: "¶", description: "Multi-line text",
    hue: "189, 94%, 43%" },       // cyan-ish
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
          key: initialData.key || "", label: initialData.label || "",
          fieldType: initialData.fieldType || "text", required: initialData.required ?? true,
          defaultValue: initialData.defaultValue || "", options: initialData.options || [],
          helpText: initialData.helpText || "",
        });
        setOptionsText((initialData.options || []).join("\n"));
      } else {
        setConfig({ key: "", label: "", fieldType: "text", required: true, defaultValue: "", options: [], helpText: "" });
        setOptionsText("");
      }
      setError("");
      setTimeout(() => labelRef.current?.focus(), 100);
    }
  }, [isOpen, initialData]);

  const handleLabelChange = (label: string) => {
    const key = label.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, "_").substring(0, 50);
    setConfig((prev) => ({ ...prev, label, key: !initialData?.key ? key : prev.key }));
  };

  const handleSubmit = () => {
    if (!config.label.trim()) { setError("Label is required"); return; }
    if (!config.key.trim()) { setError("Key is required"); return; }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.key)) {
      setError("Key must start with a letter and contain only letters, numbers, and underscores"); return;
    }
    if (!initialData?.key && existingKeys.includes(config.key)) {
      setError("This key already exists. Please use a different name."); return;
    }
    if (config.fieldType === "dropdown") {
      const opts = optionsText.split("\n").map((o) => o.trim()).filter(Boolean);
      if (opts.length === 0) { setError("Dropdown fields need at least one option"); return; }
      config.options = opts;
    }
    onSubmit(config);
    onClose();
  };

  if (!isOpen) return null;

  const selectedType = FIELD_TYPES.find(t => t.value === config.fieldType) || FIELD_TYPES[0];
  const accentColor = `hsl(${selectedType.hue})`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-border animate-in zoom-in-95 duration-200">

        {/* ── Header — solid accent color instead of gradient ── */}
        <div className="p-6 text-white relative overflow-hidden" style={{ backgroundColor: accentColor }}>
          <div className="absolute inset-0 bg-white/10" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl">
                {selectedType.icon}
              </div>
              <div>
                <h3 className="text-xl font-bold">
                  {initialData?.key ? "Edit Dynamic Field" : "Insert Dynamic Field"}
                </h3>
                <p className="text-white/80 text-sm mt-0.5">{selectedType.description}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/20 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-12rem)]">

          {/* Label */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              Field Label <span className="text-destructive">*</span>
            </label>
            <input ref={labelRef} type="text" value={config.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="e.g., Client Name, Invoice Number, Due Date"
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all" />
          </div>

          {/* Key */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              Variable Key <span className="text-destructive">*</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground font-mono font-semibold">${"{"}</span>
              <input type="text" value={config.key}
                onChange={(e) => setConfig((prev) => ({ ...prev, key: e.target.value }))}
                placeholder="client_name"
                className="flex-1 px-4 py-3 rounded-xl border-2 border-border bg-muted/30 text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all" />
              <span className="text-sm text-muted-foreground font-mono font-semibold">{"}"}</span>
            </div>
            <div className="flex items-start gap-2 mt-2 p-3 bg-primary/5 rounded-lg border border-primary/10">
              <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-xs text-primary">
                This is how the field will appear in your template: <code className="font-mono font-semibold">${"{" + (config.key || "field_name") + "}"}</code>
              </p>
            </div>
          </div>

          {/* Field Type Grid */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-3">Field Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {FIELD_TYPES.map((type) => {
                const isSelected = config.fieldType === type.value;
                return (
                  <button key={type.value} type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, fieldType: type.value }))}
                    className={`relative p-4 rounded-xl border-2 text-left transition-all duration-150 ${
                      isSelected
                        ? "border-transparent text-white shadow-lg scale-105"
                        : "border-border bg-card hover:border-muted-foreground/30 hover:scale-[1.02]"
                    }`}
                    style={isSelected ? { backgroundColor: `hsl(${type.hue})` } : undefined}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{type.icon}</span>
                      <span className="font-semibold text-sm">{type.label}</span>
                    </div>
                    <p className={`text-xs ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
                      {type.description}
                    </p>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 bg-white/30 rounded-full flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dropdown Options */}
          {config.fieldType === "dropdown" && (
            <div className="animate-in slide-in-from-top duration-200">
              <label className="block text-sm font-semibold text-foreground mb-2">
                Dropdown Options <span className="text-destructive">*</span>
              </label>
              <textarea value={optionsText} onChange={(e) => setOptionsText(e.target.value)}
                placeholder={"Option 1\nOption 2\nOption 3"} rows={5}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all resize-none font-mono" />
              <p className="text-xs text-muted-foreground mt-2">Enter one option per line</p>
            </div>
          )}

          {/* Required Toggle */}
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-accent-foreground mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-foreground">Required Field</p>
                <p className="text-xs text-muted-foreground mt-0.5">Users must fill this field before generating the document</p>
              </div>
            </div>
            <button type="button" onClick={() => setConfig((prev) => ({ ...prev, required: !prev.required }))}
              className="relative w-14 h-7 rounded-full transition-colors duration-200 ease-in-out"
              style={{ backgroundColor: config.required ? accentColor : "hsl(var(--muted))" }}>
              <span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                config.required ? "translate-x-7" : "translate-x-0.5"
              }`} />
            </button>
          </div>

          {/* Default Value */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              Default Value <span className="text-muted-foreground text-xs font-normal">(Optional)</span>
            </label>
            <input type="text" value={config.defaultValue}
              onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
              placeholder="Pre-fill with this value"
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all" />
          </div>

          {/* Help Text */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              Help Text <span className="text-muted-foreground text-xs font-normal">(Optional)</span>
            </label>
            <input type="text" value={config.helpText}
              onChange={(e) => setConfig((prev) => ({ ...prev, helpText: e.target.value }))}
              placeholder="Helpful instructions or examples"
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all" />
          </div>

          {/* Error */}
          {error && (
            <div className="p-4 bg-destructive/5 border-2 border-destructive/20 rounded-xl animate-in slide-in-from-top duration-200">
              <p className="text-sm text-destructive font-medium">{error}</p>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-border bg-muted/30">
          <button type="button" onClick={onClose}
            className="px-6 py-2.5 text-sm font-semibold rounded-xl border-2 border-border text-foreground hover:bg-muted transition-colors">
            Cancel
          </button>
          <button type="button" onClick={handleSubmit}
            className="px-6 py-2.5 text-sm font-semibold rounded-xl text-white transition-all hover:shadow-lg hover:scale-105"
            style={{ backgroundColor: accentColor }}>
            {initialData?.key ? "Update Field" : "Insert Field"}
          </button>
        </div>
      </div>
    </div>
  );
}