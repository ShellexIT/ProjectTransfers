import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { renderAsync } from "docx-preview";
import { ChevronDown, Download, FileText, Loader2, Save, ScanSearch, Trash2, Upload } from "lucide-react";
import {
  createLockedTemplate,
  deleteLockedTemplate,
  downloadLockedTemplateBlob,
  getLockedTemplate,
  getLockedTemplates,
  importTemplate,
  updateLockedTemplatePlaceholders,
  type LockedPlaceholderField,
  type LockedTemplateData,
} from "../../api/templateBuilderApi";
import { documentApiService } from "../../services/documentApi";
import { useAuthContext } from "../../context/authContext";
import { useLanguageContext } from "../../context/LanguageContext";
import logger from "../../utils/logger";

type PlaceholderEntry = LockedPlaceholderField;

const formatLabel = (key: string): string =>
  key
    .replaceAll("_", " ")
    .replaceAll(/([A-Z])/g, " $1")
    .trim()
    .replaceAll(/\s+/g, " ")
    .replace(/^./, (s) => s.toUpperCase());

const getPlaceholderInputType = (type: PlaceholderEntry["type"]): "text" | "number" | "date" => {
  if (type === "number") return "number";
  if (type === "date") return "date";
  return "text";
};

export default function HighFidelityImportPage() {
  const location = useLocation();
  const { user } = useAuthContext();
  const { t } = useLanguageContext();
  const initialFile = (location.state as { importFile?: File } | null)?.importFile ?? null;

  const [sourceFile, setSourceFile] = useState<File | null>(initialFile);
  const [templateName, setTemplateName] = useState(initialFile?.name.replace(/\.docx$/i, "") || "");
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<LockedTemplateData[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placeholders, setPlaceholders] = useState<PlaceholderEntry[]>([]);
  const [selectedText, setSelectedText] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [publishingToTemplates, setPublishingToTemplates] = useState(false);
  const [downloadingUpdated, setDownloadingUpdated] = useState(false);
  const [targetRelativePath, setTargetRelativePath] = useState("custom");
  const [showActionsMenu, setShowActionsMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const skipExtractRef = useRef(false);

  const storageKey = useMemo(() => {
    if (!sourceFile) return null;
    return `hifi-import:${sourceFile.name}:${sourceFile.size}:${sourceFile.lastModified}`;
  }, [sourceFile]);

  const persistPlaceholders = (next: PlaceholderEntry[]) => {
    if (!storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const toDefaultPlaceholder = (key: string): PlaceholderEntry => ({
    key,
    label: formatLabel(key),
    value: "",
    type: "text",
    required: false,
    options: [],
  });

  const mergeWithSaved = (entries: PlaceholderEntry[]): PlaceholderEntry[] => {
    if (!storageKey) return entries;
    const raw = localStorage.getItem(storageKey);
    if (!raw) return entries;

    try {
      const parsed = JSON.parse(raw) as PlaceholderEntry[];
      const byKey = new Map(parsed.map((p) => [p.key, p]));
      return entries.map((entry) => {
        const saved = byKey.get(entry.key);
        if (!saved) return entry;
        return {
          ...entry,
          ...saved,
          label: saved.label || entry.label,
          value: saved.value || "",
          type: saved.type || "text",
          required: saved.required ?? false,
          options: saved.options || [],
        };
      });
    } catch {
      return entries;
    }
  };

  const applyVirtualTextBindings = (container: HTMLDivElement, items: PlaceholderEntry[]) => {
    const textBindings = items.filter((x) => (x.sourceText || "").trim().length > 0);
    if (textBindings.length === 0) return;

    const walker = globalThis.document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode as Text);
    }

    textNodes.forEach((node) => {
      let text = node.textContent || "";
      let changed = false;

      textBindings.forEach((binding) => {
        const target = (binding.sourceText || "").trim();
        if (!target) return;
        const replacement = (binding.value || "").trim() || `\${${binding.key}}`;
        if (text.includes(target)) {
          text = text.split(target).join(replacement);
          changed = true;
        }
      });

      if (changed) node.textContent = text;
    });
  };

  const renderBlob = async (blob: Blob) => {
    if (!previewContainerRef.current) return;

    setRendering(true);
    try {
      previewContainerRef.current.innerHTML = "";
      await renderAsync(blob, previewContainerRef.current, undefined, {
        className: "preview-docx",
        inWrapper: false,
      });
      applyVirtualTextBindings(previewContainerRef.current, placeholders);
    } finally {
      setRendering(false);
    }
  };

  const loadSavedTemplates = async () => {
    try {
      const templates = await getLockedTemplates();
      setSavedTemplates(templates);
    } catch (err) {
      logger.error("Failed to load saved locked templates", err instanceof Error ? err : new Error(String(err)));
    }
  };

  const initializeFromFile = async (file: File) => {
    setError(null);
    setExtracting(true);

    try {
      const imported = await importTemplate(file);
      const next = mergeWithSaved(imported.placeholders.map((key) => toDefaultPlaceholder(key)));

      setActiveTemplateId(null);
      setTemplateName(file.name.replace(/\.docx$/i, ""));
      setPlaceholders(next);
      persistPlaceholders(next);
      await renderBlob(file);
    } catch (err) {
      logger.error("Failed to initialize high-fidelity import", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.load_preview_failed"));
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    void loadSavedTemplates();
  }, []);

  useEffect(() => {
    if (!sourceFile) return;

    if (skipExtractRef.current) {
      skipExtractRef.current = false;
      void renderBlob(sourceFile);
      return;
    }

    void initializeFromFile(sourceFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFile]);

  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const onMouseUp = () => {
      const sel = globalThis.getSelection();
      const text = sel?.toString().trim() || "";
      if (!text) return;
      if (container.contains(sel?.anchorNode || null)) {
        setSelectedText(text);
      }
    };

    container.addEventListener("mouseup", onMouseUp);
    return () => container.removeEventListener("mouseup", onMouseUp);
  }, [previewContainerRef.current]);

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".docx")) {
      setError(t("HighFidelityImport.errors.only_docx"));
      return;
    }

    setSourceFile(file);
    setTemplateName(file.name.replace(/\.docx$/i, ""));
    setActiveTemplateId(null);
    setValidationErrors({});
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const updatePlaceholder = (key: string, field: keyof PlaceholderEntry, val: string | boolean | string[]) => {
    setPlaceholders((prev) => {
      const next = prev.map((item) => (item.key === key ? { ...item, [field]: val } : item));
      persistPlaceholders(next);
      return next;
    });
  };

  const validatePlaceholders = (): boolean => {
    const nextErrors: Record<string, string> = {};

    placeholders.forEach((p) => {
      const value = (p.value || "").trim();

      if (p.required && !value) {
        nextErrors[p.key] = t("HighFidelityImport.validation.required");
        return;
      }

      if (!value) return;

      if (p.type === "number" && Number.isNaN(Number(value))) {
        nextErrors[p.key] = t("HighFidelityImport.validation.number");
        return;
      }

      if (p.type === "date" && Number.isNaN(new Date(value).getTime())) {
        nextErrors[p.key] = t("HighFidelityImport.validation.date");
        return;
      }

      if (p.type === "dropdown" && p.options.length > 0 && !p.options.includes(value)) {
        nextErrors[p.key] = t("HighFidelityImport.validation.dropdown");
      }
    });

    setValidationErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const loadSavedTemplate = async (id: number) => {
    try {
      setError(null);
      const [meta, blob] = await Promise.all([
        getLockedTemplate(id),
        downloadLockedTemplateBlob(id),
      ]);

      const file = new File([blob], meta.originalFilename, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      skipExtractRef.current = true;
      setSourceFile(file);
      setTemplateName(meta.name);
      setActiveTemplateId(meta.id);
      setPlaceholders(meta.placeholders || []);
      setValidationErrors({});
    } catch (err) {
      logger.error("Failed to load saved locked template", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.load_saved_failed"));
    }
  };

  const handleSaveLockedTemplate = async () => {
    if (!sourceFile) {
      setError(t("HighFidelityImport.errors.upload_before_save"));
      return;
    }

    if (!templateName.trim()) {
      setError(t("HighFidelityImport.errors.template_name_required"));
      return;
    }

    setSavingTemplate(true);
    setError(null);

    try {
      if (activeTemplateId) {
        await updateLockedTemplatePlaceholders(activeTemplateId, placeholders);
      } else {
        const created = await createLockedTemplate(templateName.trim(), sourceFile, placeholders);
        setActiveTemplateId(created.id);
      }
      await loadSavedTemplates();
    } catch (err) {
      logger.error("Failed to save locked template", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.save_locked_failed"));
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteLockedTemplate = async (id: number) => {
    try {
      await deleteLockedTemplate(id);
      if (activeTemplateId === id) {
        setActiveTemplateId(null);
      }
      await loadSavedTemplates();
    } catch (err) {
      logger.error("Failed to delete locked template", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.delete_locked_failed"));
    }
  };

  const addPlaceholderFromSelection = () => {
    const selected = selectedText.trim();
    if (!selected) {
      setError(t("HighFidelityImport.errors.select_text_first"));
      return;
    }

    const keyInput = globalThis.prompt(t("HighFidelityImport.prompts.placeholder_key"), selected.toLowerCase().replaceAll(/[^a-z0-9]+/g, "_"));
    const key = (keyInput || "").trim();
    if (!key) return;

    if (placeholders.some((p) => p.key === key)) {
      setError(t("HighFidelityImport.errors.placeholder_exists"));
      return;
    }

    const next: PlaceholderEntry = {
      key,
      label: formatLabel(key),
      value: "",
      type: "text",
      required: false,
      options: [],
      sourceText: selected,
    };

    setPlaceholders((prev) => {
      const merged = [...prev, next];
      persistPlaceholders(merged);
      return merged;
    });

    setSelectedText("");
    globalThis.getSelection()?.removeAllRanges();
    setError(null);
  };

  const refreshPreviewWithValues = async () => {
    if (!sourceFile || !user?.id) {
      setError(t("HighFidelityImport.errors.sign_in_preview"));
      return;
    }

    if (!validatePlaceholders()) {
      setError(t("HighFidelityImport.errors.fix_validation_preview"));
      return;
    }

    setError(null);

    try {
      // Preserve unresolved placeholders in preview by only replacing fields with values.
      const data = buildTemplateData({ includeEmptyValues: false });

      const blob = await documentApiService.createDocument({
        document_name: `${sourceFile.name.replace(/\.docx$/i, "")}-preview`,
        file: sourceFile,
        data,
        userId: user.id,
        previewOnly: true,
      });

      await renderBlob(blob);
    } catch (err) {
      logger.error("Failed to generate high-fidelity preview", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.preview_failed"));
    }
  };

  const buildTemplateData = (options?: { includeEmptyValues?: boolean }) => {
    const includeEmptyValues = options?.includeEmptyValues ?? false;
    const data: Record<string, string> = {};
    placeholders.forEach((p) => {
      const value = (p.value || "").trim();
      if (includeEmptyValues || value) {
        data[p.key] = p.value || "";
      }
    });
    return data;
  };

  const generateUpdatedBlob = async (): Promise<Blob | null> => {
    if (!sourceFile || !user?.id) {
      setError(t("HighFidelityImport.errors.sign_in_generate"));
      return null;
    }

    if (!validatePlaceholders()) {
      setError(t("HighFidelityImport.errors.fix_validation_generate"));
      return null;
    }

    // Keep unfilled placeholders in the output by only replacing fields with values.
    const data = buildTemplateData({ includeEmptyValues: false });
    const blob = await documentApiService.createDocument({
      document_name: `${templateName || sourceFile.name.replace(/\.docx$/i, "")}-updated`,
      file: sourceFile,
      data,
      userId: user.id,
      previewOnly: true,
    });

    return blob;
  };

  const downloadUpdatedTemplate = async () => {
    try {
      setError(null);
      setDownloadingUpdated(true);
      const blob = await generateUpdatedBlob();
      if (!blob) return;

      const filename = `${(templateName || sourceFile?.name || "template").replace(/\.docx$/i, "")}.docx`;
      await documentApiService.downloadDocument(blob, filename);
    } catch (err) {
      logger.error("Failed to download updated locked template", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.download_failed"));
    } finally {
      setDownloadingUpdated(false);
    }
  };

  const updateTemplatesLibrary = async () => {
    try {
      setError(null);
      setPublishingToTemplates(true);

      const blob = await generateUpdatedBlob();
      if (!blob) return;

      const filename = `${(templateName || sourceFile?.name || "template").replace(/\.docx$/i, "")}.docx`;
      const file = new File([blob], filename, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const form = new FormData();
      form.append("file", file, file.name);
      if (targetRelativePath.trim()) {
        form.append("relative_path", targetRelativePath.trim());
      }

      // Pre-upload existence check with overwrite confirmation
      const templatesResponse = await fetch("/api/data-fetching/templates", { credentials: "include" });
      if (templatesResponse.ok) {
        const templatesPayload = await templatesResponse.json().catch(() => ({ templates: [] }));
        const templates: Array<{ name?: string; path?: string }> = templatesPayload?.templates || [];

        const expectedPath = `${targetRelativePath.trim()}/${file.name}`
          .replace(/^\/+/, "")
          .replaceAll("\\", "/")
          .toLowerCase();

        const exists = templates.some((tpl) => {
          const path = String(tpl.path || "").replaceAll("\\", "/").toLowerCase();
          const name = String(tpl.name || "").toLowerCase();
          return path.endsWith(expectedPath) || name === file.name.toLowerCase();
        });

        if (exists) {
          const ok = globalThis.confirm(
            t("HighFidelityImport.confirm.overwrite", {
              fileName: file.name,
              folder: targetRelativePath.trim() || "/",
            })
          );
          if (!ok) {
            setPublishingToTemplates(false);
            return;
          }
        }
      }

      const response = await fetch("/api/documents/upload-doc", {
        method: "POST",
        body: form,
        credentials: "include",
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.message || payload?.detail || `Upload failed (${response.status})`);
      }

      const pathDisplay = targetRelativePath.trim() || "/";
      setError(null);
      alert(
        t("HighFidelityImport.success.template_library_updated", {
          path: `${pathDisplay}/${file.name}`,
        })
      );
    } catch (err) {
      logger.error("Failed to update /templates library from locked template", err instanceof Error ? err : new Error(String(err)));
      setError(err instanceof Error ? err.message : t("HighFidelityImport.errors.update_templates_failed"));
    } finally {
      setPublishingToTemplates(false);
    }
  };

  return (
    <div className="p-6 h-full min-h-screen bg-background text-foreground">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold">{t("HighFidelityImport.title")}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("HighFidelityImport.subtitle")}
          </p>
        </div>
        <div className="relative shrink-0 flex items-center gap-2 flex-wrap justify-end">
          <input ref={fileInputRef} type="file" className="hidden" accept=".docx" onChange={onFileChange} />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <Upload className="w-4 h-4" /> {t("HighFidelityImport.actions.upload_docx")}
          </button>

          <button
            onClick={handleSaveLockedTemplate}
            disabled={!sourceFile || savingTemplate}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-50"
          >
            {savingTemplate ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {activeTemplateId ? t("HighFidelityImport.actions.update_locked") : t("HighFidelityImport.actions.save_locked")}
          </button>

          <button
            onClick={refreshPreviewWithValues}
            disabled={!sourceFile || rendering || extracting}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors disabled:opacity-50"
          >
            {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {t("HighFidelityImport.actions.refresh_preview")}
          </button>

          <button
            onClick={() => setShowActionsMenu((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-input dark:border-2 bg-background dark:bg-card text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            {t("HighFidelityImport.actions.actions")}
            <ChevronDown className="w-4 h-4" />
          </button>

          {showActionsMenu && (
            <>
              <button
                type="button"
                aria-label={t("HighFidelityImport.actions.close_menu")}
                className="fixed inset-0 z-10"
                onClick={() => setShowActionsMenu(false)}
              />
              <div className="absolute right-0 mt-2 z-20 w-[360px] rounded-lg border border-border bg-card shadow-xl p-3 space-y-3">
                <div className="space-y-2 pb-2 border-b border-border">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="hifi-template-name" className="text-xs text-muted-foreground">{t("HighFidelityImport.fields.template_name")}</label>
                    <input
                      id="hifi-template-name"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      placeholder={t("HighFidelityImport.fields.template_name")}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="hifi-target-folder" className="text-xs text-muted-foreground">{t("HighFidelityImport.fields.target_folder")}</label>
                    <input
                      id="hifi-target-folder"
                      value={targetRelativePath}
                      onChange={(e) => setTargetRelativePath(e.target.value)}
                      placeholder={t("HighFidelityImport.fields.target_folder_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">

                  <button
                    onClick={downloadUpdatedTemplate}
                    disabled={!sourceFile || downloadingUpdated}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border border-input hover:bg-accent transition-colors disabled:opacity-50"
                  >
                    {downloadingUpdated ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    {t("HighFidelityImport.actions.download_updated")}
                  </button>

                  <button
                    onClick={updateTemplatesLibrary}
                    disabled={!sourceFile || publishingToTemplates}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border border-input hover:bg-accent transition-colors disabled:opacity-50"
                  >
                    {publishingToTemplates ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {t("HighFidelityImport.actions.update_templates")}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-3 border border-border rounded-lg bg-card p-4 max-h-[80vh] overflow-auto">
          <h2 className="text-sm font-semibold mb-3">{t("HighFidelityImport.sections.saved_locked_templates")}</h2>
          <div className="space-y-2 mb-5">
            {savedTemplates.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("HighFidelityImport.empty.no_saved_templates")}</p>
            )}
            {savedTemplates.map((tpl) => (
              <div key={tpl.id} className={`p-2 rounded border ${activeTemplateId === tpl.id ? "border-primary" : "border-border"}`}>
                <div className="text-sm font-medium truncate">{tpl.name}</div>
                <div className="text-xs text-muted-foreground truncate">{tpl.originalFilename}</div>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => loadSavedTemplate(tpl.id)} className="text-xs px-2 py-1 rounded bg-muted hover:bg-muted/80">{t("HighFidelityImport.actions.load")}</button>
                  <button onClick={() => handleDeleteLockedTemplate(tpl.id)} className="text-xs px-2 py-1 rounded bg-destructive/10 text-destructive hover:bg-destructive/20 inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> {t("HighFidelityImport.actions.delete")}</button>
                </div>
              </div>
            ))}
          </div>

          <h2 className="text-sm font-semibold mb-3">{t("HighFidelityImport.sections.placeholders")}</h2>
          {extracting && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> {t("HighFidelityImport.status.extracting_placeholders")}
            </div>
          )}
          {!extracting && placeholders.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("HighFidelityImport.empty.no_placeholders")}</p>
          )}
          <div className="space-y-3">
            {placeholders.map((item) => (
              <div key={item.key} className="rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground mb-2">{item.key}</p>
                <label htmlFor={`placeholder-label-${item.key}`} className="text-xs font-medium text-foreground block mb-1">{t("HighFidelityImport.fields.label")}</label>
                <input
                  id={`placeholder-label-${item.key}`}
                  value={item.label}
                  onChange={(e) => updatePlaceholder(item.key, "label", e.target.value)}
                  className="w-full mb-2 px-2 py-1.5 text-sm rounded border border-input bg-background text-foreground"
                />

                <label htmlFor={`placeholder-type-${item.key}`} className="text-xs font-medium text-foreground block mb-1">{t("HighFidelityImport.fields.type")}</label>
                <select
                  id={`placeholder-type-${item.key}`}
                  value={item.type}
                  onChange={(e) => {
                    const type = e.target.value as PlaceholderEntry["type"];
                    updatePlaceholder(item.key, "type", type);
                    if (type !== "dropdown") updatePlaceholder(item.key, "options", []);
                  }}
                  className="w-full mb-2 px-2 py-1.5 text-sm rounded border border-input bg-background text-foreground"
                >
                  <option value="text">{t("HighFidelityImport.types.text")}</option>
                  <option value="number">{t("HighFidelityImport.types.number")}</option>
                  <option value="date">{t("HighFidelityImport.types.date")}</option>
                  <option value="dropdown">{t("HighFidelityImport.types.dropdown")}</option>
                </select>

                <label className="flex items-center gap-2 mb-2 text-xs font-medium text-foreground" htmlFor={`placeholder-required-${item.key}`}>
                  <input
                    id={`placeholder-required-${item.key}`}
                    type="checkbox"
                    checked={item.required}
                    onChange={(e) => updatePlaceholder(item.key, "required", e.target.checked)}
                  />
                  <span>{t("HighFidelityImport.fields.required")}</span>
                </label>

                {item.type === "dropdown" && (
                  <>
                    <label htmlFor={`placeholder-options-${item.key}`} className="text-xs font-medium text-foreground block mb-1">{t("HighFidelityImport.fields.dropdown_options")}</label>
                    <input
                      id={`placeholder-options-${item.key}`}
                      value={item.options.join(", ")}
                      onChange={(e) => {
                        const options = e.target.value
                          .split(",")
                          .map((x) => x.trim())
                          .filter(Boolean);
                        updatePlaceholder(item.key, "options", options);
                      }}
                      className="w-full mb-2 px-2 py-1.5 text-sm rounded border border-input bg-background text-foreground"
                    />
                  </>
                )}

                <label htmlFor={`placeholder-value-${item.key}`} className="text-xs font-medium text-foreground block mb-1">{t("HighFidelityImport.fields.value")}</label>
                <input
                  id={`placeholder-value-${item.key}`}
                  value={item.value || ""}
                  onChange={(e) => updatePlaceholder(item.key, "value", e.target.value)}
                  type={getPlaceholderInputType(item.type)}
                  className="w-full px-2 py-1.5 text-sm rounded border border-input bg-background text-foreground"
                />
                {validationErrors[item.key] && (
                  <p className="text-xs text-destructive mt-1">{validationErrors[item.key]}</p>
                )}
                {item.sourceText && (
                  <p className="text-[11px] text-muted-foreground mt-1">{t("HighFidelityImport.fields.source_text", { value: item.sourceText })}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-9 border border-border rounded-lg bg-card p-4 overflow-auto max-h-[80vh]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {t("HighFidelityImport.hints.selection")}
            </p>
            <button
              onClick={addPlaceholderFromSelection}
              disabled={!selectedText}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-md border border-input hover:bg-accent disabled:opacity-50"
            >
              <ScanSearch className="w-3.5 h-3.5" />
              {t("HighFidelityImport.actions.create_from_selection")}
            </button>
          </div>
          {(rendering || extracting) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
              <Loader2 className="w-4 h-4 animate-spin" /> {t("HighFidelityImport.status.rendering_preview")}
            </div>
          )}
          <div ref={previewContainerRef} className="preview-docx" />
        </div>
      </div>
    </div>
  );
}
