
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../container", () => ({
  container: {
    templateService: {
      createTemplate: vi.fn(),
      getTemplate: vi.fn(),
      getUserTemplates: vi.fn(),
      updateTemplate: vi.fn(),
      deleteTemplate: vi.fn(),
      duplicateTemplate: vi.fn(),
      publishTemplate: vi.fn(),
      unpublishTemplate: vi.fn(),
      exportTemplate: vi.fn(),
      getTemplateStats: vi.fn(),
      getPlaceholdersByDocxFilename: vi.fn(),
    },
  },
}));

import { TemplateController } from "../../controllers/templateController";
import type { Template } from "../../repositories/templateRepository";
import type { PlaceholderField } from "../../dto/templateDTO";


const validPlaceholder: PlaceholderField = {
  key: "clientName",
  label: "Client Name",
  type: "text",
  required: true,
  defaultValue: "",
  options: [],
};

const sampleTemplate: Template = {
  id: 1,
  userId: 42,
  name: "Invoice",
  description: "desc",
  category: "finance",
  contentJson: { type: "doc", content: [] },
  placeholders: [validPlaceholder],
  isPublished: false,
  createdAt: new Date("2024-01-01"),
  updatedAt: new Date("2024-01-02"),
};

function makeReq(overrides?: {
  params?: any;
  body?: any;
  userId?: number | null;
}): any {
  return {
    userId: overrides?.userId !== undefined ? overrides.userId : 42,
    params: overrides?.params ?? {},
    body: overrides?.body ?? {},
  };
}

