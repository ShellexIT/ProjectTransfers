// components/TemplateBuilder/PlaceholderNodeView.tsx
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

// Per-field-type colors — same HSL hues used in PlaceholderDialog and PlaceholderList.
// Each type gets its own distinct color so users can visually distinguish fields at a glance.
const FIELD_TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  text:     { bg: "hsl(217, 91%, 60%)", text: "#ffffff" },   // blue
  number:   { bg: "hsl(160, 84%, 39%)", text: "#ffffff" },   // emerald
  date:     { bg: "hsl(38, 92%, 50%)",  text: "#ffffff" },   // amber
  dropdown: { bg: "hsl(271, 76%, 53%)", text: "#ffffff" },   // purple
  checkbox: { bg: "hsl(347, 77%, 50%)", text: "#ffffff" },   // rose
  textarea: { bg: "hsl(189, 94%, 43%)", text: "#ffffff" },   // cyan
};

const FIELD_TYPE_ICONS: Record<string, string> = {
  text: "Aa",
  number: "#",
  date: "📅",
  dropdown: "▾",
  checkbox: "☑",
  textarea: "¶",
};

export default function PlaceholderNodeView({ node, selected }: NodeViewProps) {
  const { key, label, fieldType, required } = node.attrs;
  const colors = FIELD_TYPE_COLORS[fieldType] || FIELD_TYPE_COLORS.text;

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
        <span style={{ opacity: 0.7, fontSize: "10px" }}>{FIELD_TYPE_ICONS[fieldType] || "?"}</span>
        <span>{label || key}</span>
        {required && <span style={{ fontSize: "10px", marginLeft: "2px", opacity: 0.8 }}>*</span>}
      </span>
    </NodeViewWrapper>
  );
}