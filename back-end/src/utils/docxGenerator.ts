// utils/docxGenerator.ts
//
// Converts TipTap editor JSON into a .docx file with ${placeholder} syntax.
// Supports: page settings, page breaks (multi-section), header/footer (with images),
// different first page header/footer, resizable images with alignment.

import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, WidthType, LevelFormat,
  PageOrientation, Header, Footer, PageBreak,
} from "docx";
import fs from "fs";
import path from "path";
import type { PlaceholderField } from "../dto/templateDTO";

const IMAGES_DIR = process.env.TEMPLATE_IMAGES_PATH || "/sharedFiles/template-images";

const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4, 5: HeadingLevel.HEADING_5, 6: HeadingLevel.HEADING_6,
};
const ALIGNMENT_MAP: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT, center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED,
};

const PAGE_SIZES: Record<string, { w: number; h: number }> = {
  letter: { w: 12240, h: 15840 }, a4: { w: 11906, h: 16838 },
  legal: { w: 12240, h: 20160 }, a3: { w: 16838, h: 23814 },
  a5: { w: 8391, h: 11906 }, b5: { w: 10319, h: 14572 },
  executive: { w: 10440, h: 15120 },
};

interface PageSettings {
  pageSize?: string;
  orientation?: "portrait" | "landscape";
  margins?: { top?: number; right?: number; bottom?: number; left?: number };
}

interface GenerateDocxOptions {
  contentJson: any;
  placeholders: PlaceholderField[];
  templateName: string;
}

// ─── Color Normalization ─────────────────────────────────────────────────────
//
// TipTap stores colors as CSS values: rgb(0,0,0), rgba(0,0,0,1), #rrggbb, #rgb.
// docx library ONLY accepts 6-digit hex without the '#'.
// This function converts any CSS color to a clean 6-digit hex string,
// or returns undefined for transparent/none so docx doesn't choke.

