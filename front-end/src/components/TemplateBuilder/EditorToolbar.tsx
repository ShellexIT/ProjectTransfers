// components/TemplateBuilder/EditorToolbar.tsx
// ENHANCED VERSION - Replace your existing EditorToolbar.tsx with this file

import { useState, useRef } from "react";
import type { Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Minus,
  Table,
  Undo,
  Redo,
  Plus,
  Code,
  Image,
  Palette,
  Type,
  Highlighter,
  Link,
  Subscript,
  Superscript,
  Trash2,
} from "lucide-react";

interface EditorToolbarProps {
  editor: Editor | null;
  onInsertPlaceholder: () => void;
}

const FONT_FAMILIES = [
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Times New Roman, serif", label: "Times New Roman" },
  { value: "Courier New, monospace", label: "Courier New" },
  { value: "Verdana, sans-serif", label: "Verdana" },
  { value: "Garamond, serif", label: "Garamond" },
  { value: "Calibri, sans-serif", label: "Calibri" },
  { value: "Cambria, serif", label: "Cambria" },
];

const FONT_SIZES = [
  { value: "10px", label: "10" },
  { value: "12px", label: "12" },
  { value: "14px", label: "14" },
  { value: "16px", label: "16" },
  { value: "18px", label: "18" },
  { value: "20px", label: "20" },
  { value: "24px", label: "24" },
  { value: "28px", label: "28" },
  { value: "32px", label: "32" },
  { value: "36px", label: "36" },
];

const COLORS = [
  { value: "#000000", label: "Black" },
  { value: "#434343", label: "Dark Gray" },
  { value: "#666666", label: "Gray" },
  { value: "#999999", label: "Light Gray" },
  { value: "#FFFFFF", label: "White" },
  { value: "#FF0000", label: "Red" },
  { value: "#FF9900", label: "Orange" },
  { value: "#FFFF00", label: "Yellow" },
  { value: "#00FF00", label: "Green" },
  { value: "#00FFFF", label: "Cyan" },
  { value: "#0000FF", label: "Blue" },
  { value: "#9900FF", label: "Purple" },
  { value: "#FF00FF", label: "Magenta" },
];

const HIGHLIGHT_COLORS = [
  { value: "transparent", label: "None" },
  { value: "#FFFF00", label: "Yellow" },
  { value: "#00FF00", label: "Green" },
  { value: "#00FFFF", label: "Cyan" },
  { value: "#FF00FF", label: "Magenta" },
  { value: "#FFA500", label: "Orange" },
];

export default function EditorToolbar({ editor, onInsertPlaceholder }: EditorToolbarProps) {
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!editor) return null;

