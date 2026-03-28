// components/TemplateBuilder/EditorToolbar.tsx
import { useState, useRef, type ChangeEvent, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Heading1, Heading2, Heading3, Quote, Minus, Table, Undo, Redo,
  Plus, Code, Image, Palette, Type, Highlighter, Link,
  Subscript, Superscript, Trash2, ChevronDown, SeparatorHorizontal,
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
  { value: "10px", label: "10" }, { value: "12px", label: "12" },
  { value: "14px", label: "14" }, { value: "16px", label: "16" },
  { value: "18px", label: "18" }, { value: "20px", label: "20" },
  { value: "24px", label: "24" }, { value: "28px", label: "28" },
  { value: "32px", label: "32" }, { value: "36px", label: "36" },
];

const COLORS = [
  { value: "#000000", label: "Black" },   { value: "#434343", label: "Dark Gray" },
  { value: "#666666", label: "Gray" },     { value: "#999999", label: "Light Gray" },
  { value: "#FFFFFF", label: "White" },    { value: "#FF0000", label: "Red" },
  { value: "#FF9900", label: "Orange" },   { value: "#FFFF00", label: "Yellow" },
  { value: "#00FF00", label: "Green" },    { value: "#00FFFF", label: "Cyan" },
  { value: "#0000FF", label: "Blue" },     { value: "#9900FF", label: "Purple" },
  { value: "#FF00FF", label: "Magenta" },
];

const HIGHLIGHT_COLORS = [
  { value: "transparent", label: "None" },  { value: "#FFFF00", label: "Yellow" },
  { value: "#00FF00", label: "Green" },      { value: "#00FFFF", label: "Cyan" },
  { value: "#FF00FF", label: "Magenta" },    { value: "#FFA500", label: "Orange" },
];

const ToolbarButton = ({ onClick, isActive = false, children, title, disabled = false }: {
  onClick: () => void; isActive?: boolean; children: ReactNode; title: string; disabled?: boolean;
}) => (
  <button
    type="button"
    onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}
    disabled={disabled}
    title={title}
    className={`p-1.5 rounded transition-colors ${
      disabled ? "opacity-30 cursor-not-allowed" : isActive ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`}
  >
    {children}
  </button>
);

const Divider = () => <div className="w-px h-6 bg-border mx-1" />;

