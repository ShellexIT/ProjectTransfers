import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { renderAsync } from "docx-preview";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  Save,
  ScanSearch,
  Trash2,
  Upload,
} from "lucide-react";
import {
  createTemplate,
  deleteTemplate,
  getTemplate,
  getTemplates,
  importTemplate,
  updateTemplate,
  type PlaceholderField,
  type TemplateData,
} from "../../api/templateBuilderApi";
import { templateApiService } from "../../services/dataFetchingApi";
import { documentApiService } from "../../services/documentApi";
import { useAuthContext } from "../../context/authContext";
import { useLanguageContext } from "../../context/LanguageContext";
import { useToast } from "../../components/ui/Toaster";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import PlaceholderDialog, { type PlaceholderConfig } from "../../components/TemplateBuilder/PlaceholderDialog";
import PlaceholderList from "../../components/TemplateBuilder/PlaceholderList";
import SelectionToolbar from "../../components/TemplateBuilder/SelectionToolbar";
import logger from "../../utils/logger";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type PlaceholderEntry = {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  helpText: string;
  options: string[];
  sourceText?: string;
  sourceOccurrence?: number;
};

type HighFidelityStorage = {
  storageFilename: string;
  relativePath: string;
  originalFilename: string;
};

type HighFidelityTemplateData = {
  id: number;
  name: string;
  originalFilename: string;
  placeholders: PlaceholderEntry[];
  storage: HighFidelityStorage;
  createdAt: string;
  updatedAt: string;
};

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const HIGH_FIDELITY_CATEGORY = "high_fidelity";
const DEFAULT_TARGET_FOLDER = "custom";
const LOCALSTORAGE_MAX_ENTRIES = 30;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const formatLabel = (key: string): string =>
  key
    .replaceAll("_", " ")
    .replaceAll(/([A-Z])/g, " $1")
    .trim()
    .replaceAll(/\s+/g, " ")
    .replace(/^./, (s: string) => s.toUpperCase());

/**
 * Safe translation helper. When a key is missing, most i18n libs
 * return the key itself — e.g. t("foo.bar") → "foo.bar". This
 * helper detects that and falls back to the provided default.
 */
const tSafe = (
  t: (_key: string, _params?: Record<string, string>) => string,
  key: string,
  fallback: string,
  params?: Record<string, string>,
): string => {
  const result = params ? t(key, params) : t(key);
  // If t() returned the raw key path, use the fallback instead
  if (!result || result === key || result.startsWith("HighFidelityImport.") || result.startsWith("TemplateBuilder.")) {
    return fallback;
  }
  return result;
};

const normalizePlaceholderType = (value: string): PlaceholderEntry["type"] => {
  if (
    value === "number" ||
    value === "date" ||
    value === "dropdown" ||
    value === "checkbox" ||
    value === "textarea"
  ) {
    return value;
  }
  return "text";
};

const toTemplatePlaceholder = (entry: PlaceholderEntry): PlaceholderField => ({
  key: entry.key,
  label: entry.label,
  type: entry.type,
  required: entry.required,
  defaultValue: entry.defaultValue || "",
  options: entry.options || [],
  helpText: entry.helpText || "",
});

const fromTemplatePlaceholder = (entry: PlaceholderField): PlaceholderEntry => {
  let sourceText = "";
  let sourceOccurrence = 1;
  let helpText = entry.helpText || "";

  if (entry.helpText) {
    try {
      const parsed = JSON.parse(entry.helpText) as { sourceText?: string; sourceOccurrence?: number };
      if (typeof parsed === "object" && parsed !== null && ("sourceText" in parsed || "sourceOccurrence" in parsed)) {
        sourceText = parsed.sourceText || "";
        sourceOccurrence = parsed.sourceOccurrence || 1;
        helpText = "";
      }
    } catch {
      // Keep plain-text help text as-is.
    }
  }

  return {
    key: entry.key,
    label: entry.label || formatLabel(entry.key),
    type: normalizePlaceholderType(entry.type),
    required: entry.required ?? false,
    defaultValue: entry.defaultValue || "",
    helpText,
    options: entry.options || [],
    sourceText: sourceText || undefined,
    sourceOccurrence,
  };
};

const extractSourceBindingsFromContent = (contentJson: any): Map<string, { sourceText?: string; sourceOccurrence?: number }> => {
  const bindings = new Map<string, { sourceText?: string; sourceOccurrence?: number }>();

  const walk = (node: any) => {
    if (!node || typeof node !== "object") return;

    if (node.type === "placeholder" && node.attrs?.key) {
      const key = String(node.attrs.key);
      const sourceText = typeof node.attrs.sourceText === "string" ? node.attrs.sourceText : undefined;
      const sourceOccurrenceRaw = node.attrs.sourceOccurrence;
      const sourceOccurrence =
        typeof sourceOccurrenceRaw === "number"
          ? sourceOccurrenceRaw
          : typeof sourceOccurrenceRaw === "string" && Number.parseInt(sourceOccurrenceRaw, 10) > 0
            ? Number.parseInt(sourceOccurrenceRaw, 10)
            : undefined;

      if (sourceText || sourceOccurrence) {
        bindings.set(key, { sourceText, sourceOccurrence });
      }
    }

    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  };

  walk(contentJson);
  return bindings;
};

const extractHighFidelityStorage = (contentJson: any, fallbackName: string): HighFidelityStorage | null => {
  const source = contentJson?.hifi || contentJson?.highFidelity || {};
  const storageFilename = source.storageFilename || source.fileName || source.sourceFileName;
  const relativePath = source.relativePath || source.storageFolder;
  if (!storageFilename || !relativePath) return null;

  return {
    storageFilename: String(storageFilename),
    relativePath: String(relativePath),
    originalFilename: String(source.originalFilename || fallbackName || storageFilename),
  };
};

