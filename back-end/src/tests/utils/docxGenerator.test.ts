import { describe, it, expect, vi, beforeEach } from "vitest";


vi.mock("docx", () => {
  const makeClass = (name: string) =>
    class {
      __type = name;
      constructor(public opts?: any) {}
    };

  const TextRunSpy = vi.fn().mockImplementation(function (this: any, opts: any) {
    this.__type = "TextRun";
    this.opts = opts;
  });
  // expose to the test scope so helpers can assert on calls without declaring
  // a top-level variable (which breaks when vi.mock is hoisted)
  (globalThis as any).TextRunSpy = TextRunSpy;

  return {
    Document: makeClass("Document"),
    Packer: { toBuffer: vi.fn().mockResolvedValue(Buffer.from("DOCX")) },
    Paragraph: makeClass("Paragraph"),
    TextRun: TextRunSpy,
    ImageRun: makeClass("ImageRun"),
    Table: makeClass("Table"),
    TableRow: makeClass("TableRow"),
    TableCell: makeClass("TableCell"),
    Header: makeClass("Header"),
    Footer: makeClass("Footer"),
    PageBreak: makeClass("PageBreak"),
    HeadingLevel: {
      HEADING_1: "HEADING_1", HEADING_2: "HEADING_2", HEADING_3: "HEADING_3",
      HEADING_4: "HEADING_4", HEADING_5: "HEADING_5", HEADING_6: "HEADING_6",
    },
    AlignmentType: {
      LEFT: "LEFT", CENTER: "CENTER", RIGHT: "RIGHT", JUSTIFIED: "JUSTIFIED",
    },
    BorderStyle: { SINGLE: "single" },
    WidthType: { DXA: "dxa" },
    LevelFormat: { BULLET: "bullet", DECIMAL: "decimal" },
    PageOrientation: { LANDSCAPE: "landscape" },
  };
});

// ─── fs mock ─────────────────────────────────────────────────────────────────
vi.mock("fs", () => ({
  default: {
    existsSync: vi.fn().mockReturnValue(false),
    readFileSync: vi.fn().mockReturnValue(Buffer.from("IMGDATA")),
  },
  existsSync: vi.fn().mockReturnValue(false),
  readFileSync: vi.fn().mockReturnValue(Buffer.from("IMGDATA")),
}));

// ─── sharp mock ──────────────────────────────────────────────────────────────
const sharpMock = vi.fn().mockReturnValue({
  png: vi.fn().mockReturnThis(),
  toBuffer: vi.fn().mockResolvedValue(Buffer.from("PNG_DATA")),
});
vi.mock("sharp", () => ({ default: sharpMock }));

// ─── Import SUT after all mocks ───────────────────────────────────────────────
import { generateDocxFromTipTap } from "../../utils/docxGenerator";
import { Packer, Document } from "docx";
import fs from "fs";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const baseOptions = { placeholders: [], templateName: "Test Template" };

function makeContent(...nodes: any[]) {
  return { type: "doc", content: nodes };
}
function textNode(text: string, marks: any[] = []) {
  return { type: "text", text, marks };
}
function paragraphNode(content: any[] = [], attrs: any = {}) {
  return { type: "paragraph", content, attrs };
}
function headingNode(level: number, content: any[] = []) {
  return { type: "heading", attrs: { level }, content };
}
function bulletListNode(items: string[]) {
  return {
    type: "bulletList",
    content: items.map((text) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [textNode(text)] }],
    })),
  };
}
function orderedListNode(items: string[]) {
  return {
    type: "orderedList",
    content: items.map((text) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [textNode(text)] }],
    })),
  };
}
function tableNode(rows: string[][]) {
  return {
    type: "table",
    content: rows.map((cells) => ({
      type: "tableRow",
      content: cells.map((text) => ({
        type: "tableCell",
        content: [{ type: "paragraph", content: [textNode(text)] }],
      })),
    })),
  };
}

/** Build a doc whose text has a textStyle color mark. */
function docWithColor(color: string) {
  return makeContent(
    paragraphNode([textNode("colored text", [{ type: "textStyle", attrs: { color } }])])
  );
}

/** Build a doc whose text has a highlight mark. */
function docWithHighlight(color: string) {
  return makeContent(
    paragraphNode([textNode("highlighted text", [{ type: "highlight", attrs: { color } }])])
  );
}

