// components/TemplateBuilder/PlaceholderNodeView.tsx
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

// Using inline style variables so chips are visually distinct per field type
// without hardcoding Tailwind color classes
const FIELD_TYPE_STYLES: Record<string, React.CSSProperties> = {
  text: { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" },
  number: { backgroundColor: "var(--secondary)", color: "var(--secondary-foreground)" },
  date: { backgroundColor: "var(--accent)", color: "var(--accent-foreground)" },
  dropdown: { backgroundColor: "var(--muted)", color: "var(--foreground)" },
  checkbox: { backgroundColor: "var(--destructive)", color: "var(--destructive-foreground)" },
  textarea: { backgroundColor: "var(--primary)", color: "var(--primary-foreground)", opacity: 0.85 },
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
  const chipStyle = FIELD_TYPE_STYLES[fieldType] || FIELD_TYPE_STYLES.text;

  return (
    <NodeViewWrapper as="span" className="inline">
      <span
        contentEditable={false}
        style={{
          ...chipStyle,
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          padding: "1px 8px",
          margin: "0 2px",
          borderRadius: "var(--radius)",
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
        {required && <span style={{ color: "var(--destructive)", fontSize: "10px" }}>*</span>}
      </span>
    </NodeViewWrapper>
  );
}