function cssColorToDocxHex(color: string | undefined | null): string | undefined {
  if (!color) return undefined;

  const c = color.trim().toLowerCase();

  // Explicit transparent/none — don't pass to docx
  if (c === "transparent" || c === "none" || c === "inherit" || c === "initial") {
    return undefined;
  }

  // Already a 6-digit hex (with or without #)
  const hex6 = c.match(/^#?([0-9a-f]{6})$/i);
  if (hex6) return hex6[1].toUpperCase();

  // 3-digit hex — expand to 6
  const hex3 = c.match(/^#?([0-9a-f]{3})$/i);
  if (hex3) {
    const [r, g, b] = hex3[1].split("");
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  // rgb(r, g, b)
  const rgb = c.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  if (rgb) {
    return [rgb[1], rgb[2], rgb[3]]
      .map((n) => parseInt(n, 10).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }

  // rgba(r, g, b, a) — drop the alpha channel, docx doesn't support it
  const rgba = c.match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*[\d.]+\s*\)$/);
  if (rgba) {
    return [rgba[1], rgba[2], rgba[3]]
      .map((n) => parseInt(n, 10).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }

  // hsl(h, s%, l%) — convert to RGB then hex
  const hsl = c.match(/^hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)$/);
  if (hsl) {
    const h = parseFloat(hsl[1]) / 360;
    const s = parseFloat(hsl[2]) / 100;
    const l = parseFloat(hsl[3]) / 100;
    const [r, g, b] = hslToRgb(h, s, l);
    return [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  }

  // CSS named colors — map the most common ones
  const named: Record<string, string> = {
    black: "000000", white: "FFFFFF", red: "FF0000", green: "008000",
    blue: "0000FF", yellow: "FFFF00", orange: "FFA500", purple: "800080",
    pink: "FFC0CB", gray: "808080", grey: "808080", brown: "A52A2A",
    cyan: "00FFFF", magenta: "FF00FF", lime: "00FF00", navy: "000080",
    teal: "008080", silver: "C0C0C0", gold: "FFD700", indigo: "4B0082",
  };
  if (named[c]) return named[c];

  // Unknown — log and skip rather than crashing docx
  console.warn(`[docxGenerator] Unrecognised color value "${color}" — skipping`);
  return undefined;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

function hueToRgb(p: number, q: number, t: number): number {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

// ─── Page Config ─────────────────────────────────────────────────────────────

function resolvePageConfig(contentJson: any) {
  const ps: PageSettings = contentJson?.pageSettings || {};
  const preset = PAGE_SIZES[ps.pageSize || "letter"] || PAGE_SIZES.letter;
  const isLandscape = ps.orientation === "landscape";
  const mTop = Math.round((ps.margins?.top ?? 1) * 1440);
  const mRight = Math.round((ps.margins?.right ?? 1) * 1440);
  const mBottom = Math.round((ps.margins?.bottom ?? 1) * 1440);
  const mLeft = Math.round((ps.margins?.left ?? 1) * 1440);
  const contentWidth = isLandscape ? preset.h - mLeft - mRight : preset.w - mLeft - mRight;
  return {
    size: { width: preset.w, height: preset.h, orientation: isLandscape ? PageOrientation.LANDSCAPE : undefined },
    margin: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
    contentWidth,
  };
}

/**
 * Build header/footer from TipTap JSON stored in contentJson.headerJson / footerJson.
 */
async function buildHeaderFooter(json: any): Promise<Paragraph[]> {
  if (!json || !json.content) return [];
  const paragraphs: Paragraph[] = [];
  for (const node of json.content) {
    if (node.type === "paragraph") {
      const runs = await extractRuns(node.content || []);
      const alignment = node.attrs?.textAlign ? ALIGNMENT_MAP[node.attrs.textAlign] : undefined;
      paragraphs.push(new Paragraph({ children: runs, alignment }));
    } else if (node.type === "image") {
      const imgParagraph = await convertImage(node);
      if (imgParagraph) paragraphs.push(imgParagraph);
    }
  }
  return paragraphs;
}

/**
 * Generate a .docx Buffer from TipTap editor JSON content.
 */
export async function generateDocxFromTipTap(options: GenerateDocxOptions): Promise<Buffer> {
  const { contentJson } = options;
  const pageConfig = resolvePageConfig(contentJson);

  const headerParagraphs = await buildHeaderFooter(contentJson?.headerJson);
  const footerParagraphs = await buildHeaderFooter(contentJson?.footerJson);

  const defaultHeader = headerParagraphs.length > 0
    ? new Header({ children: headerParagraphs })
    : undefined;
  const defaultFooter = footerParagraphs.length > 0
    ? new Footer({ children: footerParagraphs })
    : undefined;

  const firstPageDifferent = contentJson?.firstPageDifferent === true;
  let firstPageHeader: Header | undefined;
  let firstPageFooter: Header | undefined;

  if (firstPageDifferent) {
    const fpHeaderParagraphs = await buildHeaderFooter(contentJson?.firstPageHeaderJson);
    const fpFooterParagraphs = await buildHeaderFooter(contentJson?.firstPageFooterJson);

    firstPageHeader = fpHeaderParagraphs.length > 0
      ? new Header({ children: fpHeaderParagraphs })
      : new Header({ children: [new Paragraph({})] });

    firstPageFooter = fpFooterParagraphs.length > 0
      ? new Footer({ children: fpFooterParagraphs })
      : new Footer({ children: [new Paragraph({})] });
  }

  const sections = await buildSections(
    contentJson, pageConfig, defaultHeader, defaultFooter,
    firstPageDifferent, firstPageHeader, firstPageFooter
  );

  const doc = new Document({
    styles: {
      default: { document: { run: { font: "Arial", size: 24 } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { size: 36, bold: true, font: "Arial" }, paragraph: { spacing: { before: 240, after: 120 } } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { size: 30, bold: true, font: "Arial" }, paragraph: { spacing: { before: 200, after: 100 } } },
        { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { size: 26, bold: true, font: "Arial" }, paragraph: { spacing: { before: 160, after: 80 } } },
      ],
    },
    numbering: {
      config: [
        { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022",
          alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
        { reference: "ordered", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.",
          alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      ],
    },
    sections,
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}

async function buildSections(
  contentJson: any,
  pageConfig: ReturnType<typeof resolvePageConfig>,
  defaultHeader: Header | undefined,
  defaultFooter: Footer | undefined,
  firstPageDifferent: boolean,
  firstPageHeader: Header | undefined,
  firstPageFooter: Footer | undefined,
) {
  const baseSectionProps = {
    page: { size: pageConfig.size, margin: pageConfig.margin },
  };

  if (!contentJson || !contentJson.content) {
    return [{
      properties: { ...baseSectionProps, titlePage: firstPageDifferent || undefined },
      headers: buildHeadersObject(defaultHeader, firstPageDifferent, firstPageHeader),
      footers: buildFootersObject(defaultFooter, firstPageDifferent, firstPageFooter),
      children: [new Paragraph({})],
    }];
  }

  const sections: any[] = [];
  let currentChildren: (Paragraph | Table)[] = [];
  let isFirstSection = true;

  for (const node of contentJson.content) {
    if (node.type === "pageBreak") {
      sections.push({
        properties: { ...baseSectionProps, titlePage: (isFirstSection && firstPageDifferent) || undefined },
        headers: isFirstSection
          ? buildHeadersObject(defaultHeader, firstPageDifferent, firstPageHeader)
          : (defaultHeader ? { default: defaultHeader } : undefined),
        footers: isFirstSection
          ? buildFootersObject(defaultFooter, firstPageDifferent, firstPageFooter)
          : (defaultFooter ? { default: defaultFooter } : undefined),
        children: currentChildren.length > 0 ? currentChildren : [new Paragraph({})],
      });
      currentChildren = [];
      isFirstSection = false;
    } else {
      const converted = await convertNode(node, pageConfig.contentWidth);
      if (Array.isArray(converted)) currentChildren.push(...converted);
      else if (converted) currentChildren.push(converted);
    }
  }

  sections.push({
    properties: { ...baseSectionProps, titlePage: (isFirstSection && firstPageDifferent) || undefined },
    headers: isFirstSection
      ? buildHeadersObject(defaultHeader, firstPageDifferent, firstPageHeader)
      : (defaultHeader ? { default: defaultHeader } : undefined),
    footers: isFirstSection
      ? buildFootersObject(defaultFooter, firstPageDifferent, firstPageFooter)
      : (defaultFooter ? { default: defaultFooter } : undefined),
    children: currentChildren.length > 0 ? currentChildren : [new Paragraph({})],
  });

  return sections;
}

function buildHeadersObject(
  defaultHeader: Header | undefined,
  firstPageDifferent: boolean,
  firstPageHeader: Header | undefined,
) {
  if (!defaultHeader && !firstPageHeader) return undefined;
  const headers: any = {};
  if (defaultHeader) headers.default = defaultHeader;
  if (firstPageDifferent && firstPageHeader) headers.first = firstPageHeader;
  return Object.keys(headers).length > 0 ? headers : undefined;
}

function buildFootersObject(
  defaultFooter: Footer | undefined,
  firstPageDifferent: boolean,
  firstPageFooter: Footer | undefined,
) {
  if (!defaultFooter && !firstPageFooter) return undefined;
  const footers: any = {};
  if (defaultFooter) footers.default = defaultFooter;
  if (firstPageDifferent && firstPageFooter) footers.first = firstPageFooter;
  return Object.keys(footers).length > 0 ? footers : undefined;
}

// ─── Content Conversion ───────────────────────────────────────────────────────

async function convertNode(node: any, contentWidth: number): Promise<(Paragraph | Table) | (Paragraph | Table)[] | null> {
  switch (node.type) {
    case "paragraph":   return convertParagraph(node);
    case "heading":     return convertHeading(node);
    case "bulletList":  return convertList(node, "bullets");
    case "orderedList": return convertList(node, "ordered");
    case "table":       return convertTable(node, contentWidth);
    case "image":       return convertImage(node);
    case "horizontalRule":
      return new Paragraph({ children: [new TextRun({ text: "\u2500".repeat(60), color: "CCCCCC", size: 16 })] });
    case "blockquote":  return convertBlockquote(node);
    case "pageBreak":   return null;
    default:
      if (node.content) {
        const elements: (Paragraph | Table)[] = [];
        for (const child of node.content) {
          const converted = await convertNode(child, contentWidth);
          if (Array.isArray(converted)) elements.push(...converted);
          else if (converted) elements.push(converted);
        }
        return elements;
      }
      return null;
  }
}

async function convertParagraph(node: any): Promise<Paragraph> {
  const runs = await extractRuns(node.content || []);
  const alignment = node.attrs?.textAlign ? ALIGNMENT_MAP[node.attrs.textAlign] : undefined;
  return new Paragraph({ children: runs, alignment, spacing: { after: 120 } });
}

async function convertHeading(node: any): Promise<Paragraph> {
  const runs = await extractRuns(node.content || []);
  const level = node.attrs?.level || 1;
  const alignment = node.attrs?.textAlign ? ALIGNMENT_MAP[node.attrs.textAlign] : undefined;
  return new Paragraph({ heading: HEADING_MAP[level] || HeadingLevel.HEADING_1, children: runs, alignment });
}

async function convertList(node: any, reference: string): Promise<Paragraph[]> {
  const paragraphs: Paragraph[] = [];
  if (!node.content) return paragraphs;
  for (const listItem of node.content) {
    if (listItem.type === "listItem" && listItem.content) {
      for (const child of listItem.content) {
        const runs = await extractRuns(child.content || []);
        paragraphs.push(new Paragraph({ numbering: { reference, level: 0 }, children: runs, spacing: { after: 60 } }));
      }
    }
  }
  return paragraphs;
}

async function convertTable(node: any, contentWidth = 9360): Promise<Table> {
  if (!node.content) return new Table({ rows: [createEmptyTableRow(1, contentWidth)] });
  const numCols = node.content[0]?.content?.length || 1;
  const colWidth = Math.floor(contentWidth / numCols);
  const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const rows: TableRow[] = [];
  for (const row of node.content) {
    const cells: TableCell[] = [];
    for (const cell of (row.content || [])) {
      const cellParagraphs: Paragraph[] = [];
      for (const p of (cell.content || [])) {
        const runs = await extractRuns(p.content || []);
        cellParagraphs.push(new Paragraph({ children: runs }));
      }
      cells.push(new TableCell({
        borders,
        width: { size: colWidth, type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: cellParagraphs.length > 0 ? cellParagraphs : [new Paragraph({})],
      }));
    }
    rows.push(new TableRow({ children: cells }));
  }
  return new Table({ width: { size: contentWidth, type: WidthType.DXA }, columnWidths: Array(numCols).fill(colWidth), rows });
}

async function convertBlockquote(node: any): Promise<Paragraph[]> {
  if (!node.content) return [];
  const paragraphs: Paragraph[] = [];
  for (const child of node.content) {
    const runs = await extractRuns(child.content || []);
    paragraphs.push(new Paragraph({ children: runs, indent: { left: 720 }, spacing: { after: 120 } }));
  }
  return paragraphs;
}

// ─── Image Handling ───────────────────────────────────────────────────────────

async function convertImage(node: any): Promise<Paragraph | null> {
  const src = node.attrs?.src;
  if (!src) return null;
  try {
    let imageBuffer = resolveImageBuffer(src);
    if (!imageBuffer) {
      return new Paragraph({ children: [new TextRun({ text: `[Image: ${src}]`, italics: true, color: "999999" })] });
    }
    imageBuffer = await ensureDocxCompatibleFormat(imageBuffer, src);
    const dims = getImageDimensions(imageBuffer, node.attrs);
    const imgAlignment = node.attrs?.alignment || "center";
    const docxAlignment = ALIGNMENT_MAP[imgAlignment] || AlignmentType.CENTER;
    return new Paragraph({
      children: [new ImageRun({ data: imageBuffer, transformation: { width: dims.width, height: dims.height }, type: getImageType(src) })],
      alignment: docxAlignment,
      spacing: { before: 120, after: 120 },
    });
  } catch (error) {
    console.error(`Failed to embed image: ${src}`, error);
    return new Paragraph({ children: [new TextRun({ text: `[Image failed to load]`, italics: true, color: "999999" })] });
  }
}

function resolveImageBuffer(src: string): Buffer | null {
  let filePath: string | null = null;
  const match = src.match(/\/api\/templates\/images\/(\d+)\/([^?#]+)/);
  if (match) { const candidate = path.join(IMAGES_DIR, match[1], path.basename(match[2])); if (fs.existsSync(candidate)) filePath = candidate; }
  if (!filePath && fs.existsSync(src)) filePath = src;
  if (!filePath) { const p = path.join(IMAGES_DIR, "..", path.basename(src)); if (fs.existsSync(p)) filePath = p; }
  if (!filePath) return null;
  const buffer = fs.readFileSync(filePath);
  if (filePath.endsWith(".webp")) (buffer as any).__isWebp = true;
  return buffer;
}

async function ensureDocxCompatibleFormat(buffer: Buffer, src: string): Promise<Buffer> {
  if (src.endsWith(".webp") || (buffer as any).__isWebp) {
    try { return await require("sharp")(buffer).png().toBuffer(); } catch { /* fallback */ }
  }
  return buffer;
}

function getImageDimensions(buffer: Buffer, attrs: any): { width: number; height: number } {
  if (attrs?.width && attrs?.height) {
    const w = Math.min(Number(attrs.width), 600);
    return { width: w, height: Math.round(w * (Number(attrs.height) / Number(attrs.width))) };
  }
  try {
    if (buffer[0] === 0x89 && buffer[1] === 0x50) {
      const w = buffer.readUInt32BE(16), h = buffer.readUInt32BE(20);
      const maxW = Math.min(w, 600);
      return { width: maxW, height: Math.round(maxW * (h / w)) };
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      const dims = readJpegDimensions(buffer);
      if (dims) { const maxW = Math.min(dims.width, 600); return { width: maxW, height: Math.round(maxW * (dims.height / dims.width)) }; }
    }
  } catch { /* fallback */ }
  return { width: 500, height: 375 };
}

function readJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
    }
    offset += 2 + buffer.readUInt16BE(offset + 2);
  }
  return null;
}

function getImageType(src: string): "png" | "jpg" | "gif" | "bmp" {
  const ext = path.extname(src).toLowerCase();
  if (ext === ".png") return "png"; if (ext === ".gif") return "gif";
  if (ext === ".bmp") return "bmp"; if (ext === ".webp") return "png";
  return "jpg";
}

// ─── Text Run Extraction ──────────────────────────────────────────────────────

async function extractRuns(content: any[]): Promise<(TextRun | ImageRun)[]> {
  if (!content || content.length === 0) return [new TextRun("")];
  const runs: (TextRun | ImageRun)[] = [];

  for (const inline of content) {
    if (inline.type === "text") {
      const marks = inline.marks || [];
      const isBold      = marks.some((m: any) => m.type === "bold");
      const isItalic    = marks.some((m: any) => m.type === "italic");
      const isUnderline = marks.some((m: any) => m.type === "underline");
      const isStrike    = marks.some((m: any) => m.type === "strike");
      const isCode      = marks.some((m: any) => m.type === "code");
      const isSub       = marks.some((m: any) => m.type === "subscript");
      const isSup       = marks.some((m: any) => m.type === "superscript");

      const colorMark = marks.find((m: any) => m.type === "textStyle" && m.attrs?.color);
      const fontMark  = marks.find((m: any) => m.type === "textStyle" && m.attrs?.fontFamily);
      const sizeMark  = marks.find((m: any) => m.type === "textStyle" && m.attrs?.fontSize);
      const hlMark    = marks.find((m: any) => m.type === "highlight" && m.attrs?.color);

      let sizeHalfPts: number | undefined;
      if (sizeMark) {
        const px = parseFloat(sizeMark.attrs.fontSize);
        if (!isNaN(px)) sizeHalfPts = Math.round(px * 0.75 * 2);
      }

      // ── Use cssColorToDocxHex for ALL color values ──
      const textColor = cssColorToDocxHex(colorMark?.attrs?.color);
      const hlColor   = cssColorToDocxHex(hlMark?.attrs?.color);

      runs.push(new TextRun({
        text:       inline.text || "",
        bold:       isBold || undefined,
        italics:    isItalic || undefined,
        underline:  isUnderline ? {} : undefined,
        strike:     isStrike || undefined,
        subScript:  isSub || undefined,
        superScript: isSup || undefined,
        font:       fontMark ? fontMark.attrs.fontFamily.split(",")[0].trim() : isCode ? "Courier New" : undefined,
        size:       sizeHalfPts || (isCode ? 22 : undefined),
        color:      textColor,
        shading:    hlColor ? { fill: hlColor, type: "clear" as any } : undefined,
      }));

    } else if (inline.type === "placeholder") {
      const key = inline.attrs?.key || inline.attrs?.id || "unknown";
      const rawChipColor = inline.attrs?.chipColor;
      const placeholderColor = cssColorToDocxHex(rawChipColor) ?? "000000";
      runs.push(new TextRun({ text: `\${${key}}`, bold: true, color: placeholderColor }));

    } else if (inline.type === "image") {
      const src = inline.attrs?.src;
      if (src) {
        let buf = resolveImageBuffer(src);
        if (buf) {
          buf = await ensureDocxCompatibleFormat(buf, src);
          const dims = getImageDimensions(buf, inline.attrs);
          runs.push(new ImageRun({
            data: buf,
            transformation: { width: Math.min(dims.width, 400), height: Math.round(Math.min(dims.width, 400) * (dims.height / dims.width)) },
            type: getImageType(src),
          }));
        } else {
          runs.push(new TextRun({ text: "[Image]", italics: true, color: "999999" }));
        }
      }

    } else if (inline.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
    }
  }

  return runs.length > 0 ? runs : [new TextRun("")];
}

function createEmptyTableRow(numCols: number, contentWidth = 9360): TableRow {
  const colWidth = Math.floor(contentWidth / numCols);
  return new TableRow({
    children: Array(numCols).fill(null).map(() =>
      new TableCell({ width: { size: colWidth, type: WidthType.DXA }, children: [new Paragraph({})] })
    ),
  });
}