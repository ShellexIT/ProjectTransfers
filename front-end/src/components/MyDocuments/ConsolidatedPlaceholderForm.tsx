import React, { useState } from "react";
import type { RepeatedField } from "../../types/document";
import { useAutoSave } from "../../hooks/useAutoSave";
import { useLanguageContext } from "../../context/LanguageContext";
//import { all } from "axios";

interface DocumentPlaceholders {
  documentId: string;
  documentName: string;
  placeholders: string[];
  uniquePlaceholders: string[]; // Placeholders NOT in common fields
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
  initialData?: {
    common: Record<string, string>;
    documents: Record<string, Record<string, string>>;
  };
  draftId?: number;
  enableAutoSave?: boolean;
  // eslint-disable-next-line no-unused-vars
  onDraftChange?: (id: number) => void;
}

// Helper functions (same as DynamicPlaceholderForm)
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

  // If we don't have a year, move month/day to otherFields so they are rendered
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
  if (lowerPlaceholder.includes("url") || lowerPlaceholder.includes("website"))
    return "url";

  return "text";
};

const shouldUseTextarea = (placeholder: string): boolean => {
  const lowerPlaceholder = placeholder.toLowerCase();
  return (
    lowerPlaceholder.includes("description") ||
    lowerPlaceholder.includes("address") ||
    lowerPlaceholder.includes("notes") ||
    lowerPlaceholder.includes("comments")
  );
};

const formatPlaceholderLabel = (placeholder: string): string => {
  return placeholder
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
    .trim();
};

const ConsolidatedPlaceholderForm: React.FC<
  ConsolidatedPlaceholderFormProps
