// pages/TemplateBuilder/TemplateBuilderPage.tsx
// ENHANCED VERSION - Complete rewrite with image, color, font support
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";

import PlaceholderExtension from "../../components/TemplateBuilder/PlaceholderExtension";
import EditorToolbar from "../../components/TemplateBuilder/EditorToolbar";
import PlaceholderDialog from "../../components/TemplateBuilder/PlaceholderDialog";
import type { PlaceholderConfig } from "../../components/TemplateBuilder/PlaceholderDialog";
import PlaceholderList from "../../components/TemplateBuilder/PlaceholderList";
import Sidebar from "../../components/ui/Sidebar";
import { ImageUploadExtension, handleToolbarImageUpload } from "../../components/TemplateBuilder/ImageUploadExtension";
import {
  createTemplate, updateTemplate, getTemplate, publishTemplate,
} from "../../api/templateBuilderApi";
import type { PlaceholderField } from "../../api/templateBuilderApi";

import { Save, Upload, ArrowLeft, FileText, Settings, ChevronRight, Loader2 } from "lucide-react";

export default function TemplateBuilderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("id");

  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [templateCategory, setTemplateCategory] = useState("general");
  const [isPublished, setIsPublished] = useState(false);
  const [templateId, setTemplateId] = useState<number | null>(editId ? parseInt(editId) : null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlaceholder, setEditingPlaceholder] = useState<Partial<PlaceholderConfig> | undefined>();
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(!!editId);
  const [showSettings, setShowSettings] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Image.configure({
        inline: true,
        allowBase64: true,
        HTMLAttributes: {
          class: "tiptap-image",
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "tiptap-link",
        },
      }),
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
      FontFamily.configure({
        types: ["textStyle"],
      }),
      Subscript,
      Superscript,
      PlaceholderExtension,
      Placeholder.configure({ placeholder: "Start typing your template content here..." }),
      ImageUploadExtension,
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[500px] px-8 py-6",
      },
    },
  });

  const placeholders = useMemo(() => {
    if (!editor) return [];
    const json = editor.getJSON();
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
    walk(json);
    return fields;
  }, [editor?.state.doc.content]);

  useEffect(() => {
    if (editId && editor) loadTemplate(parseInt(editId));
  }, [editId, editor]);

  const loadTemplate = async (id: number) => {
    try {
      setLoadingTemplate(true);
      const template = await getTemplate(id);
      setTemplateName(template.name);
      setTemplateDescription(template.description || "");
      setTemplateCategory(template.category);
      setIsPublished(template.isPublished);
      setTemplateId(template.id);
      if (editor && template.contentJson) editor.commands.setContent(template.contentJson);
    } catch { setSaveMessage("Failed to load template"); }
    finally { setLoadingTemplate(false); }
  };

  const handleSave = async (publish = false) => {
    if (!editor) return;
    if (!templateName.trim()) { setSaveMessage("Please enter a template name"); return; }

    publish ? setPublishing(true) : setSaving(true);

    try {
      const contentJson = editor.getJSON();
      const payload = {
        name: templateName.trim(), description: templateDescription.trim() || undefined,
        category: templateCategory, contentJson, placeholders,
        isPublished: publish || isPublished,
      };

      let savedTemplate;
      if (templateId) {
        savedTemplate = await updateTemplate(templateId, payload);
        if (publish && !isPublished) {
          savedTemplate = await publishTemplate(templateId);
          setIsPublished(true);
        }
      } else {
        savedTemplate = await createTemplate({ ...payload, isPublished: publish });
        setTemplateId(savedTemplate.id);
        if (publish) setIsPublished(true);
        window.history.replaceState(null, "", `/template-builder?id=${savedTemplate.id}`);
      }

      setSaveMessage(publish ? "Template published!" : "Template saved!");
      setTimeout(() => setSaveMessage(""), 3000);
    } catch (error: any) {
      setSaveMessage(error?.response?.data?.error || error.message || "Save failed");
    } finally { setSaving(false); setPublishing(false); }
  };

  const handleInsertPlaceholder = () => { setEditingPlaceholder(undefined); setDialogOpen(true); };

  const handlePlaceholderSubmit = (config: PlaceholderConfig) => {
    if (!editor) return;
    editor.chain().focus().insertPlaceholder({
      key: config.key, label: config.label, fieldType: config.fieldType,
      required: config.required, defaultValue: config.defaultValue,
      options: config.options, helpText: config.helpText,
    }).run();
  };

  const handleEditPlaceholder = (key: string) => {
    const field = placeholders.find((p) => p.key === key);
    if (field) {
      setEditingPlaceholder({
        key: field.key, label: field.label, fieldType: field.type as any,
        required: field.required, defaultValue: field.defaultValue,
        options: field.options, helpText: field.helpText || "",
      });
      setDialogOpen(true);
    }
  };

  const handleRemovePlaceholder = (key: string) => {
    if (!editor) return;
    const { doc, tr } = editor.state;
    doc.descendants((node, pos) => {
      if (node.type.name === "placeholder" && node.attrs.key === key) {
        tr.delete(pos, pos + node.nodeSize);
        return false;
      }
    });
    editor.view.dispatch(tr);
  };

  if (loadingTemplate) {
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
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/my-templates")} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="w-4 h-4" />
              <span>Templates</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-foreground font-medium">{templateId ? "Edit" : "New"} Template</span>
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
              className={`p-2 rounded-md transition-colors ${showSettings ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Settings className="w-4 h-4" />
            </button>

            <button onClick={() => handleSave(false)} disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md border border-border text-foreground hover:bg-muted transition-colors disabled:opacity-50">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>

            <button onClick={() => handleSave(true)} disabled={publishing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors disabled:opacity-50">
              {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {isPublished ? "Update & Publish" : "Publish"}
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 flex flex-col min-w-0">
            {showSettings && (
              <div className="px-6 py-4 border-b border-border bg-muted/30 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Template Name *</label>
                    <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)}
                      placeholder="e.g. Invoice Template"
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Category</label>
                    <select value={templateCategory} onChange={(e) => setTemplateCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                      <option value="general">General</option>
                      <option value="contract">Contract</option>
                      <option value="invoice">Invoice</option>
                      <option value="letter">Letter</option>
                      <option value="report">Report</option>
                      <option value="proposal">Proposal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Description</label>
                    <input type="text" value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)}
                      placeholder="Short description"
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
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

            <EditorToolbar editor={editor} onInsertPlaceholder={handleInsertPlaceholder} />

            <div className="flex-1 overflow-y-auto bg-background">
              <div className="max-w-[850px] mx-auto my-6 bg-card border border-border rounded-lg shadow-sm min-h-[700px]">
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="w-72 border-l border-border bg-card flex-shrink-0 flex flex-col">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Dynamic Fields</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Fields that will become form inputs</p>
            </div>
            <div className="flex-1 overflow-y-auto">
              <PlaceholderList
                placeholders={placeholders as any}
                onEdit={handleEditPlaceholder}
                onRemove={handleRemovePlaceholder}
              />
            </div>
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

      {/* Enhanced Editor Styles */}
      <style jsx global>{`
        /* Image Styles */
        .tiptap-image {
          max-width: 100%;
          height: auto;
          border-radius: 0.5rem;
          margin: 1rem 0;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
          cursor: pointer;
          transition: transform 0.2s;
        }

        .tiptap-image:hover {
          transform: scale(1.02);
        }

        .ProseMirror img.ProseMirror-selectednode {
          outline: 3px solid #3b82f6;
        }

        /* Link Styles */
        .tiptap-link {
          color: #3b82f6;
          text-decoration: underline;
          cursor: pointer;
        }

        .tiptap-link:hover {
          color: #2563eb;
        }

        /* Table Styles */
        .ProseMirror table {
          border-collapse: collapse;
          table-layout: fixed;
          width: 100%;
          margin: 1rem 0;
          overflow: hidden;
        }

        .ProseMirror table td,
        .ProseMirror table th {
          min-width: 1em;
          border: 2px solid #e2e8f0;
          padding: 0.5rem;
          vertical-align: top;
          box-sizing: border-box;
          position: relative;
        }

        .ProseMirror table th {
          font-weight: bold;
          text-align: left;
          background-color: #f1f5f9;
        }

        .dark .ProseMirror table td,
        .dark .ProseMirror table th {
          border-color: #334155;
        }

        .dark .ProseMirror table th {
          background-color: #1e293b;
        }

        .ProseMirror table .selectedCell {
          background-color: #dbeafe;
        }

        .dark .ProseMirror table .selectedCell {
          background-color: #1e3a8a;
        }

        /* Blockquote Styles */
        .ProseMirror blockquote {
          border-left: 4px solid #3b82f6;
          padding-left: 1rem;
          margin-left: 0;
          font-style: italic;
          color: #64748b;
        }

        .dark .ProseMirror blockquote {
          border-color: #60a5fa;
          color: #94a3b8;
        }

        /* Code Styles */
        .ProseMirror code {
          background-color: #f1f5f9;
          padding: 0.2em 0.4em;
          border-radius: 0.25rem;
          font-size: 0.9em;
          font-family: 'Courier New', monospace;
        }

        .dark .ProseMirror code {
          background-color: #1e293b;
        }

        /* Horizontal Rule */
        .ProseMirror hr {
          border: none;
          border-top: 2px solid #e2e8f0;
          margin: 2rem 0;
        }

        .dark .ProseMirror hr {
          border-color: #334155;
        }
      `}</style>
    </div>
  );
}