const buildHighFidelityContentJson = (storage: HighFidelityStorage, placeholders: PlaceholderEntry[]) => ({
  type: "doc",
  content: placeholders.map((entry) => ({
    type: "paragraph",
    content: [
      {
        type: "placeholder",
        attrs: {
          key: entry.key,
          label: entry.label,
          fieldType: entry.type,
          required: entry.required,
          defaultValue: entry.defaultValue || "",
          options: entry.options || [],
          helpText: entry.helpText || "",
          sourceText: entry.sourceText || "",
          sourceOccurrence: entry.sourceOccurrence || 1,
        },
      },
    ],
  })),
  hifi: {
    importMode: "high_fidelity",
    storageFilename: storage.storageFilename,
    relativePath: storage.relativePath,
    originalFilename: storage.originalFilename,
  },
});

const mapTemplateToHighFidelityTemplate = (template: TemplateData): HighFidelityTemplateData | null => {
  const isHifiTemplate =
    template.category === HIGH_FIDELITY_CATEGORY ||
    template.contentJson?.hifi?.importMode === "high_fidelity" ||
    template.contentJson?.highFidelity?.importMode === "high_fidelity";

  if (!isHifiTemplate) return null;

  const storage = extractHighFidelityStorage(template.contentJson, `${template.name}.docx`);
  if (!storage) return null;

  const sourceBindings = extractSourceBindingsFromContent(template.contentJson);

  return {
    id: template.id,
    name: template.name,
    originalFilename: storage.originalFilename,
    placeholders: (template.placeholders || []).map((entry) => {
      const mapped = fromTemplatePlaceholder(entry);
      const binding = sourceBindings.get(mapped.key);
      if (!binding) return mapped;
      return {
        ...mapped,
        sourceText: binding.sourceText || mapped.sourceText,
        sourceOccurrence: binding.sourceOccurrence || mapped.sourceOccurrence,
      };
    }),
    storage,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
  };
};

const countOccurrences = (text: string, term: string): number => {
  if (!term) return 0;
  let count = 0;
  let start = 0;
  while (true) {
    const idx = text.indexOf(term, start);
    if (idx === -1) return count;
    count += 1;
    start = idx + term.length;
  }
};

/* ------------------------------------------------------------------ */
/*  localStorage helpers with LRU cleanup                              */
/* ------------------------------------------------------------------ */

const STORAGE_PREFIX = "hifi-import:";

const safeLocalStorageSet = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Quota exceeded — evict oldest entries and retry
    try {
      const allKeys: { key: string; time: number }[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(STORAGE_PREFIX)) {
          allKeys.push({ key: k, time: i });
        }
      }
      allKeys.slice(0, Math.ceil(allKeys.length / 2)).forEach((item) => localStorage.removeItem(item.key));
      localStorage.setItem(key, value);
    } catch {
      logger.warn("localStorage quota exceeded even after cleanup");
    }
  }
};

const cleanupLocalStorage = (keyToRemove?: string) => {
  if (keyToRemove) {
    localStorage.removeItem(keyToRemove);
  }
  const allKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(STORAGE_PREFIX)) allKeys.push(k);
  }
  if (allKeys.length > LOCALSTORAGE_MAX_ENTRIES) {
    allKeys.slice(0, allKeys.length - LOCALSTORAGE_MAX_ENTRIES).forEach((k) => localStorage.removeItem(k));
  }
};

/* ------------------------------------------------------------------ */
/*  Skeleton loader for templates                                      */
/* ------------------------------------------------------------------ */

