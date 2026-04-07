import { describe, it, expect, vi, beforeEach } from "vitest";
import type { LockedPlaceholder } from "../../repositories/lockedTemplateRepository";

// Mock logger FIRST at module level
vi.mock("../../config/logger.config", () => ({
  default: {
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock container SECOND at module level with mocked service
vi.mock("../../container", () => {
  const mockLockedTemplateService = {
    createLockedTemplate: vi.fn(),
    getLockedTemplates: vi.fn(),
    getLockedTemplate: vi.fn(),
    updateLockedTemplatePlaceholders: vi.fn(),
    deleteLockedTemplate: vi.fn(),
  };

  return {
    container: {
      lockedTemplateService: mockLockedTemplateService,
    },
  };
});

// THEN import the controller
import { LockedTemplateController } from "../../controllers/lockedTemplateController";
import { container } from "../../container";

describe("LockedTemplateController", () => {
  let controller: LockedTemplateController;
  let mockRes: any;

  const samplePlaceholder: LockedPlaceholder = {
    key: "clientName",
    label: "Client Name",
    type: "text",
    required: true,
    options: [],
  };

  const sampleTemplate = {
    id: 1,
    userId: 42,
    name: "Invoice",
    originalFilename: "invoice.docx",
    placeholders: [samplePlaceholder],
    templateBlob: Buffer.from("docx content"),
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-02"),
  };

  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks();

    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
      setHeader: vi.fn().mockReturnThis(),
    };
    controller = new LockedTemplateController();
  });

  // Extract mocked service from container for convenient access in tests
  const getMockService = () => (container.lockedTemplateService as any);

  const createMockReq = (overrides = {}) => ({
    userId: 42,
    file: {
      originalname: "template.docx",
      buffer: Buffer.from("docx content"),
    },
    body: {},
    params: {},
    ...overrides,
  });

  describe("create", () => {
    it("should create a locked template with valid inputs", async () => {
      const req: any = createMockReq({
        body: {
          name: "Invoice Template",
          placeholders: JSON.stringify([samplePlaceholder]),
        },
      });

      getMockService().createLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.create(req, mockRes);

      expect(getMockService().createLockedTemplate).toHaveBeenCalledWith(
        42,
        "Invoice Template",
        "template.docx",
        req.file.buffer,
        [samplePlaceholder]
      );
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ template: sampleTemplate });
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({ userId: undefined });

      await controller.create(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return 400 when file is missing", async () => {
      const req: any = createMockReq({ file: undefined });

      await controller.create(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Template file is required" });
    });

    it("should use filename as name when name is empty", async () => {
      const req: any = createMockReq({
        body: { placeholders: JSON.stringify([]) },
      });

      getMockService().createLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.create(req, mockRes);

      expect(getMockService().createLockedTemplate).toHaveBeenCalledWith(
        42,
        "template",
        "template.docx",
        expect.anything(),
        expect.anything()
      );
    });

    it("should strip .docx extension from filename when used as name", async () => {
      const req: any = createMockReq({
        file: { originalname: "myfile.docx", buffer: Buffer.from("content") },
        body: { placeholders: JSON.stringify([]) },
      });

      getMockService().createLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.create(req, mockRes);

      expect(getMockService().createLockedTemplate).toHaveBeenCalledWith(
        42,
        "myfile",
        "myfile.docx",
        expect.anything(),
        expect.anything()
      );
    });

    it("should parse placeholders JSON from request body", async () => {
      const req: any = createMockReq({
        body: {
          name: "Test",
          placeholders: JSON.stringify([samplePlaceholder]),
        },
      });

      getMockService().createLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.create(req, mockRes);

      expect(getMockService().createLockedTemplate).toHaveBeenCalledWith(
        42,
        "Test",
        expect.anything(),
        expect.anything(),
        [samplePlaceholder]
      );
    });

    it("should return 400 when service throws error", async () => {
      const req: any = createMockReq({
        body: { name: "Test", placeholders: "[]" },
      });

      const error = new Error("Validation failed");
      getMockService().createLockedTemplate.mockRejectedValueOnce(error);

      await controller.create(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Validation failed" });
    });

    it("should handle non-Error exceptions", async () => {
      const req: any = createMockReq({
        body: { name: "Test", placeholders: "[]" },
      });

      getMockService().createLockedTemplate.mockRejectedValueOnce("Unknown error");

      await controller.create(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Error loading or creating locked template" });
    });

    it("should use default placeholders when not provided", async () => {
      const req: any = createMockReq({
        body: { name: "Test" },
      });

      getMockService().createLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.create(req, mockRes);

      expect(getMockService().createLockedTemplate).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
        []
      );
    });
  });

  describe("getAll", () => {
    it("should return all locked templates for user", async () => {
      const req: any = createMockReq();
      getMockService().getLockedTemplates.mockResolvedValueOnce([sampleTemplate]);

      await controller.getAll(req, mockRes);

      expect(getMockService().getLockedTemplates).toHaveBeenCalledWith(42);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ templates: [sampleTemplate] });
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({ userId: undefined });

      await controller.getAll(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return empty array when user has no templates", async () => {
      const req: any = createMockReq();
      getMockService().getLockedTemplates.mockResolvedValueOnce([]);

      await controller.getAll(req, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith({ templates: [] });
    });

    it("should return 500 when service throws error", async () => {
      const req: any = createMockReq();
      getMockService().getLockedTemplates.mockRejectedValueOnce(new Error("Database error"));

      await controller.getAll(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Database error" });
    });

    it("should handle non-Error exceptions", async () => {
      const req: any = createMockReq();
      getMockService().getLockedTemplates.mockRejectedValueOnce("Unknown");

      await controller.getAll(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unknown authentication error" });
    });
  });

  describe("getById", () => {
    it("should return a locked template by id", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.getById(req, mockRes);

      expect(getMockService().getLockedTemplate).toHaveBeenCalledWith(42, 1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        template: {
          id: 1,
          name: "Invoice",
          originalFilename: "invoice.docx",
          placeholders: [samplePlaceholder],
          createdAt: sampleTemplate.createdAt,
          updatedAt: sampleTemplate.updatedAt,
        },
      });
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({ userId: undefined, params: { id: "1" } });

      await controller.getById(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return 400 when id is invalid", async () => {
      const req: any = createMockReq({ params: { id: "invalid" } });

      await controller.getById(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("should return 404 when template not found", async () => {
      const req: any = createMockReq({ params: { id: "999" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(null);

      await controller.getById(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Template not found" });
    });

    it("should return 500 when service throws error", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockRejectedValueOnce(new Error("Database error"));

      await controller.getById(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Database error" });
    });

    it("should exclude templateBlob from response", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.getById(req, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          template: expect.not.objectContaining({ templateBlob: expect.anything() }),
        })
      );
    });
  });

  describe("download", () => {
    it("should download a locked template", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(sampleTemplate);

      await controller.download(req, mockRes);

      expect(getMockService().getLockedTemplate).toHaveBeenCalledWith(42, 1);
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith("Content-Disposition", `attachment; filename="invoice.docx"`);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.send).toHaveBeenCalledWith(sampleTemplate.templateBlob);
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({ userId: undefined, params: { id: "1" } });

      await controller.download(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return 400 when id is invalid", async () => {
      const req: any = createMockReq({ params: { id: "invalid" } });

      await controller.download(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("should return 404 when template not found", async () => {
      const req: any = createMockReq({ params: { id: "999" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(null);

      await controller.download(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Template not found" });
    });

    it("should add .docx extension if filename doesn't have it", async () => {
      const template = { ...sampleTemplate, originalFilename: "invoice" };
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockResolvedValueOnce(template);

      await controller.download(req, mockRes);

      expect(mockRes.setHeader).toHaveBeenCalledWith("Content-Disposition", `attachment; filename="invoice.docx"`);
    });

    it("should return 500 when service throws error", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().getLockedTemplate.mockRejectedValueOnce(new Error("Database error"));

      await controller.download(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Database error" });
    });
  });

  describe("updatePlaceholders", () => {
    it("should update placeholders for a template", async () => {
      const req: any = createMockReq({
        params: { id: "1" },
        body: { placeholders: [samplePlaceholder] },
      });
      getMockService().updateLockedTemplatePlaceholders.mockResolvedValueOnce(sampleTemplate);

      await controller.updatePlaceholders(req, mockRes);

      expect(getMockService().updateLockedTemplatePlaceholders).toHaveBeenCalledWith(42, 1, [samplePlaceholder]);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        template: {
          id: 1,
          name: "Invoice",
          originalFilename: "invoice.docx",
          placeholders: [samplePlaceholder],
          createdAt: sampleTemplate.createdAt,
          updatedAt: sampleTemplate.updatedAt,
        },
      });
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({
        userId: undefined,
        params: { id: "1" },
        body: { placeholders: [] },
      });

      await controller.updatePlaceholders(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return 400 when id is invalid", async () => {
      const req: any = createMockReq({
        params: { id: "invalid" },
        body: { placeholders: [] },
      });

      await controller.updatePlaceholders(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("should return 404 when template not found", async () => {
      const req: any = createMockReq({
        params: { id: "999" },
        body: { placeholders: [] },
      });
      getMockService().updateLockedTemplatePlaceholders.mockResolvedValueOnce(null);

      await controller.updatePlaceholders(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Template not found" });
    });

    it("should use empty array when placeholders body is empty", async () => {
      const req: any = createMockReq({
        params: { id: "1" },
        body: {},
      });
      getMockService().updateLockedTemplatePlaceholders.mockResolvedValueOnce(sampleTemplate);

      await controller.updatePlaceholders(req, mockRes);

      expect(getMockService().updateLockedTemplatePlaceholders).toHaveBeenCalledWith(42, 1, []);
    });

    it("should return 400 when service throws error", async () => {
      const req: any = createMockReq({
        params: { id: "1" },
        body: { placeholders: [] },
      });
      getMockService().updateLockedTemplatePlaceholders.mockRejectedValueOnce(new Error("Validation error"));

      await controller.updatePlaceholders(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Validation error" });
    });
  });

  describe("delete", () => {
    it("should delete a locked template", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().deleteLockedTemplate.mockResolvedValueOnce(true);

      await controller.delete(req, mockRes);

      expect(getMockService().deleteLockedTemplate).toHaveBeenCalledWith(42, 1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ message: "Locked template deleted" });
    });

    it("should return 401 when userId is missing", async () => {
      const req: any = createMockReq({ userId: undefined, params: { id: "1" } });

      await controller.delete(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    });

    it("should return 400 when id is invalid", async () => {
      const req: any = createMockReq({ params: { id: "invalid" } });

      await controller.delete(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Invalid template ID" });
    });

    it("should return 404 when template not found", async () => {
      const req: any = createMockReq({ params: { id: "999" } });
      getMockService().deleteLockedTemplate.mockResolvedValueOnce(false);

      await controller.delete(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Template not found" });
    });

    it("should return 500 when service throws error", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().deleteLockedTemplate.mockRejectedValueOnce(new Error("Database error"));

      await controller.delete(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Database error" });
    });

    it("should handle non-Error exceptions", async () => {
      const req: any = createMockReq({ params: { id: "1" } });
      getMockService().deleteLockedTemplate.mockRejectedValueOnce("Unknown");

      await controller.delete(req, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "Unknown error" });
    });
  });
});
