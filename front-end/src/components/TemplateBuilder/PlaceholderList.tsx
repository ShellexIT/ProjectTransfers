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
  // eslint-disable-next-line no-unused-vars
  onEdit: (key: string) => void;
  // eslint-disable-next-line no-unused-vars
  onRemove: (key: string) => void;
}

// Each field type gets a unique accent hue (HSL) for the color bar and badge,
// while all other colors use CSS variables for theme compatibility.
const TYPE_CONFIG: Record<string, { hue: string; icon: string; label: string }> = {
  text:     { hue: "217, 91%, 60%", icon: "Aa", label: "Text" },
  number:   { hue: "160, 84%, 39%", icon: "#",  label: "Number" },
  date:     { hue: "38, 92%, 50%",  icon: "📅", label: "Date" },
  dropdown: { hue: "271, 76%, 53%", icon: "▾",  label: "Dropdown" },
  checkbox: { hue: "347, 77%, 50%", icon: "☑",  label: "Checkbox" },
  textarea: { hue: "189, 94%, 43%", icon: "¶",  label: "Long Text" },
};

export default function PlaceholderList({ placeholders, onEdit, onRemove }: PlaceholderListProps) {
  if (placeholders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center h-64">
        <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mb-4">
          <Sparkles className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h4 className="text-sm font-semibold text-foreground mb-2">No Dynamic Fields Yet</h4>
        <p className="text-xs text-muted-foreground max-w-xs">
          Click the <span className="font-semibold text-primary">"Insert Field"</span> button in the toolbar to add dynamic placeholders to your template.
        </p>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2">
      {placeholders.map((field) => {
        const config = TYPE_CONFIG[field.fieldType] || TYPE_CONFIG.text;
        const accentColor = `hsl(${config.hue})`;

        return (
          <div key={field.key}
            className="group relative bg-card rounded-xl border-2 border-border p-3 hover:border-muted-foreground/30 hover:shadow-md transition-all duration-150">

            {/* Color accent bar — uses inline hue */}
            <div className="absolute top-0 left-0 w-1 h-full rounded-l-xl" style={{ backgroundColor: accentColor }} />

            <div className="pl-2">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0 overflow-hidden">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-base font-semibold text-foreground truncate" title={field.label}>{field.label}</span>
                    {field.required && (
                      <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-bold text-destructive bg-destructive/10 rounded border border-destructive/20">
                        REQUIRED
                      </span>
                    )}
                  </div>
                  <code className="block text-xs text-muted-foreground font-mono bg-muted px-2 py-1 rounded truncate" title={`\${${field.key}}`}>
                    ${"{" + field.key + "}"}
                  </code>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button type="button" onClick={() => onEdit(field.key)}
                    className="p-1.5 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Edit field">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={() => { if (confirm(`Remove field "${field.label}"?`)) onRemove(field.key); }}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Remove field">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Type Badge — uses inline accent */}
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: accentColor }}>
                  <span>{config.icon}</span>
                  <span>{config.label}</span>
                </span>
              </div>

              {/* Additional Info */}
              {(field.defaultValue || field.helpText || field.options.length > 0) && (
                <div className="space-y-1.5 text-xs">
                  {field.defaultValue && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">Default:</span>
                      <span className="text-foreground truncate flex-1" title={field.defaultValue}>{field.defaultValue}</span>
                    </div>
                  )}
                  {field.options.length > 0 && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">Options:</span>
                      <span className="text-foreground truncate flex-1" title={field.options.join(", ")}>
                        {field.options.slice(0, 3).join(", ")}
                        {field.options.length > 3 && ` +${field.options.length - 3} more`}
                      </span>
                    </div>
                  )}
                  {field.helpText && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">Help:</span>
                      <span className="text-muted-foreground truncate flex-1 italic" title={field.helpText}>{field.helpText}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Summary Footer */}
      <div className="pt-3 mt-2 border-t-2 border-border">
        <div className="flex items-center justify-between px-3 py-2 bg-muted/30 rounded-lg">
          <span className="text-xs font-semibold text-muted-foreground">Total Fields</span>
          <span className="text-sm font-bold text-foreground">{placeholders.length}</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 mt-1">
          <span className="text-xs text-muted-foreground">Required</span>
          <span className="text-xs font-semibold text-foreground">{placeholders.filter(p => p.required).length}</span>
        </div>
      </div>
    </div>
  );
}