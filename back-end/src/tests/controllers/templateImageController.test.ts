// templateImageController.test.ts — FIXED
// Root cause: vi.mock() factories are hoisted before variable declarations,
// so referencing `fsMock` inside the vi.mock() factory causes a TDZ ReferenceError.
// Fix: use vi.hoisted() so variables are initialised before the hoisted factory runs.
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Hoisted mock objects ─────────────────────────────────────────────────
const fsMock = vi.hoisted(() => ({
  existsSync: vi.fn().mockReturnValue(false),
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
  unlinkSync: vi.fn(),
  readFileSync: vi.fn().mockReturnValue(Buffer.from("image-data")),
}));

const sharpInstanceMock = vi.hoisted(() => ({
  resize: vi.fn(),
  webp: vi.fn(),
  png: vi.fn(),
  toBuffer: vi.fn().mockResolvedValue(Buffer.from("compressed-webp")),
}));

const sharpMock = vi.hoisted(() => vi.fn());

// ─── Module mocks ─────────────────────────────────────────────────────────
vi.mock("fs", () => ({
  default: fsMock,
  existsSync: fsMock.existsSync,
  mkdirSync: fsMock.mkdirSync,
  writeFileSync: fsMock.writeFileSync,
  unlinkSync: fsMock.unlinkSync,
  readFileSync: fsMock.readFileSync,
}));

vi.mock("sharp", () => ({
  default: sharpMock,
}));

vi.mock("path", async () => {
  const actual = await vi.importActual<typeof import("path")>("path");
  return { default: actual, ...actual };
});

// Import AFTER mocks are registered
import { TemplateImageController } from "../../controllers/templateImageController";

// ─── Helpers ───────────────────────────────────────────────────────────────

