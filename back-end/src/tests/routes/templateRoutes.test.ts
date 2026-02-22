// templateRoutes.test.ts
// Tests live at: src/tests/routes/templateRoutes.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

// ─── vi.hoisted: anything referenced inside a vi.mock() factory MUST be
//     created here. vi.mock calls are hoisted to the top of the file, so
//     regular const/let declarations are in the TDZ when the factory runs.
const { sampleTemplate, fsMock } = vi.hoisted(() => {
  const sampleTemplate = {
    id: 1,
    userId: 42,
    name: "Invoice",
    description: "desc",
    category: "finance",
    contentJson: { type: "doc", content: [] },
    placeholders: [
      { key: "clientName", label: "Client Name", type: "text", required: true, defaultValue: "", options: [] },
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

// ─── Module mocks (factories can safely reference hoisted vars) ────────────
vi.mock("fs", () => ({ default: fsMock, ...fsMock }));
vi.mock("sharp", () => ({ default: vi.fn() }));
vi.mock("../../config/logger.config", () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock the entire container. The controller stubs reference sampleTemplate
// which is now safely hoisted above.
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
      getStats: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        res.status(200).json({ total: 3, published: 1, draft: 2 });
      }),
      getById: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ template: sampleTemplate });
      }),
      update: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template updated successfully", template: sampleTemplate });
      }),
      delete: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template deleted successfully", template: sampleTemplate });
      }),
      duplicate: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(201).json({ message: "Template duplicated successfully", template: sampleTemplate });
      }),
      publish: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template published successfully", template: { ...sampleTemplate, isPublished: true } });
      }),
      unpublish: vi.fn(async (req: any, res: any) => {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        if (isNaN(parseInt(req.params.id, 10))) return res.status(400).json({ error: "Invalid template ID" });
        res.status(200).json({ message: "Template unpublished successfully", template: { ...sampleTemplate, isPublished: false } });
      }),
    },
  },
}));

// ─── Import router AFTER all mocks are registered ────────────────────────
import templateRouter from "../../routes/templateRoutes";

// ─── App factory ───────────────────────────────────────────────────────────

