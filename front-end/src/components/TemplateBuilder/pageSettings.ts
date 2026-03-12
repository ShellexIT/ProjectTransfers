
export interface PageSettings {
  pageSize: PageSizeKey;
  orientation: "portrait" | "landscape";
  margins: PageMargins;
}

export interface PageMargins {
  top: number;    // in inches
  right: number;
  bottom: number;
  left: number;
}

export type PageSizeKey = "letter" | "a4" | "legal" | "a3" | "a5" | "b5" | "executive";

export interface PageSizePreset {
  key: PageSizeKey;
  label: string;
  widthIn: number;
  heightIn: number;
  widthDxa: number;    // 1 inch = 1440 DXA
  heightDxa: number;
}

export const PAGE_SIZE_PRESETS: Record<PageSizeKey, PageSizePreset> = {
  letter:    { key: "letter",    label: "US Letter",  widthIn: 8.5,   heightIn: 11,    widthDxa: 12240, heightDxa: 15840 },
  a4:        { key: "a4",        label: "A4",         widthIn: 8.27,  heightIn: 11.69, widthDxa: 11906, heightDxa: 16838 },
  legal:     { key: "legal",     label: "US Legal",   widthIn: 8.5,   heightIn: 14,    widthDxa: 12240, heightDxa: 20160 },
  a3:        { key: "a3",        label: "A3",         widthIn: 11.69, heightIn: 16.54, widthDxa: 16838, heightDxa: 23814 },
  a5:        { key: "a5",        label: "A5",         widthIn: 5.83,  heightIn: 8.27,  widthDxa: 8391,  heightDxa: 11906 },
  b5:        { key: "b5",        label: "B5 (JIS)",   widthIn: 7.17,  heightIn: 10.12, widthDxa: 10319, heightDxa: 14572 },
  executive: { key: "executive", label: "Executive",  widthIn: 7.25,  heightIn: 10.5,  widthDxa: 10440, heightDxa: 15120 },
};

export const DEFAULT_PAGE_SETTINGS: PageSettings = {
  pageSize: "letter",
  orientation: "portrait",
  margins: { top: 1, right: 1, bottom: 1, left: 1 },
};

/** Effective page dimensions (accounts for orientation). */
export function getEffectiveDimensions(settings: PageSettings): { widthIn: number; heightIn: number } {
  const preset = PAGE_SIZE_PRESETS[settings.pageSize];
  if (settings.orientation === "landscape") {
    return { widthIn: preset.heightIn, heightIn: preset.widthIn };
  }
  return { widthIn: preset.widthIn, heightIn: preset.heightIn };
}

/** Content area (page minus margins). */
export function getContentDimensions(settings: PageSettings): { widthIn: number; heightIn: number } {
  const page = getEffectiveDimensions(settings);
  return {
    widthIn: page.widthIn - settings.margins.left - settings.margins.right,
    heightIn: page.heightIn - settings.margins.top - settings.margins.bottom,
  };
}

/** Convert to DXA for docx-js. */
export function toDxa(settings: PageSettings) {
  const preset = PAGE_SIZE_PRESETS[settings.pageSize];
  const mTop = Math.round(settings.margins.top * 1440);
  const mRight = Math.round(settings.margins.right * 1440);
  const mBottom = Math.round(settings.margins.bottom * 1440);
  const mLeft = Math.round(settings.margins.left * 1440);
  const contentWidth = settings.orientation === "landscape"
    ? preset.heightDxa - mLeft - mRight
    : preset.widthDxa - mLeft - mRight;
  return { pageWidth: preset.widthDxa, pageHeight: preset.heightDxa, marginTop: mTop, marginRight: mRight, marginBottom: mBottom, marginLeft: mLeft, contentWidth };
}

/** Editor canvas CSS to visually approximate the chosen page size. */
export function getEditorCanvasStyle(settings: PageSettings, zoom = 100) {
  const dims = getEffectiveDimensions(settings);
  const BASE_PX = 816; // ~8.5" at 96dpi
  const width = Math.round(BASE_PX * (dims.widthIn / 8.5));
  return {
    width: `${width}px`,
    minHeight: `${Math.round(width * (dims.heightIn / dims.widthIn))}px`,
    transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
    transformOrigin: "top center" as const,
  };
}


const PPI = 96; 


export function toPaginationPlusConfig(settings: PageSettings) {
  const dims = getEffectiveDimensions(settings);
  const pageWidthPx = Math.round(dims.widthIn * PPI);
  const pageHeightPx = Math.round(dims.heightIn * PPI);
  const marginTopPx = Math.round(settings.margins.top * PPI);
  const marginBottomPx = Math.round(settings.margins.bottom * PPI);
  const marginLeftPx = Math.round(settings.margins.left * PPI);
  const marginRightPx = Math.round(settings.margins.right * PPI);

  return {
    pageHeight: pageHeightPx,
    pageWidth: pageWidthPx,
    marginTop: marginTopPx,
    marginBottom: marginBottomPx,
    marginLeft: marginLeftPx,
    marginRight: marginRightPx,
  };
}