// utils/docxGenerator.ts
//
// Converts TipTap editor JSON into a .docx file with ${placeholder} syntax
// that is compatible with the existing data-fetching + document-creation pipeline.
//
// Uses the `docx` npm library (docx-js).

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  WidthType,
  LevelFormat,
} from "docx";
import fs from "fs";
import path from "path";
import type { PlaceholderField } from "../dto/templateDto";

// Where uploaded template images live on disk
const IMAGES_DIR = process.env.TEMPLATE_IMAGES_PATH || "/sharedFiles/template-images";

// Map TipTap heading levels to docx-js HeadingLevel
const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

// Map TipTap alignment to docx-js
const ALIGNMENT_MAP: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
};

interface GenerateDocxOptions {
  contentJson: any;
  placeholders: PlaceholderField[];
  templateName: string;
}

/**
 * Generate a .docx Buffer from TipTap editor JSON content.
 * Placeholder nodes are rendered as ${key} text in the document.
 */
export async function generateDocxFromTipTap(options: GenerateDocxOptions): Promise<Buffer> {
  const { contentJson } = options;

  // Async because image nodes need to read files from disk
  const children = await convertTipTapContent(contentJson);

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 24 }, // 12pt
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 36, bold: true, font: "Arial" },
          paragraph: { spacing: { before: 240, after: 120 } },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 30, bold: true, font: "Arial" },
          paragraph: { spacing: { before: 200, after: 100 } },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 26, bold: true, font: "Arial" },
          paragraph: { spacing: { before: 160, after: 80 } },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "\u2022",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
        {
          reference: "ordered",
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 }, // US Letter
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}

/**
 * Walk the TipTap JSON document tree and convert to docx-js elements
 */
async function convertTipTapContent(doc: any): Promise<(Paragraph | Table)[]> {
  if (!doc || !doc.content) return [new Paragraph({})];

  const elements: (Paragraph | Table)[] = [];

  for (const node of doc.content) {
    const converted = await convertNode(node);
    if (Array.isArray(converted)) {
      elements.push(...converted);
    } else if (converted) {
      elements.push(converted);
    }
  }

  return elements.length > 0 ? elements : [new Paragraph({})];
}

async function convertNode(node: any): Promise<(Paragraph | Table) | (Paragraph | Table)[] | null> {
  switch (node.type) {
    case "paragraph":
      return await convertParagraph(node);
    case "heading":
      return await convertHeading(node);
    case "bulletList":
      return await convertList(node, "bullets");
    case "orderedList":
      return await convertList(node, "ordered");
    case "table":
      return await convertTable(node);
    case "image":
      return await convertImage(node);
    case "horizontalRule":
      return new Paragraph({
        children: [
          new TextRun({
            text: "─".repeat(60),
            color: "CCCCCC",
            size: 16,
          }),
        ],
      });
    case "blockquote":
      return await convertBlockquote(node);
    default:
      // For unknown node types, try to extract content
      if (node.content) {
        return await convertTipTapContent(node) as (Paragraph | Table)[];
      }
      return null;
  }
}

async function convertParagraph(node: any): Promise<Paragraph> {
  const runs = await extractRuns(node.content || []);
  const alignment = node.attrs?.textAlign
    ? ALIGNMENT_MAP[node.attrs.textAlign]
    : undefined;

  return new Paragraph({
    children: runs,
    alignment,
    spacing: { after: 120 },
  });
}

async function convertHeading(node: any): Promise<Paragraph> {
  const runs = await extractRuns(node.content || []);
  const level = node.attrs?.level || 1;
  const alignment = node.attrs?.textAlign
    ? ALIGNMENT_MAP[node.attrs.textAlign]
    : undefined;

  return new Paragraph({
    heading: HEADING_MAP[level] || HeadingLevel.HEADING_1,
    children: runs,
    alignment,
  });
}

async function convertList(node: any, reference: string): Promise<Paragraph[]> {
  const paragraphs: Paragraph[] = [];

  if (!node.content) return paragraphs;

  for (const listItem of node.content) {
    if (listItem.type === "listItem" && listItem.content) {
      for (const child of listItem.content) {
        const runs = await extractRuns(child.content || []);
        paragraphs.push(
          new Paragraph({
            numbering: { reference, level: 0 },
            children: runs,
            spacing: { after: 60 },
          })
        );
      }
    }
  }

  return paragraphs;
}