> = ({ commonFields, documents, onSubmit, onCancel, onPreviewDocument, isPreviewingDocumentId, currentUserName, initialData, draftId, enableAutoSave, onDraftChange }) => {
  const { t } = useLanguageContext();
  console.log("[ConsolidatedPlaceholderForm] Rendered");

  // Initialize form data for common fields
  const [commonFormData, setCommonFormData] = useState<Record<string, string>>(
    () => {
      // Always start with auto-filled data
      const initialDataMap: Record<string, string> = {};
      const today = new Date();

      commonFields.forEach((field) => {
        const placeholder = field.placeholder;
        const lowerField = placeholder.toLowerCase();

        if (
          currentUserName &&
          (lowerField.includes("creator") || lowerField.includes("author"))
        ) {
          initialDataMap[placeholder] = currentUserName;
        } else if (lowerField.includes("year")) {
          initialDataMap[placeholder] = today.getFullYear().toString();
        } else if (lowerField.includes("month")) {
          if (lowerField.includes("full") || lowerField.includes("name")) {
            initialDataMap[placeholder] = getMonthName(
              today.getMonth() + 1,
              undefined,
              "long"
            );
          } else if (lowerField.includes("short")) {
            initialDataMap[placeholder] = getMonthName(
              today.getMonth() + 1,
              undefined,
              "short"
            );
          } else {
            initialDataMap[placeholder] = (today.getMonth() + 1)
              .toString()
              .padStart(2, "0");
          }
        } else if (lowerField.includes("day")) {
          initialDataMap[placeholder] = today.getDate().toString().padStart(2, "0");
        } else {
          initialDataMap[placeholder] = "";
        }
      });

      // Overlay initialData if present
      if (initialData?.common) {
        Object.entries(initialData.common).forEach(([key, value]) => {
          if (value) initialDataMap[key] = value;
        });
      }
      return initialDataMap;
    }
  );


  // Initialize form data for document-specific fields
  const [documentFormData, setDocumentFormData] = useState<
    Record<string, Record<string, string>>
  >(() => {
    const initialDataMap: Record<string, Record<string, string>> = {};
    const today = new Date();

    documents.forEach((doc) => {
      initialDataMap[doc.documentId] = {};
      doc.uniquePlaceholders.forEach((placeholder) => {
        const lowerField = placeholder.toLowerCase();

        // Auto-populate similar to common fields
        if (
          currentUserName &&
          (lowerField.includes("creator") || lowerField.includes("author"))
        ) {
          initialDataMap[doc.documentId][placeholder] = currentUserName;
        } else if (lowerField.includes("year")) {
          initialDataMap[doc.documentId][placeholder] = today
            .getFullYear()
            .toString();
        } else if (lowerField.includes("month")) {
          if (lowerField.includes("full") || lowerField.includes("name")) {
            initialDataMap[doc.documentId][placeholder] = getMonthName(
              today.getMonth() + 1,
              doc.language,
              "long"
            );
          } else if (lowerField.includes("short")) {
            initialDataMap[doc.documentId][placeholder] = getMonthName(
              today.getMonth() + 1,
              doc.language,
              "short"
            );
          } else {
            initialDataMap[doc.documentId][placeholder] = (today.getMonth() + 1)
              .toString()
              .padStart(2, "0");
          }
        } else if (lowerField.includes("day")) {
          initialDataMap[doc.documentId][placeholder] = today
            .getDate()
            .toString()
            .padStart(2, "0");
        } else {
          initialDataMap[doc.documentId][placeholder] = "";
        }
      });

      // Overlay initialData if present for this document
      if (initialData?.documents?.[doc.documentId]) {
        Object.entries(initialData.documents[doc.documentId]).forEach(([key, value]) => {
          if (value) initialDataMap[doc.documentId][key] = value;
        });
      }
    });

    return initialDataMap;
  });



  // Date picker states for common fields
  const [commonDateValue, setCommonDateValue] = useState<string>(() => {
    const commonPlaceholders = commonFields.map((f) => f.placeholder);
    const { dateFields } = groupPlaceholders(commonPlaceholders);

    // Reconstruct from initialData common if available
    if (initialData?.common) {
      if (dateFields.year && dateFields.month && dateFields.day) {
        const year = initialData.common[dateFields.year];
        const month = initialData.common[dateFields.month];
        const day = initialData.common[dateFields.day];
        if (year && month && day) {
          return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
        }
      } else if (dateFields.year && dateFields.month) {
        const year = initialData.common[dateFields.year];
        const month = initialData.common[dateFields.month];
        if (year && month) {
          return `${year}-${month.padStart(2, "0")}`;
        }
      } else if (dateFields.year) {
        const year = initialData.common[dateFields.year];
        if (year) return year;
      }
    }

    const today = new Date();
    if (dateFields.year && dateFields.month && dateFields.day) {
      const year = today.getFullYear();
      const month = (today.getMonth() + 1).toString().padStart(2, "0");
      const day = today.getDate().toString().padStart(2, "0");
      return `${year}-${month}-${day}`;
    } else if (dateFields.year && dateFields.month) {
      const year = today.getFullYear();
      const month = (today.getMonth() + 1).toString().padStart(2, "0");
      return `${year}-${month}`;
    } else if (dateFields.year) {
      return today.getFullYear().toString();
    }

    return "";
  });

  // Date picker states for document-specific fields
  const [documentDateValues, setDocumentDateValues] = useState<
    Record<string, string>
  >(() => {
    const initialDates: Record<string, string> = {};

    documents.forEach((doc) => {
      const { dateFields } = groupPlaceholders(doc.uniquePlaceholders);

      // Reconstruct from initialData documents if available
      if (initialData?.documents?.[doc.documentId]) {
        const docData = initialData.documents[doc.documentId];
        if (dateFields.year && dateFields.month && dateFields.day) {
          const year = docData[dateFields.year];
          const month = docData[dateFields.month];
          const day = docData[dateFields.day];
          if (year && month && day) {
            initialDates[doc.documentId] = `${year}-${month.padStart(
              2,
              "0"
            )}-${day.padStart(2, "0")}`;
            return;
          }
        } else if (dateFields.year && dateFields.month) {
          const year = docData[dateFields.year];
          const month = docData[dateFields.month];
          if (year && month) {
            initialDates[doc.documentId] = `${year}-${month.padStart(2, "0")}`;
            return;
          }
        } else if (dateFields.year) {
          const year = docData[dateFields.year];
          if (year) {
            initialDates[doc.documentId] = year;
            return;
          }
        }
      }

      const today = new Date();
      if (dateFields.year && dateFields.month && dateFields.day) {
        const year = today.getFullYear();
        const month = (today.getMonth() + 1).toString().padStart(2, "0");
        const day = today.getDate().toString().padStart(2, "0");
        initialDates[doc.documentId] = `${year}-${month}-${day}`;
      } else if (dateFields.year && dateFields.month) {
        const year = today.getFullYear();
        const month = (today.getMonth() + 1).toString().padStart(2, "0");
        initialDates[doc.documentId] = `${year}-${month}`;
      } else if (dateFields.year) {
        initialDates[doc.documentId] = today.getFullYear().toString();
      }
    });

    return initialDates;
  });



  // Draft ID state for auto-save
  const [localDraftId, setLocalDraftId] = useState<number | null>(draftId || null);

  // Prepare data for auto-save
  const currentFormDataForSave = React.useMemo(() => {
    return {
      type: 'consolidated',
      templates: documents.map(d => ({
        id: d.documentId,
        name: d.documentName,
        formData: d.formData, // Save formData (options) so we can restore filename etc.
      })),
      data: {
        common: commonFormData,
        documents: documentFormData
      },
      lastModified: new Date().toISOString()
    };
  }, [commonFormData, documentFormData, documents]);

  // Callback for when draft is created
  const handleDraftCreated = React.useCallback((id: number) => {
    console.log("[ConsolidatedPlaceholderForm] Draft created with ID:", id);
    setLocalDraftId(id);
    if (onDraftChange) {
      onDraftChange(id);
    }
  }, [onDraftChange]);

  // Enable auto-save
  const { status: saveStatus, lastSaved } = useAutoSave({
    draftId: localDraftId,
    formData: currentFormDataForSave,
    enabled: enableAutoSave,
    onDraftCreated: handleDraftCreated
  });

  const handleCommonFieldChange = (placeholder: string, value: string) => {
    setCommonFormData((prev) => ({
      ...prev,
      [placeholder]: value,
    }));
  };

  const handleDocumentFieldChange = (
    documentId: string,
    placeholder: string,
    value: string
  ) => {
    setDocumentFormData((prev) => ({
      ...prev,
      [documentId]: {
        ...prev[documentId],
        [placeholder]: value,
      },
    }));
  };

  const handleCommonDateChange = (value: string) => {
    const commonPlaceholders = commonFields.map((f) => f.placeholder);
    const { dateFields } = groupPlaceholders(commonPlaceholders);

    setCommonDateValue(value);

    if (value) {
      const updates: Record<string, string> = {};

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
      } else if (
        dateFields.year &&
        dateFields.month &&
        !dateFields.day &&
        value.includes("-")
      ) {
        const [year, month] = value.split("-");
        updates[dateFields.year] = year;
        updates[dateFields.month] = month;
      } else if (dateFields.year && !dateFields.month && !dateFields.day) {
        updates[dateFields.year] = value;
      }

      setCommonFormData((prev) => ({ ...prev, ...updates }));
    }
  };

  const handleDocumentDateChange = (documentId: string, value: string) => {
    const doc = documents.find((d) => d.documentId === documentId);
    if (!doc) return;

    const { dateFields } = groupPlaceholders(doc.uniquePlaceholders);

    setDocumentDateValues((prev) => ({
      ...prev,
      [documentId]: value,
    }));

    if (value) {
      const updates: Record<string, string> = {};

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
      } else if (
        dateFields.year &&
        dateFields.month &&
        !dateFields.day &&
        value.includes("-")
      ) {
        const [year, month] = value.split("-");
        updates[dateFields.year] = year;
        updates[dateFields.month] = month;
      } else if (dateFields.year && !dateFields.month && !dateFields.day) {
        updates[dateFields.year] = value;
      }

      setDocumentFormData((prev) => ({
        ...prev,
        [documentId]: {
          ...prev[documentId],
          ...updates,
        },
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate common fields
    const emptyCommonFields = commonFields.filter(
      (field) => !commonFormData[field.placeholder]?.trim()
    );
    if (emptyCommonFields.length > 0) {
      alert(
        t("DocumentsPage.placeholder_form.validation.empty_common_fields", {
          fields: emptyCommonFields
            .map((f) => f.placeholder)
            .join(", ")
        })
      );
      return;
    }

    // Validate document-specific fields
    for (const doc of documents) {
      const emptyFields = doc.uniquePlaceholders.filter(
        (placeholder) =>
          !documentFormData[doc.documentId]?.[placeholder]?.trim()
      );

      if (emptyFields.length > 0) {
        alert(
          t("DocumentsPage.placeholder_form.validation.empty_document_fields", {
            documentName: doc.documentName,
            fields: emptyFields.join(", ")
          })
        );
        return;
      }
    }

    // Combine common and document-specific data
    // const allData: Record<string, Record<string, string>> = {};
    const allData = buildAllData();
    documents.forEach((doc) => {
      allData[doc.documentId] = {
        ...commonFormData, // Apply common fields to all documents
        ...documentFormData[doc.documentId], // Add document-specific fields
      };
    });
    
    onSubmit(allData);
  };

  const commonPlaceholders = commonFields.map((f) => f.placeholder);
  const { dateFields: commonDateFields, otherFields: commonOtherFields } =
    groupPlaceholders(commonPlaceholders);
  const hasCommonDateFields = Object.keys(commonDateFields).length > 0;

  const buildAllData = () => {
    const allData: Record<string, Record<string, string>> = {};
    documents.forEach((doc) => {
      allData[doc.documentId] = {
        ...commonFormData,
        ...documentFormData[doc.documentId],
      }
    });

    return allData;
  }

  return (
    <div
      className="w-full bg-white rounded-lg shadow-lg border border-gray-200 p-6 dark:bg-muted/40 dark:border-border"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      {/* Header */}
      <div className="mb-6 flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2 dark:text-foreground">
            {t("DocumentsPage.placeholder_form.consolidated.title")}
          </h2>
          <p className="text-gray-600 dark:text-gray-300">
            {t("DocumentsPage.placeholder_form.consolidated.description")}
          </p>
          <p className="text-xs text-gray-500  dark:text-gray-50 mt-2">
            {t("DocumentsPage.placeholder_form.note_labels")}
          </p>
        </div>
        {enableAutoSave && (
          <div className="text-sm text-gray-500 dark:text-gray-50 italic mt-1">
            {saveStatus === 'saving' && t("DocumentsPage.placeholder_form.auto_save.saving")}
            {saveStatus === 'saved' && lastSaved && (<span className="text-green-600">({t("DocumentsPage.placeholder_form.auto_save.saved", {
              time: lastSaved.toLocaleTimeString()})})</span>)}
            {saveStatus === 'error' && <span className="text-red-500">{t("DocumentsPage.placeholder_form.auto_save.error")}</span>}
          </div>
        )}
      </div>


      {/* Auto-Save Indicator */}
      {/* Auto-Save Indicator Removed */}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* COMMON FIELDS SECTION */}
        {commonFields.length > 0 && (
          <div className="border border-blue-200 rounded-lg p-5 bg-blue-100/30  dark:bg-blue-300/10 dark:border-border">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-foreground mb-3 flex items-center gap-2">
              <svg
                className="w-5 h-5 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {t("DocumentsPage.placeholder_form.consolidated.common_fields_title")}
            </h3>

            <div className="space-y-4">
              {/* Common Date Fields */}
              {hasCommonDateFields && (
                <div className="form-group">
                  <label
                    htmlFor="common-date-picker"
                    className="block text-sm font-medium text-foreground mb-1"
                  >
                    {t("DocumentsPage.placeholder_form.consolidated.date_label")}
                    <span className="text-red-500 ml-1">*</span>
                  </label>

                  {commonDateFields.year &&
                    commonDateFields.month &&
                    commonDateFields.day ? (
                    <input
                      id="common-date-picker"
                      type="date"
                      value={commonDateValue}
                      onChange={(e) => handleCommonDateChange(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background dark:bg-muted  dark:[color-scheme:dark]"
                      required
                    />
                  ) : commonDateFields.year && commonDateFields.month ? (
                    <input
                      id="common-date-picker"
                      type="month"
                      value={commonDateValue}
                      onChange={(e) => handleCommonDateChange(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300  dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background dark:bg-muted dark:[color-scheme:dark]"
                      required
                    />
                  ) : commonDateFields.year ? (
                    <input
                      id="common-date-picker"
                      type="number"
                      min="1900"
                      max="2100"
                      value={commonDateValue}
                      onChange={(e) => handleCommonDateChange(e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background  dark:bg-muted  dark:[color-scheme:dark]"
                      placeholder="YYYY"
                      required
                    />
                  ) : null}

                  <p className="text-xs text-gray-500 dark:text-foreground/60 mt-1">
                    {t("DocumentsPage.placeholder_form.consolidated.applied_to_all_templates")}
                  </p>
                </div>
              )}

              {/* Other Common Fields */}
              {commonOtherFields.map((placeholder) => {
                const field = commonFields.find(
                  (f) => f.placeholder === placeholder
                );
                if (!field) return null;

                return (
                  <div key={placeholder} className="form-group">
                    <label
                      htmlFor={`common-field-${placeholder}`}
                      className="block text-sm font-medium text-foreground mb-1"
                    >
                      {formatPlaceholderLabel(placeholder)}
                      <span className="text-red-500 ml-1">*</span>
                    </label>

                    {shouldUseTextarea(placeholder) ? (
                      <textarea
                        id={`common-field-${placeholder}`}
                        value={commonFormData[placeholder]}
                        onChange={(e) =>
                          handleCommonFieldChange(placeholder, e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background dark:bg-muted  resize-y min-h-[80px]"
                        placeholder={t("DocumentsPage.placeholder_form.placeholder_text", {
                          field: formatPlaceholderLabel(placeholder).toLowerCase()
                        })}
                        required
                      />
                    ) : (
                      <input
                        id={`common-field-${placeholder}`}
                        type={getInputType(placeholder)}
                        value={commonFormData[placeholder]}
                        onChange={(e) =>
                          handleCommonFieldChange(placeholder, e.target.value)
                        }
                        className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background dark:bg-muted "
                        placeholder={t("DocumentsPage.placeholder_form.placeholder_text", {
                          field: formatPlaceholderLabel(placeholder).toLowerCase()
                        })}
                        required
                      />
                    )}

                    <p className="text-xs text-gray-500 dark:text-foreground/60 mt-1">
                      {t("DocumentsPage.placeholder_form.consolidated.used_in")}:{" "}
                      {field.templates.slice(0, 2).join(", ")}
                      {field.templates.length > 2 && (
                        <>
                          {" "}
                          {t("DocumentsPage.placeholder_form.consolidated.and_more", {
                            extraCount: (field.templates.length - 2).toString()
                          })}
                        </>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {documents.map((doc) => (
            <button
              key={doc.documentId}
              type="button"
              onClick={() => {
                const allData = buildAllData();
                onPreviewDocument?.(doc.documentId, allData[doc.documentId] || {});
              }}
              disabled={!onPreviewDocument || isPreviewingDocumentId === doc.documentId}
              className="h-9 px-3 border border-[#9B9A30]/50 text-[#9B9A30] rounded-md hover:bg-[#9B9A30]/10 disabled:opacity-50"
            >
              {isPreviewingDocumentId === doc.documentId
                ? t("DocumentsPage.preview_modal.loading_for_document", { documentName: doc.documentName })
                : t("DocumentsPage.preview_modal.preview_document", { documentName: doc.documentName })}
            </button>
          ))}
        </div>

        {/* DOCUMENT-SPECIFIC FIELDS SECTION */}
        {documents.map((doc, docIndex) => {
          if (doc.uniquePlaceholders.length === 0) return null;

          const { dateFields, otherFields } = groupPlaceholders(
            doc.uniquePlaceholders
          );
          const hasDateFields = Object.keys(dateFields).length > 0;

          return (
            <div
              key={doc.documentId}
              className="border border-gray-200 rounded-lg p-5 bg-muted/20  dark:bg-white/5 dark:border-border"
            >
              <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-700 text-sm font-bold dark:border dark:border-background dark:bg-background dark:text-gray-300">
                  {docIndex + 1}
                </span>
                {doc.documentName}
              </h3>
              
        

              <div className="space-y-4">
                {/* Document Date Fields */}
                {hasDateFields && (
                  <div className="form-group">
                    <label
                      htmlFor={`date-picker-${doc.documentId}`}
                      className="block text-sm font-medium text-foreground  mb-1"
                    >
                      {t("DocumentsPage.placeholder_form.consolidated.date_label")}
                      <span className="text-red-500 ml-1">*</span>
                    </label>

                    {dateFields.year && dateFields.month && dateFields.day ? (
                      <input
                        id={`date-picker-${doc.documentId}`}
                        type="date"
                        value={documentDateValues[doc.documentId] || ""}
                        onChange={(e) =>
                          handleDocumentDateChange(
                            doc.documentId,
                            e.target.value
                          )
                        }
                        className="w-full h-10 px-3 border border-gray-300 text-foreground bg-white dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-white/5 dark:[color-scheme:dark]"
                        required
                      />
                    ) : dateFields.year && dateFields.month ? (
                      <input
                        id={`date-picker-${doc.documentId}`}
                        type="month"
                        value={documentDateValues[doc.documentId] || ""}
                        onChange={(e) =>
                          handleDocumentDateChange(
                            doc.documentId,
                            e.target.value
                          )
                        }
                        className="w-full h-10 px-3 border border-gray-300 text-foreground bg-white dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500  dark:[color-scheme:dark]"
                        required
                      />
                    ) : dateFields.year ? (
                      <input
                        id={`date-picker-${doc.documentId}`}
                        type="number"
                        min="1900"
                        max="2100"
                        value={documentDateValues[doc.documentId] || ""}
                        onChange={(e) =>
                          handleDocumentDateChange(
                            doc.documentId,
                            e.target.value
                          )
                        }
                        className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 5 dark:[color-scheme:dark]"
                        placeholder="YYYY"
                        required
                      />
                    ) : null}
                  </div>
                )}

                {/* Other Document Fields */}
                {otherFields.map((placeholder) => (
                  <div key={placeholder} className="form-group">
                    <label
                      htmlFor={`field-${doc.documentId}-${placeholder}`}
                      className="block text-sm font-medium text-foreground mb-1"
                    >
                      {formatPlaceholderLabel(placeholder)}
                      <span className="text-red-500 ml-1">*</span>
                    </label>

                    {shouldUseTextarea(placeholder) ? (
                      <textarea
                        id={`field-${doc.documentId}-${placeholder}`}
                        value={
                          documentFormData[doc.documentId]?.[placeholder] || ""
                        }
                        onChange={(e) =>
                          handleDocumentFieldChange(
                            doc.documentId,
                            placeholder,
                            e.target.value
                          )
                        }
                        
                        className="w-full px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500  resize-y min-h-[80px] bg-background dark:bg-muted "
                        placeholder={t("DocumentsPage.placeholder_form.placeholder_text", {
                          field: formatPlaceholderLabel(placeholder).toLowerCase()
                        })}
                        required
                      />
                    ) : (
                      <input
                        id={`field-${doc.documentId}-${placeholder}`}
                        type={getInputType(placeholder)}
                        value={
                          documentFormData[doc.documentId]?.[placeholder] || ""
                        }
                        onChange={(e) =>
                          handleDocumentFieldChange(
                            doc.documentId,
                            placeholder,
                            e.target.value
                          )
                        }
                        className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-background dark:bg-muted "
                        placeholder={t("DocumentsPage.placeholder_form.placeholder_text", {
                          field: formatPlaceholderLabel(placeholder).toLowerCase()
                        })}
                        required
                      />
                    )}

                    <p className="text-xs text-gray-500 dark:text-foreground/60  mt-1">
                      {t("DocumentsPage.placeholder_form.consolidated.placeholder")}{" "}
                      <code className="bg-gray-100 px-1 py-0.5 rounded dark:bg-white/10">
                        ${"{" + placeholder + "}"}
                      </code>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-gray-200 pt-6 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
          >
            {t("DocumentsPage.placeholder_form.consolidated.cancel_button")}
          </button>

          <button
            type="submit"
            className="w-full sm:w-auto px-6 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors"
          >
            {t("DocumentsPage.placeholder_form.consolidated.generate_button", {
              count: documents.length.toString()
            })}
          </button>
        </div>
      </form>
    </div >
  );
};

export default ConsolidatedPlaceholderForm;
