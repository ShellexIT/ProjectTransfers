// components/TemplateBuilder/PlaceholderDialog.tsx

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Info,
  Sparkles,
  Check,
  Type,
  Hash,
  Calendar,
  ChevronDown,
  ToggleLeft,
  AlignLeft,
  Palette,
} from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";

export interface PlaceholderConfig {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];
  helpText: string;
  chipColor: string;
}

interface PlaceholderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (_config: PlaceholderConfig) => void;
  initialData?: Partial<PlaceholderConfig>;
  existingKeys?: string[];
}

const FIELD_TYPE_ICON_COMPONENTS: Record<string, React.FC<{ className?: string }>> = {
  text: Type,
  number: Hash,
  date: Calendar,
  dropdown: ChevronDown,
  checkbox: ToggleLeft,
  textarea: AlignLeft,
};

export default function PlaceholderDialog({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  existingKeys = [],
}: PlaceholderDialogProps) {
  const { t } = useLanguageContext();

  const FIELD_TYPES = useMemo(
    () =>
      [
        {
          value: "text" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.text"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.text"),
          hue: "217, 91%, 60%",
        },
        {
          value: "number" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.number"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.number"),
          hue: "160, 84%, 39%",
        },
        {
          value: "date" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.date"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.date"),
          hue: "38, 92%, 50%",
        },
        {
          value: "dropdown" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.dropdown"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.dropdown"),
          hue: "271, 76%, 53%",
        },
        {
          value: "checkbox" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.checkbox"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.checkbox"),
          hue: "347, 77%, 50%",
        },
        {
          value: "textarea" as const,
          label: t("TemplateBuilder.placeholder_dialog.field_types.textarea"),
          description: t("TemplateBuilder.placeholder_dialog.field_type_descriptions.textarea"),
          hue: "189, 94%, 43%",
        },
      ] as const,
    [t]
  );

  const [config, setConfig] = useState<PlaceholderConfig>({
    key: "",
    label: "",
    fieldType: "text",
    required: true,
    defaultValue: "",
    options: [],
    helpText: "",
    chipColor: "#000000",
  });
  const [optionsText, setOptionsText] = useState("");
  const [error, setError] = useState("");
  const labelRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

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
          chipColor: initialData.chipColor || "#000000",
        });
        setOptionsText((initialData.options || []).join("\n"));
      } else {
        setConfig({
          key: "",
          label: "",
          fieldType: "text",
          required: true,
          defaultValue: "",
          options: [],
          helpText: "",
          chipColor: "#000000",
        });
        setOptionsText("");
      }
      setError("");
      setTimeout(() => labelRef.current?.focus(), 100);
    }
  }, [isOpen, initialData]);

  /* Keyboard: Escape to close, Cmd/Ctrl+Enter to submit */
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSubmit();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, config, optionsText]);

  /* Focus trap: keep Tab within dialog */
  useEffect(() => {
    if (!isOpen || !dialogRef.current) return;

    const dialog = dialogRef.current;
    const focusableSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    dialog.addEventListener("keydown", handleTab);
    return () => dialog.removeEventListener("keydown", handleTab);
  }, [isOpen]);

  const handleFieldTypeChange = (newType: PlaceholderConfig["fieldType"]) => {
    setConfig((prev) => {
      const updates: Partial<PlaceholderConfig> = { fieldType: newType };
      if (!initialData?.key) {
        if (newType === "checkbox") {
          updates.defaultValue =
            prev.defaultValue === "Yes" || prev.defaultValue === "No" ? prev.defaultValue : "";
        } else if (newType !== prev.fieldType) {
          updates.defaultValue = "";
        }
      }
      return { ...prev, ...updates };
    });
  };

  const handleLabelChange = (label: string) => {
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, "_")
      .substring(0, 50);
    setConfig((prev) => ({ ...prev, label, key: !initialData?.key ? key : prev.key }));
  };

  const handleSubmit = () => {
    if (!config.label.trim()) {
      setError(t("TemplateBuilder.placeholder_dialog.errors.label_required"));
      return;
    }
    if (!config.key.trim()) {
      setError(t("TemplateBuilder.placeholder_dialog.errors.key_required"));
      return;
    }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.key)) {
      setError(t("TemplateBuilder.placeholder_dialog.errors.key_format"));
      return;
    }
    if (!initialData?.key && existingKeys.includes(config.key)) {
      setError(t("TemplateBuilder.placeholder_dialog.errors.key_exists"));
      return;
    }
    if (config.fieldType === "dropdown") {
      const opts = optionsText
        .split("\n")
        .map((o) => o.trim())
        .filter(Boolean);
      if (opts.length === 0) {
        setError(t("TemplateBuilder.placeholder_dialog.errors.dropdown_options_required"));
        return;
      }
      config.options = opts;
    }
    onSubmit(config);
    onClose();
  };

  if (!isOpen) return null;

  const selectedType = FIELD_TYPES.find((ft) => ft.value === config.fieldType) || FIELD_TYPES[0];
  const accentColor = `hsl(${selectedType.hue})`;
  const IconComponent = FIELD_TYPE_ICON_COMPONENTS[config.fieldType] || Type;
  const currentOptions = optionsText
    .split("\n")
    .map((o) => o.trim())
    .filter(Boolean);

  const isMac = typeof navigator !== "undefined" && /Mac|iPod|iPhone|iPad/.test(navigator.userAgent);
  const submitShortcut = isMac ? "⌘↵" : "Ctrl+↵";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placeholder-dialog-title"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div
        ref={dialogRef}
        className="relative bg-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-border animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="p-6 text-white relative overflow-hidden" style={{ backgroundColor: accentColor }}>
          <div className="absolute inset-0 bg-white/10" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                <IconComponent className="w-6 h-6" />
              </div>
              <div>
                <h3 id="placeholder-dialog-title" className="text-xl font-bold">
                  {initialData?.key
                    ? t("TemplateBuilder.placeholder_dialog.edit_title")
                    : t("TemplateBuilder.placeholder_dialog.insert_title")}
                </h3>
                <p className="text-white/80 text-sm mt-0.5">{selectedType.description}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/20 transition-colors"
              aria-label={t("TemplateBuilder.placeholder_dialog.cancel")}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-12rem)]">
          {/* Label */}
          <div>
            <label htmlFor="placeholder-label" className="block text-sm font-semibold text-foreground mb-2">
              {t("TemplateBuilder.placeholder_dialog.field_label")}{" "}
              <span className="text-destructive">*</span>
            </label>
            <input
              ref={labelRef}
              id="placeholder-label"
              type="text"
              value={config.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder={t("TemplateBuilder.placeholder_dialog.field_label_placeholder")}
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                         focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
            />
          </div>

          {/* Key */}
          <div>
            <label htmlFor="placeholder-key" className="block text-sm font-semibold text-foreground mb-2">
              {t("TemplateBuilder.placeholder_dialog.variable_key")}{" "}
              <span className="text-destructive">*</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground font-mono font-semibold">{"${"}</span>
              <input
                id="placeholder-key"
                type="text"
                value={config.key}
                onChange={(e) => setConfig((prev) => ({ ...prev, key: e.target.value }))}
                placeholder={t("TemplateBuilder.placeholder_dialog.variable_key_placeholder")}
                className="flex-1 px-4 py-3 rounded-xl border-2 border-border bg-muted/30 text-foreground text-sm font-mono
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
              <span className="text-sm text-muted-foreground font-mono font-semibold">{"}"}</span>
            </div>
            <div className="flex items-start gap-2 mt-2 p-3 bg-primary/5 rounded-lg border border-primary/10">
              <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-xs text-primary">
                {t("TemplateBuilder.placeholder_dialog.variable_key_info")}{" "}
                <code className="font-mono font-semibold">
                  ${"{" + (config.key || "field_name") + "}"}
                </code>
              </p>
            </div>
          </div>

          {/* Field Type Grid */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-3">
              {t("TemplateBuilder.placeholder_dialog.field_type")}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {FIELD_TYPES.map((type) => {
                const isSelected = config.fieldType === type.value;
                const TypeIcon = FIELD_TYPE_ICON_COMPONENTS[type.value] || Type;
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => handleFieldTypeChange(type.value)}
                    className={`relative p-4 rounded-xl border-2 text-left transition-all duration-150 ${
                      isSelected
                        ? "border-transparent text-white shadow-lg scale-105"
                        : "border-border bg-card hover:border-muted-foreground/30 hover:scale-[1.02]"
                    }`}
                    style={isSelected ? { backgroundColor: `hsl(${type.hue})` } : undefined}
                    aria-pressed={isSelected}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <TypeIcon className="w-4 h-4" />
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

          {/* Chip Colour */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Palette className="w-4 h-4 text-muted-foreground" />
              <label className="text-sm font-semibold text-foreground">
                {t("TemplateBuilder.placeholder_dialog.chip_color") || "Chip colour"}
              </label>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Preset swatches — black is first (default) */}
              {[
                "#000000", // black (default)
                "#3b82f6", // blue
                "#10b981", // emerald
                "#f59e0b", // amber
                "#8b5cf6", // violet
                "#ef4444", // red
                "#06b6d4", // cyan
                "#f97316", // orange
                "#6b7280", // gray
              ].map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, chipColor: color }))}
                  title={color}
                  className={`w-8 h-8 rounded-lg border-2 transition-all
                    ${config.chipColor === color ? "border-foreground scale-110 shadow-md" : "border-border hover:border-muted-foreground"}`}
                  style={{ backgroundColor: color }}
                  aria-pressed={config.chipColor === color}
                />
              ))}
              {/* Custom colour picker */}
              <label
                className="w-8 h-8 rounded-lg border-2 border-dashed border-border hover:border-muted-foreground
                           flex items-center justify-center cursor-pointer transition-all overflow-hidden"
                title={t("TemplateBuilder.placeholder_dialog.chip_color_custom") || "Custom colour"}
              >
                <input
                  type="color"
                  value={config.chipColor || "#000000"}
                  onChange={(e) => setConfig((prev) => ({ ...prev, chipColor: e.target.value }))}
                  className="opacity-0 absolute w-px h-px"
                />
                <Palette className="w-4 h-4 text-muted-foreground pointer-events-none" />
              </label>
              {/* Show selected custom colour if not a preset */}
              {config.chipColor && !["#000000", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#f97316", "#6b7280"].includes(config.chipColor) && (
                <span
                  className="w-8 h-8 rounded-lg border-2 border-foreground scale-110 shadow-md inline-block"
                  style={{ backgroundColor: config.chipColor }}
                  title={config.chipColor}
                />
              )}
            </div>
            {/* Preview */}
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {t("TemplateBuilder.placeholder_dialog.chip_color_preview") || "Preview:"}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold"
                style={{
                  backgroundColor: config.chipColor || "#000000",
                  color: "#ffffff",
                }}
              >
                {"{" + (config.key || "field") + "}"}
              </span>
            </div>
          </div>

          {/* Dropdown Options */}
          {config.fieldType === "dropdown" && (
            <div className="animate-in slide-in-from-top duration-200">
              <label htmlFor="dropdown-options" className="block text-sm font-semibold text-foreground mb-2">
                {t("TemplateBuilder.placeholder_dialog.dropdown_options")}{" "}
                <span className="text-destructive">*</span>
              </label>
              <textarea
                id="dropdown-options"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                placeholder={t("TemplateBuilder.placeholder_dialog.dropdown_options_placeholder")}
                rows={5}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all
                           resize-none font-mono"
              />
              <p className="text-xs text-muted-foreground mt-2">
                {t("TemplateBuilder.placeholder_dialog.dropdown_options_hint")}
              </p>
            </div>
          )}

          {/* Required Toggle */}
          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, required: !prev.required }))}
            className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border
                       w-full text-left hover:bg-muted/50 transition-colors cursor-pointer"
            role="switch"
            aria-checked={config.required}
            aria-label={t("TemplateBuilder.placeholder_dialog.required_field")}
          >
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-accent-foreground mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-foreground">
                  {t("TemplateBuilder.placeholder_dialog.required_field")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("TemplateBuilder.placeholder_dialog.required_field_description")}
                </p>
              </div>
            </div>
            <div
              className="relative w-14 h-7 rounded-full transition-colors duration-200 ease-in-out flex-shrink-0"
              style={{ backgroundColor: config.required ? accentColor : "hsl(var(--muted))" }}
            >
              <span
                className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                  config.required ? "translate-x-7" : "translate-x-0.5"
                }`}
              />
            </div>
          </button>

          {/* Default Value */}
          <div>
            <label htmlFor="default-value" className="block text-sm font-semibold text-foreground mb-2">
              {t("TemplateBuilder.placeholder_dialog.default_value")}{" "}
              <span className="text-muted-foreground text-xs font-normal">
                {t("TemplateBuilder.placeholder_dialog.default_value_optional")}
              </span>
            </label>

            {config.fieldType === "checkbox" ? (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-border bg-background">
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      defaultValue: prev.defaultValue === "Yes" ? "No" : "Yes",
                    }))
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors duration-200 flex-shrink-0 ${
                    config.defaultValue === "Yes"
                      ? "bg-[var(--success)]"
                      : "bg-muted border border-border"
                  }`}
                  role="switch"
                  aria-checked={config.defaultValue === "Yes"}
                >
                  <span
                    className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                      config.defaultValue === "Yes" ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
                <span className="text-sm text-foreground font-medium">
                  {config.defaultValue === "Yes"
                    ? t("TemplateBuilder.placeholder_dialog.checkbox_yes")
                    : t("TemplateBuilder.placeholder_dialog.checkbox_no")}
                </span>
              </div>
            ) : config.fieldType === "dropdown" && currentOptions.length > 0 ? (
              <select
                id="default-value"
                value={config.defaultValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              >
                <option value="">{t("TemplateBuilder.placeholder_dialog.no_default")}</option>
                {currentOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : config.fieldType === "date" ? (
              <input
                id="default-value"
                type="date"
                value={config.defaultValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
            ) : config.fieldType === "number" ? (
              <input
                id="default-value"
                type="number"
                value={config.defaultValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
                placeholder={t("TemplateBuilder.placeholder_dialog.default_value_placeholder")}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
            ) : config.fieldType === "textarea" ? (
              <textarea
                id="default-value"
                value={config.defaultValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
                placeholder={t("TemplateBuilder.placeholder_dialog.default_value_placeholder")}
                rows={3}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all resize-none"
              />
            ) : (
              <input
                id="default-value"
                type="text"
                value={config.defaultValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, defaultValue: e.target.value }))}
                placeholder={t("TemplateBuilder.placeholder_dialog.default_value_placeholder")}
                className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
            )}
          </div>

          {/* Help Text */}
          <div>
            <label htmlFor="help-text" className="block text-sm font-semibold text-foreground mb-2">
              {t("TemplateBuilder.placeholder_dialog.help_text")}{" "}
              <span className="text-muted-foreground text-xs font-normal">
                {t("TemplateBuilder.placeholder_dialog.default_value_optional")}
              </span>
            </label>
            <input
              id="help-text"
              type="text"
              value={config.helpText}
              onChange={(e) => setConfig((prev) => ({ ...prev, helpText: e.target.value }))}
              placeholder={t("TemplateBuilder.placeholder_dialog.help_text_placeholder")}
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background text-foreground text-sm
                         focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="p-4 bg-destructive/5 border-2 border-destructive/20 rounded-xl animate-in slide-in-from-top duration-200">
              <p className="text-sm text-destructive font-medium">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-border bg-muted/30">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-semibold rounded-xl border-2 border-border text-foreground
                       hover:bg-muted transition-colors"
          >
            {t("TemplateBuilder.placeholder_dialog.cancel")}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl text-white
                       transition-all hover:shadow-lg hover:scale-105 active:scale-95"
            style={{ backgroundColor: accentColor }}
          >
            <span>
              {initialData?.key
                ? t("TemplateBuilder.placeholder_dialog.update_field")
                : t("TemplateBuilder.placeholder_dialog.insert_field")}
            </span>
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded bg-white/20">
              {submitShortcut}
            </kbd>
          </button>
        </div>
      </div>
    </div>
  );
}