import { useState, useEffect, useMemo, useCallback} from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import { useLanguageContext } from "../../context/LanguageContext";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import CharacterCount from "@tiptap/extension-character-count";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { PaginationPlus } from "tiptap-pagination-plus";
import logger from "../../utils/logger";

import PlaceholderExtension from "../../components/TemplateBuilder/PlaceholderExtension";
import { ImageUploadExtension } from "../../components/TemplateBuilder/ImageUploadExtension";
import ResizableImage from "../../components/TemplateBuilder/ResizableImageExtension";
import FontSize from "../../components/TemplateBuilder/FontSizeExtension";
import EditorToolbar from "../../components/TemplateBuilder/EditorToolbar";
import PlaceholderDialog from "../../components/TemplateBuilder/PlaceholderDialog";
import type { PlaceholderConfig } from "../../components/TemplateBuilder/PlaceholderDialog";
import PlaceholderList from "../../components/TemplateBuilder/PlaceholderList";
import PageSetup from "../../components/TemplateBuilder/PageSetup";
import PaginatedCanvas from "../../components/TemplateBuilder/PaginatedCanvas"
import Sidebar from "../../components/ui/Sidebar";
import type { PageSettings } from "../../components/TemplateBuilder/pageSettings";
import {
  DEFAULT_PAGE_SETTINGS, getEditorCanvasStyle, PAGE_SIZE_PRESETS,
  toPaginationPlusConfig,
} from "../../components/TemplateBuilder/pageSettings";
import {
  createTemplate, updateTemplate, getTemplate, exportTemplate,
} from "../../api/templateBuilderApi";
import type { PlaceholderField } from "../../api/templateBuilderApi";

import {
  Save, Upload, ArrowLeft, FileText, Settings, ChevronRight, ChevronLeft, Loader2,
  ZoomIn, ZoomOut,
} from "lucide-react";

import "../../styles/template-builder.css";


function createAutoColorExtension(getDefaultColor: () => string) {
  return Extension.create({
    name: "autoTextColor",

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey("autoTextColor"),
          appendTransaction: (transactions: readonly any[], _oldState: any, newState: any) => {
            // Only process if there was a typing change
            const hasTextChange = transactions.some((tr: any) => tr.docChanged && !tr.getMeta("preventAutoColor"));
            if (!hasTextChange) return null;

            const tr = newState.tr;
            let modified = false;
            const defaultColor = getDefaultColor();

            // Walk through the document and add color to text that doesn't have it
            newState.doc.descendants((node: any, pos: number) => {
              if (node.isText) {
                const marks = node.marks;
                const hasColorMark = marks.some(
                  (mark: any) => mark.type.name === "textStyle" && mark.attrs.color
                );

                // If text doesn't have a color mark, add the default one
                if (!hasColorMark && defaultColor) {
                  const textStyleType = newState.schema.marks.textStyle;
                  if (textStyleType) {
                    const colorMark = textStyleType.create({ color: defaultColor });
                    tr.addMark(pos, pos + node.nodeSize, colorMark);
                    modified = true;
                  }
                }
              }
              return true;
            });

            return modified ? tr : null;
          },
        }),
      ];
    },
  });
}
/**
 * 
// Extension to handle Tab key for indentation
// custom extension because TAB on tiptap shifts focus away
 * @returns String tab sequence
 */ 
function createTabHandlerExtension() {
  return Extension.create({
    name: "tabHandler",

    addKeyboardShortcuts() {
      return {
        Tab: () => {
          // Insert 4 spaces when Tab is pressed
          return this.editor.commands.insertContent("\u00A0\u00A0\u00A0\u00A0");
        },
        "Shift-Tab": () => {
          // Handle Shift+Tab for unindent if needed
          return false;
        },
      };
    },
  });
}


