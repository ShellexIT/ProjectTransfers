// components/TemplateBuilder/PlaceholderNodeView.tsx
//
// Fix 4: Reads the new `chipColor` attribute and uses it as the chip
// background if set, otherwise falls back to the per-fieldType default colour.

import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

// Default per-field-type colours (fallback when chipColor is not set)
const FIELD_TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  text:     { bg: "hsl(217, 91%, 60%)", text: "#ffffff" },
  number:   { bg: "hsl(160, 84%, 39%)", text: "#ffffff" },
  date:     { bg: "hsl(38, 92%, 50%)",  text: "#ffffff" },
  dropdown: { bg: "hsl(271, 76%, 53%)", text: "#ffffff" },
  checkbox: { bg: "hsl(347, 77%, 50%)", text: "#ffffff" },
  textarea: { bg: "hsl(189, 94%, 43%)", text: "#ffffff" },
};

const FIELD_TYPE_ICONS: Record<string, string> = {
  text:     "M4 7V4h16v3M9 20h6M12 4v16",
  number:   "M4 9h16M4 15h16M10 3L8 21M16 3l-2 18",
  date:     "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z",
  dropdown: "M6 9l6 6 6-6",
  checkbox: "M9 2a7 7 0 000 20h6a7 7 0 000-20H9zM9 12a3 3 0 106 0 3 3 0 00-6 0z",
  textarea: "M21 10H3M21 6H3M21 14H3M21 18H3",
};

/** Determine text contrast (white vs black) for an arbitrary hex colour */
function contrastColor(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance (WCAG formula)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? "#000000" : "#ffffff";
}

export default function PlaceholderNodeView({ node, selected }: NodeViewProps) {
  const { key, label, fieldType, required, chipColor } = node.attrs;

  // Fix 4: use chipColor if present, otherwise fall back to fieldType default
  const defaultColors = FIELD_TYPE_COLORS[fieldType] || FIELD_TYPE_COLORS.text;
  const bgColor = chipColor && chipColor !== "" ? chipColor : defaultColors.bg;
  // Determine text contrast for custom colours (hex only); keep white for HSL defaults
  const textColor = chipColor && chipColor !== "" && chipColor.startsWith("#")
    ? contrastColor(chipColor)
    : defaultColors.text;

  const iconPath = FIELD_TYPE_ICONS[fieldType] || FIELD_TYPE_ICONS.text;

  return (
    <NodeViewWrapper as="span" className="inline">
      <span
        contentEditable={false}
        style={{
          backgroundColor: bgColor,
          color: textColor,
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
          transition: "background-color 0.15s ease",
        }}
        title={`\${${key}} — ${fieldType}${required ? " (required)" : ""}`}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ opacity: 0.75, flexShrink: 0 }}>
          <path d={iconPath} />
        </svg>
        <span>{label || key}</span>
        {required && <span style={{ fontSize: "10px", marginLeft: "2px", opacity: 0.8 }}>*</span>}
      </span>
    </NodeViewWrapper>
  );
}