const DropdownMenu = ({ show, onClose, children, width = "w-48" }: {
  show: boolean; onClose: () => void; children: ReactNode; width?: string;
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

export default function EditorToolbar({ editor, onInsertPlaceholder }: EditorToolbarProps) {
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [tableHover, setTableHover] = useState<[number, number]>([0, 0]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const TABLE_GRID_SIZE = 8; // max grid dimensions for the picker

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      const e = ctx.editor;
      if (!e) return null;
      const textStyleAttrs = e.getAttributes("textStyle");
      const fontFamily = (() => {
        if (textStyleAttrs.fontFamily) {
          const match = FONT_FAMILIES.find((f) => f.value === textStyleAttrs.fontFamily);
          return match?.label || textStyleAttrs.fontFamily.split(",")[0].trim();
        }
        return "Arial";
      })();
      const fontSize = textStyleAttrs.fontSize ? textStyleAttrs.fontSize.replace("px", "") : "14";
      return {
        isBold: e.isActive("bold"),
        isItalic: e.isActive("italic"),
        isUnderline: e.isActive("underline"),
        isStrike: e.isActive("strike"),
        isCode: e.isActive("code"),
        isH1: e.isActive("heading", { level: 1 }),
        isH2: e.isActive("heading", { level: 2 }),
        isH3: e.isActive("heading", { level: 3 }),
        isBulletList: e.isActive("bulletList"),
        isOrderedList: e.isActive("orderedList"),
        isAlignLeft: e.isActive({ textAlign: "left" }),
        isAlignCenter: e.isActive({ textAlign: "center" }),
        isAlignRight: e.isActive({ textAlign: "right" }),
        isAlignJustify: e.isActive({ textAlign: "justify" }),
        isSubscript: e.isActive("subscript"),
        isSuperscript: e.isActive("superscript"),
        isBlockquote: e.isActive("blockquote"),
        isLink: e.isActive("link"),
        isTable: e.isActive("table"),
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        fontFamily,
        fontSize,
      };
    },
  });

  const activeFontFamily = editorState?.fontFamily ?? "Arial";
  const activeFontSize = editorState?.fontSize ?? "14";

  if (!editor) return null;

  const closeAllMenus = () => {
    setShowFontMenu(false); setShowSizeMenu(false);
    setShowColorMenu(false); setShowHighlightMenu(false); setShowTableMenu(false);
  };

  const toggleMenu = (menu: string) => {
    const current: Record<string, boolean> = { font: showFontMenu, size: showSizeMenu, color: showColorMenu, highlight: showHighlightMenu, table: showTableMenu };
    closeAllMenus();
    if (!current[menu]) {
      if (menu === "font") setShowFontMenu(true);
      else if (menu === "size") setShowSizeMenu(true);
      else if (menu === "color") setShowColorMenu(true);
      else if (menu === "highlight") setShowHighlightMenu(true);
      else if (menu === "table") setShowTableMenu(true);
    }
  };

  const handleImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !editor) return;
    import("../../api/templateImageApi").then(({ uploadTemplateImage }) => {
      const baseUrl = "";
      uploadTemplateImage(file).then((result) => {
        const fullUrl = result.url.startsWith("http") ? result.url : `${baseUrl}${result.url}`;
        editor.chain().focus().setImage({ src: fullUrl }).run();
      });
    });
    event.target.value = "";
  };

  const addLink = () => {
    // Save selection before window.prompt steals editor focus and clears the selection
    const { from, to } = editor.state.selection;
    const url = window.prompt("Enter URL:");
    if (!url) return;
    const href = url.match(/^https?:\/\//) ? url : `https://${url}`;
    if (from === to) {
      // No text selected — insert the URL as plain text, select it, then apply the link mark
      editor.chain()
        .focus()
        .setTextSelection({ from, to })
        .insertContent(href)
        .setTextSelection({ from, to: from + href.length })
        .setLink({ href })
        .run();
    } else {
      // Apply link to selected text
      editor.chain().focus().setTextSelection({ from, to }).setLink({ href }).run();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 p-2 border-b border-border bg-card">
      {/* Undo / Redo */}
      <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo (Ctrl+Z)" disabled={!editorState?.canUndo}>
        <Undo className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo (Ctrl+Y)" disabled={!editorState?.canRedo}>
        <Redo className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Font Family */}
      <div className="relative">
        <button type="button" onClick={() => toggleMenu("font")}
          className="flex items-center gap-1 px-2 py-1.5 rounded text-xs border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground min-w-[80px]"
          title="Font Family">
          <Type className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate max-w-[70px]">{activeFontFamily}</span>
          <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-50" />
        </button>
        <DropdownMenu show={showFontMenu} onClose={() => setShowFontMenu(false)}>
          {FONT_FAMILIES.map((font) => (
            <button key={font.value} onClick={() => { editor.chain().focus().setFontFamily(font.value).run(); setShowFontMenu(false); }}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors ${activeFontFamily === font.label ? "bg-muted font-semibold" : ""}`}
              style={{ fontFamily: font.value }}>
              {font.label}
            </button>
          ))}
        </DropdownMenu>
      </div>

      {/* Font Size — now uses setFontSize command from FontSizeExtension */}
      <div className="relative">
        <button type="button" onClick={() => toggleMenu("size")}
          className="flex items-center gap-1 px-2 py-1.5 rounded text-xs border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground min-w-[44px]"
          title="Font Size">
          <span>{activeFontSize}</span>
          <ChevronDown className="w-3 h-3 opacity-50" />
        </button>
        <DropdownMenu show={showSizeMenu} onClose={() => setShowSizeMenu(false)} width="w-20">
          {FONT_SIZES.map((size) => (
            <button key={size.value} onClick={() => {
              editor.chain().focus().setFontSize(size.value).run();
              setShowSizeMenu(false);
            }}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors ${activeFontSize === size.label ? "bg-muted font-semibold" : ""}`}>
              {size.label}
            </button>
          ))}
        </DropdownMenu>
      </div>

      <Divider />

      {/* Headings */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} isActive={editorState?.isH1 ?? false} title="Heading 1">
        <Heading1 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} isActive={editorState?.isH2 ?? false} title="Heading 2">
        <Heading2 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} isActive={editorState?.isH3 ?? false} title="Heading 3">
        <Heading3 className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Text formatting */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} isActive={editorState?.isBold ?? false} title="Bold (Ctrl+B)">
        <Bold className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editorState?.isItalic ?? false} title="Italic (Ctrl+I)">
        <Italic className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} isActive={editorState?.isUnderline ?? false} title="Underline (Ctrl+U)">
        <Underline className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleStrike().run()} isActive={editorState?.isStrike ?? false} title="Strikethrough">
        <Strikethrough className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleCode().run()} isActive={editorState?.isCode ?? false} title="Code">
        <Code className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Color */}
      <div className="relative">
        <button type="button" onClick={() => toggleMenu("color")} className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" title="Text Color">
          <Palette className="w-4 h-4" />
        </button>
        <DropdownMenu show={showColorMenu} onClose={() => setShowColorMenu(false)} width="w-48">
          <div className="grid grid-cols-5 gap-2 p-2">
            {COLORS.map((c) => (
              <button key={c.value} onClick={() => { editor.chain().focus().setColor(c.value).run(); setShowColorMenu(false); }}
                className="w-8 h-8 rounded border border-border hover:scale-110 transition-transform" style={{ backgroundColor: c.value }} title={c.label} />
            ))}
          </div>
        </DropdownMenu>
      </div>

      {/* Highlight */}
      <div className="relative">
        <button type="button" onClick={() => toggleMenu("highlight")} className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" title="Highlight">
          <Highlighter className="w-4 h-4" />
        </button>
        <DropdownMenu show={showHighlightMenu} onClose={() => setShowHighlightMenu(false)} width="w-40">
          <div className="grid grid-cols-3 gap-2 p-2">
            {HIGHLIGHT_COLORS.map((c) => (
              <button key={c.value} onClick={() => { editor.chain().focus().setHighlight({ color: c.value }).run(); setShowHighlightMenu(false); }}
                className="w-10 h-8 rounded border border-border hover:scale-110 transition-transform" style={{ backgroundColor: c.value }} title={c.label} />
            ))}
          </div>
        </DropdownMenu>
      </div>

      <Divider />

      {/* Lists */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editorState?.isBulletList ?? false} title="Bullet List">
        <List className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editorState?.isOrderedList ?? false} title="Ordered List">
        <ListOrdered className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Alignment */}
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("left").run()} isActive={editorState?.isAlignLeft ?? false} title="Align Left">
        <AlignLeft className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("center").run()} isActive={editorState?.isAlignCenter ?? false} title="Align Center">
        <AlignCenter className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("right").run()} isActive={editorState?.isAlignRight ?? false} title="Align Right">
        <AlignRight className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("justify").run()} isActive={editorState?.isAlignJustify ?? false} title="Justify">
        <AlignJustify className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Sub/Super/Quote */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleSubscript().run()} isActive={editorState?.isSubscript ?? false} title="Subscript">
        <Subscript className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleSuperscript().run()} isActive={editorState?.isSuperscript ?? false} title="Superscript">
        <Superscript className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} isActive={editorState?.isBlockquote ?? false} title="Blockquote">
        <Quote className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Insert elements */}
      <ToolbarButton onClick={addLink} isActive={editorState?.isLink ?? false} title="Insert Link">
        <Link className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => fileInputRef.current?.click()} title="Insert Image">
        <Image className="w-4 h-4" />
      </ToolbarButton>
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />

      <div className="relative">
        <button type="button" onClick={() => toggleMenu("table")} className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" title="Table">
          <Table className="w-4 h-4" />
        </button>
        <DropdownMenu show={showTableMenu} onClose={() => { setShowTableMenu(false); setTableHover([0, 0]); }} width="w-64">
          <div className="p-3">
            {/* Grid picker */}
            <p className="text-xs font-medium text-muted-foreground mb-2">
              {tableHover[0] > 0 && tableHover[1] > 0
                ? `Insert ${tableHover[0]} × ${tableHover[1]} table`
                : "Insert table — hover to choose size"}
            </p>
            <div
              className="grid gap-0.5 mb-3"
              style={{ gridTemplateColumns: `repeat(${TABLE_GRID_SIZE}, 1fr)` }}
            >
              {Array.from({ length: TABLE_GRID_SIZE * TABLE_GRID_SIZE }).map((_, idx) => {
                const col = (idx % TABLE_GRID_SIZE) + 1;
                const row = Math.floor(idx / TABLE_GRID_SIZE) + 1;
                const isActive = col <= tableHover[0] && row <= tableHover[1];
                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setTableHover([col, row])}
                    onMouseLeave={() => setTableHover([0, 0])}
                    onClick={() => {
                      editor.chain().focus().insertTable({ rows: row, cols: col, withHeaderRow: true }).run();
                      setShowTableMenu(false);
                      setTableHover([0, 0]);
                    }}
                    className={`w-5 h-5 border rounded-sm cursor-pointer transition-colors ${
                      isActive ? "bg-primary/30 border-primary/60" : "bg-muted/30 border-border hover:border-muted-foreground/40"
                    }`}
                  />
                );
              })}
            </div>

            {/* Table controls when inside a table */}
            {editorState?.isTable && (
              <>
                <div className="h-px bg-border my-2" />
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Table Controls</p>
                <div className="grid grid-cols-2 gap-1">
                  <button onClick={() => { editor.chain().focus().addRowBefore().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-muted rounded transition-colors">↑ Add Row Above</button>
                  <button onClick={() => { editor.chain().focus().addRowAfter().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-muted rounded transition-colors">↓ Add Row Below</button>
                  <button onClick={() => { editor.chain().focus().addColumnBefore().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-muted rounded transition-colors">← Add Column Left</button>
                  <button onClick={() => { editor.chain().focus().addColumnAfter().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-muted rounded transition-colors">→ Add Column Right</button>
                  <button onClick={() => { editor.chain().focus().deleteRow().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-destructive/10 text-destructive rounded transition-colors">✕ Delete Row</button>
                  <button onClick={() => { editor.chain().focus().deleteColumn().run(); setShowTableMenu(false); }} className="px-2 py-1.5 text-left text-xs hover:bg-destructive/10 text-destructive rounded transition-colors">✕ Delete Column</button>
                </div>
                <button onClick={() => { editor.chain().focus().deleteTable().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-2 py-1.5 mt-1 text-xs hover:bg-destructive/10 text-destructive rounded transition-colors">
                  <Trash2 className="w-3.5 h-3.5" /> Delete Entire Table
                </button>
              </>
            )}
          </div>
        </DropdownMenu>
      </div>

      <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Horizontal Rule">
        <Minus className="w-4 h-4" />
      </ToolbarButton>

      {/* Page Break */}
      <ToolbarButton onClick={() => editor.chain().focus().insertPageBreak().run()} title="Page Break (Ctrl+Enter)">
        <SeparatorHorizontal className="w-4 h-4" />
      </ToolbarButton>

      <Divider />

      {/* Insert Placeholder */}
      <button type="button" onClick={onInsertPlaceholder} title="Insert dynamic field"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors bg-secondary text-secondary-foreground hover:bg-secondary/80">
        <Plus className="w-3.5 h-3.5" />
        Insert Field
      </button>
    </div>
  );
}