function normalizeColorsForDocument(json: any): any {
  if (!json || typeof json !== "object") return json;

  // If this is an array, process each item
  if (Array.isArray(json)) {
    return json.map(item => normalizeColorsForDocument(item));
  }

  // Clone the object to avoid mutations
  const normalized = { ...json };

  // Process marks array if present
  if (normalized.marks && Array.isArray(normalized.marks)) {
    normalized.marks = normalized.marks
      .map((mark: any) => {
        // For textStyle marks with color, check if it's a theme color
        if (mark.type === "textStyle" && mark.attrs?.color) {
          const color = mark.attrs.color.toLowerCase();
          
          // Remove white/very light colors (dark mode theme colors)
          // These include: white, #fff, #ffffff, rgb(255,255,255), very light grays
          if (
            color === "#fff" ||
            color === "#ffffff" ||
            color === "white" ||
            color === "rgb(255, 255, 255)" ||
            color === "rgb(255,255,255)" ||
            color.match(/^#[e-f]{6}$/i) // Very light colors (eee-fff range)
          ) {
            // Remove the color attribute
            const restAttrs = { ...mark.attrs };
            delete restAttrs.color;
            // If no other attrs remain, filter out this mark entirely
            if (Object.keys(restAttrs).length === 0) {
              return null;
            }
            return { ...mark, attrs: restAttrs };
          }
        }
        return mark;
      })
      .filter(Boolean); // Remove null marks

    // Remove marks array if empty
    if (normalized.marks.length === 0) {
      delete normalized.marks;
    }
  }

  // Recursively process content array
  if (normalized.content && Array.isArray(normalized.content)) {
    normalized.content = normalizeColorsForDocument(normalized.content);
  }

  // Process other nested objects
  for (const key in normalized) {
    if (key !== "marks" && key !== "content" && typeof normalized[key] === "object") {
      normalized[key] = normalizeColorsForDocument(normalized[key]);
    }
  }

  return normalized;
}

function createMiniEditorExtensions(getDefaultTextColor: () => string) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] }, codeBlock: false, blockquote: false,
      // Disable extensions we configure separately to avoid duplicates
      link: false,
      underline: false,
    }),
    Underline,
    Link.configure({ openOnClick: false, HTMLAttributes: { class: "tiptap-link" } }),
    TextAlign.configure({ types: ["paragraph"] }),
    TextStyle,
    Color,
    createAutoColorExtension(getDefaultTextColor), // Auto-apply text color based on theme
    createTabHandlerExtension(), // Handle Tab key for indentation
    FontFamily.configure({ types: ["textStyle"] }),
    FontSize,
    ResizableImage.configure({ inline: false, allowBase64: true }),
    ImageUploadExtension,
    PlaceholderExtension,
    Placeholder.configure({ placeholder: "Click to edit..." }),
  ];
}

// MiniEditorToolbar removed — toolbar now switches target via activeZone state

