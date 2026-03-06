import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

// Per-field-type colors — same HSL hues used in PlaceholderDialog and PlaceholderList.
const FIELD_TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  text:     { bg: "hsl(217, 91%, 60%)", text: "#ffffff" },
  number:   { bg: "hsl(160, 84%, 39%)", text: "#ffffff" },
  date:     { bg: "hsl(38, 92%, 50%)",  text: "#ffffff" },
  dropdown: { bg: "hsl(271, 76%, 53%)", text: "#ffffff" },
  checkbox: { bg: "hsl(347, 77%, 50%)", text: "#ffffff" },
  textarea: { bg: "hsl(189, 94%, 43%)", text: "#ffffff" },
};

// SVG icon paths for each field type (inline SVGs to avoid React component overhead in node views)
const FIELD_TYPE_ICONS: Record<string, string> = {
  text:     "M4 7V4h16v3M9 20h6M12 4v16",                                                    // Type
  number:   "M4 9h16M4 15h16M10 3L8 21M16 3l-2 18",                                           // Hash
  date:     "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z", // Calendar
  dropdown: "M6 9l6 6 6-6",                                                                     // ChevronDown
  checkbox: "M9 2a7 7 0 000 20h6a7 7 0 000-20H9zM9 12a3 3 0 106 0 3 3 0 00-6 0z",             // ToggleLeft
  textarea: "M21 10H3M21 6H3M21 14H3M21 18H3",                                                 // AlignLeft
};

export default function PlaceholderNodeView({ node, selected }: NodeViewProps) {
  const { key, label, fieldType, required } = node.attrs;
  const colors = FIELD_TYPE_COLORS[fieldType] || FIELD_TYPE_COLORS.text;
  const iconPath = FIELD_TYPE_ICONS[fieldType] || FIELD_TYPE_ICONS.text;

  return (
    <NodeViewWrapper as="span" className="inline">
      <span
        contentEditable={false}
        style={{
          backgroundColor: colors.bg,
          color: colors.text,
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          padding: "1px 8px",
          margin: "0 2px",
          borderRadius: "var(--radius, 6px)",
          fontSize: "12px",
          fontWeight: 500,
          cursor: "pointer",
          userSelect: "none",
          verticalAlign: "baseline",
          lineHeight: "1.6",
          outline: selected ? "2px solid var(--ring)" : "none",
          outlineOffset: selected ? "2px" : "0",
        }}
        title={`\${${key}} — ${fieldType}${required ? " (required)" : ""}`}
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ opacity: 0.7, flexShrink: 0 }}
        >
          <path d={iconPath} />
        </svg>
        <span>{label || key}</span>
        {required && <span style={{ fontSize: "10px", marginLeft: "2px", opacity: 0.8 }}>*</span>}
      </span>
    </NodeViewWrapper>
  );
}