const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0];
  if (!file || !editor) return;
  // Use the upload extension instead of base64
  import("../../api/templateImageApi").then(({ uploadTemplateImage }) => {
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
    uploadTemplateImage(file).then((result) => {
      const fullUrl = result.url.startsWith("http") ? result.url : `${baseUrl}${result.url}`;
      editor.chain().focus().setImage({ src: fullUrl }).run();
    });
  });
};

  const addLink = () => {
    const url = window.prompt("Enter URL:");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  const ToolbarButton = ({
    onClick,
    isActive = false,
    children,
    title,
    disabled = false,
  }: {
    onClick: () => void;
    isActive?: boolean;
    children: React.ReactNode;
    title: string;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`
        p-1.5 rounded transition-colors
        ${disabled 
          ? "opacity-40 cursor-not-allowed"
          : isActive 
            ? "bg-foreground/10 text-foreground" 
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }
      `}
    >
      {children}
    </button>
  );

  const Divider = () => <div className="w-px h-6 bg-border mx-1" />;

  const DropdownMenu = ({
    show,
    onClose,
    children,
    width = "w-48",
  }: {
    show: boolean;
    onClose: () => void;
    children: React.ReactNode;
    width?: string;
  }) => {
    if (!show) return null;
    return (
      <>
        <div className="fixed inset-0 z-10" onClick={onClose} />
        <div className={`absolute top-full left-0 mt-1 ${width} bg-card rounded-lg shadow-xl border border-border z-20 max-h-64 overflow-y-auto`}>
          {children}
        </div>
      </>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 p-2 border-b border-border bg-card">
      {/* Undo / Redo */}
      <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo">
        <Undo className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo">
        <Redo className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Font Family */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowFontMenu(!showFontMenu);
            setShowSizeMenu(false);
            setShowColorMenu(false);
            setShowHighlightMenu(false);
            setShowTableMenu(false);
          }}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Font Family"
        >
          <Type className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Font</span>
        </button>
        <DropdownMenu show={showFontMenu} onClose={() => setShowFontMenu(false)}>
          {FONT_FAMILIES.map((font) => (
            <button
              key={font.value}
              onClick={() => {
                editor.chain().focus().setFontFamily(font.value).run();
                setShowFontMenu(false);
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
              style={{ fontFamily: font.value }}
            >
              {font.label}
            </button>
          ))}
        </DropdownMenu>
      </div>

      {/* Font Size */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowSizeMenu(!showSizeMenu);
            setShowFontMenu(false);
            setShowColorMenu(false);
            setShowHighlightMenu(false);
            setShowTableMenu(false);
          }}
          className="flex items-center gap-1 px-2 py-1.5 rounded text-xs border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Font Size"
        >
          14
        </button>
        <DropdownMenu show={showSizeMenu} onClose={() => setShowSizeMenu(false)} width="w-20">
          {FONT_SIZES.map((size) => (
            <button
              key={size.value}
              onClick={() => {
                editor.chain().focus().setMark('textStyle', { fontSize: size.value }).run();
                setShowSizeMenu(false);
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
            >
              {size.label}
            </button>
          ))}
        </DropdownMenu>
      </div>

      <Divider />

      {/* Headings */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        isActive={editor.isActive("heading", { level: 1 })}
        title="Heading 1"
      >
        <Heading1 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        isActive={editor.isActive("heading", { level: 2 })}
        title="Heading 2"
      >
        <Heading2 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        isActive={editor.isActive("heading", { level: 3 })}
        title="Heading 3"
      >
        <Heading3 className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Text formatting */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        isActive={editor.isActive("bold")}
        title="Bold"
      >
        <Bold className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        isActive={editor.isActive("italic")}
        title="Italic"
      >
        <Italic className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        isActive={editor.isActive("underline")}
        title="Underline"
      >
        <Underline className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleStrike().run()}
        isActive={editor.isActive("strike")}
        title="Strikethrough"
      >
        <Strikethrough className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCode().run()}
        isActive={editor.isActive("code")}
        title="Code"
      >
        <Code className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Color & Highlight */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowColorMenu(!showColorMenu);
            setShowFontMenu(false);
            setShowSizeMenu(false);
            setShowHighlightMenu(false);
            setShowTableMenu(false);
          }}
          className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Text Color"
        >
          <Palette className="w-4 h-4" />
        </button>
        <DropdownMenu show={showColorMenu} onClose={() => setShowColorMenu(false)} width="w-48">
          <div className="grid grid-cols-5 gap-2 p-2">
            {COLORS.map((color) => (
              <button
                key={color.value}
                onClick={() => {
                  editor.chain().focus().setColor(color.value).run();
                  setShowColorMenu(false);
                }}
                className="w-8 h-8 rounded border border-border hover:scale-110 transition-transform"
                style={{ backgroundColor: color.value }}
                title={color.label}
              />
            ))}
          </div>
        </DropdownMenu>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowHighlightMenu(!showHighlightMenu);
            setShowFontMenu(false);
            setShowSizeMenu(false);
            setShowColorMenu(false);
            setShowTableMenu(false);
          }}
          className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Highlight"
        >
          <Highlighter className="w-4 h-4" />
        </button>
        <DropdownMenu show={showHighlightMenu} onClose={() => setShowHighlightMenu(false)} width="w-40">
          <div className="grid grid-cols-3 gap-2 p-2">
            {HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color.value}
                onClick={() => {
                  editor.chain().focus().setHighlight({ color: color.value }).run();
                  setShowHighlightMenu(false);
                }}
                className="w-10 h-8 rounded border border-border hover:scale-110 transition-transform"
                style={{ backgroundColor: color.value }}
                title={color.label}
              />
            ))}
          </div>
        </DropdownMenu>
      </div>

      <Divider />

      {/* Lists */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        isActive={editor.isActive("bulletList")}
        title="Bullet List"
      >
        <List className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        isActive={editor.isActive("orderedList")}
        title="Ordered List"
      >
        <ListOrdered className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Alignment */}
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        isActive={editor.isActive({ textAlign: "left" })}
        title="Align Left"
      >
        <AlignLeft className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        isActive={editor.isActive({ textAlign: "center" })}
        title="Align Center"
      >
        <AlignCenter className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        isActive={editor.isActive({ textAlign: "right" })}
        title="Align Right"
      >
        <AlignRight className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        isActive={editor.isActive({ textAlign: "justify" })}
        title="Justify"
      >
        <AlignJustify className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Additional formatting */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleSubscript().run()}
        isActive={editor.isActive("subscript")}
        title="Subscript"
      >
        <Subscript className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleSuperscript().run()}
        isActive={editor.isActive("superscript")}
        title="Superscript"
      >
        <Superscript className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        isActive={editor.isActive("blockquote")}
        title="Blockquote"
      >
        <Quote className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Insert Elements */}
      <ToolbarButton onClick={addLink} isActive={editor.isActive("link")} title="Insert Link">
        <Link className="w-4 h-4" />
      </ToolbarButton>
      
      <ToolbarButton onClick={() => fileInputRef.current?.click()} title="Insert Image">
        <Image className="w-4 h-4" />
      </ToolbarButton>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* Table Menu */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setShowTableMenu(!showTableMenu);
            setShowFontMenu(false);
            setShowSizeMenu(false);
            setShowColorMenu(false);
            setShowHighlightMenu(false);
          }}
          className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Table"
        >
          <Table className="w-4 h-4" />
        </button>
        <DropdownMenu show={showTableMenu} onClose={() => setShowTableMenu(false)} width="w-48">
          <div className="py-1">
            <button
              onClick={() => {
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
                setShowTableMenu(false);
              }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-muted transition-colors"
            >
              <Plus className="w-4 h-4" />
              Insert 3x3 Table
            </button>
            {editor.isActive("table") && (
              <>
                <div className="h-px bg-border my-1" />
                <button
                  onClick={() => { editor.chain().focus().addRowBefore().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
                >
                  Add Row Above
                </button>
                <button
                  onClick={() => { editor.chain().focus().addRowAfter().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
                >
                  Add Row Below
                </button>
                <button
                  onClick={() => { editor.chain().focus().addColumnBefore().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
                >
                  Add Column Left
                </button>
                <button
                  onClick={() => { editor.chain().focus().addColumnAfter().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
                >
                  Add Column Right
                </button>
                <div className="h-px bg-border my-1" />
                <button
                  onClick={() => { editor.chain().focus().deleteRow().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-destructive/10 text-destructive transition-colors"
                >
                  Delete Row
                </button>
                <button
                  onClick={() => { editor.chain().focus().deleteColumn().run(); setShowTableMenu(false); }}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-destructive/10 text-destructive transition-colors"
                >
                  Delete Column
                </button>
                <button
                  onClick={() => { editor.chain().focus().deleteTable().run(); setShowTableMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-destructive/10 text-destructive transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Table
                </button>
              </>
            )}
          </div>
        </DropdownMenu>
      </div>

      <ToolbarButton
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        title="Horizontal Rule"
      >
        <Minus className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Insert Placeholder */}
      <button
        type="button"
        onClick={onInsertPlaceholder}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
        title="Insert dynamic field"
      >
        <Plus className="w-3.5 h-3.5" />
        Insert Field
      </button>
    </div>
  );
}