function makeRes(): any {
  const res: any = { status: vi.fn(), json: vi.fn(), setHeader: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}

function makeReq(overrides?: {
  userId?: number | null;
  params?: any;
  file?: any;
}): any {
  return {
    userId: overrides?.userId !== undefined ? overrides.userId : 42,
    params: overrides?.params ?? {},
    file: overrides?.file ?? undefined,
  };
}

function makeFile(overrides?: Partial<{
  mimetype: string;
  size: number;
  buffer: Buffer;
  originalname: string;
}>) {
  return {
    mimetype: "image/jpeg",
    size: 1024,
    buffer: Buffer.from("fake-image"),
    originalname: "photo.jpg",
    ...overrides,
  };
}

function resetSharpChain() {
  sharpInstanceMock.resize.mockReturnValue(sharpInstanceMock);
  sharpInstanceMock.webp.mockReturnValue(sharpInstanceMock);
  sharpInstanceMock.png.mockReturnValue(sharpInstanceMock);
  sharpInstanceMock.toBuffer.mockResolvedValue(Buffer.from("compressed-webp"));
  sharpMock.mockReturnValue(sharpInstanceMock);
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("TemplateImageController", () => {
  let controller: TemplateImageController;

  beforeEach(() => {
    vi.clearAllMocks();
    // Re-apply defaults after clearAllMocks wipes them
    fsMock.existsSync.mockReturnValue(false);
    fsMock.readFileSync.mockReturnValue(Buffer.from("image-data"));
    resetSharpChain();
    controller = new TemplateImageController();
  });

  // ── upload ────────────────────────────────────────────────────────────────
  describe("upload", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.upload(makeReq({ userId: null }), res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("returns 400 when no file is attached", async () => {
      const res = makeRes();
      await controller.upload(makeReq({ file: undefined }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "No image file provided" });
    });

    it.each(["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"])(
      "accepts allowed MIME type: %s",
      async (mimetype) => {
        const res = makeRes();
        fsMock.existsSync.mockReturnValue(true);
        resetSharpChain();
        await controller.upload(makeReq({ file: makeFile({ mimetype }) }), res);
        expect(res.status).toHaveBeenCalledWith(200);
      }
    );

    it("returns 400 for disallowed MIME type", async () => {
      const res = makeRes();
      await controller.upload(makeReq({ file: makeFile({ mimetype: "application/pdf" }) }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.stringMatching(/invalid file type/i) })
      );
    });

    it("returns 400 for text/html MIME type", async () => {
      const res = makeRes();
      await controller.upload(makeReq({ file: makeFile({ mimetype: "text/html" }) }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 400 when file exceeds 10MB", async () => {
      const res = makeRes();
      const oversized = makeFile({ size: 10 * 1024 * 1024 + 1 });
      await controller.upload(makeReq({ file: oversized }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.stringMatching(/too large/i) })
      );
    });

    it("accepts file at exactly 10MB", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      const maxSize = makeFile({ size: 10 * 1024 * 1024 });
      await controller.upload(makeReq({ file: maxSize }), res);
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("creates user directory when it does not exist", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.upload(makeReq({ file: makeFile() }), res);
      expect(fsMock.mkdirSync).toHaveBeenCalledWith(
        expect.stringContaining("42"),
        { recursive: true }
      );
    });

    it("does not create directory when it already exists", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile() }), res);
      expect(fsMock.mkdirSync).not.toHaveBeenCalled();
    });

    it("compresses non-SVG images with sharp and saves as .webp", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile({ mimetype: "image/jpeg" }) }), res);
      expect(sharpMock).toHaveBeenCalledWith(expect.any(Buffer));
      expect(res.status).toHaveBeenCalledWith(200);
      const body = res.json.mock.calls[0][0];
      expect(body.url).toMatch(/\.webp$/);
    });

    it("does not compress SVG files and saves them as-is with .svg extension", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile({ mimetype: "image/svg+xml" }) }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      const body = res.json.mock.calls[0][0];
      expect(body.url).toMatch(/\.svg$/);
    });

    it("returns url, filename, originalSize, compressedSize, compressionRatio", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile({ size: 2048 }) }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      const body = res.json.mock.calls[0][0];
      expect(body).toHaveProperty("url");
      expect(body).toHaveProperty("filename");
      expect(body).toHaveProperty("originalSize", 2048);
      expect(body).toHaveProperty("compressedSize");
      expect(body).toHaveProperty("compressionRatio");
    });

    it("includes userId in the returned URL path", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ userId: 7, file: makeFile() }), res);
      const body = res.json.mock.calls[0][0];
      expect(body.url).toContain("/7/");
    });

    it("returns URL under /api/templates/images/", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile() }), res);
      const body = res.json.mock.calls[0][0];
      expect(body.url).toMatch(/^\/api\/templates\/images\//);
    });

    it("writes file to disk", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile() }), res);
      expect(fsMock.writeFileSync).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Buffer)
      );
    });

    it("returns compressionRatio of 0% when original file size is 0", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.upload(makeReq({ file: makeFile({ size: 0 }) }), res);
      const body = res.json.mock.calls[0][0];
      expect(body.compressionRatio).toBe("0%");
    });

    it("returns 500 on unexpected error", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      sharpMock.mockImplementationOnce(() => { throw new Error("sharp exploded"); });
      await controller.upload(makeReq({ file: makeFile() }), res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ── serve ──────────────────────────────────────────────────────────────────
  describe("serve", () => {
    it("returns 404 when file does not exist", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.serve(makeReq({ params: { userId: "42", filename: "photo.webp" } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: "Image not found" });
    });

    it("serves file with correct Content-Type for .webp", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.serve(makeReq({ params: { userId: "42", filename: "img.webp" } }), res);
      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/webp");
      expect(res.send).toHaveBeenCalled();
    });

    it.each([
      ["photo.png",  "image/png"],
      ["photo.jpg",  "image/jpeg"],
      ["photo.jpeg", "image/jpeg"],
      ["photo.gif",  "image/gif"],
      ["photo.svg",  "image/svg+xml"],
      ["photo.webp", "image/webp"],
    ])("sets correct Content-Type for %s → %s", async (filename, contentType) => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.serve(makeReq({ params: { userId: "42", filename } }), res);
      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", contentType);
    });

    it("sets Cache-Control to immutable for 1 year", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.serve(makeReq({ params: { userId: "42", filename: "img.png" } }), res);
      expect(res.setHeader).toHaveBeenCalledWith(
        "Cache-Control",
        "public, max-age=31536000, immutable"
      );
    });

    it("sends the file buffer", async () => {
      const buf = Buffer.from("real-image-bytes");
      fsMock.existsSync.mockReturnValue(true);
      fsMock.readFileSync.mockReturnValueOnce(buf);
      const res = makeRes();
      await controller.serve(makeReq({ params: { userId: "42", filename: "img.png" } }), res);
      expect(res.send).toHaveBeenCalledWith(buf);
    });

    it("uses application/octet-stream for unknown extension", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.serve(makeReq({ params: { userId: "42", filename: "file.xyz" } }), res);
      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "application/octet-stream");
    });

    it("sanitises filename to prevent path traversal", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.serve(
        makeReq({ params: { userId: "42", filename: "../../etc/passwd" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("sanitises userId to prevent path traversal", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.serve(
        makeReq({ params: { userId: "../admin", filename: "photo.png" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 500 on read error", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      fsMock.readFileSync.mockImplementationOnce(() => { throw new Error("disk error"); });
      await controller.serve(makeReq({ params: { userId: "42", filename: "img.png" } }), res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ── remove ─────────────────────────────────────────────────────────────────
  describe("remove", () => {
    it("returns 403 when userId does not match the file owner", async () => {
      const res = makeRes();
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "99", filename: "img.png" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: "Forbidden" });
    });

    it("deletes the file when userId matches and file exists", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "42", filename: "img.png" } }),
        res
      );
      expect(fsMock.unlinkSync).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ message: "Image deleted" });
    });

    it("returns 200 without calling unlinkSync when file does not exist (idempotent)", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "42", filename: "missing.png" } }),
        res
      );
      expect(fsMock.unlinkSync).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("sanitises filename to prevent path traversal on delete", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "42", filename: "../../etc/passwd" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(200);
      const checkedPath: string = fsMock.existsSync.mock.calls[0][0];
      expect(checkedPath).not.toContain("..");
    });

    it("compares userId as strings to handle numeric/string mismatch", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(false);
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "42", filename: "img.png" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("returns 500 on unexpected deletion error", async () => {
      const res = makeRes();
      fsMock.existsSync.mockReturnValue(true);
      fsMock.unlinkSync.mockImplementationOnce(() => { throw new Error("fs error"); });
      await controller.remove(
        makeReq({ userId: 42, params: { userId: "42", filename: "img.png" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});