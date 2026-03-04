import React, { useState, useMemo, useCallback } from "react";
import { useAutoSave } from "../../hooks/useAutoSave";
import { CheckCircle2, Eye } from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";
import type { DocumentFormData } from "../../types/document";

interface DynamicPlaceholderFormProps {
  placeholders: string[];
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
  selectedDocumentFormData?: DocumentFormData;
  initialDraftId?: number | null;
  batchContext?: {
    templates: Array<{ id: string; name: string; formData: DocumentFormData }>;
    currentIndex: number;
    allData?: Record<number, Record<string, string>>;
  };
  enableAutoSave?: boolean;
  // eslint-disable-next-line no-unused-vars
  onDraftChange?: (id: number) => void;
}

// Helper functions defined OUTSIDE the component
const getDateFieldType = (
  placeholder: string
): "year" | "month" | "day" | null => {
  const lower = placeholder.toLowerCase();
  if (lower.includes("year")) return "year";
  if (lower.includes("month")) return "month";
  if (lower.includes("day")) return "day";
  return null;
};

const getMonthName = (
  month: number,
  language?: string,
  format: "long" | "short" = "long"
): string => {
  try {
    // Default to en-US if language is not provided or invalid
    const locale = (language || "").toLowerCase().startsWith("fr")
      ? "fr-FR"
      : "en-US";
    const date = new Date(2000, month - 1);
    return date.toLocaleString(locale, { month: format });
  } catch {
    return month.toString().padStart(2, "0");
  }
};

const groupPlaceholders = (placeholders: string[]) => {
  const dateFields: { year?: string; month?: string; day?: string } = {};
  const otherFields: string[] = [];

  placeholders.forEach((placeholder) => {
    const dateType = getDateFieldType(placeholder);
    if (dateType) {
      if (!dateFields[dateType]) {
        dateFields[dateType] = placeholder;
      } else {
        otherFields.push(placeholder);
      }
    } else {
      otherFields.push(placeholder);
    }
  });

  // If we don't have a year, we can't show a valid date picker in this UI.
  // Move any identified month/day fields back to otherFields so they are rendered as text inputs.
  if (!dateFields.year) {
    if (dateFields.month) {
      otherFields.push(dateFields.month);
      delete dateFields.month;
    }
    if (dateFields.day) {
      otherFields.push(dateFields.day);
      delete dateFields.day;
    }
  }

  return { dateFields, otherFields };
};

