// components/TemplateBuilder/PageSetup.tsx
import { FileText, RotateCw } from "lucide-react";
import type { PageSettings, PageSizeKey } from "./pageSettings";
import { PAGE_SIZE_PRESETS, getEffectiveDimensions, getContentDimensions } from "./pageSettings";

interface PageSetupProps {
  settings: PageSettings;
  // eslint-disable-next-line no-unused-vars
  onChange: (settings: PageSettings) => void;
}

const MARGIN_PRESETS = [
  { label: "Normal",  margins: { top: 1, right: 1, bottom: 1, left: 1 } },
  { label: "Narrow",  margins: { top: 0.5, right: 0.5, bottom: 0.5, left: 0.5 } },
  { label: "Wide",    margins: { top: 1, right: 1.5, bottom: 1, left: 1.5 } },
  { label: "Minimal", margins: { top: 0.25, right: 0.25, bottom: 0.25, left: 0.25 } },
];

export default function PageSetup({ settings, onChange }: PageSetupProps) {
  if (!settings) return null;
  const dims = getEffectiveDimensions(settings);
  const content = getContentDimensions(settings);

  const updateMargin = (key: keyof typeof settings.margins, value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num) && num >= 0 && num <= 5) {
      onChange({ ...settings, margins: { ...settings.margins, [key]: num } });
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Size + Orientation + Preview */}
      <div className="flex items-start gap-3">
        {/* Page Size */}
        <div className="flex-1">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Page Size</label>
          <select
            value={settings.pageSize}
            onChange={(e) => onChange({ ...settings, pageSize: e.target.value as PageSizeKey })}
            className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {Object.values(PAGE_SIZE_PRESETS).map((p) => (
              <option key={p.key} value={p.key}>
                {p.label} ({p.widthIn}" × {p.heightIn}")
              </option>
            ))}
          </select>
        </div>

        {/* Orientation */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Orientation</label>
          <div className="flex items-center rounded-md border border-input overflow-hidden">
            <button
              type="button"
              onClick={() => onChange({ ...settings, orientation: "portrait" })}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors ${
                settings.orientation === "portrait"
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Portrait
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...settings, orientation: "landscape" })}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors ${
                settings.orientation === "landscape"
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              Landscape
            </button>
          </div>
        </div>

        {/* Mini Preview */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Preview</label>
          <div className="flex items-center justify-center w-16 h-16 bg-muted/30 rounded-md border border-border">
            <div
              className="bg-card border border-border rounded-sm shadow-sm transition-all duration-200"
              style={{
                width: settings.orientation === "portrait" ? 28 : 38,
                height: settings.orientation === "portrait" ? 38 : 28,
              }}
            >
              <div
                className="border border-dashed border-muted-foreground/20 rounded-sm h-full"
                style={{
                  margin: `${Math.round(settings.margins.top * 3)}px ${Math.round(settings.margins.right * 3)}px ${Math.round(settings.margins.bottom * 3)}px ${Math.round(settings.margins.left * 3)}px`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Margins */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-medium text-muted-foreground">Margins (inches)</label>
          <div className="flex items-center gap-1">
            {MARGIN_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange({ ...settings, margins: p.margins })}
                className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors ${
                  JSON.stringify(settings.margins) === JSON.stringify(p.margins)
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(["top", "right", "bottom", "left"] as const).map((side) => (
            <div key={side}>
              <label className="block text-[10px] text-muted-foreground capitalize mb-0.5">{side}</label>
              <input
                type="number"
                value={settings.margins[side]}
                onChange={(e) => updateMargin(side, e.target.value)}
                step={0.25}
                min={0}
                max={5}
                className="w-full px-2 py-1.5 text-xs rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-ring text-center"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Info */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 rounded-md text-[10px] text-muted-foreground">
        <span>Page: {dims.widthIn.toFixed(2)}" × {dims.heightIn.toFixed(2)}"</span>
        <span>Content: {content.widthIn.toFixed(2)}" × {content.heightIn.toFixed(2)}"</span>
      </div>
    </div>
  );
}