export default function TemplateBuilderPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("id");
  const { t } = useLanguageContext();

  // Detect current theme for default text color
  const [currentTheme, setCurrentTheme] = useState<"light" | "dark">(() => {
    const savedTheme = localStorage.getItem("theme");
    const isDark = savedTheme === "dark" || document.documentElement.classList.contains("dark");
    return isDark ? "dark" : "light";
  });

  // Document canvas is always white — default text must always be dark for readability
  const getDefaultTextColor = () => "#1a1a1a";

  // Listen for theme changes
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const isDark = document.documentElement.classList.contains("dark");
      const newTheme = isDark ? "dark" : "light";
      if (newTheme !== currentTheme) {
        setCurrentTheme(newTheme);
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, [currentTheme]);

  // Template metadata
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [templateCategory, setTemplateCategory] = useState("general");
  const [isExported, setIsExported] = useState(false);
  const [targetFolder, setTargetFolder] = useState("custom");
  const [templateId, setTemplateId] = useState<number | null>(editId ? parseInt(editId) : null);

  // Page format
  const [pageSettings, setPageSettings] = useState<PageSettings>({ ...DEFAULT_PAGE_SETTINGS });

  // First page different
  const [firstPageDifferent, setFirstPageDifferent] = useState(false);

  // UI state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlaceholder, setEditingPlaceholder] = useState<Partial<PlaceholderConfig> | undefined>();
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(!!editId);
  const [editorsReady, setEditorsReady] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [zoom, setZoom] = useState(100);
  const [wordCount, setWordCount] = useState({ words: 0, characters: 0 });
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  // Which header/footer zone is currently open for editing (null = body editor active)
  const [activeZone, setActiveZone] = useState<"header" | "footer" | null>(null);

  const initialPaginationConfig = useMemo(() => toPaginationPlusConfig(DEFAULT_PAGE_SETTINGS), []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Disable extensions we configure separately to avoid duplicates
        link: false,
        underline: false,
      }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      ResizableImage.configure({ inline: false, allowBase64: true }),
      Link.configure({ openOnClick: false, HTMLAttributes: { class: "tiptap-link" } }),
      TextStyle,
      Color,
      createAutoColorExtension(getDefaultTextColor), // Auto-apply text color based on theme
      createTabHandlerExtension(), // Handle Tab key for indentation
      Highlight.configure({ multicolor: true }),
      FontFamily.configure({ types: ["textStyle"] }),
      FontSize,
      Subscript,
      Superscript,
      CharacterCount,
      PlaceholderExtension,
      ImageUploadExtension,
      Placeholder.configure({ placeholder: "Start typing your template content..." }),

      PaginationPlus.configure({
        pageHeight: initialPaginationConfig.pageHeight,
        pageWidth: initialPaginationConfig.pageWidth,
        pageGap: 32,
        pageGapBorderSize: 1,
        pageGapBorderColor: "var(--border, #e5e7eb)",
        pageBreakBackground: "var(--muted, #f3f4f6)",
        marginTop: initialPaginationConfig.marginTop,
        marginBottom: initialPaginationConfig.marginBottom,
        marginLeft: initialPaginationConfig.marginLeft,
        marginRight: initialPaginationConfig.marginRight,
        headerLeft: "",
        headerRight: "",
        footerLeft: "",
        footerRight: "",
      }),
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[500px]",
      },
    },
    onUpdate: ({ editor }: { editor: any }) => {
      const storage = editor.storage.characterCount;
      setWordCount({
        words: storage?.words?.() ?? 0,
        characters: storage?.characters?.() ?? 0,
      });
    },
  });

  const headerEditor = useEditor({
    extensions: createMiniEditorExtensions(getDefaultTextColor),
    content: "",
    editorProps: { attributes: { class: "text-xs text-muted-foreground focus:outline-none min-h-[24px] px-2 py-1" } },
  });

  const footerEditor = useEditor({
    extensions: createMiniEditorExtensions(getDefaultTextColor),
    content: "",
    editorProps: { attributes: { class: "text-xs text-muted-foreground focus:outline-none min-h-[24px] px-2 py-1" } },
  });

  const firstPageHeaderEditor = useEditor({
    extensions: createMiniEditorExtensions(getDefaultTextColor),
    content: "",
    editorProps: { attributes: { class: "text-xs text-muted-foreground focus:outline-none min-h-[24px] px-2 py-1" } },
  });

  const firstPageFooterEditor = useEditor({
    extensions: createMiniEditorExtensions(getDefaultTextColor),
    content: "",
    editorProps: { attributes: { class: "text-xs text-muted-foreground focus:outline-none min-h-[24px] px-2 py-1" } },
  });

  useEffect(() => {
    // Wait for editor to be fully mounted before accessing PaginationPlus commands
    if (!editor?.view || !editorsReady) return;

    const config = toPaginationPlusConfig(pageSettings);

    try {
      // Update page dimensions
      editor.chain()
        .updatePageHeight(config.pageHeight)
        .updatePageWidth(config.pageWidth)
        .updateMargins({
          top: config.marginTop,
          bottom: config.marginBottom,
          left: config.marginLeft,
          right: config.marginRight,
        })
        .run();
    } catch (err) {
      // Commands might not be available if extension isn't ready yet
      logger.debug("PaginationPlus commands not ready yet", err instanceof Error ? err : new Error(String(err)));
    }
  }, [editor, pageSettings, editorsReady]);

  useEffect(() => {
    if (!editor?.view) return;

    const syncHeaderFooter = () => {
      try {
        const hEditor = firstPageDifferent ? firstPageHeaderEditor : headerEditor;
        const fEditor = firstPageDifferent ? firstPageFooterEditor : footerEditor;

        const headerHtml = hEditor?.getHTML() || "";
        const footerHtml = fEditor?.getHTML() || "";

        // Only set if non-empty (avoid overwriting with blank on initial load)
        const headerIsEmpty = !headerHtml || headerHtml === "<p></p>" || headerHtml === "<p><br></p>";
        const footerIsEmpty = !footerHtml || footerHtml === "<p></p>" || footerHtml === "<p><br></p>";

        editor.chain()
          .updateHeaderContent(
            headerIsEmpty ? "" : headerHtml,
            "" // right side empty — our editors handle full-width header content
          )
          .updateFooterContent(
            footerIsEmpty ? "" : footerHtml,
            ""
          )
          .run();
      } catch {
        // Silently ignore if commands not ready
      }
    };

    // Listen for changes on all header/footer editors
    const editors = [headerEditor, footerEditor, firstPageHeaderEditor, firstPageFooterEditor].filter(Boolean);
    editors.forEach((e) => e?.on("update", syncHeaderFooter));
    syncHeaderFooter(); // initial sync

    return () => {
      editors.forEach((e) => e?.off("update", syncHeaderFooter));
    };
  }, [editor, headerEditor, footerEditor, firstPageHeaderEditor, firstPageFooterEditor, firstPageDifferent]);

  // Extract placeholders from all editors
  const placeholders = useMemo(() => {
    const fields: PlaceholderField[] = [];
    const seen = new Set<string>();

    const walk = (node: any) => {
      if (node.type === "placeholder" && node.attrs?.key && !seen.has(node.attrs.key)) {
        seen.add(node.attrs.key);
        fields.push({
          key: node.attrs.key, label: node.attrs.label || node.attrs.key,
          type: node.attrs.fieldType || "text", required: node.attrs.required ?? true,
          defaultValue: node.attrs.defaultValue || "", options: node.attrs.options || [],
          helpText: node.attrs.helpText || "",
        });
      }
      if (node.content) node.content.forEach(walk);
    };

    if (editor?.view) walk(editor.getJSON());
    if (headerEditor?.view) walk(headerEditor.getJSON());
    if (footerEditor?.view) walk(footerEditor.getJSON());
    if (firstPageDifferent) {
      if (firstPageHeaderEditor?.view) walk(firstPageHeaderEditor.getJSON());
      if (firstPageFooterEditor?.view) walk(firstPageFooterEditor.getJSON());
    }

    logger.debug("Extracted placeholders", { count: fields.length, fields });
    return fields;
  }, [
    editor,
    headerEditor,
    footerEditor,
    firstPageHeaderEditor,
    firstPageFooterEditor,
    editor?.view,
    headerEditor?.view,
    footerEditor?.view,
    firstPageHeaderEditor?.view,
    firstPageFooterEditor?.view,
    editor?.state.doc.content,
    headerEditor?.state.doc.content,
    footerEditor?.state.doc.content,
    firstPageHeaderEditor?.state.doc.content,
    firstPageFooterEditor?.state.doc.content,
    firstPageDifferent,
  ]);

  // Canvas style from page settings + zoom
  const canvasStyle = useMemo(() => {
    return getEditorCanvasStyle(pageSettings, zoom);
  }, [pageSettings, zoom]);

  // Check when all editors are ready
  useEffect(() => {
    const allReady = !!(
      editor?.view &&
      headerEditor?.view &&
      footerEditor?.view &&
      firstPageHeaderEditor?.view &&
      firstPageFooterEditor?.view
    );
    if (allReady && !editorsReady) {
      setEditorsReady(true);
    }
  }, [
    editor?.view,
    headerEditor?.view,
    footerEditor?.view,
    firstPageHeaderEditor?.view,
    firstPageFooterEditor?.view,
    editorsReady,
  ]);

  useEffect(() => {
    if (editId && editor) loadTemplate(Number.parseInt(editId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, editor]);

  // Handle imported template data
  useEffect(() => {
    const state = location.state;
    // Wait for editors to be fully mounted (editorsReady) before setting content
    // to avoid "Cannot access view['dom']" errors from extensions accessing the DOM.
    if (state?.importedData && editorsReady && editor) {
      const { body_html, header_html, footer_html } = state.importedData;

      try {
        // Populate content from imported HTML
        logger.debug("Importing template", {
          bodyLength: body_html?.length || 0,
          headerLength: header_html?.length || 0,
          footerLength: footer_html?.length || 0,
        });

        // Reset active zone to ensure main editor is active since sometimes 
        // after importing a template there may be a t.chain().focus().<function> error
        setActiveZone(null);

        editor.commands.setContent(body_html || "");
        if (headerEditor && header_html) headerEditor.commands.setContent(header_html);
        if (footerEditor && footer_html) footerEditor.commands.setContent(footer_html);

        // Log the parsed content to debug placeholder extraction
        logger.debug("Editor JSON after import", { editorJson: editor.getJSON() });

        // Focus the main editor
        editor.commands.focus();

        setSaveMessage("Template imported successfully! Review and configure placeholder fields →");
        setTimeout(() => setSaveMessage(""), 5000);
      } catch (e) {
        logger.error("Failed to populate imported template content", e instanceof Error ? e : new Error(String(e)));
        setSaveMessage("Failed to import template: " + String(e));
      }

      // Clear the state to prevent reloading on navigation
      globalThis.history.replaceState({ ...globalThis.history.state, importedData: undefined }, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorsReady, location.state, editor, headerEditor, footerEditor]);

  const loadTemplate = async (id: number) => {
    try {
      setLoadingTemplate(true);
      const template = await getTemplate(id);
      setTemplateName(template.name);
      setTemplateDescription(template.description || "");
      setTemplateCategory(template.category);
      setIsExported(template.isPublished);
      setTemplateId(template.id);

      const content = template.contentJson;
      if (content?.pageSettings) setPageSettings(content.pageSettings);
      if (content?.firstPageDifferent) setFirstPageDifferent(true);
      if (content?.headerJson && headerEditor) headerEditor.commands.setContent(content.headerJson);
      if (content?.footerJson && footerEditor) footerEditor.commands.setContent(content.footerJson);
      if (content?.firstPageHeaderJson && firstPageHeaderEditor) firstPageHeaderEditor.commands.setContent(content.firstPageHeaderJson);
      if (content?.firstPageFooterJson && firstPageFooterEditor) firstPageFooterEditor.commands.setContent(content.firstPageFooterJson);
      if (editor && template.contentJson) editor.commands.setContent(template.contentJson);
    } catch { setSaveMessage(t("TemplateBuilder.messages.loading_template")); }
    finally { setLoadingTemplate(false); }
  };

  const buildTemplatePayload = () => {
    if (!editor) return null;

    let contentJson = editor.getJSON();
    let headerJson = headerEditor?.getJSON() || null;
    let footerJson = footerEditor?.getJSON() || null;
    let firstPageHeaderJson = firstPageDifferent ? (firstPageHeaderEditor?.getJSON() || null) : null;
    let firstPageFooterJson = firstPageDifferent ? (firstPageFooterEditor?.getJSON() || null) : null;

    contentJson = normalizeColorsForDocument(contentJson);
    if (headerJson) headerJson = normalizeColorsForDocument(headerJson);
    if (footerJson) footerJson = normalizeColorsForDocument(footerJson);
    if (firstPageHeaderJson) firstPageHeaderJson = normalizeColorsForDocument(firstPageHeaderJson);
    if (firstPageFooterJson) firstPageFooterJson = normalizeColorsForDocument(firstPageFooterJson);

    (contentJson as any).pageSettings = pageSettings;
    (contentJson as any).headerJson = headerJson;
    (contentJson as any).footerJson = footerJson;
    (contentJson as any).firstPageDifferent = firstPageDifferent;
    (contentJson as any).firstPageHeaderJson = firstPageHeaderJson;
    (contentJson as any).firstPageFooterJson = firstPageFooterJson;

    return {
      name: templateName.trim(),
      description: templateDescription.trim() || undefined,
      category: templateCategory,
      contentJson,
      placeholders,
      pageSettings,
    };
  };

  const upsertTemplate = async () => {
    const payload = buildTemplatePayload();
    if (!payload) return null;

    if (templateId) {
      const updated = await updateTemplate(templateId, payload);
      return updated;
    }

    const created = await createTemplate(payload);
    setTemplateId(created.id);
    globalThis.history.replaceState(null, "", `/template-builder?id=${created.id}`);
    return created;
  };

  const handleSave = async () => {
    if (!editor) return;
    if (!templateName.trim()) { setSaveMessage(t("TemplateBuilder.messages.enter_name")); return; }

    setSaving(true);

    try {
      await upsertTemplate();
      setSaveMessage(t("TemplateBuilder.messages.template_saved"));
      setTimeout(() => setSaveMessage(""), 3000);
    } catch (error: any) {
      setSaveMessage(String(error?.response?.data?.error || error?.message || t("TemplateBuilder.messages.save_failed")));
    } finally { setSaving(false); }
  };

  const handleExport = async () => {
    if (!editor) return;
    if (!templateName.trim()) { setSaveMessage(t("TemplateBuilder.messages.enter_name")); return; }

    setExporting(true);
    try {
      const saved = await upsertTemplate();
      if (!saved?.id) {
        throw new Error(t("TemplateBuilder.messages.save_failed"));
      }

      await exportTemplate(saved.id, targetFolder.trim() || "custom");
      setIsExported(true);
      setSaveMessage(t("TemplateBuilder.messages.template_exported"));
      setTimeout(() => setSaveMessage(""), 3000);
    } catch (error: any) {
      setSaveMessage(String(error?.response?.data?.error || error?.message || t("TemplateBuilder.messages.export_failed")));
    } finally {
      setExporting(false);
    }
  };

  const handleInsertPlaceholder = () => { setEditingPlaceholder(undefined); setDialogOpen(true); };

  const handlePlaceholderSubmit = (config: PlaceholderConfig) => {
    if (!editor) return;
    const newAttrs = {
      key: config.key, label: config.label, fieldType: config.fieldType,
      required: config.required, defaultValue: config.defaultValue,
      options: config.options, helpText: config.helpText,
      chipColor: config.chipColor,
    };

    if (editingPlaceholder?.key) {
      // Update every occurrence of this placeholder across all editor zones
      const allEditors = [editor, headerEditor, footerEditor, firstPageHeaderEditor, firstPageFooterEditor].filter(Boolean);
      for (const ed of allEditors) {
        if (!ed?.view) continue;
        const { doc, tr } = ed.state;
        let changed = false;
        doc.descendants((node: any, pos: number) => {
          if (node.type.name === "placeholder" && node.attrs.key === editingPlaceholder.key) {
            tr.setNodeMarkup(pos, null, newAttrs);
            changed = true;
          }
        });
        if (changed) ed.view.dispatch(tr);
      }
    } else {
      editor.chain().focus().insertPlaceholder(newAttrs).run();
    }
  };

  const handleEditPlaceholder = (key: string) => {
    // Read attrs directly from the node so chipColor and other attrs are preserved
    const allEditors = [editor, headerEditor, footerEditor, firstPageHeaderEditor, firstPageFooterEditor].filter(Boolean);
    let nodeAttrs: any = null;
    for (const ed of allEditors) {
      if (!ed?.view) continue;
      ed.state.doc.descendants((node: any) => {
        if (node.type.name === "placeholder" && node.attrs.key === key) {
          nodeAttrs = node.attrs;
          return false;
        }
      });
      if (nodeAttrs) break;
    }
    if (nodeAttrs) {
      setEditingPlaceholder({
        key: nodeAttrs.key, label: nodeAttrs.label, fieldType: nodeAttrs.fieldType,
        required: nodeAttrs.required, defaultValue: nodeAttrs.defaultValue,
        options: nodeAttrs.options || [], helpText: nodeAttrs.helpText || "",
        chipColor: nodeAttrs.chipColor || "#000000",
      });
      setDialogOpen(true);
    }
  };

  const handleRemovePlaceholder = (key: string) => {
    if (!editor?.view) return;
    const { doc, tr } = editor.state;
    doc.descendants((node: any, pos: number) => {
      if (node.type.name === "placeholder" && node.attrs.key === key) {
        tr.delete(pos, pos + node.nodeSize);
        return false;
      }
    });
    editor.view.dispatch(tr);
  };

  const handleZoom = useCallback((delta: number) => {
    setZoom((prev) => Math.min(200, Math.max(50, prev + delta)));
  }, []);

  // Active editor for the toolbar — switches to header/footer editor when a zone is open
  const activeEditor = useMemo(() => {
    if (activeZone === "header") {
      return firstPageDifferent ? firstPageHeaderEditor : headerEditor;
    }
    if (activeZone === "footer") {
      return firstPageDifferent ? firstPageFooterEditor : footerEditor;
    }
    return editor;
  }, [activeZone, firstPageDifferent, headerEditor, footerEditor, firstPageHeaderEditor, firstPageFooterEditor, editor]);

  if (loadingTemplate || !editorsReady) {
    return (
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">

        {/* ── Top Bar ──────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/my-templates")} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="w-4 h-4" />
              <span>{t("TemplateBuilder.breadcrumbs.templates")}</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-foreground font-medium">{templateId ? t("TemplateBuilder.breadcrumbs.edit") : t("TemplateBuilder.breadcrumbs.new")} {t("TemplateBuilder.new_template")}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {saveMessage && (
              <span className={`text-xs px-2 py-1 rounded-md ${
                String(saveMessage).includes("!") ? "text-primary bg-primary/10" : "text-destructive bg-destructive/10"
              }`}>
                {saveMessage}
              </span>
            )}

            <button onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-md transition-colors ${showSettings ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Settings className="w-4 h-4" />
            </button>

            <button onClick={handleSave} disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-border text-foreground hover:bg-muted transition-colors disabled:opacity-50">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {t("TemplateBuilder.actions.save")}
            </button>

            <button onClick={handleExport} disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors disabled:opacity-50">
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {isExported ? t("TemplateBuilder.actions.update_export") : t("TemplateBuilder.actions.export")}
            </button>
          </div>
        </div>

        {/* ── Main Content ─────────────────────────────────────── */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 flex flex-col min-w-0">

            {/* Settings Panel */}
            {showSettings && (
              <div className="px-6 py-4 border-b border-border bg-muted/30 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">{t("TemplateBuilder.settings.template_name")} *</label>
                    <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)}
                      placeholder={t("TemplateBuilder.settings.template_name_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">{t("TemplateBuilder.settings.category")}</label>
                    <select value={templateCategory} onChange={(e) => setTemplateCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                      <option value="general">{t("TemplateBuilder.categories.general")}</option>
                      <option value="contract">{t("TemplateBuilder.categories.contract")}</option>
                      <option value="invoice">{t("TemplateBuilder.categories.invoice")}</option>
                      <option value="letter">{t("TemplateBuilder.categories.letter")}</option>
                      <option value="report">{t("TemplateBuilder.categories.report")}</option>
                      <option value="proposal">{t("TemplateBuilder.categories.other")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">{t("TemplateBuilder.settings.description")}</label>
                    <input type="text" value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)}
                      placeholder={t("TemplateBuilder.settings.description_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">{t("TemplateBuilder.settings.target_folder")}</label>
                    <input
                      type="text"
                      value={targetFolder}
                      onChange={(e) => setTargetFolder(e.target.value)}
                      placeholder={t("TemplateBuilder.settings.target_folder_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                {/* Header/Footer Options */}
                <div className="pt-3 border-t border-border">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold text-foreground uppercase tracking-wide">Header &amp; Footer</h4>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <span className="text-xs text-muted-foreground">Different first page</span>
                      <button
                        type="button"
                        onClick={() => setFirstPageDifferent(!firstPageDifferent)}
                        className="relative w-10 h-5 rounded-full transition-colors duration-200"
                        style={{ backgroundColor: firstPageDifferent ? "hsl(var(--primary))" : "hsl(var(--muted))" }}
                      >
                        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          firstPageDifferent ? "translate-x-5" : "translate-x-0.5"
                        }`} />
                      </button>
                    </label>
                  </div>
                  {firstPageDifferent && (
                    <p className="text-xs text-muted-foreground mb-2">
                      Page 1 shows a unique header/footer. Pages 2+ use the default header/footer below.
                    </p>
                  )}
                </div>

                {/* Default Header/Footer editors (shown when firstPageDifferent, for pages 2+) */}
                {firstPageDifferent && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Default Header &amp; Footer (Pages 2+)</h5>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-muted-foreground mb-1">Default Header</label>
                        <div className="border border-border rounded-md bg-background p-2 min-h-[48px]">
                          {headerEditor?.view && <EditorContent editor={headerEditor} />}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] text-muted-foreground mb-1">Default Footer</label>
                        <div className="border border-border rounded-md bg-background p-2 min-h-[48px]">
                          {footerEditor?.view && <EditorContent editor={footerEditor} />}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-border">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wide">Page Format</h4>
                  <PageSetup settings={pageSettings ?? DEFAULT_PAGE_SETTINGS} onChange={setPageSettings} />
                </div>
              </div>
            )}

            {!showSettings && (
              <div className="px-6 py-2 border-b border-border bg-muted/20">
                <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Template Name *"
                  className="w-full text-lg font-semibold bg-transparent text-foreground focus:outline-none placeholder:text-muted-foreground/50" />
              </div>
            )}

            {/* ── Sticky Toolbar — targets body or active header/footer editor ── */}
            <div className="sticky top-0 z-10">
              {activeEditor?.view && (
                <EditorToolbar
                  editor={activeEditor}
                  onInsertPlaceholder={handleInsertPlaceholder}
                />
              )}
              {/* Zone indicator banner — shown when editing header or footer */}
              {activeZone && (
                <div className={`hf-toolbar-banner ${activeZone === "header" ? "hf-toolbar-banner--header" : "hf-toolbar-banner--footer"}`}>
                  <span className="hf-toolbar-banner__dot" />
                  <span className="hf-toolbar-banner__text">
                    Editing <strong>{activeZone === "header" ? "Header" : "Footer"}</strong> — scroll down to see it on the page
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveZone(null)}
                    className="hf-toolbar-banner__close"
                  >
                    ✕ Back to document
                  </button>
                </div>
              )}
            </div>

            {/* ── Paginated Editor Canvas ── */}
            <div className="flex-1 overflow-y-auto bg-muted/20">
              {editor?.view ? (
                <PaginatedCanvas
                  editor={editor}
                  headerEditor={headerEditor}
                  footerEditor={footerEditor}
                  firstPageHeaderEditor={firstPageHeaderEditor}
                  firstPageFooterEditor={firstPageFooterEditor}
                  firstPageDifferent={firstPageDifferent}
                  pageSettings={pageSettings}
                  zoom={zoom}
                  canvasStyle={canvasStyle}
                  onPageCountChange={setPageCount}
                  activeZone={activeZone}
                  onHeaderClick={() => { setActiveZone("header"); }}
                  onFooterClick={() => { setActiveZone("footer"); }}
                  onZoneClose={() => { setActiveZone(null); editor?.commands.focus(); }}
                />
              ) : (
                <div className="flex items-center justify-center min-h-[400px]">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>

            {/* Status Bar */}
            <div className="flex items-center justify-between px-4 py-1.5 border-t border-border bg-card text-[11px] text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>{wordCount.words} words</span>
                <span>{wordCount.characters} chars</span>
                <span>{placeholders.length} fields</span>
                <span>{pageCount} {pageCount === 1 ? "page" : "pages"}</span>
                <span className="text-muted-foreground/60">
                  {PAGE_SIZE_PRESETS[pageSettings.pageSize]?.label ?? "Letter"} · {pageSettings.orientation}
                  {firstPageDifferent && " · Different 1st page"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleZoom(-10)} className="p-1 rounded hover:bg-muted transition-colors" title="Zoom out">
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setZoom(100)} className="px-2 py-0.5 rounded hover:bg-muted text-[11px] font-medium min-w-[3rem] text-center" title="Reset zoom">
                  {zoom}%
                </button>
                <button onClick={() => handleZoom(10)} className="p-1 rounded hover:bg-muted transition-colors" title="Zoom in">
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className={`border-l border-border bg-card flex-shrink-0 flex flex-col transition-all duration-300 ${
            rightPanelCollapsed ? "w-12" : "w-72"
          }`}>
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
              {!rightPanelCollapsed && (
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">{t("TemplateBuilder.dynamic_fields.title")}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{t("TemplateBuilder.dynamic_fields.subtitle")}</p>
                </div>
              )}
              <button
                onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
                className="p-1.5 rounded-lg hover:bg-muted transition-colors flex-shrink-0"
                title={rightPanelCollapsed ? t("TemplateBuilder.dynamic_fields.expand_panel") : t("TemplateBuilder.dynamic_fields.collapse_panel")}
              >
                {rightPanelCollapsed ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>
            {!rightPanelCollapsed && (
              <div className="flex-1 overflow-y-auto">
                <PlaceholderList placeholders={placeholders as any} onEdit={handleEditPlaceholder} onRemove={handleRemovePlaceholder} />
              </div>
            )}
          </div>
        </div>
      </div>

      <PlaceholderDialog
        isOpen={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditingPlaceholder(undefined); }}
        onSubmit={handlePlaceholderSubmit}
        initialData={editingPlaceholder}
        existingKeys={placeholders.map((p) => p.key)}
      />
    </div>
  );
}
