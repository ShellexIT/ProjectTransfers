// templateRoutes.test.ts
// Tests live at: src/tests/routes/templateRoutes.test.ts
//
// Critical: templateRoutes.ts calls .bind() on every templateController method
// at module-load time. Any missing method in the mock causes:
//   TypeError: Cannot read properties of undefined (reading 'bind')
// before any test runs. All 10 methods must be present in vi.hoisted().

import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

// ─── vi.hoisted ────────────────────────────────────────────────────────────
// All values referenced inside vi.mock() factories must be declared here.
// vi.mock calls are hoisted above all imports, so regular declarations would
// be in the TDZ when the factories run.

const { sampleTemplate, fsMock } = vi.hoisted(() => {
  const sampleTemplate = {
    id: 1,
    userId: 42,
    name: "Invoice",
    description: "A sample invoice template",
    category: "finance",
    contentJson: { type: "doc", content: [] },
    placeholders: [
      {
        key: "clientName",
        label: "Client Name",
        type: "text",
        required: true,
        defaultValue: "",
        options: [],
      },
    ],
    isPublished: false,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-02"),
  };

  const fsMock = {
    existsSync: vi.fn().mockReturnValue(false),
    mkdirSync: vi.fn(),
    writeFileSync: vi.fn(),
    unlinkSync: vi.fn(),
    readFileSync: vi.fn().mockReturnValue(Buffer.from("img")),
  };

  return { sampleTemplate, fsMock };
});

// ─── Module mocks ──────────────────────────────────────────────────────────

vi.mock("fs", () => ({ default: fsMock, ...fsMock }));
vi.mock("sharp", () => ({ default: vi.fn() }));
vi.mock("../../config/logger.config", () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// All 10 controller methods that templateRoutes.ts binds at load time must
// exist here. Omitting any one causes the entire test file to crash.
vi.mock("../../container", () => ({
  container: {
    templateService: {},
    templateController: {
      create: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(201).json({ message: "Template created successfully", template: sampleTemplate });
      }),

      getAll: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(200).json({ templates: [sampleTemplate] });
      }),

      getById: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ template: sampleTemplate });
      }),

      update: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template updated successfully", template: sampleTemplate });
      }),

      delete: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template deleted successfully", template: sampleTemplate });
      }),

      duplicate: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(201).json({ message: "Template duplicated successfully", template: sampleTemplate });
      }),

      publish: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({
          message: "Template published successfully",
          template: { ...sampleTemplate, isPublished: true },
        });
      }),

      unpublish: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({
          message: "Template unpublished successfully",
          template: { ...sampleTemplate, isPublished: false },
        });
      }),

      export: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({
          message: "Template exported successfully",
          template: { ...sampleTemplate, isPublished: true },
        });
      }),

      getStats: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(200).json({ total: 3, published: 1, draft: 2 });
      }),

      getPlaceholdersByFilename: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(200).json({
          found: true,
          isBuilderTemplate: true,
          placeholders: sampleTemplate.placeholders,
        });
      }),
    },
    lockedTemplateController: {
      create: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (!req.file) return res.status(400).json({ error: "Template file is required" });
        res.status(201).json({ template: { id: 1 } });
      }),
      getAll: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(200).json({ templates: [] });
      }),
      getById: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ template: { id: 1 } });
      }),
      download: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).send(Buffer.from("docx"));
      }),
      updatePlaceholders: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ template: { id: 1 } });
      }),
      delete: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10)))
          return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Deleted" });
      }),
    },
  },
}));

// ─── Import router AFTER mocks are registered ──────────────────────────────
import templateRouter from "../../routes/templateRoutes";

// ─── App factory ───────────────────────────────────────────────────────────

function buildApp(userId: number | null = 42) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.userId = userId;
    next();
  });
  app.use("/api/templates", templateRouter);
  return app;
}