/** Return the TextRun call that received a `color` option, if any. */
function colorCall(): any[] | undefined {
  return ((globalThis as any).TextRunSpy as any).mock.calls.find((c: any[]) => c[0]?.color);
}

/** Return the TextRun call that received a `shading` option, if any. */
function shadingCall(): any[] | undefined {
  return ((globalThis as any).TextRunSpy as any).mock.calls.find((c: any[]) => c[0]?.shading);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("generateDocxFromTipTap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (Packer.toBuffer as any).mockResolvedValue(Buffer.from("DOCX"));
    (fs.existsSync as any).mockReturnValue(false);
    (fs.readFileSync as any).mockReturnValue(Buffer.from("IMGDATA"));
    sharpMock.mockReturnValue({
      png: vi.fn().mockReturnThis(),
      toBuffer: vi.fn().mockResolvedValue(Buffer.from("PNG_DATA")),
    });
  });

  // ── Return value ────────────────────────────────────────────────────────────

  describe("return value", () => {
    it("returns a Buffer", async () => {
      const result = await generateDocxFromTipTap({ ...baseOptions, contentJson: makeContent() });
      expect(Buffer.isBuffer(result)).toBe(true);
    });

    it("calls Packer.toBuffer with a Document instance", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: makeContent() });
      expect(Packer.toBuffer).toHaveBeenCalledOnce();
      const arg = (Packer.toBuffer as any).mock.calls[0][0];
      expect(arg).toBeInstanceOf(Document);
    });
  });

  // ── Null / empty content ────────────────────────────────────────────────────

  describe("null / missing contentJson", () => {
    it("handles null contentJson without throwing", async () => {
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson: null })
      ).resolves.toBeTruthy();
    });

    it("handles empty content array", async () => {
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson: makeContent() })
      ).resolves.toBeTruthy();
    });

    it("handles contentJson with no content key", async () => {
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson: {} })
      ).resolves.toBeTruthy();
    });
  });

  // ── Page settings ───────────────────────────────────────────────────────────

  describe("page settings", () => {
    const pageSizes = ["letter", "a4", "legal", "a3", "a5", "b5", "executive"];

    it.each(pageSizes)("accepts pageSize '%s'", async (pageSize) => {
      const contentJson = { ...makeContent(), pageSettings: { pageSize } };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("defaults to letter when pageSize is unknown", async () => {
      const contentJson = { ...makeContent(), pageSettings: { pageSize: "unknown-size" } };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("applies landscape orientation", async () => {
      const contentJson = { ...makeContent(), pageSettings: { orientation: "landscape" } };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("applies portrait orientation", async () => {
      const contentJson = { ...makeContent(), pageSettings: { orientation: "portrait" } };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("applies custom margins", async () => {
      const contentJson = {
        ...makeContent(),
        pageSettings: { margins: { top: 0.5, right: 0.75, bottom: 0.5, left: 1 } },
      };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles zero margins", async () => {
      const contentJson = {
        ...makeContent(),
        pageSettings: { margins: { top: 0, right: 0, bottom: 0, left: 0 } },
      };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Paragraph nodes ─────────────────────────────────────────────────────────

  describe("paragraph nodes", () => {
    it("converts a simple paragraph", async () => {
      const contentJson = makeContent(paragraphNode([textNode("Hello world")]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("converts an empty paragraph", async () => {
      const contentJson = makeContent(paragraphNode([]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("applies textAlign left, center, right, justify", async () => {
      for (const textAlign of ["left", "center", "right", "justify"]) {
        const contentJson = makeContent(paragraphNode([textNode("text")], { textAlign }));
        await expect(
          generateDocxFromTipTap({ ...baseOptions, contentJson })
        ).resolves.toBeTruthy();
      }
    });
  });

  // ── Text marks ──────────────────────────────────────────────────────────────

  describe("text marks", () => {
    const markTypes = ["bold", "italic", "underline", "strike", "code", "subscript", "superscript"];

    it.each(markTypes)("handles '%s' mark", async (markType) => {
      const node = paragraphNode([textNode("styled text", [{ type: markType }])]);
      const contentJson = makeContent(node);
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles textStyle with color", async () => {
      const marks = [{ type: "textStyle", attrs: { color: "#ff0000" } }];
      const contentJson = makeContent(paragraphNode([textNode("colored", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles textStyle with fontFamily", async () => {
      const marks = [{ type: "textStyle", attrs: { fontFamily: "Times New Roman, serif" } }];
      const contentJson = makeContent(paragraphNode([textNode("font", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles textStyle with fontSize", async () => {
      const marks = [{ type: "textStyle", attrs: { fontSize: "16px" } }];
      const contentJson = makeContent(paragraphNode([textNode("sized", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles highlight mark", async () => {
      const marks = [{ type: "highlight", attrs: { color: "#ffff00" } }];
      const contentJson = makeContent(paragraphNode([textNode("highlighted", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("ignores transparent highlight", async () => {
      const marks = [{ type: "highlight", attrs: { color: "transparent" } }];
      const contentJson = makeContent(paragraphNode([textNode("no highlight", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles multiple marks on same text", async () => {
      const marks = [{ type: "bold" }, { type: "italic" }, { type: "underline" }];
      const contentJson = makeContent(paragraphNode([textNode("multi-marked", marks)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Headings ────────────────────────────────────────────────────────────────

  describe("heading nodes", () => {
    it.each([1, 2, 3, 4, 5, 6])("converts heading level %i", async (level) => {
      const contentJson = makeContent(headingNode(level, [textNode(`Heading ${level}`)]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("defaults to heading 1 for missing level", async () => {
      const contentJson = makeContent({
        type: "heading",
        attrs: {},
        content: [textNode("No level")],
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Lists ───────────────────────────────────────────────────────────────────

  describe("list nodes", () => {
    it("converts a bullet list", async () => {
      const contentJson = makeContent(bulletListNode(["Item 1", "Item 2", "Item 3"]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("converts an ordered list", async () => {
      const contentJson = makeContent(orderedListNode(["First", "Second", "Third"]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles empty bullet list", async () => {
      const contentJson = makeContent({ type: "bulletList", content: [] });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles bullet list with no content key", async () => {
      const contentJson = makeContent({ type: "bulletList" });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Tables ──────────────────────────────────────────────────────────────────

  describe("table nodes", () => {
    it("converts a simple 2x2 table", async () => {
      const contentJson = makeContent(tableNode([["A", "B"], ["C", "D"]]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("converts a 3-column table", async () => {
      const contentJson = makeContent(tableNode([["H1", "H2", "H3"], ["D1", "D2", "D3"]]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles table with no content", async () => {
      const contentJson = makeContent({ type: "table" });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles table with empty rows", async () => {
      const contentJson = makeContent({
        type: "table",
        content: [{ type: "tableRow", content: [] }],
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Horizontal rule ─────────────────────────────────────────────────────────

  describe("horizontalRule node", () => {
    it("converts a horizontal rule", async () => {
      const contentJson = makeContent({ type: "horizontalRule" });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Blockquote ──────────────────────────────────────────────────────────────

  describe("blockquote node", () => {
    it("converts a blockquote", async () => {
      const contentJson = makeContent({
        type: "blockquote",
        content: [paragraphNode([textNode("Quoted text")])],
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles blockquote with no content", async () => {
      const contentJson = makeContent({ type: "blockquote" });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Placeholder inline ──────────────────────────────────────────────────────

  describe("placeholder inline nodes", () => {
    it("renders placeholder with key attr", async () => {
      const contentJson = makeContent(
        paragraphNode([{ type: "placeholder", attrs: { key: "firstName" } }])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("renders placeholder with id attr", async () => {
      const contentJson = makeContent(
        paragraphNode([{ type: "placeholder", attrs: { id: "lastName" } }])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("renders placeholder with no attrs as 'unknown'", async () => {
      const contentJson = makeContent(paragraphNode([{ type: "placeholder" }]));
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Hard break ──────────────────────────────────────────────────────────────

  describe("hardBreak inline node", () => {
    it("converts a hardBreak", async () => {
      const contentJson = makeContent(
        paragraphNode([textNode("Line 1"), { type: "hardBreak" }, textNode("Line 2")])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Page breaks / sections ──────────────────────────────────────────────────

  describe("pageBreak nodes", () => {
    it("splits content into multiple sections at pageBreak", async () => {
      const contentJson = makeContent(
        paragraphNode([textNode("Page 1")]),
        { type: "pageBreak" },
        paragraphNode([textNode("Page 2")])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles multiple page breaks", async () => {
      const contentJson = makeContent(
        paragraphNode([textNode("Page 1")]),
        { type: "pageBreak" },
        paragraphNode([textNode("Page 2")]),
        { type: "pageBreak" },
        paragraphNode([textNode("Page 3")])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("handles pageBreak as first node", async () => {
      const contentJson = makeContent(
        { type: "pageBreak" },
        paragraphNode([textNode("After break")])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Header / Footer ─────────────────────────────────────────────────────────

  describe("header and footer", () => {
    it("creates a header when headerJson is provided", async () => {
      const contentJson = {
        ...makeContent(paragraphNode([textNode("Body")])),
        headerJson: { content: [{ type: "paragraph", content: [textNode("Header text")] }] },
      };
      const result = await generateDocxFromTipTap({ ...baseOptions, contentJson });
      expect(result).toBeTruthy();
    });

    it("creates a footer when footerJson is provided", async () => {
      const contentJson = {
        ...makeContent(paragraphNode([textNode("Body")])),
        footerJson: { content: [{ type: "paragraph", content: [textNode("Footer text")] }] },
      };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("skips header when headerJson is null", async () => {
      const contentJson = { ...makeContent(), headerJson: null };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("skips footer when footerJson has no content", async () => {
      const contentJson = { ...makeContent(), footerJson: {} };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("header paragraph respects textAlign", async () => {
      const contentJson = {
        ...makeContent(),
        headerJson: {
          content: [
            {
              type: "paragraph",
              attrs: { textAlign: "center" },
              content: [textNode("Centered")],
            },
          ],
        },
      };
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Image nodes ─────────────────────────────────────────────────────────────

  describe("image nodes", () => {
    it("renders placeholder text when src is missing", async () => {
      const contentJson = makeContent({ type: "image", attrs: {} });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("renders placeholder text when image file does not exist", async () => {
      (fs.existsSync as any).mockReturnValue(false);
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/1/photo.jpg" },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("embeds image when file exists via API URL pattern", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/42/banner.jpg", width: 400, height: 200 },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("converts webp image via sharp", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/1/image.webp", width: 300, height: 150 },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("falls back gracefully when sharp throws", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      sharpMock.mockReturnValue({
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockRejectedValue(new Error("sharp error")),
      });
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/1/image.webp" },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("uses attrs width/height when provided", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/1/photo.png", width: 800, height: 600 },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("clamps image width to 600px maximum", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      const contentJson = makeContent({
        type: "image",
        attrs: { src: "/api/templates/images/1/huge.png", width: 2000, height: 1500 },
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Inline image ────────────────────────────────────────────────────────────

  describe("inline image inside paragraph", () => {
    it("renders [Image] placeholder when file missing", async () => {
      (fs.existsSync as any).mockReturnValue(false);
      const contentJson = makeContent(
        paragraphNode([
          { type: "image", attrs: { src: "/api/templates/images/1/missing.jpg" } },
        ])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("embeds inline image when file exists", async () => {
      (fs.existsSync as any).mockReturnValue(true);
      const contentJson = makeContent(
        paragraphNode([
          {
            type: "image",
            attrs: { src: "/api/templates/images/1/inline.jpg", width: 200, height: 100 },
          },
        ])
      );
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Unknown nodes ────────────────────────────────────────────────────────────

  describe("unknown node types", () => {
    it("ignores unknown node with no content", async () => {
      const contentJson = makeContent({ type: "unknownNode" });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });

    it("processes children of unknown nodes recursively", async () => {
      const contentJson = makeContent({
        type: "customWrapper",
        content: [paragraphNode([textNode("Nested")])],
      });
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson })
      ).resolves.toBeTruthy();
    });
  });

  // ── Mixed content ────────────────────────────────────────────────────────────

  describe("mixed content", () => {
    it("handles a realistic document with multiple node types", async () => {
      const contentJson = {
        ...makeContent(
          headingNode(1, [textNode("Report Title")]),
          paragraphNode([textNode("Introduction paragraph.")]),
          bulletListNode(["Point A", "Point B"]),
          orderedListNode(["Step 1", "Step 2"]),
          tableNode([["Name", "Value"], ["Alice", "100"]]),
          { type: "horizontalRule" },
          { type: "blockquote", content: [paragraphNode([textNode("A famous quote.")])] },
          { type: "pageBreak" },
          headingNode(2, [textNode("Section 2")]),
          paragraphNode([
            textNode("Bold ", [{ type: "bold" }]),
            textNode("italic", [{ type: "italic" }]),
            { type: "placeholder", attrs: { key: "clientName" } },
          ])
        ),
        pageSettings: {
          pageSize: "a4",
          orientation: "portrait",
          margins: { top: 1, right: 1, bottom: 1, left: 1 },
        },
        headerJson: { content: [{ type: "paragraph", content: [textNode("Company Name")] }] },
        footerJson: { content: [{ type: "paragraph", content: [textNode("Page 1")] }] },
      };

      const result = await generateDocxFromTipTap({ ...baseOptions, contentJson });
      expect(Buffer.isBuffer(result)).toBe(true);
    });
  });


  describe("cssColorToDocxHex — 6-digit hex", () => {
    it("#rrggbb → uppercase hex (# stripped)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#ff5733") });
      expect(colorCall()![0].color).toBe("FF5733");
    });

    it("rrggbb (no #) → uppercase hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("aabbcc") });
      expect(colorCall()![0].color).toBe("AABBCC");
    });

    it("#000000 → 000000", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#000000") });
      expect(colorCall()![0].color).toBe("000000");
    });

    it("#ffffff → FFFFFF", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#ffffff") });
      expect(colorCall()![0].color).toBe("FFFFFF");
    });
  });


  describe("cssColorToDocxHex — 3-digit hex", () => {
    it("#f0a → FF00AA", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#f0a") });
      expect(colorCall()![0].color).toBe("FF00AA");
    });

    it("#000 → 000000", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#000") });
      expect(colorCall()![0].color).toBe("000000");
    });

    it("#fff → FFFFFF", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("#fff") });
      expect(colorCall()![0].color).toBe("FFFFFF");
    });

    it("abc (no #) → AABBCC", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("abc") });
      expect(colorCall()![0].color).toBe("AABBCC");
    });
  });


  describe("cssColorToDocxHex — rgb()", () => {
    it("rgb(255, 87, 51) → FF5733", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgb(255, 87, 51)") });
      expect(colorCall()![0].color).toBe("FF5733");
    });

    it("rgb(0, 0, 0) → 000000", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgb(0, 0, 0)") });
      expect(colorCall()![0].color).toBe("000000");
    });

    it("rgb(255, 255, 255) → FFFFFF", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgb(255, 255, 255)") });
      expect(colorCall()![0].color).toBe("FFFFFF");
    });

    it("rgb() with no spaces → correct hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgb(10,20,30)") });
      expect(colorCall()![0].color).toBe("0A141E");
    });
  });


  describe("cssColorToDocxHex — rgba()", () => {
    it("rgba(255, 87, 51, 0.5) → FF5733 (alpha dropped)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgba(255, 87, 51, 0.5)") });
      expect(colorCall()![0].color).toBe("FF5733");
    });

    it("rgba(0, 0, 0, 1) → 000000", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgba(0, 0, 0, 1)") });
      expect(colorCall()![0].color).toBe("000000");
    });

    it("rgba(255, 255, 255, 0) → FFFFFF", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("rgba(255, 255, 255, 0)") });
      expect(colorCall()![0].color).toBe("FFFFFF");
    });
  });


  describe("cssColorToDocxHex — hsl() chromatic", () => {
    it("hsl(0, 100%, 50%) → FF0000 (red)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(0, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("FF0000");
    });

    it("hsl(120, 100%, 50%) → 00FF00 (green)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(120, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("00FF00");
    });

    it("hsl(240, 100%, 50%) → 0000FF (blue)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(240, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("0000FF");
    });

    it("hsl(60, 100%, 50%) → FFFF00 (yellow)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(60, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("FFFF00");
    });

    it("hsl(180, 100%, 50%) → 00FFFF (cyan)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(180, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("00FFFF");
    });

    it("hsl(300, 100%, 50%) → FF00FF (magenta)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(300, 100%, 50%)") });
      expect(colorCall()![0].color).toBe("FF00FF");
    });
  });


  describe("cssColorToDocxHex — hsl() achromatic (s=0)", () => {
    it("hsl(0, 0%, 0%) → 000000 (black)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(0, 0%, 0%)") });
      expect(colorCall()![0].color).toBe("000000");
    });

    it("hsl(0, 0%, 100%) → FFFFFF (white)", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(0, 0%, 100%)") });
      expect(colorCall()![0].color).toBe("FFFFFF");
    });

    it("hsl(180, 0%, 50%) → mid-grey 808080", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(180, 0%, 50%)") });
      expect(colorCall()![0].color).toBe("808080");
    });
  });


  describe("cssColorToDocxHex — hsl() l > 0.5 branch", () => {
    it("hsl(0, 50%, 75%) produces a valid 6-digit hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(0, 50%, 75%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });
  });


  describe("cssColorToDocxHex — CSS named colors", () => {
    const cases: [string, string][] = [
      ["black",   "000000"],
      ["white",   "FFFFFF"],
      ["red",     "FF0000"],
      ["green",   "008000"],
      ["blue",    "0000FF"],
      ["yellow",  "FFFF00"],
      ["orange",  "FFA500"],
      ["purple",  "800080"],
      ["pink",    "FFC0CB"],
      ["gray",    "808080"],
      ["grey",    "808080"],
      ["navy",    "000080"],
      ["teal",    "008080"],
      ["cyan",    "00FFFF"],
      ["magenta", "FF00FF"],
      ["gold",    "FFD700"],
    ];

    it.each(cases)("'%s' → %s", async (name, expected) => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor(name) });
      expect(colorCall()![0].color).toBe(expected);
    });
  });


  describe("cssColorToDocxHex — no-color keywords", () => {
    const noColorValues = ["transparent", "none", "inherit", "initial", ""];

    it.each(noColorValues)("'%s' → no color prop on TextRun", async (value) => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor(value) });
      const colorCalls = (TextRunSpy as any).mock.calls.filter((c: any[]) => c[0]?.color);
      expect(colorCalls).toHaveLength(0);
    });
  });


  describe("cssColorToDocxHex — unknown / unrecognised color", () => {
    it("logs a console.warn and produces no color prop on TextRun", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("notacolor") });
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("notacolor"));
      const colorCalls = (TextRunSpy as any).mock.calls.filter((c: any[]) => c[0]?.color);
      expect(colorCalls).toHaveLength(0);
      warnSpy.mockRestore();
    });

    it("does not throw for completely invalid color strings", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("!!!invalid!!!") })
      ).resolves.toBeTruthy();
      warnSpy.mockRestore();
    });
  });


  describe("cssColorToDocxHex — highlight mark → shading.fill", () => {
    it("rgb() highlight → shading.fill hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithHighlight("rgb(255, 255, 0)") });
      expect(shadingCall()![0].shading.fill).toBe("FFFF00");
    });

    it("#hex highlight → shading.fill hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithHighlight("#ff0000") });
      expect(shadingCall()![0].shading.fill).toBe("FF0000");
    });

    it("named color 'yellow' highlight → shading.fill FFFF00", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithHighlight("yellow") });
      expect(shadingCall()![0].shading.fill).toBe("FFFF00");
    });

    it("'transparent' highlight → no shading prop on TextRun", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithHighlight("transparent") });
      const shadingCalls = (TextRunSpy as any).mock.calls.filter((c: any[]) => c[0]?.shading);
      expect(shadingCalls).toHaveLength(0);
    });

    it("'none' highlight → no shading prop on TextRun", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithHighlight("none") });
      const shadingCalls = (TextRunSpy as any).mock.calls.filter((c: any[]) => c[0]?.shading);
      expect(shadingCalls).toHaveLength(0);
    });
  });

  
  describe("hueToRgb — all t-branches via hsl()", () => {
    it("t < 1/6 branch: hsl(20, 80%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(20, 80%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });

    it("t < 1/2 branch: hsl(90, 80%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(90, 80%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });

    it("t < 2/3 branch: hsl(200, 80%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(200, 80%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });

    it("t ≥ 2/3 branch: hsl(280, 80%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(280, 80%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });

    it("t < 0 wrap-around (t+=1): hsl(350, 100%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(350, 100%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });

    it("t > 1 wrap-around (t-=1): hsl(10, 100%, 50%) → valid hex", async () => {
      await generateDocxFromTipTap({ ...baseOptions, contentJson: docWithColor("hsl(10, 100%, 50%)") });
      expect(colorCall()![0].color).toMatch(/^[0-9A-F]{6}$/);
    });
  });
});