function buildApp(userId: number | null = 42) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => { req.userId = userId; next(); });
  app.use("/api/templates", templateRouter);
  return app;
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("templateRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fsMock.existsSync.mockReturnValue(false);
    fsMock.readFileSync.mockReturnValue(Buffer.from("img"));
  });

  // ── Authenticated CRUD ─────────────────────────────────────────────────────
  describe("authenticated requests", () => {
    it("POST /api/templates → 201", async () => {
      const res = await request(buildApp())
        .post("/api/templates")
        .send({ name: "Invoice", contentJson: {}, placeholders: [] });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Template created successfully");
    });

    it("GET /api/templates → 200 with templates array", async () => {
      const res = await request(buildApp()).get("/api/templates");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.templates)).toBe(true);
    });

    it("GET /api/templates/stats → 200 (resolved before /:id)", async () => {
      const res = await request(buildApp()).get("/api/templates/stats");
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ total: 3, published: 1, draft: 2 });
    });

    it("GET /api/templates/:id → 200 with template", async () => {
      const res = await request(buildApp()).get("/api/templates/1");
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("template");
    });

    it("PUT /api/templates/:id → 200 with updated template", async () => {
      const res = await request(buildApp()).put("/api/templates/1").send({ name: "Updated" });
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Template updated successfully");
    });

    it("DELETE /api/templates/:id → 200", async () => {
      const res = await request(buildApp()).delete("/api/templates/1");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Template deleted successfully");
    });

    it("POST /api/templates/:id/duplicate → 201", async () => {
      const res = await request(buildApp()).post("/api/templates/1/duplicate").send({ name: "Copy" });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Template duplicated successfully");
    });

    it("POST /api/templates/:id/publish → 200 with isPublished true", async () => {
      const res = await request(buildApp()).post("/api/templates/1/publish");
      expect(res.status).toBe(200);
      expect(res.body.template.isPublished).toBe(true);
    });

    it("POST /api/templates/:id/unpublish → 200 with isPublished false", async () => {
      const res = await request(buildApp()).post("/api/templates/1/unpublish");
      expect(res.status).toBe(200);
      expect(res.body.template.isPublished).toBe(false);
    });
  });

  // ── Unauthenticated → 401 ──────────────────────────────────────────────────
  describe("unauthenticated requests", () => {
    const unauthed = () => buildApp(null);

    it("GET /api/templates → 401", async () => {
      expect((await request(unauthed()).get("/api/templates")).status).toBe(401);
    });

    it("POST /api/templates → 401", async () => {
      expect((await request(unauthed()).post("/api/templates").send({})).status).toBe(401);
    });

    it("GET /api/templates/1 → 401", async () => {
      expect((await request(unauthed()).get("/api/templates/1")).status).toBe(401);
    });

    it("PUT /api/templates/1 → 401", async () => {
      expect((await request(unauthed()).put("/api/templates/1").send({})).status).toBe(401);
    });

    it("DELETE /api/templates/1 → 401", async () => {
      expect((await request(unauthed()).delete("/api/templates/1")).status).toBe(401);
    });

    it("POST /api/templates/1/publish → 401", async () => {
      expect((await request(unauthed()).post("/api/templates/1/publish")).status).toBe(401);
    });

    it("GET /api/templates/stats → 401", async () => {
      expect((await request(unauthed()).get("/api/templates/stats")).status).toBe(401);
    });
  });

  // ── Invalid IDs → 400 ──────────────────────────────────────────────────────
  describe("invalid template IDs", () => {
    it("GET /api/templates/abc → 400", async () => {
      const res = await request(buildApp()).get("/api/templates/abc");
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid template ID");
    });

    it("PUT /api/templates/xyz → 400", async () => {
      expect((await request(buildApp()).put("/api/templates/xyz").send({})).status).toBe(400);
    });

    it("DELETE /api/templates/nope → 400", async () => {
      expect((await request(buildApp()).delete("/api/templates/nope")).status).toBe(400);
    });

    it("POST /api/templates/abc/duplicate → 400", async () => {
      expect((await request(buildApp()).post("/api/templates/abc/duplicate")).status).toBe(400);
    });

    it("POST /api/templates/abc/publish → 400", async () => {
      expect((await request(buildApp()).post("/api/templates/abc/publish")).status).toBe(400);
    });

    it("POST /api/templates/abc/unpublish → 400", async () => {
      expect((await request(buildApp()).post("/api/templates/abc/unpublish")).status).toBe(400);
    });
  });

  // ── Image endpoints ────────────────────────────────────────────────────────
  describe("image endpoints", () => {
    it("GET /api/templates/images/:userId/:filename → 404 for missing file", async () => {
      fsMock.existsSync.mockReturnValue(false);
      const res = await request(buildApp()).get("/api/templates/images/42/missing.png");
      expect(res.status).toBe(404);
    });

    it("DELETE /api/templates/images/:userId/:filename → 403 when userId mismatch", async () => {
      const res = await request(buildApp(42)).delete("/api/templates/images/99/file.png");
      expect(res.status).toBe(403);
    });

    it("DELETE /api/templates/images/:userId/:filename → 200 when file missing (idempotent)", async () => {
      fsMock.existsSync.mockReturnValue(false);
      const res = await request(buildApp(42)).delete("/api/templates/images/42/file.png");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Image deleted");
    });

    it("POST /api/templates/images/upload → 400 when no file attached", async () => {
      const res = await request(buildApp()).post("/api/templates/images/upload");
      expect(res.status).toBe(400);
    });

    it("POST /api/templates/images/upload → 401 when unauthenticated", async () => {
      const res = await request(buildApp(null)).post("/api/templates/images/upload");
      expect(res.status).toBe(401);
    });
  });

  // ── Route ordering sanity ──────────────────────────────────────────────────
  describe("route ordering", () => {
    it("/stats is resolved before /:id (not treated as id='stats')", async () => {
      // Would return 400 "Invalid template ID" if /:id caught it first
      const res = await request(buildApp()).get("/api/templates/stats");
      expect(res.status).toBe(200);
    });

    it("image routes are not swallowed by /:id", async () => {
      // /images/upload must hit the image controller (400 no file), not the /:id handler
      const res = await request(buildApp()).post("/api/templates/images/upload");
      expect(res.status).not.toBe(404);
    });
  });
});