const getInitialDateValue = (
  placeholders: string[],
  initialData?: Record<string, string>
): string => {
  const { dateFields } = groupPlaceholders(placeholders);

  // If we have initial data, try to reconstruct the date from it first
  if (initialData) {
    if (dateFields.year && dateFields.month && dateFields.day) {
      const year = initialData[dateFields.year];
      const month = initialData[dateFields.month];
      const day = initialData[dateFields.day];
      if (year && month && day) {
        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      }
    } else if (dateFields.year && dateFields.month) {
      const year = initialData[dateFields.year];
      const month = initialData[dateFields.month];
      if (year && month) {
        return `${year}-${month.padStart(2, "0")}`;
      }
    } else if (dateFields.year) {
      const year = initialData[dateFields.year];
      if (year) {
        return year;
      }
    }
  }

  // Fallback to today's date (auto-population feature)
  const today = new Date();

  // If we have all three date fields, return full date (YYYY-MM-DD)
  if (dateFields.year && dateFields.month && dateFields.day) {
    const year = today.getFullYear();
    const month = (today.getMonth() + 1).toString().padStart(2, "0");
    const day = today.getDate().toString().padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  // If only year and month, return YYYY-MM
  else if (dateFields.year && dateFields.month) {
    const year = today.getFullYear();
    const month = (today.getMonth() + 1).toString().padStart(2, "0");
    return `${year}-${month}`;
  }
  // If only year, return YYYY
  else if (dateFields.year) {
    return today.getFullYear().toString();
  }

  return "";
};

const getInitialFormData = (
  placeholders: string[],
  userName?: string,
  language?: string
): Record<string, string> => {
  const initialData: Record<string, string> = {};
  placeholders.forEach((placeholder) => {
    initialData[placeholder] = "";
  });

  // Auto-populate date fields with today's date
  const { dateFields } = groupPlaceholders(placeholders);
  const today = new Date();

  if (dateFields.year) {
    initialData[dateFields.year] = today.getFullYear().toString();
  }
  if (dateFields.month) {
    const lower = dateFields.month.toLowerCase();
    if (lower.includes("full") || lower.includes("name")) {
      initialData[dateFields.month] = getMonthName(
        today.getMonth() + 1,
        language,
        "long"
      );
    } else if (lower.includes("short")) {
      initialData[dateFields.month] = getMonthName(
        today.getMonth() + 1,
        language,
        "short"
      );
    } else {
      initialData[dateFields.month] = (today.getMonth() + 1)
        .toString()
        .padStart(2, "0");
    }
  }
  if (dateFields.day) {
    initialData[dateFields.day] = today.getDate().toString().padStart(2, "0");
  }

  // Auto-populate creator/user name fields
  if (userName) {
    placeholders.forEach((placeholder) => {
      const lower = placeholder.toLowerCase();
      if (lower.includes("creator") && lower.includes("name")) {
        initialData[placeholder] = userName;
      }
      // Also handle other common variations
      if (
        lower === "author" ||
        lower === "created_by" ||
        lower === "user_name"
      ) {
        initialData[placeholder] = userName;
      }
    });
  }

  return initialData;
};

const DynamicPlaceholderForm: React.FC<DynamicPlaceholderFormProps> = ({
  placeholders,
  onSubmit,
  onCancel,
  templateName,
  isSubmitting = false,
  isPreviewing = false,
  onPreview,
  currentUserName,
  language,
  initialData,
  selectedDocumentFormData,
  batchContext,
  initialDraftId,
  enableAutoSave = true,
  onDraftChange,
}) => {
  const { t } = useLanguageContext();
  // Initialize form data with date fields pre-populated
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    if (initialData) return initialData;
    return getInitialFormData(placeholders, currentUserName, language);
  });

  // Initialize date value with draft data or today's date
  const [dateValue, setDateValue] = useState<string>(() =>
    getInitialDateValue(placeholders, initialData)
  );

  // Draft ID state for auto-save
  const [draftId, setDraftId] = useState<number | null>(initialDraftId || null);

  // Memoize form data for auto-save to prevent unnecessary re-renders
  const currentFormDataForSave = useMemo(() => {
    if (batchContext) {
      // Get existing draft data if resuming - preserve all previously saved data
      const existingData = batchContext.allData || {};

      return {
        type: 'batch-separate',
        templates: batchContext.templates,
        currentIndex: batchContext.currentIndex,
        data: {
          ...existingData,  // Preserve all previously saved data from other templates
          [batchContext.currentIndex]: formData  // Update current template data
        },
        lastModified: new Date().toISOString()
      };
    }
    return {
      type: 'single',
      templateName,
      data: formData,
      selectedDocumentFormData,
      lastModified: new Date().toISOString()
    };
  }, [formData, templateName, selectedDocumentFormData, batchContext]);

  // Callback for when draft is created
  const handleDraftCreated = useCallback((id: number) => {
    console.log("[DynamicPlaceholderForm] Draft created with ID:", id);
    setDraftId(id);
    if (onDraftChange) {
      onDraftChange(id);
    }
  }, [onDraftChange]);

  // Auto-save hook integration
  const { status: saveStatus, lastSaved } = useAutoSave({
    formData: currentFormDataForSave,
    enabled: enableAutoSave,
    draftId: draftId,
    onDraftCreated: handleDraftCreated,
  });

  const handleChange = (placeholder: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [placeholder]: value,
    }));
  };

  // Handle date change
  const handleDateChange = (
    value: string,
    dateFields: { year?: string; month?: string; day?: string }
  ) => {
    setDateValue(value);

    if (value) {
      const updates: Record<string, string> = {};

      // Check if we have full date (YYYY-MM-DD)
      if (
        dateFields.year &&
        dateFields.month &&
        dateFields.day &&
        value.includes("-")
      ) {
        const dateObj = new Date(value);
        updates[dateFields.year] = dateObj.getFullYear().toString();
        updates[dateFields.month] = (dateObj.getMonth() + 1)
          .toString()
          .padStart(2, "0");
        updates[dateFields.day] = dateObj.getDate().toString().padStart(2, "0");
      }
      // Check if we have month only (YYYY-MM)
      else if (
        dateFields.year &&
        dateFields.month &&
        !dateFields.day &&
        value.includes("-")
      ) {
        const [year, month] = value.split("-");
        updates[dateFields.year] = year;
        updates[dateFields.month] = month;
      }
      // Check if we have year only
      else if (dateFields.year && !dateFields.month && !dateFields.day) {
        updates[dateFields.year] = value;
      }

      setFormData((prev) => ({ ...prev, ...updates }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate that all fields are filled
    const emptyFields = placeholders.filter(
      (placeholder) => !formData[placeholder]?.trim()
    );

    if (emptyFields.length > 0) {
      alert(t('DocumentsPage.placeholder_form.validation_doc.required_fields', {
        fields: emptyFields.join(", ")
      }));
      return;
    }

    onSubmit(formData);
  };

  // Helper function to format placeholder name for display
  const formatPlaceholderLabel = (placeholder: string): string => {
    // Convert snake_case or camelCase to Title Case
    return placeholder
      .replace(/_/g, " ")
      .replace(/([A-Z])/g, " $1")
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ")
      .trim();
  };

  // Helper function to determine input type based on placeholder name
  const getInputType = (placeholder: string): string => {
    const lowerPlaceholder = placeholder.toLowerCase();

    if (lowerPlaceholder.includes("email")) return "email";
    if (lowerPlaceholder.includes("phone") || lowerPlaceholder.includes("tel"))
      return "tel";
    if (lowerPlaceholder.includes("date")) return "date";
    if (
      (lowerPlaceholder.includes("number") ||
        lowerPlaceholder.includes("amount") ||
        lowerPlaceholder.includes("price")) &&
      !lowerPlaceholder.includes("project")
    )
      return "number";
    if (
      lowerPlaceholder.includes("url") ||
      lowerPlaceholder.includes("website")
    )
      return "url";

    return "text";
  };

  // Helper function to determine if field should be textarea
  const shouldUseTextarea = (placeholder: string): boolean => {
    const lowerPlaceholder = placeholder.toLowerCase();
    return (
      lowerPlaceholder.includes("description") ||
      lowerPlaceholder.includes("address") ||
      lowerPlaceholder.includes("notes") ||
      lowerPlaceholder.includes("comments")
    );
  };

  return (
    <div
      className="w-full bg-card rounded-lg shadow-lg border border-border p-6"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-2xl font-bold text-foreground">
            {placeholders.length === 0
              ? t("DocumentsPage.placeholder_form.no_placeholders.title")
              : t("DocumentsPage.placeholder_form.title")}
          </h2>
          {/* Auto-save status indicator */}
          {enableAutoSave && (
            <div className="text-sm text-muted-foreground">
              {saveStatus === "saving" && (
                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#9B9A30]"></div>
                  {t('DocumentsPage.placeholder_form.auto_save_doc.saving')}
                </span>
              )}
              {saveStatus === "saved" && lastSaved && (
                <span className="text-green-600">
                  ✓ {t('DocumentsPage.placeholder_form.auto_save_doc.saved', {
                    time: new Date(lastSaved).toLocaleTimeString()
                  })}
                </span>
              )}
              {saveStatus === "error" && (
                <span className="text-destructive">
                  {t('DocumentsPage.placeholder_form.auto_save_doc.error')}
                </span>
              )}
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t('DocumentsPage.placeholder_form.template_label')}{" "}
          <span className="font-medium text-foreground">{templateName}</span>
        </p>
        {placeholders.length > 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            {t('DocumentsPage.placeholder_form.instructions', {
              count: placeholders.length.toString(),
              plural: placeholders.length !== 1 ? 's' : ''
            })}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        {/* Dynamic Form Fields */}
        {placeholders.length === 0 ? (
          <div className="flex flex-col text-xl text-center items-center text-muted-foreground py-10">
            <CheckCircle2 className="w-12 h-12 text-green-600" />
            <span>{t('DocumentsPage.placeholder_form.no_placeholders.main')}</span>
            <span>{t('DocumentsPage.placeholder_form.no_placeholders.sub')}</span>
          </div>
        ) : (
          <div className="space-y-4 mb-6">
            {/* Calculate grouped fields */}
            {(() => {
              const { dateFields, otherFields } = groupPlaceholders(placeholders);
              const hasDateFields = Object.keys(dateFields).length > 0;

              return (
                <>
                  {/* Render date picker if we have date fields */}
                  {hasDateFields && (
                    <div className="form-group">
                      <label
                        htmlFor="date-picker"
                        className="block text-sm font-medium text-foreground mb-1"
                      >
                        {t('DocumentsPage.placeholder_form.date_label')}
                        <span className="text-destructive ml-1">*</span>
                      </label>

                      {/* If we have all three date fields, use full date picker */}
                      {dateFields.year && dateFields.month && dateFields.day ? (
                        <input
                          id="date-picker"
                          type="date"
                          value={dateValue}
                          onChange={(e) =>
                            handleDateChange(e.target.value, dateFields)
                          }
                          className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
                          required
                        />
                      ) : dateFields.year && dateFields.month ? (
                        /* If only year and month, use month picker */
                        <input
                          id="date-picker"
                          type="month"
                          value={dateValue}
                          onChange={(e) =>
                            handleDateChange(e.target.value, dateFields)
                          }
                          className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
                          required
                        />
                      ) : dateFields.year ? (
                        /* If only year, use year picker */
                        <input
                          id="date-picker"
                          type="number"
                          min="1900"
                          max="2100"
                          value={dateValue}
                          onChange={(e) =>
                            handleDateChange(e.target.value, dateFields)
                          }
                          className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground"
                          placeholder="YYYY"
                          required
                        />
                      ) : null}

                      <p className="text-xs text-foreground/70 mt-1">
                        {t('DocumentsPage.placeholder_form.placeholders_label')}{" "}
                        {[
                          dateFields.year && (
                            <code
                              key="year"
                              className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded"
                            >
                              ${"{" + dateFields.year + "}"}
                            </code>
                          ),
                          dateFields.month && (
                            <code
                              key="month"
                              className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded"
                            >
                              ${"{" + dateFields.month + "}"}
                            </code>
                          ),
                          dateFields.day && (
                            <code
                              key="day"
                              className="bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded"
                            >
                              ${"{" + dateFields.day + "}"}
                            </code>
                          ),
                        ].filter(Boolean)}
                      </p>
                    </div>
                  )}

                  {/* Render other fields */}
                  {otherFields.map((placeholder) => (
                    <div key={placeholder} className="form-group ">
                      <label
                        htmlFor={`field-${placeholder}`}
                        className="block text-sm font-medium text-foreground mb-1"
                      >
                        {formatPlaceholderLabel(placeholder)}
                        <span className="text-destructive ml-1">*</span>
                      </label>

                      {shouldUseTextarea(placeholder) ? (
                        <textarea
                          id={`field-${placeholder}`}
                          value={formData[placeholder]}
                          onChange={(e) =>
                            handleChange(placeholder, e.target.value)
                          }
                          className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground resize-y min-h-[80px] placeholder:text-muted-foreground"
                          placeholder={t('DocumentsPage.placeholder_form.placeholder_text', {
                            field: formatPlaceholderLabel(placeholder).toLowerCase()
                          })}
                          required
                        />
                      ) : (
                        <input
                          id={`field-${placeholder}`}
                          type={getInputType(placeholder)}
                          value={formData[placeholder]}
                          onChange={(e) =>
                            handleChange(placeholder, e.target.value)
                          }
                          className="w-full h-10 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground placeholder:text-muted-foreground"
                          placeholder={t('DocumentsPage.placeholder_form.placeholder_text', {
                            field: formatPlaceholderLabel(placeholder).toLowerCase()
                          })}
                          required
                        />
                      )}

                      {/* Show placeholder name as helper text */}
                      <p className="text-xs text-foreground/70 mt-1">
                        {t('DocumentsPage.placeholder_form.placeholder_label')}{" "}
                        <code className=" bg-muted/50 dark:bg-foreground/10 px-1 py-0.5 rounded">
                          ${"{" + placeholder + "}"}
                        </code>
                      </p>
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-border pt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('DocumentsPage.placeholder_form.cancel_button')}
          </button>

          <button
            type="button"
            onClick={() => onPreview?.(formData)}
            disabled={isSubmitting || isPreviewing || !onPreview}
            className="w-full sm:w-48 h-10 border border-[#9B9A30]/50 text-[#9B9A30] bg-card rounded-lg font-medium hover:bg-[#9B9A30]/10 hover:border-[#9B9A30] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
            {isPreviewing ? (
              <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-foreground" />
              {t("DocumentsPage.preview_modal.loading")}
              </>
            ) : (
              <>
              <Eye className="w-4 h-4" />
              {t("DocumentsPage.table.preview")}
              </>
            )}

          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                {t('DocumentsPage.placeholder_form.generating_button')}
              </>
            ) : (
              t('DocumentsPage.placeholder_form.generate_button')
            )}
          </button>
        </div>
      </form>

    </div>
  );
};

export default DynamicPlaceholderForm;