async function convertTable(node: any): Promise<Table> {
  if (!node.content) {
    return new Table({ rows: [createEmptyTableRow(1)] });
  }

  const numCols = node.content[0]?.content?.length || 1;
  const colWidth = Math.floor(9360 / numCols); // Full width divided equally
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

      cells.push(
        new TableCell({
          borders,
          width: { size: colWidth, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: cellParagraphs.length > 0 ? cellParagraphs : [new Paragraph({})],
        })
      );
    }
    rows.push(new TableRow({ children: cells }));
  }

  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: Array(numCols).fill(colWidth),
    rows,
  });
}

async function convertBlockquote(node: any): Promise<Paragraph[]> {
  if (!node.content) return [];

  const paragraphs: Paragraph[] = [];
  for (const child of node.content) {
    const runs = await extractRuns(child.content || []);
    paragraphs.push(
      new Paragraph({
        children: runs,
        indent: { left: 720 },
        spacing: { after: 120 },
      })
    );
  }
  return paragraphs;
}

/**
 * Convert an image node to a docx Paragraph with an ImageRun.
 * Reads the image from disk based on the URL path.
 */
async function convertImage(node: any): Promise<Paragraph | null> {
  const src = node.attrs?.src;
  if (!src) return null;

  try {
    let imageBuffer = resolveImageBuffer(src);
    if (!imageBuffer) {
      // If image can't be found, insert a placeholder text
      return new Paragraph({
        children: [
          new TextRun({ text: `[Image: ${src}]`, italics: true, color: "999999" }),
        ],
      });
    }

    // Convert WebP to PNG for docx compatibility
    imageBuffer = await ensureDocxCompatibleFormat(imageBuffer, src);

    // Detect dimensions from the buffer (use defaults if we can't)
    const dimensions = getImageDimensions(imageBuffer, node.attrs);

    return new Paragraph({
      children: [
        new ImageRun({
          data: imageBuffer,
          transformation: {
            width: dimensions.width,
            height: dimensions.height,
          },
          type: getImageType(src),
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 120 },
    });
  } catch (error) {
    console.error(`Failed to embed image: ${src}`, error);
    return new Paragraph({
      children: [
        new TextRun({ text: `[Image failed to load: ${src}]`, italics: true, color: "999999" }),
      ],
    });
  }
}

/**
 * Resolve an image URL to a Buffer by reading from disk.
 * Handles URLs like: /api/templates/images/1/1707123456_abc.webp
 * Converts WebP to PNG since .docx doesn't support WebP natively.
 */
function resolveImageBuffer(src: string): Buffer | null {
  let filePath: string | null = null;

  // Extract the path from URL: /api/templates/images/{userId}/{filename}
  const match = src.match(/\/api\/templates\/images\/(\d+)\/([^?#]+)/);
  if (match) {
    const [, userId, filename] = match;
    const candidate = path.join(IMAGES_DIR, userId, path.basename(filename));
    if (fs.existsSync(candidate)) filePath = candidate;
  }

  // Also try as a direct file path
  if (!filePath && fs.existsSync(src)) filePath = src;

  // Try relative to sharedFiles
  if (!filePath) {
    const sharedPath = path.join(IMAGES_DIR, "..", path.basename(src));
    if (fs.existsSync(sharedPath)) filePath = sharedPath;
  }

  if (!filePath) return null;

  let buffer = fs.readFileSync(filePath);

  // WebP → PNG conversion (docx doesn't support WebP)
  if (filePath.endsWith(".webp")) {
    try {
      const sharpLib = require("sharp");
      // sharp is sync-capable via .toBuffer() in a sync context,
      // but we need to handle this carefully. We'll use a flag file approach.
      // Actually, since our callers are all async now, we can do this properly.
      // But resolveImageBuffer is sync... let's keep a simple approach:
      // Return the webp buffer and handle conversion at the call site.
      // For now, mark it so the caller knows.
      (buffer as any).__isWebp = true;
    } catch {
      // sharp not available, return raw buffer (may not render in Word)
    }
  }

  return buffer;
}

/**
 * Convert WebP buffer to PNG if sharp is available.
 * Call this in async contexts.
 */
async function ensureDocxCompatibleFormat(buffer: Buffer, src: string): Promise<Buffer> {
  if (src.endsWith(".webp") || (buffer as any).__isWebp) {
    try {
      const sharpLib = require("sharp");
      return await sharpLib(buffer).png().toBuffer();
    } catch {
      // Return as-is if sharp unavailable
    }
  }
  return buffer;
}

/**
 * Get image dimensions, respecting any width/height attrs from TipTap.
 * Default: 500px wide, maintain ~4:3 ratio.
 */
function getImageDimensions(
  buffer: Buffer,
  attrs: any
): { width: number; height: number } {
  // If TipTap stored explicit dimensions, use them
  if (attrs?.width && attrs?.height) {
    const w = Math.min(Number(attrs.width), 600); // Max 600px wide for docx
    const ratio = Number(attrs.height) / Number(attrs.width);
    return { width: w, height: Math.round(w * ratio) };
  }

  // Try to read dimensions from PNG/JPEG header
  try {
    if (buffer[0] === 0x89 && buffer[1] === 0x50) {
      // PNG: width at offset 16, height at offset 20 (4 bytes each, big-endian)
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      const maxW = Math.min(width, 600);
      const ratio = height / width;
      return { width: maxW, height: Math.round(maxW * ratio) };
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      // JPEG: scan for SOF marker to find dimensions
      const dims = readJpegDimensions(buffer);
      if (dims) {
        const maxW = Math.min(dims.width, 600);
        const ratio = dims.height / dims.width;
        return { width: maxW, height: Math.round(maxW * ratio) };
      }
    }
  } catch {
    // Fall through to default
  }

  // Default: 500x375 (4:3)
  return { width: 500, height: 375 };
}

function readJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    // SOF markers: C0-C3, C5-C7, C9-CB, CD-CF
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      return { width, height };
    }
    const len = buffer.readUInt16BE(offset + 2);
    offset += 2 + len;
  }
  return null;
}

function getImageType(src: string): "png" | "jpg" | "gif" | "bmp" {
  const ext = path.extname(src).toLowerCase();
  switch (ext) {
    case ".png": return "png";
    case ".gif": return "gif";
    case ".bmp": return "bmp";
    case ".webp": return "png"; // docx doesn't support webp natively, but the data works as png
    default: return "jpg";
  }
}

/**
 * Extract TextRun/ImageRun elements from TipTap inline content.
 * Handles text nodes, placeholder nodes, inline images, and marks.
 */
async function extractRuns(content: any[]): Promise<(TextRun | ImageRun)[]> {
  if (!content || content.length === 0) {
    return [new TextRun("")];
  }

  const runs: (TextRun | ImageRun)[] = [];

  for (const inline of content) {
    if (inline.type === "text") {
      const marks = inline.marks || [];
      const isBold = marks.some((m: any) => m.type === "bold");
      const isItalic = marks.some((m: any) => m.type === "italic");
      const isUnderline = marks.some((m: any) => m.type === "underline");
      const isStrike = marks.some((m: any) => m.type === "strike");
      const isCode = marks.some((m: any) => m.type === "code");
      const colorMark = marks.find((m: any) => m.type === "textStyle" && m.attrs?.color);

      runs.push(
        new TextRun({
          text: inline.text || "",
          bold: isBold || undefined,
          italics: isItalic || undefined,
          underline: isUnderline ? {} : undefined,
          strike: isStrike || undefined,
          font: isCode ? "Courier New" : undefined,
          size: isCode ? 22 : undefined,
          color: colorMark ? colorMark.attrs.color.replace("#", "") : undefined,
        })
      );
    } else if (inline.type === "placeholder") {
      // Render placeholder as ${key} text
      const key = inline.attrs?.key || inline.attrs?.id || "unknown";
      runs.push(
        new TextRun({
          text: `\${${key}}`,
          bold: true,
          color: "2563EB",
        })
      );
    } else if (inline.type === "image") {
      // Handle inline images
      const src = inline.attrs?.src;
      if (src) {
        let imageBuffer = resolveImageBuffer(src);
        if (imageBuffer) {
          imageBuffer = await ensureDocxCompatibleFormat(imageBuffer, src);
          const dimensions = getImageDimensions(imageBuffer, inline.attrs);
          runs.push(
            new ImageRun({
              data: imageBuffer,
              transformation: {
                width: Math.min(dimensions.width, 400), // Smaller for inline
                height: Math.round(Math.min(dimensions.width, 400) * (dimensions.height / dimensions.width)),
              },
              type: getImageType(src),
            })
          );
        } else {
          runs.push(new TextRun({ text: `[Image]`, italics: true, color: "999999" }));
        }
      }
    } else if (inline.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
    }
  }

  return runs.length > 0 ? runs : [new TextRun("")];
}

function createEmptyTableRow(numCols: number): TableRow {
  const colWidth = Math.floor(9360 / numCols);
  const cells = Array(numCols)
    .fill(null)
    .map(
      () =>
        new TableCell({
          width: { size: colWidth, type: WidthType.DXA },
          children: [new Paragraph({})],
        })
    );
  return new TableRow({ children: cells });
}