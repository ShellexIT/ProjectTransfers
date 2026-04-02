// components/TemplateBuilder/PlaceholderList.tsx
import { useMemo } from "react";
import { Pencil, Trash2, Sparkles } from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";
import { useConfirm } from "../ui/ConfirmDialog";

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
  readonly placeholders: PlaceholderField[];
  readonly onEdit: (key: string) => void;
  readonly onRemove: (key: string) => void;
  /** When true, show skeleton cards instead of content */
  readonly loading?: boolean;
}

/**
 * Guard: if helpText is JSON-encoded metadata (sourceText/sourceOccurrence),
 * extract only the human-readable sourceText. Never display raw JSON.
 */
const sanitizeHelpText = (raw: string): string => {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as { sourceText?: string; sourceOccurrence?: number };
    // It was JSON metadata — show the source text or nothing
    return parsed.sourceText || "";
  } catch {
    // Not JSON — it's a real help string, show it
    return raw;
  }
};

export default function PlaceholderList({
  placeholders,
  onEdit,
  onRemove,
  loading = false,
}: PlaceholderListProps) {
  const { t } = useLanguageContext();
  const confirm = useConfirm();

  const TYPE_CONFIG: Record<string, { hue: string; icon: string; label: string }> = useMemo(
    () => ({
      text: { hue: "217, 91%, 60%", icon: "Aa", label: t("TemplateBuilder.placeholder_dialog.field_types.text") },
      number: { hue: "160, 84%, 39%", icon: "#", label: t("TemplateBuilder.placeholder_dialog.field_types.number") },
      date: { hue: "38, 92%, 50%", icon: "📅", label: t("TemplateBuilder.placeholder_dialog.field_types.date") },
      dropdown: { hue: "271, 76%, 53%", icon: "▾", label: t("TemplateBuilder.placeholder_dialog.field_types.dropdown") },
      checkbox: { hue: "347, 77%, 50%", icon: "☑", label: t("TemplateBuilder.placeholder_dialog.field_types.checkbox") },
      textarea: { hue: "189, 94%, 43%", icon: "¶", label: t("TemplateBuilder.placeholder_dialog.field_types.textarea") },
    }),
    [t]
  );

  /* ── Loading skeleton ── */
  if (loading) {
    return (
      <div className="p-3 space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border-2 border-border p-3">
            <div className="skeleton h-4 w-3/4 mb-2" />
            <div className="skeleton h-3 w-1/2 mb-3" />
            <div className="skeleton h-6 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  /* ── Empty state ── */
  if (placeholders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center h-64">
        <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mb-4">
          <Sparkles className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h4 className="text-sm font-semibold text-foreground mb-2">
          {t("TemplateBuilder.dynamic_fields.no_fields_yet")}
        </h4>
        <p className="text-xs text-muted-foreground max-w-xs">
          {t("TemplateBuilder.dynamic_fields.no_fields_description")}
        </p>
      </div>
    );
  }

  const handleRemove = async (field: PlaceholderField) => {
    const ok = await confirm({
      title: t("TemplateBuilder.placeholder_list.remove_confirm_title"),
      description: t("TemplateBuilder.placeholder_list.remove_confirm", { label: field.label }),
      confirmLabel: t("TemplateBuilder.placeholder_list.remove_action"),
      variant: "destructive",
    });
    if (ok) onRemove(field.key);
  };

  return (
    <div className="p-3 space-y-2">
      {placeholders.map((field) => {
        const config = TYPE_CONFIG[field.fieldType] || TYPE_CONFIG.text;
        const accentColor = `hsl(${config.hue})`;
        const displayHelpText = sanitizeHelpText(field.helpText);

        return (
          <div
            key={field.key}
            className="group relative bg-card rounded-xl border-2 border-border p-3
                       hover:border-muted-foreground/30 hover:shadow-md transition-all duration-150"
          >
            {/* Color accent bar */}
            <div
              className="absolute top-0 left-0 w-1 h-full rounded-l-xl"
              style={{ backgroundColor: accentColor }}
            />

            <div className="pl-2">
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0 overflow-hidden">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="text-base font-semibold text-foreground truncate"
                      title={field.label}
                    >
                      {field.label}
                    </span>
                    {field.required && (
                      <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-bold text-destructive bg-destructive/10 rounded border border-destructive/20">
                        {t("TemplateBuilder.dynamic_fields.required_badge")}
                      </span>
                    )}
                  </div>
                  <code
                    className="block text-xs text-muted-foreground font-mono bg-muted px-2 py-1 rounded truncate"
                    title={`\${${field.key}}`}
                  >
                    ${"{" + field.key + "}"}
                  </code>
                </div>

                {/* Actions — visible on hover */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onEdit(field.key)}
                    className="p-1.5 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                    title={t("TemplateBuilder.placeholder_list.edit")}
                    aria-label={`${t("TemplateBuilder.placeholder_list.edit")} ${field.label}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemove(field)}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    title={t("TemplateBuilder.placeholder_list.remove")}
                    aria-label={`${t("TemplateBuilder.placeholder_list.remove")} ${field.label}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Type Badge */}
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  <span>{config.icon}</span>
                  <span>{config.label}</span>
                </span>
              </div>

              {/* Additional Info — with helpText JSON guard */}
              {(field.defaultValue || displayHelpText || field.options.length > 0) && (
                <div className="space-y-1.5 text-xs">
                  {field.defaultValue && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">
                        {t("TemplateBuilder.placeholder_list.default")}
                      </span>
                      <span className="text-foreground truncate flex-1" title={field.defaultValue}>
                        {field.defaultValue}
                      </span>
                    </div>
                  )}
                  {field.options.length > 0 && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">
                        {t("TemplateBuilder.placeholder_list.options")}
                      </span>
                      <span
                        className="text-foreground truncate flex-1"
                        title={field.options.join(", ")}
                      >
                        {field.options.slice(0, 3).join(", ")}
                        {field.options.length > 3 &&
                          t("TemplateBuilder.placeholder_list.more_options", {
                            count: String(field.options.length - 3),
                          })}
                      </span>
                    </div>
                  )}
                  {displayHelpText && (
                    <div className="flex items-start gap-2 overflow-hidden">
                      <span className="text-muted-foreground font-medium min-w-[60px] flex-shrink-0">
                        {t("TemplateBuilder.placeholder_list.source")}
                      </span>
                      <span
                        className="text-muted-foreground truncate flex-1 italic"
                        title={displayHelpText}
                      >
                        "{displayHelpText}"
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
      <div className="pt-3 mt-2 border-t-2 border-border">
        <div className="flex items-center justify-between px-3 py-2 bg-muted/30 rounded-lg">
          <span className="text-xs font-semibold text-muted-foreground">
            {t("TemplateBuilder.dynamic_fields.total_fields")}
          </span>
          <span className="text-sm font-bold text-foreground">{placeholders.length}</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 mt-1">
          <span className="text-xs text-muted-foreground">
            {t("TemplateBuilder.dynamic_fields.required")}
          </span>
          <span className="text-xs font-semibold text-foreground">
            {placeholders.filter((p) => p.required).length}
          </span>
        </div>
      </div>
    </div>
  );
}