const authed = () => buildApp(42);
const unauthed = () => buildApp(null);

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("templateRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fsMock.existsSync.mockReturnValue(false);
    fsMock.readFileSync.mockReturnValue(Buffer.from("img"));
  });

  // ── POST / ────────────────────────────────────────────────────────────────
  describe("POST /api/templates", () => {
    it("201 with created template when authenticated", async () => {
      const res = await request(authed())
        .post("/api/templates")
        .send({ name: "Invoice", contentJson: {}, placeholders: [] });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Template created successfully");
      expect(res.body.template).toMatchObject({ id: 1, name: "Invoice" });
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).post("/api/templates").send({});
      expect(res.status).toBe(401);
    });
  });

  // ── GET / ─────────────────────────────────────────────────────────────────
  describe("GET /api/templates", () => {
    it("200 with templates array when authenticated", async () => {
      const res = await request(authed()).get("/api/templates");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.templates)).toBe(true);
      expect(res.body.templates).toHaveLength(1);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).get("/api/templates");
      expect(res.status).toBe(401);
    });
  });

  // ── GET /stats ────────────────────────────────────────────────────────────
  describe("GET /api/templates/stats", () => {
    it("200 with stats object when authenticated", async () => {
      const res = await request(authed()).get("/api/templates/stats");
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ total: 3, published: 1, draft: 2 });
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).get("/api/templates/stats");
      expect(res.status).toBe(401);
    });

    it("is resolved before /:id (not treated as id='stats')", async () => {
      // If route ordering were wrong this would return 400 "Invalid template ID"
      const res = await request(authed()).get("/api/templates/stats");
      expect(res.status).toBe(200);
    });
  });

  // ── GET /placeholders-by-filename/:filename ───────────────────────────────
  describe("GET /api/templates/placeholders-by-filename/:filename", () => {
    it("200 with placeholders payload when authenticated", async () => {
      const res = await request(authed()).get(
        "/api/templates/placeholders-by-filename/invoice.docx"
      );
      expect(res.status).toBe(200);
      expect(res.body.found).toBe(true);
      expect(res.body.isBuilderTemplate).toBe(true);
      expect(Array.isArray(res.body.placeholders)).toBe(true);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).get(
        "/api/templates/placeholders-by-filename/invoice.docx"
      );
      expect(res.status).toBe(401);
    });

    it("is not intercepted by /:id — route ordering is correct", async () => {
      // If /:id matched first, 'placeholders-by-filename' would be a non-numeric
      // id causing 400. Correct ordering returns 200.
      const res = await request(authed()).get(
        "/api/templates/placeholders-by-filename/invoice.docx"
      );
      expect(res.status).not.toBe(400);
      expect(res.status).toBe(200);
    });

    it("handles URL-encoded filenames (spaces encoded as %20) without 404", async () => {
      const res = await request(authed()).get(
        "/api/templates/placeholders-by-filename/my%20invoice.docx"
      );
      expect(res.status).not.toBe(404);
      expect(res.status).toBe(200);
    });

    it("handles filenames with hyphens without 404", async () => {
      const res = await request(authed()).get(
        "/api/templates/placeholders-by-filename/rapport-2024.docx"
      );
      expect(res.status).not.toBe(404);
    });
  });

  // ── GET /:id ──────────────────────────────────────────────────────────────
  describe("GET /api/templates/:id", () => {
    it("200 with template when authenticated", async () => {
      const res = await request(authed()).get("/api/templates/1");
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("template");
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).get("/api/templates/abc");
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid template ID");
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).get("/api/templates/1");
      expect(res.status).toBe(401);
    });
  });

  // ── PUT /:id ──────────────────────────────────────────────────────────────
  describe("PUT /api/templates/:id", () => {
    it("200 with updated template when authenticated", async () => {
      const res = await request(authed()).put("/api/templates/1").send({ name: "Updated" });
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Template updated successfully");
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).put("/api/templates/xyz").send({});
      expect(res.status).toBe(400);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).put("/api/templates/1").send({});
      expect(res.status).toBe(401);
    });
  });

  // ── DELETE /:id ───────────────────────────────────────────────────────────
  describe("DELETE /api/templates/:id", () => {
    it("200 with deleted template when authenticated", async () => {
      const res = await request(authed()).delete("/api/templates/1");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Template deleted successfully");
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).delete("/api/templates/nope");
      expect(res.status).toBe(400);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).delete("/api/templates/1");
      expect(res.status).toBe(401);
    });
  });

  // ── POST /:id/duplicate ───────────────────────────────────────────────────
  describe("POST /api/templates/:id/duplicate", () => {
    it("201 with duplicated template when authenticated", async () => {
      const res = await request(authed())
        .post("/api/templates/1/duplicate")
        .send({ name: "Invoice Copy" });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Template duplicated successfully");
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).post("/api/templates/abc/duplicate").send({});
      expect(res.status).toBe(400);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).post("/api/templates/1/duplicate").send({});
      expect(res.status).toBe(401);
    });
  });

  // ── POST /:id/publish ─────────────────────────────────────────────────────
  describe("POST /api/templates/:id/publish", () => {
    it("200 with isPublished=true when authenticated", async () => {
      const res = await request(authed()).post("/api/templates/1/publish");
      expect(res.status).toBe(200);
      expect(res.body.template.isPublished).toBe(true);
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).post("/api/templates/abc/publish");
      expect(res.status).toBe(400);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).post("/api/templates/1/publish");
      expect(res.status).toBe(401);
    });
  });

  // ── POST /:id/unpublish ───────────────────────────────────────────────────
  describe("POST /api/templates/:id/unpublish", () => {
    it("200 with isPublished=false when authenticated", async () => {
      const res = await request(authed()).post("/api/templates/1/unpublish");
      expect(res.status).toBe(200);
      expect(res.body.template.isPublished).toBe(false);
    });

    it("400 for non-numeric id", async () => {
      const res = await request(authed()).post("/api/templates/abc/unpublish");
      expect(res.status).toBe(400);
    });

    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).post("/api/templates/1/unpublish");
      expect(res.status).toBe(401);
    });
  });

  // ── Image: GET /images/:userId/:filename ──────────────────────────────────
  describe("GET /api/templates/images/:userId/:filename", () => {
    it("200 and serves file when it exists", async () => {
      fsMock.existsSync.mockReturnValue(true);
      fsMock.readFileSync.mockReturnValue(Buffer.from("fake-image-data"));
      const res = await request(authed()).get("/api/templates/images/42/photo.webp");
      expect(res.status).toBe(200);
    });

    it("404 when file does not exist", async () => {
      fsMock.existsSync.mockReturnValue(false);
      const res = await request(authed()).get("/api/templates/images/42/missing.webp");
      expect(res.status).toBe(404);
    });
  });

  // ── Image: DELETE /images/:userId/:filename ───────────────────────────────
  describe("DELETE /api/templates/images/:userId/:filename", () => {
    it("200 (idempotent) when file does not exist", async () => {
      fsMock.existsSync.mockReturnValue(false);
      const res = await request(authed()).delete("/api/templates/images/42/file.png");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Image deleted");
    });

    it("200 and unlinks file when it exists", async () => {
      fsMock.existsSync.mockReturnValue(true);
      const res = await request(authed()).delete("/api/templates/images/42/file.png");
      expect(res.status).toBe(200);
      expect(fsMock.unlinkSync).toHaveBeenCalledTimes(1);
    });

    it("403 when userId in path does not match authenticated user", async () => {
      const res = await request(buildApp(42)).delete("/api/templates/images/99/file.png");
      expect(res.status).toBe(403);
    });
  });

  // ── Image: POST /images/upload ────────────────────────────────────────────
  describe("POST /api/templates/images/upload", () => {
    it("401 when unauthenticated", async () => {
      const res = await request(unauthed()).post("/api/templates/images/upload");
      expect(res.status).toBe(401);
    });

    it("400 when no file is attached", async () => {
      const res = await request(authed()).post("/api/templates/images/upload");
      expect(res.status).toBe(400);
    });

    it("is not swallowed by /:id (returns 400/401, not 404)", async () => {
      const res = await request(authed()).post("/api/templates/images/upload");
      expect(res.status).not.toBe(404);
    });
  });

  // ── Locked Templates ─────────────────────────────────────────────────────
  describe("Locked template routes", () => {
    it("POST /api/templates/locked accepts .docx uploads", async () => {
      const res = await request(authed())
        .post("/api/templates/locked")
        .attach("file", Buffer.from("docx content"), "template.docx");

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ template: { id: 1 } });
    });

    it("POST /api/templates/locked rejects non-docx uploads via multer filter", async () => {
      const res = await request(authed())
        .post("/api/templates/locked")
        .attach("file", Buffer.from("plain text"), "template.txt");

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Template file is required" });
    });

    it("GET /api/templates/locked calls locked getAll", async () => {
      const res = await request(authed()).get("/api/templates/locked");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ templates: [] });
    });

    it("GET /api/templates/locked/:id calls locked getById", async () => {
      const res = await request(authed()).get("/api/templates/locked/1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ template: { id: 1 } });
    });

    it("GET /api/templates/locked/:id/download calls locked download", async () => {
      const res = await request(authed()).get("/api/templates/locked/1/download");
      expect(res.status).toBe(200);
    });

    it("PUT /api/templates/locked/:id/placeholders calls locked update", async () => {
      const res = await request(authed())
        .put("/api/templates/locked/1/placeholders")
        .send({ placeholders: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ template: { id: 1 } });
    });

    it("DELETE /api/templates/locked/:id calls locked delete", async () => {
      const res = await request(authed()).delete("/api/templates/locked/1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: "Deleted" });
    });
  });
});