function makeRes(): any {
  const res: any = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("TemplateController", () => {
  let controller: TemplateController;
  let svc: any;

  beforeEach(async () => {
    const { container } = await import("../../container");
    svc = container.templateService;
    vi.clearAllMocks();

    svc.createTemplate.mockResolvedValue(sampleTemplate);
    svc.getTemplate.mockResolvedValue(sampleTemplate);
    svc.getUserTemplates.mockResolvedValue([sampleTemplate]);
    svc.updateTemplate.mockResolvedValue(sampleTemplate);
    svc.deleteTemplate.mockResolvedValue(sampleTemplate);
    svc.duplicateTemplate.mockResolvedValue({ ...sampleTemplate, name: "Invoice (copy)" });
    svc.publishTemplate.mockResolvedValue({ ...sampleTemplate, isPublished: true });
    svc.unpublishTemplate.mockResolvedValue({ ...sampleTemplate, isPublished: false });
    svc.exportTemplate.mockResolvedValue({ ...sampleTemplate, isPublished: true });
    svc.getTemplateStats.mockResolvedValue({ total: 3, published: 1, draft: 2 });
    svc.getPlaceholdersByDocxFilename.mockResolvedValue([validPlaceholder]);

    controller = new TemplateController();
  });

  // ── create ─────────────────────────────────────────────────────────────────
  describe("create", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.create(makeReq({ userId: null }), res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("returns 201 with template on success", async () => {
      const res = makeRes();
      await controller.create(
        makeReq({ body: { name: "Invoice", contentJson: {}, placeholders: [] } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template created successfully",
        template: sampleTemplate,
      });
    });

    it("passes body fields to the service", async () => {
      const res = makeRes();
      const body = {
        name: "T",
        description: "D",
        category: "legal",
        contentJson: {},
        placeholders: [],
        isPublished: true,
      };
      await controller.create(makeReq({ body }), res);
      expect(svc.createTemplate).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ name: "T", description: "D", isPublished: true })
      );
    });

    it("defaults placeholders to [] when not provided in body", async () => {
      const res = makeRes();
      await controller.create(makeReq({ body: { name: "T", contentJson: {} } }), res);
      expect(svc.createTemplate).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ placeholders: [] })
      );
    });

    it("returns 400 with error message on service error", async () => {
      svc.createTemplate.mockRejectedValueOnce(new Error("Name required"));
      const res = makeRes();
      await controller.create(makeReq({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Name required" });
    });

    it("returns 400 with 'Unknown error' for non-Error throws", async () => {
      svc.createTemplate.mockRejectedValueOnce("string error");
      const res = makeRes();
      await controller.create(makeReq({ body: {} }), res);
      expect(res.json).toHaveBeenCalledWith({ error: "Unknown error" });
    });
  });

  // ── getAll ─────────────────────────────────────────────────────────────────
  describe("getAll", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.getAll(makeReq({ userId: null }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 200 with templates array", async () => {
      const res = makeRes();
      await controller.getAll(makeReq(), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ templates: [sampleTemplate] });
    });

    it("passes userId to service", async () => {
      const res = makeRes();
      await controller.getAll(makeReq({ userId: 99 }), res);
      expect(svc.getUserTemplates).toHaveBeenCalledWith(99);
    });

    it("returns 500 on unexpected service error", async () => {
      svc.getUserTemplates.mockRejectedValueOnce(new Error("DB down"));
      const res = makeRes();
      await controller.getAll(makeReq(), res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: "DB down" });
    });
  });

  // ── getById ────────────────────────────────────────────────────────────────
  describe("getById", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.getById(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.getById(makeReq({ params: { id: "abc" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("returns 404 when template not found", async () => {
      svc.getTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.getById(makeReq({ params: { id: "999" } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 200 with template on success", async () => {
      const res = makeRes();
      await controller.getById(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ template: sampleTemplate });
    });

    it("passes parsed integer id to service", async () => {
      const res = makeRes();
      await controller.getById(makeReq({ params: { id: "7" } }), res);
      expect(svc.getTemplate).toHaveBeenCalledWith(7, 42);
    });

    it("returns 500 on service error", async () => {
      svc.getTemplate.mockRejectedValueOnce(new Error("fail"));
      const res = makeRes();
      await controller.getById(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ── update ─────────────────────────────────────────────────────────────────
  describe("update", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.update(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.update(makeReq({ params: { id: "bad" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when template not found", async () => {
      svc.updateTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.update(makeReq({ params: { id: "999" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 200 with updated template", async () => {
      const res = makeRes();
      await controller.update(
        makeReq({ params: { id: "1" }, body: { name: "Updated" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template updated successfully",
        template: sampleTemplate,
      });
    });

    it("returns 400 on service error", async () => {
      svc.updateTemplate.mockRejectedValueOnce(new Error("Duplicate name"));
      const res = makeRes();
      await controller.update(makeReq({ params: { id: "1" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ── delete ─────────────────────────────────────────────────────────────────
  describe("delete", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.delete(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.delete(makeReq({ params: { id: "nope" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when template not found", async () => {
      svc.deleteTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.delete(makeReq({ params: { id: "999" } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 200 with deleted template on success", async () => {
      const res = makeRes();
      await controller.delete(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template deleted successfully",
        template: sampleTemplate,
      });
    });

    it("returns 500 on service error", async () => {
      svc.deleteTemplate.mockRejectedValueOnce(new Error("fail"));
      const res = makeRes();
      await controller.delete(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ── duplicate ──────────────────────────────────────────────────────────────
  describe("duplicate", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.duplicate(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.duplicate(makeReq({ params: { id: "abc" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 201 with duplicated template", async () => {
      const res = makeRes();
      await controller.duplicate(
        makeReq({ params: { id: "1" }, body: { name: "Copy" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template duplicated successfully",
        template: expect.objectContaining({ name: "Invoice (copy)" }),
      });
    });

    it("passes custom name from body to service", async () => {
      const res = makeRes();
      await controller.duplicate(
        makeReq({ params: { id: "1" }, body: { name: "My Copy" } }),
        res
      );
      expect(svc.duplicateTemplate).toHaveBeenCalledWith(1, 42, "My Copy");
    });

    it("returns 400 on service error", async () => {
      svc.duplicateTemplate.mockRejectedValueOnce(new Error("Not found"));
      const res = makeRes();
      await controller.duplicate(makeReq({ params: { id: "999" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ── publish ────────────────────────────────────────────────────────────────
  describe("publish", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.publish(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.publish(makeReq({ params: { id: "abc" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when template not found", async () => {
      svc.publishTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.publish(makeReq({ params: { id: "999" } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 200 with published template", async () => {
      const res = makeRes();
      await controller.publish(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template published successfully",
        template: expect.objectContaining({ isPublished: true }),
      });
    });

    it("returns 400 on service error", async () => {
      svc.publishTemplate.mockRejectedValueOnce(new Error("fail"));
      const res = makeRes();
      await controller.publish(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ── unpublish ──────────────────────────────────────────────────────────────
  describe("unpublish", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.unpublish(makeReq({ userId: null, params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.unpublish(makeReq({ params: { id: "abc" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when template not found", async () => {
      svc.unpublishTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.unpublish(makeReq({ params: { id: "999" } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 200 with unpublished template", async () => {
      const res = makeRes();
      await controller.unpublish(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template unpublished successfully",
        template: expect.objectContaining({ isPublished: false }),
      });
    });

    it("returns 400 on service error", async () => {
      svc.unpublishTemplate.mockRejectedValueOnce(new Error("fail"));
      const res = makeRes();
      await controller.unpublish(makeReq({ params: { id: "1" } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ── export ─────────────────────────────────────────────────────────────────
  describe("export", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.export(makeReq({ userId: null, params: { id: "1" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("returns 400 for non-numeric id", async () => {
      const res = makeRes();
      await controller.export(makeReq({ params: { id: "bad" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("returns 404 when template not found", async () => {
      svc.exportTemplate.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.export(makeReq({ params: { id: "999" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: "Template not found" });
    });

    it("passes relativePath to service and returns 200 on success", async () => {
      const res = makeRes();
      await controller.export(
        makeReq({ params: { id: "1" }, body: { relativePath: "team/folder" } }),
        res
      );
      expect(svc.exportTemplate).toHaveBeenCalledWith(1, 42, "team/folder");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Template exported successfully",
        template: expect.objectContaining({ isPublished: true }),
      });
    });

    it("returns 400 on service error", async () => {
      svc.exportTemplate.mockRejectedValueOnce(new Error("export failed"));
      const res = makeRes();
      await controller.export(makeReq({ params: { id: "1" }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: "export failed" });
    });
  });

  // ── getStats ───────────────────────────────────────────────────────────────
  describe("getStats", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.getStats(makeReq({ userId: null }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 200 with stats", async () => {
      const res = makeRes();
      await controller.getStats(makeReq(), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ total: 3, published: 1, draft: 2 });
    });

    it("passes userId to service", async () => {
      const res = makeRes();
      await controller.getStats(makeReq({ userId: 77 }), res);
      expect(svc.getTemplateStats).toHaveBeenCalledWith(77);
    });

    it("returns 500 on service error", async () => {
      svc.getTemplateStats.mockRejectedValueOnce(new Error("fail"));
      const res = makeRes();
      await controller.getStats(makeReq(), res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ── getPlaceholdersByFilename ──────────────────────────────────────────────
  describe("getPlaceholdersByFilename", () => {
    it("returns 401 when userId is missing", async () => {
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ userId: null, params: { filename: "invoice.docx" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: "Unauthorized" });
      expect(svc.getPlaceholdersByDocxFilename).not.toHaveBeenCalled();
    });

    it("returns 200 with found:true when service returns placeholders", async () => {
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "invoice.docx" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        found: true,
        isBuilderTemplate: true,
        placeholders: [validPlaceholder],
      });
    });

    it("returns 200 with found:false when service returns null", async () => {
      svc.getPlaceholdersByDocxFilename.mockResolvedValueOnce(null);
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "unknown.docx" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        found: false,
        isBuilderTemplate: false,
        placeholders: [],
      });
    });

    it("URI-decodes the filename before passing it to the service", async () => {
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "my%20invoice.docx" } }),
        res
      );
      expect(svc.getPlaceholdersByDocxFilename).toHaveBeenCalledWith(42, "my invoice.docx");
    });

    it("passes a plain (non-encoded) filename unchanged", async () => {
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "report.docx" } }),
        res
      );
      expect(svc.getPlaceholdersByDocxFilename).toHaveBeenCalledWith(42, "report.docx");
    });

    it("passes the correct userId to the service", async () => {
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ userId: 77, params: { filename: "contract.docx" } }),
        res
      );
      expect(svc.getPlaceholdersByDocxFilename).toHaveBeenCalledWith(77, "contract.docx");
    });

    it("returns 500 with the error message when service throws an Error", async () => {
      svc.getPlaceholdersByDocxFilename.mockRejectedValueOnce(new Error("DB failure"));
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "invoice.docx" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: "DB failure" });
    });

    it("returns 500 with 'Unknown error' for non-Error throws", async () => {
      svc.getPlaceholdersByDocxFilename.mockRejectedValueOnce("oops");
      const res = makeRes();
      await controller.getPlaceholdersByFilename(
        makeReq({ params: { filename: "invoice.docx" } }),
        res
      );
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: "Unknown error" });
    });
  });
});