function TemplateCardSkeleton() {
  return (
    <div className="p-3 rounded-lg border border-border animate-pulse">
      <div className="h-4 w-3/4 bg-muted rounded mb-2" />
      <div className="h-3 w-1/2 bg-muted rounded mb-3" />
      <div className="flex gap-2">
        <div className="h-6 w-12 bg-muted rounded" />
        <div className="h-6 w-16 bg-muted rounded" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function HighFidelityImportPage() {
  const location = useLocation();
  const { user } = useAuthContext();
  const { t } = useLanguageContext();
  const { addToast } = useToast();
  const confirm = useConfirm();
  const initialFile = (location.state as { importFile?: File } | null)?.importFile ?? null;
  const initialTemplateId = (location.state as { templateId?: number } | null)?.templateId ?? null;

  /* ---- State ---- */
  const [sourceFile, setSourceFile] = useState<File | null>(initialFile);
  const [sourceStorage, setSourceStorage] = useState<HighFidelityStorage | null>(null);
  const [templateName, setTemplateName] = useState(initialFile?.name.replace(/\.docx$/i, "") || "");
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<HighFidelityTemplateData[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placeholders, setPlaceholders] = useState<PlaceholderEntry[]>([]);
  const [selectedText, setSelectedText] = useState("");
  const [selectedOccurrence, setSelectedOccurrence] = useState(1);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [publishingToTemplates, setPublishingToTemplates] = useState(false);
  const [downloadingUpdated, setDownloadingUpdated] = useState(false);
  const [targetRelativePath, setTargetRelativePath] = useState(DEFAULT_TARGET_FOLDER);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlaceholderKey, setEditingPlaceholderKey] = useState<string | null>(null);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [savedTemplatesCollapsed, setSavedTemplatesCollapsed] = useState(true);

  /* ---- Refs ---- */
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const skipExtractRef = useRef(false);
  const renderPlaceholdersOverrideRef = useRef<PlaceholderEntry[] | null>(null);
  const autoRefreshTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);

  /* ---- Derived ---- */

  const editingPlaceholder = useMemo<Partial<PlaceholderConfig> | undefined>(() => {
    if (!editingPlaceholderKey) return undefined;
    const entry = placeholders.find((p) => p.key === editingPlaceholderKey);
    if (!entry) return undefined;

    return {
      key: entry.key,
      label: entry.label,
      fieldType: entry.type,
      required: entry.required,
      defaultValue: entry.defaultValue || "",
      options: entry.options,
      helpText: entry.helpText || "",
      chipColor: "#000000",
    };
  }, [editingPlaceholderKey, placeholders]);

  const createPlaceholderInitialData = useMemo<Partial<PlaceholderConfig>>(() => {
    const selected = selectedText.trim();
    const suggestedKey = selected.toLowerCase().replaceAll(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 50);
    return {
      key: suggestedKey,
      label: selected ? formatLabel(suggestedKey || "field") : "",
      fieldType: "text",
      required: false,
      defaultValue: "",
      options: [],
      helpText: "",
      chipColor: "#000000",
    };
  }, [selectedText, selectedOccurrence]);

  const storageKey = useMemo(() => {
    if (!sourceFile) return null;
    return `${STORAGE_PREFIX}${sourceFile.name}:${sourceFile.size}:${sourceFile.lastModified}`;
  }, [sourceFile]);

  /* ---- Persistence ---- */

  const persistPlaceholders = (next: PlaceholderEntry[]) => {
    if (!storageKey) return;
    safeLocalStorageSet(storageKey, JSON.stringify(next));
  };

  const toDefaultPlaceholder = (key: string): PlaceholderEntry => ({
    key,
    label: formatLabel(key),
    type: "text",
    required: false,
    defaultValue: "",
    helpText: "",
    options: [],
    sourceOccurrence: 1,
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
          type: saved.type || "text",
          required: saved.required ?? false,
          defaultValue: saved.defaultValue || "",
          helpText: saved.helpText || "",
          options: saved.options || [],
          sourceOccurrence: saved.sourceOccurrence || entry.sourceOccurrence || 1,
        };
      });
    } catch {
      return entries;
    }
  };

  /* ---- DOM binding (docx preview manipulation) ---- */

  const applyVirtualTextBindings = (container: HTMLDivElement, items: PlaceholderEntry[]) => {
    const textBindings = items.filter((x) => (x.sourceText || "").trim().length > 0);
    if (textBindings.length === 0) return;

    const replaceNthInContainerText = (target: string, replacement: string, nth: number): boolean => {
      if (!target || nth < 1) return false;

      const walker = globalThis.document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const textNodes: Text[] = [];
      while (walker.nextNode()) {
        textNodes.push(walker.currentNode as Text);
      }
      if (textNodes.length === 0) return false;

      const nodeMeta = textNodes.map((node) => ({ node, text: node.textContent || "" }));
      const fullText = nodeMeta.map((x) => x.text).join("");

      let count = 0;
      let searchStart = 0;
      let matchStart = -1;

      const isAlreadyWrappedPlaceholder = (index: number): boolean => {
        if (index < 2) return false;
        const hasPrefix = fullText.slice(index - 2, index) === "${";
        const hasSuffix = fullText[index + target.length] === "}";
        return hasPrefix && hasSuffix;
      };

      while (count < nth) {
        const idx = fullText.indexOf(target, searchStart);
        if (idx === -1) return false;

        if (isAlreadyWrappedPlaceholder(idx)) {
          searchStart = idx + target.length;
          continue;
        }

        count += 1;
        if (count === nth) {
          matchStart = idx;
          break;
        }
        searchStart = idx + target.length;
      }
      if (matchStart === -1) return false;

      const matchEnd = matchStart + target.length;

      let cumulative = 0;
      let startNodeIndex = -1;
      let endNodeIndex = -1;
      let startOffset = 0;
      let endOffset = 0;

      for (let i = 0; i < nodeMeta.length; i += 1) {
        const text = nodeMeta[i].text;
        const nodeStart = cumulative;
        const nodeEnd = cumulative + text.length;

        if (startNodeIndex === -1 && matchStart >= nodeStart && matchStart < nodeEnd) {
          startNodeIndex = i;
          startOffset = matchStart - nodeStart;
        }

        if (matchEnd > nodeStart && matchEnd <= nodeEnd) {
          endNodeIndex = i;
          endOffset = matchEnd - nodeStart;
          break;
        }

        cumulative = nodeEnd;
      }

      if (startNodeIndex === -1 || endNodeIndex === -1) return false;

      const makeTokenSpan = (text: string): HTMLSpanElement => {
        const span = globalThis.document.createElement("span");
        span.className = "hifi-ph-token";
        span.textContent = text;
        return span;
      };

      if (startNodeIndex === endNodeIndex) {
        const node = nodeMeta[startNodeIndex].node;
        const original = node.textContent || "";
        const before = original.slice(0, startOffset);
        const after = original.slice(endOffset);
        const parent = node.parentNode;
        if (!parent) return false;
        node.textContent = before;
        const tokenSpan = makeTokenSpan(replacement);
        parent.insertBefore(tokenSpan, node.nextSibling);
        parent.insertBefore(globalThis.document.createTextNode(after), tokenSpan.nextSibling);
        return true;
      }

      const startNode = nodeMeta[startNodeIndex].node;
      const startOriginal = startNode.textContent || "";
      startNode.textContent = startOriginal.slice(0, startOffset);
      const tokenSpan = makeTokenSpan(replacement);
      startNode.parentNode?.insertBefore(tokenSpan, startNode.nextSibling);

      for (let i = startNodeIndex + 1; i < endNodeIndex; i += 1) {
        nodeMeta[i].node.textContent = "";
      }

      const endOriginal = nodeMeta[endNodeIndex].node.textContent || "";
      nodeMeta[endNodeIndex].node.textContent = endOriginal.slice(endOffset);

      return true;
    };

    textBindings.forEach((binding) => {
      const target = (binding.sourceText || "").trim();
      if (!target) return;
      const replacement = `\${${binding.key}}`;
      replaceNthInContainerText(target, replacement, binding.sourceOccurrence || 1);
    });
  };

  /* ---- Render ---- */

  const renderBlob = async (
    blob: Blob,
    placeholderOverrides?: PlaceholderEntry[],
    options?: { applyBindings?: boolean },
  ) => {
    if (!previewContainerRef.current) return;

    setRendering(true);
    try {
      previewContainerRef.current.innerHTML = "";
      await renderAsync(blob, previewContainerRef.current, undefined, {
        className: "preview-docx",
        inWrapper: false,
      });
      const shouldApplyBindings = options?.applyBindings ?? true;
      if (shouldApplyBindings) {
        applyVirtualTextBindings(previewContainerRef.current, placeholderOverrides || placeholders);
      }
    } finally {
      setRendering(false);
    }
  };

  /* ---- API interactions ---- */

  const loadSavedTemplates = async () => {
    try {
      setLoadingTemplates(true);
      const templates = await getTemplates();
      const mappedTemplates = templates
        .map(mapTemplateToHighFidelityTemplate)
        .filter((tpl): tpl is HighFidelityTemplateData => tpl !== null);
      setSavedTemplates(mappedTemplates);
    } catch (err) {
      logger.error("Failed to load saved high-fidelity templates", err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoadingTemplates(false);
    }
  };

  const downloadStoredTemplateBlob = async (storage: HighFidelityStorage): Promise<Blob> => {
    const params = new URLSearchParams();
    params.append("filename", storage.storageFilename);
    params.append("relative_path", storage.relativePath);

    const response = await fetch(`/api/documents/templates/download?${params.toString()}`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.message || `Download failed (${response.status})`);
    }

    return response.blob();
  };

  const createStorageFilename = (originalName: string): string => {
    const baseName = originalName.replace(/\.docx$/i, "").replace(/[^a-zA-Z0-9-_]/g, "_").slice(0, 80) || "template";
    return `${baseName}.docx`;
  };

  const normalizeRelativePath = (value: string): string => {
    const normalized = value
      .trim()
      .replaceAll("\\", "/")
      .replace(/^\/+/, "")
      .replace(/\/{2,}/g, "/");

    return normalized || DEFAULT_TARGET_FOLDER;
  };

  const uploadGeneratedTemplateFile = async (
    file: File,
    relativePathInput: string,
    existingStorageFilename?: string,
  ): Promise<HighFidelityStorage> => {
    const relativePath = normalizeRelativePath(relativePathInput);
    const storageFilename = existingStorageFilename || createStorageFilename(file.name);
    const uploadFile = new File([file], storageFilename, {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    const form = new FormData();
    form.append("file", uploadFile, uploadFile.name);
    form.append("relative_path", relativePath);

    const response = await fetch("/api/documents/upload-doc", {
      method: "POST",
      body: form,
      credentials: "include",
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.message || payload?.detail || `Upload failed (${response.status})`);
    }

    return {
      storageFilename,
      relativePath,
      originalFilename: file.name,
    };
  };

  const initializeFromFile = async (file: File) => {
    setError(null);
    setExtracting(true);

    try {
      const imported = await importTemplate(file);
      const next = mergeWithSaved(imported.placeholders.map((key: string) => toDefaultPlaceholder(key)));

      setActiveTemplateId(null);
      setSourceStorage(null);
      setTemplateName(file.name.replace(/\.docx$/i, ""));
      setPlaceholders(next);
      persistPlaceholders(next);
      await renderBlob(file, next);

      addToast(
        tSafe(t, "HighFidelityImport.toast.file_loaded", `Document loaded — ${imported.placeholders.length} placeholders detected`),
        "success",
      );
    } catch (err) {
      logger.error("Failed to initialize high-fidelity import", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.load_preview_failed"));
      addToast(tSafe(t, "HighFidelityImport.toast.load_failed", "Failed to load document"), "error");
    } finally {
      setExtracting(false);
    }
  };

  /* ---- Effects ---- */

  useEffect(() => {
    void loadSavedTemplates();
  }, []);

  useEffect(() => {
    if (!initialTemplateId) return;
    void loadSavedTemplate(initialTemplateId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTemplateId]);

  useEffect(() => {
    if (!sourceFile) return;

    if (skipExtractRef.current) {
      skipExtractRef.current = false;
      const placeholderOverrides = renderPlaceholdersOverrideRef.current || undefined;
      renderPlaceholdersOverrideRef.current = null;
      void renderBlob(sourceFile, placeholderOverrides);
      return;
    }

    void initializeFromFile(sourceFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFile]);

  // Text selection listener
  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const onMouseUp = () => {
      const sel = globalThis.getSelection();
      const text = sel?.toString().trim() || "";
      if (!text) return;
      if (container.contains(sel?.anchorNode || null)) {
        setSelectedText(text);
        try {
          if (!sel || sel.rangeCount === 0) return;
          const range = sel.getRangeAt(0);
          const preRange = range.cloneRange();
          preRange.selectNodeContents(container);
          preRange.setEnd(range.startContainer, range.startOffset);
          const prefix = preRange.toString();
          setSelectedOccurrence(countOccurrences(prefix, text) + 1);
        } catch {
          setSelectedOccurrence(1);
        }
      }
    };

    container.addEventListener("mouseup", onMouseUp);
    return () => container.removeEventListener("mouseup", onMouseUp);
  });

  /* ---- Handlers ---- */

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".docx")) {
      addToast(tSafe(t, "HighFidelityImport.errors.only_docx", "Only .docx files are supported"), "warning");
      return;
    }

    setSourceFile(file);
    setTemplateName(file.name.replace(/\.docx$/i, ""));
    setActiveTemplateId(null);
    setSourceStorage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validatePlaceholders = (): string | null => {
    for (const p of placeholders) {
      if (!p.key.trim()) return tSafe(t, "HighFidelityImport.errors.placeholder_key_required", "All placeholders must have a key");
      if (p.type === "dropdown" && (!p.options || p.options.length === 0))
        return tSafe(t, "HighFidelityImport.errors.dropdown_needs_options", `Dropdown "${p.key}" must have at least one option`);
    }
    return null;
  };

  const loadSavedTemplate = async (id: number) => {
    try {
      setError(null);
      const template = await getTemplate(id);
      const mapped = mapTemplateToHighFidelityTemplate(template);
      if (!mapped) {
        throw new Error("Template is missing high-fidelity metadata");
      }

      const blob = await downloadStoredTemplateBlob(mapped.storage);

      const file = new File([blob], mapped.originalFilename, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      skipExtractRef.current = true;
      renderPlaceholdersOverrideRef.current = mapped.placeholders || [];
      setSourceFile(file);
      setSourceStorage(mapped.storage);
      setTargetRelativePath(mapped.storage.relativePath || DEFAULT_TARGET_FOLDER);
      setTemplateName(mapped.name);
      setActiveTemplateId(mapped.id);
      setPlaceholders(mapped.placeholders || []);

      addToast(
        tSafe(t, "HighFidelityImport.toast.template_loaded", `Template "${mapped.name}" loaded`),
        "info",
      );
    } catch (err) {
      logger.error("Failed to load saved high-fidelity template", err instanceof Error ? err : new Error(String(err)));
      setError(t("HighFidelityImport.errors.load_saved_failed"));
      addToast(tSafe(t, "HighFidelityImport.toast.load_failed", "Failed to load template"), "error");
    }
  };

  const handleSaveTemplate = async () => {
    if (!sourceFile) {
      addToast(tSafe(t, "HighFidelityImport.errors.upload_before_save", "Upload a document first"), "warning");
      return;
    }

    if (!templateName.trim()) {
      addToast(tSafe(t, "HighFidelityImport.errors.template_name_required", "Template name is required"), "warning");
      return;
    }

    setSavingTemplate(true);
    setError(null);

    try {
      const generatedBlob = await generateUpdatedBlob();
      if (!generatedBlob) return;

      const generatedFile = new File(
        [generatedBlob],
        `${(templateName || sourceFile.name).replace(/\.docx$/i, "")}.docx`,
        { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
      );

      const targetPath = normalizeRelativePath(targetRelativePath);
      let storage = sourceStorage;
      if (!storage) {
        storage = await uploadGeneratedTemplateFile(generatedFile, targetPath);
      } else {
        const previousStorage = storage;
        storage = await uploadGeneratedTemplateFile(generatedFile, targetPath, previousStorage.storageFilename);
        if (previousStorage.relativePath !== storage.relativePath) {
          try {
            await templateApiService.deleteTemplateFromBackend(previousStorage.storageFilename, previousStorage.relativePath);
          } catch (cleanupErr) {
            logger.warn("Updated template saved but old file cleanup failed", cleanupErr instanceof Error ? cleanupErr : new Error(String(cleanupErr)));
          }
        }
      }
      setSourceStorage(storage);

      const payload = {
        name: templateName.trim(),
        category: HIGH_FIDELITY_CATEGORY,
        contentJson: buildHighFidelityContentJson(storage, placeholders),
        placeholders: placeholders.map(toTemplatePlaceholder),
        isPublished: true,
      };

      if (activeTemplateId) {
        await updateTemplate(activeTemplateId, payload);
        addToast(
          tSafe(t, "HighFidelityImport.toast.template_updated", `Template "${templateName.trim()}" updated`),
          "success",
        );
      } else {
        const created = await createTemplate(payload);
        setActiveTemplateId(created.id);
        addToast(
          tSafe(t, "HighFidelityImport.toast.template_saved", `Template "${templateName.trim()}" saved`),
          "success",
        );
      }

      // Cleanup localStorage entry after successful backend save
      if (storageKey) cleanupLocalStorage(storageKey);

      await loadSavedTemplates();
    } catch (err) {
      logger.error("Failed to save high-fidelity template", err instanceof Error ? err : new Error(String(err)));
      addToast(tSafe(t, "HighFidelityImport.toast.save_failed", "Failed to save template"), "error", 6000);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    const target = savedTemplates.find((tpl) => tpl.id === id);
    const ok = await confirm({
      title: tSafe(t, "HighFidelityImport.confirm.delete_title", "Delete template?"),
      description: tSafe(t, "HighFidelityImport.confirm.delete_description",
        `This will permanently delete "${target?.name || "this template"}". This action cannot be undone.`,
        { name: target?.name || "" }),
      variant: "destructive",
      confirmLabel: tSafe(t, "HighFidelityImport.actions.delete", "Delete"),
    });
    if (!ok) return;

    try {
      await deleteTemplate(id);

      if (target) {
        try {
          await templateApiService.deleteTemplateFromBackend(target.storage.storageFilename, target.storage.relativePath);
        } catch (cleanupErr) {
          logger.warn("Template metadata deleted but source DOCX cleanup failed", cleanupErr instanceof Error ? cleanupErr : new Error(String(cleanupErr)));
        }
      }

      if (activeTemplateId === id) {
        setActiveTemplateId(null);
        setSourceStorage(null);
      }
      await loadSavedTemplates();
      addToast(tSafe(t, "HighFidelityImport.toast.template_deleted", "Template deleted"), "success");
    } catch (err) {
      logger.error("Failed to delete high-fidelity template", err instanceof Error ? err : new Error(String(err)));
      addToast(tSafe(t, "HighFidelityImport.toast.delete_failed", "Failed to delete template"), "error");
    }
  };

  const openCreatePlaceholderDialog = () => {
    const selected = selectedText.trim();
    if (!selected) {
      addToast(tSafe(t, "HighFidelityImport.errors.select_text_first", "Select text in the preview first"), "info");
      return;
    }

    setEditingPlaceholderKey(null);
    setDialogOpen(true);
  };

  const handleEditPlaceholder = (key: string) => {
    setEditingPlaceholderKey(key);
    setDialogOpen(true);
  };

  const handleRemovePlaceholder = useCallback(async (key: string) => {
    const entry = placeholders.find((p) => p.key === key);
    const ok = await confirm({
      title: tSafe(t, "TemplateBuilder.placeholder_list.remove_confirm_title", "Remove field?"),
      description: tSafe(t, "TemplateBuilder.placeholder_list.remove_confirm",
        `Remove "${entry?.label || key}" from this template?`,
        { label: entry?.label || key }),
      variant: "destructive",
      confirmLabel: tSafe(t, "HighFidelityImport.actions.delete", "Remove"),
    });
    if (!ok) return;

    setPlaceholders((prev) => {
      const next = prev.filter((item) => item.key !== key);
      persistPlaceholders(next);
      if (previewContainerRef.current) {
        applyVirtualTextBindings(previewContainerRef.current, next);
      }
      return next;
    });
    addToast(tSafe(t, "HighFidelityImport.toast.field_removed", "Field removed"), "success");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeholders, t, addToast, confirm]);

  const handlePlaceholderSubmit = (config: PlaceholderConfig) => {
    const selected = selectedText.trim();

    setPlaceholders((prev) => {
      if (editingPlaceholderKey) {
        const next = prev.map((item) => {
          if (item.key !== editingPlaceholderKey) return item;

          return {
            ...item,
            key: config.key,
            label: config.label,
            type: normalizePlaceholderType(config.fieldType),
            required: config.required,
            defaultValue: config.defaultValue || "",
            helpText: config.helpText || "",
            options: config.options || [],
            sourceText: item.sourceText,
            sourceOccurrence: item.sourceOccurrence || 1,
          };
        });

        persistPlaceholders(next);
        if (previewContainerRef.current) {
          applyVirtualTextBindings(previewContainerRef.current, next);
        }
        addToast(tSafe(t, "HighFidelityImport.toast.field_updated", "Field updated"), "success");
        return next;
      }

      const next: PlaceholderEntry = {
        key: config.key,
        label: config.label,
        type: normalizePlaceholderType(config.fieldType),
        required: config.required,
        defaultValue: config.defaultValue || "",
        helpText: config.helpText || "",
        options: config.options || [],
        sourceText: selected,
        sourceOccurrence: selectedOccurrence,
      };

      const merged = [...prev, next];
      persistPlaceholders(merged);
      if (previewContainerRef.current) {
        applyVirtualTextBindings(previewContainerRef.current, merged);
      }
      addToast(
        tSafe(t, "HighFidelityImport.toast.field_created", `Field "\${${config.key}}" created`),
        "success",
      );
      return merged;
    });

    if (!editingPlaceholderKey) {
      setSelectedText("");
      setSelectedOccurrence(1);
      globalThis.getSelection()?.removeAllRanges();
    }

    setEditingPlaceholderKey(null);
    setError(null);
  };

  const buildReplacementRules = () =>
    placeholders
      .filter((p) => (p.sourceText || "").trim().length > 0)
      .map((p) => ({
        from: (p.sourceText || "").trim(),
        to: `\${${p.key}}`,
        occurrence: p.sourceOccurrence || 1,
      }));

  const refreshPreviewWithValues = useCallback(async (opts?: {
    showSuccessToast?: boolean;
    showAuthToast?: boolean;
    showValidationToast?: boolean;
    setPreviewError?: boolean;
  }) => {
    const {
      showSuccessToast = true,
      showAuthToast = true,
      showValidationToast = true,
      setPreviewError = true,
    } = opts || {};

    if (!sourceFile || !user?.id) {
      if (showAuthToast) {
        addToast(tSafe(t, "HighFidelityImport.errors.sign_in_preview", "Sign in to preview"), "warning");
      }
      return false;
    }

    const validationError = validatePlaceholders();
    if (validationError) {
      if (showValidationToast) {
        addToast(validationError, "warning");
      }
      return false;
    }

    if (setPreviewError) {
      setError(null);
    }

    try {
      const replacementRules = buildReplacementRules();

      const blob = await documentApiService.createDocument({
        document_name: `${sourceFile.name.replace(/\.docx$/i, "")}-preview`,
        file: sourceFile,
        data: {},
        replacementRules,
        userId: user.id,
        previewOnly: true,
      });

      await renderBlob(blob, undefined, { applyBindings: false });
      if (showSuccessToast) {
        addToast(tSafe(t, "HighFidelityImport.toast.preview_refreshed", "Preview refreshed"), "success");
      }
      return true;
    } catch (err) {
      logger.error("Failed to generate high-fidelity preview", err instanceof Error ? err : new Error(String(err)));
      if (setPreviewError) {
        setError(tSafe(t, "HighFidelityImport.errors.preview_failed", "Could not generate preview with placeholder values."));
      }
      if (showValidationToast) {
        addToast(tSafe(t, "HighFidelityImport.toast.preview_failed", "Preview generation failed"), "error");
      }
      return false;
    }
  }, [addToast, sourceFile, t, user?.id, placeholders]);

  useEffect(() => {
    if (!sourceFile || extracting || rendering) return;

    if (autoRefreshTimeoutRef.current) {
      globalThis.clearTimeout(autoRefreshTimeoutRef.current);
    }

    autoRefreshTimeoutRef.current = globalThis.setTimeout(() => {
      autoRefreshTimeoutRef.current = null;
      void refreshPreviewWithValues({
        showSuccessToast: false,
        showAuthToast: false,
        showValidationToast: false,
        setPreviewError: false,
      });
    }, 700);

    return () => {
      if (autoRefreshTimeoutRef.current) {
        globalThis.clearTimeout(autoRefreshTimeoutRef.current);
        autoRefreshTimeoutRef.current = null;
      }
    };
  }, [sourceFile, placeholders, extracting, refreshPreviewWithValues]);

  const handleManualRefreshPreview = () => {
    if (autoRefreshTimeoutRef.current) {
      globalThis.clearTimeout(autoRefreshTimeoutRef.current);
      autoRefreshTimeoutRef.current = null;
    }
    void refreshPreviewWithValues();
  };

  const generateUpdatedBlob = async (): Promise<Blob | null> => {
    if (!sourceFile || !user?.id) {
      addToast(tSafe(t, "HighFidelityImport.errors.sign_in_generate", "Sign in required"), "warning");
      return null;
    }

    const validationError = validatePlaceholders();
    if (validationError) {
      addToast(validationError, "warning");
      return null;
    }

    const replacementRules = buildReplacementRules();

    const blob = await documentApiService.createDocument({
      document_name: `${templateName || sourceFile.name.replace(/\.docx$/i, "")}-updated`,
      file: sourceFile,
      data: {},
      replacementRules,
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
      addToast(
        tSafe(t, "HighFidelityImport.toast.download_started", `Downloading ${filename}`),
        "success",
      );
    } catch (err) {
      logger.error("Failed to download updated high-fidelity template", err instanceof Error ? err : new Error(String(err)));
      addToast(tSafe(t, "HighFidelityImport.toast.download_failed", "Download failed"), "error");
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

      // Pre-upload existence check with styled confirmation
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
          const ok = await confirm({
            title: tSafe(t, "HighFidelityImport.confirm.overwrite_title", "Overwrite existing template?"),
            description: tSafe(t, "HighFidelityImport.confirm.overwrite",
              `"${file.name}" already exists in "${targetRelativePath.trim() || "/"}". Overwrite it?`,
              { fileName: file.name, folder: targetRelativePath.trim() || "/" }),
            variant: "warning",
            confirmLabel: tSafe(t, "HighFidelityImport.actions.overwrite", "Overwrite"),
          });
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

      addToast(
        tSafe(t, "HighFidelityImport.toast.library_updated", `Templates library updated — ${targetRelativePath.trim() || "/"}/${file.name}`),
        "success",
      );
    } catch (err) {
      logger.error("Failed to update /templates library from high-fidelity template", err instanceof Error ? err : new Error(String(err)));
      addToast(
        tSafe(t, "HighFidelityImport.toast.update_failed", "Failed to update templates library"),
        "error",
        6000,
      );
    } finally {
      setPublishingToTemplates(false);
    }
  };

  const dismissSelection = () => {
    setSelectedText("");
    setSelectedOccurrence(1);
    globalThis.getSelection()?.removeAllRanges();
  };

  /* ---- Render ---- */

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <div className="flex-1 flex flex-col min-w-0">

        {/* ============================================================ */}
        {/* HEADER — Two-tier: title + primary actions / config bar       */}
        {/* ============================================================ */}
        <div className="border-b border-border bg-card">
          {/* Primary row */}
          <div className="flex items-center justify-between px-6 py-3 gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold truncate">{tSafe(t, "HighFidelityImport.title", "Import from Document")}</h1>
              <p className="text-sm text-muted-foreground mt-0.5 truncate">{tSafe(t, "HighFidelityImport.subtitle", "Upload a Word document, select text to define dynamic fields, then save as a reusable template")}</p>
            </div>

            <div className="flex items-center gap-1.5 lg:gap-2 flex-shrink-0">
              <input ref={fileInputRef} type="file" className="hidden" accept=".docx" onChange={onFileChange} />

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-2.5 lg:px-3 py-2 text-sm font-medium rounded-md border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                title={tSafe(t, "HighFidelityImport.actions.upload_docx", "Upload DOCX")}
              >
                <Upload className="w-4 h-4" />
                <span className="hidden lg:inline">{tSafe(t, "HighFidelityImport.actions.upload_docx", "Upload DOCX")}</span>
              </button>

              <button
                onClick={handleSaveTemplate}
                disabled={!sourceFile || savingTemplate}
                title={!sourceFile ? tSafe(t, "HighFidelityImport.tooltip.upload_first", "Upload a document first") : tSafe(t, "HighFidelityImport.actions.save_template", "Save template")}
                className="inline-flex items-center gap-2 px-2.5 lg:px-3 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingTemplate ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span className="hidden lg:inline">{tSafe(t, "HighFidelityImport.actions.save_template", "Save template")}</span>
              </button>

              {/* Actions dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowActionsMenu((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-2.5 lg:px-3 py-2 text-sm font-medium rounded-md border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  <span className="hidden lg:inline">{tSafe(t, "HighFidelityImport.actions.actions", "Actions")}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showActionsMenu ? "rotate-180" : ""}`} />
                </button>

                {showActionsMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowActionsMenu(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 top-full mt-2 z-20 w-[320px] rounded-xl border border-border bg-card shadow-xl p-3 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                      <button
                        onClick={() => { handleManualRefreshPreview(); setShowActionsMenu(false); }}
                        disabled={!sourceFile || rendering || extracting}
                        className="flex items-center gap-3 w-full px-3 py-2.5 text-sm font-medium rounded-lg hover:bg-muted transition-colors disabled:opacity-50 text-left"
                      >
                        {rendering ? <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" /> : <FileText className="w-4 h-4 flex-shrink-0" />}
                        <div className="min-w-0">
                          <div className="truncate">{tSafe(t, "HighFidelityImport.actions.refresh_preview", "Refresh preview")}</div>
                          <div className="text-xs text-muted-foreground truncate">{tSafe(t, "HighFidelityImport.actions.refresh_preview_desc", "Regenerate the preview with current placeholders")}</div>
                        </div>
                      </button>
                      <button
                        onClick={() => { downloadUpdatedTemplate(); setShowActionsMenu(false); }}
                        disabled={!sourceFile || downloadingUpdated}
                        className="flex items-center gap-3 w-full px-3 py-2.5 text-sm font-medium rounded-lg hover:bg-muted transition-colors disabled:opacity-50 text-left"
                      >
                        {downloadingUpdated ? <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" /> : <Download className="w-4 h-4 flex-shrink-0" />}
                        <div className="min-w-0">
                          <div className="truncate">{tSafe(t, "HighFidelityImport.actions.download_updated", "Download updated .docx")}</div>
                          <div className="text-xs text-muted-foreground truncate">{tSafe(t, "HighFidelityImport.actions.download_updated_desc", "Download .docx with placeholder markers")}</div>
                        </div>
                      </button>
                      <button
                        onClick={() => { updateTemplatesLibrary(); setShowActionsMenu(false); }}
                        disabled={!sourceFile || publishingToTemplates}
                        className="flex items-center gap-3 w-full px-3 py-2.5 text-sm font-medium rounded-lg hover:bg-muted transition-colors disabled:opacity-50 text-left"
                      >
                        {publishingToTemplates ? <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" /> : <Upload className="w-4 h-4 flex-shrink-0" />}
                        <div className="min-w-0">
                          <div className="truncate">{tSafe(t, "HighFidelityImport.actions.update_templates", "Update /templates")}</div>
                          <div className="text-xs text-muted-foreground truncate">{tSafe(t, "HighFidelityImport.actions.update_templates_desc", "Push to shared templates library")}</div>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Config sub-bar — always visible */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4 px-6 py-2 border-t border-border/50 bg-muted/20">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <label htmlFor="hifi-template-name" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                {t("HighFidelityImport.fields.template_name")}
              </label>
              <input
                id="hifi-template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder={tSafe(t, "HighFidelityImport.fields.template_name", "Template name")}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <label htmlFor="hifi-target-folder" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                <FolderOpen className="w-3.5 h-3.5 inline-block mr-1 -mt-px" />
                {t("HighFidelityImport.fields.target_folder")}
              </label>
              <input
                id="hifi-target-folder"
                value={targetRelativePath}
                onChange={(e) => setTargetRelativePath(e.target.value)}
                placeholder={tSafe(t, "HighFidelityImport.fields.target_folder_placeholder", "e.g. custom")}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded-md border border-input bg-background text-foreground font-mono text-xs focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* BODY                                                         */}
        {/* ============================================================ */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 min-w-0 flex flex-col">

            {/* Critical errors — persistent banner */}
            {error && (
              <div className="mx-6 mt-4 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 text-sm flex items-start gap-2">
                <span className="flex-1">{error}</span>
                <button onClick={() => setError(null)} className="p-0.5 hover:bg-destructive/10 rounded" aria-label="Dismiss">
                  <span className="text-xs">✕</span>
                </button>
              </div>
            )}

            {/* Saved templates — collapsible */}
            <div className="mx-6 mt-4 border border-border rounded-lg bg-card">
              <button
                onClick={() => setSavedTemplatesCollapsed(!savedTemplatesCollapsed)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">{t("HighFidelityImport.sections.saved_templates")}</h2>
                  {!loadingTemplates && (
                    <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {savedTemplates.length}
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${savedTemplatesCollapsed ? "" : "rotate-180"}`} />
              </button>

              {!savedTemplatesCollapsed && (
                <div className="px-4 pb-4">
                  {loadingTemplates ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      <TemplateCardSkeleton />
                      <TemplateCardSkeleton />
                      <TemplateCardSkeleton />
                    </div>
                  ) : savedTemplates.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-2">{t("HighFidelityImport.empty.no_saved_templates")}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {savedTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className={`p-3 rounded-lg border transition-colors ${
                            activeTemplateId === tpl.id
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-muted-foreground/30"
                          }`}
                        >
                          <div className="text-sm font-medium truncate">{tpl.name}</div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">{tpl.originalFilename}</div>
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => loadSavedTemplate(tpl.id)}
                              className="text-xs px-2.5 py-1 rounded-md bg-muted hover:bg-muted/80 font-medium transition-colors"
                            >
                              {t("HighFidelityImport.actions.load")}
                            </button>
                            <button
                              onClick={() => handleDeleteTemplate(tpl.id)}
                              className="text-xs px-2.5 py-1 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 inline-flex items-center gap-1 font-medium transition-colors"
                            >
                              <Trash2 className="w-3 h-3" /> {t("HighFidelityImport.actions.delete")}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Selection hint bar */}
            <div className="mx-6 mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-muted/40 border border-border/60">
              <p className="text-xs text-muted-foreground">
                {selectedText
                  ? tSafe(t, "HighFidelityImport.hints.selection_active", "Text selected — use the floating toolbar or button below to create a field")
                  : tSafe(t, "HighFidelityImport.hints.selection", "Select any text in the preview to mark it as a dynamic field")}
              </p>
              <button
                onClick={openCreatePlaceholderDialog}
                disabled={!selectedText || dialogOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-card text-foreground hover:bg-muted disabled:opacity-40 transition-colors flex-shrink-0"
              >
                <ScanSearch className="w-3.5 h-3.5" />
                {tSafe(t, "HighFidelityImport.actions.create_from_selection", "Create field")}
              </button>
            </div>

            {/* Document preview — plain scrollable area, no nested card */}
            <div className="flex-1 min-h-0 mx-6 mt-3 mb-6 overflow-auto relative rounded-md bg-muted/20 border border-border/40">
              {/* Loading overlay */}
              {(rendering || extracting) && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-[2px] rounded-md">
                  <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-card border border-border shadow-lg">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-sm font-medium text-foreground">
                      {extracting
                        ? tSafe(t, "HighFidelityImport.status.extracting", "Analyzing document…")
                        : tSafe(t, "HighFidelityImport.status.rendering_preview", "Rendering preview…")}
                    </span>
                  </div>
                </div>
              )}

              {/* Floating selection toolbar */}
              <SelectionToolbar
                selectedText={selectedText}
                containerRef={previewContainerRef}
                isBlocked={dialogOpen}
                onCreateField={openCreatePlaceholderDialog}
                onClearSelection={dismissSelection}
              />

              <div ref={previewContainerRef} className="preview-docx" />
            </div>
          </div>

          {/* ============================================================ */}
          {/* RIGHT PANEL — Placeholders                                    */}
          {/* ============================================================ */}
          <div
            className={`border-l border-border bg-card flex-shrink-0 flex flex-col transition-all duration-300 ${
              rightPanelCollapsed ? "w-12" : "w-72"
            }`}
          >
            <div className="px-3 py-3 border-b border-border flex items-center justify-between gap-2">
              {!rightPanelCollapsed && (
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">{t("TemplateBuilder.dynamic_fields.title")}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{t("TemplateBuilder.dynamic_fields.subtitle")}</p>
                </div>
              )}
              {/* Fixed chevron direction: Right = expand outward, Left = collapse inward */}
              <button
                onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
                className="p-1.5 rounded-lg hover:bg-muted transition-colors flex-shrink-0 relative"
                title={rightPanelCollapsed ? t("TemplateBuilder.dynamic_fields.expand_panel") : t("TemplateBuilder.dynamic_fields.collapse_panel")}
              >
                {rightPanelCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                {/* Badge showing count when collapsed */}
                {rightPanelCollapsed && placeholders.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {placeholders.length}
                  </span>
                )}
              </button>
            </div>
            {!rightPanelCollapsed && (
              <div className="flex-1 overflow-y-auto">
                <PlaceholderList
                  placeholders={placeholders.map((item) => ({
                    key: item.key,
                    label: item.label,
                    type: item.type,
                    fieldType: item.type,
                    required: item.required,
                    defaultValue: item.defaultValue,
                    options: item.options || [],
                    helpText: item.helpText || "",
                  }))}
                  onEdit={handleEditPlaceholder}
                  onRemove={handleRemovePlaceholder}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* DIALOGS                                                       */}
      {/* ============================================================ */}

      <PlaceholderDialog
        isOpen={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingPlaceholderKey(null);
        }}
        onSubmit={handlePlaceholderSubmit}
        initialData={editingPlaceholder || createPlaceholderInitialData}
        existingKeys={placeholders.filter((p) => p.key !== editingPlaceholderKey).map((p) => p.key)}
      />
    </div>
  );
}
