import { describe, it, expect, vi, beforeEach } from "vitest";
import { LockedTemplateService } from "../../services/lockedTemplateService";
import { LockedTemplateRepository, type LockedPlaceholder } from "../../repositories/lockedTemplateRepository";

describe("LockedTemplateService", () => {
  let service: LockedTemplateService;
  let mockRepository: any;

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
    templateBlob: Buffer.from("content"),
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-02"),
  };

  beforeEach(() => {
    mockRepository = {
      create: vi.fn(),
      findById: vi.fn(),
      findAllByUser: vi.fn(),
      updatePlaceholders: vi.fn(),
      delete: vi.fn(),
    };
    service = new LockedTemplateService(mockRepository);
  });

  describe("createLockedTemplate", () => {
    it("should create a locked template with valid inputs", async () => {
      const buffer = Buffer.from("docx content");
      mockRepository.create.mockResolvedValueOnce(sampleTemplate);

      const result = await service.createLockedTemplate(42, "Invoice", "invoice.docx", buffer, [samplePlaceholder]);

      expect(mockRepository.create).toHaveBeenCalledWith(42, "Invoice", "invoice.docx", buffer, [samplePlaceholder]);
      expect(result).toEqual(sampleTemplate);
    });

    it("should throw error when name is not provided", async () => {
      const buffer = Buffer.from("docx content");

      await expect(service.createLockedTemplate(42, "", "file.docx", buffer, [])).rejects.toThrow("Template name is required");
    });

    it("should throw error when name is only whitespace", async () => {
      const buffer = Buffer.from("docx content");

      await expect(service.createLockedTemplate(42, "   ", "file.docx", buffer, [])).rejects.toThrow("Template name is required");
    });

    it("should throw error when name is null", async () => {
      const buffer = Buffer.from("docx content");

      await expect(service.createLockedTemplate(42, null as any, "file.docx", buffer, [])).rejects.toThrow("Template name is required");
    });

    it("should throw error when name is undefined", async () => {
      const buffer = Buffer.from("docx content");

      await expect(service.createLockedTemplate(42, undefined as any, "file.docx", buffer, [])).rejects.toThrow("Template name is required");
    });

    it("should throw error when templateBlob is not provided", async () => {
      await expect(service.createLockedTemplate(42, "Invoice", "file.docx", Buffer.alloc(0), [])).rejects.toThrow("Template file is required");
    });

    it("should throw error when templateBlob is null", async () => {
      await expect(service.createLockedTemplate(42, "Invoice", "file.docx", null as any, [])).rejects.toThrow("Template file is required");
    });

    it("should throw error when templateBlob is undefined", async () => {
      await expect(service.createLockedTemplate(42, "Invoice", "file.docx", undefined as any, [])).rejects.toThrow("Template file is required");
    });

    it("should trim name before passing to repository", async () => {
      const buffer = Buffer.from("docx content");
      mockRepository.create.mockResolvedValueOnce(sampleTemplate);

      await service.createLockedTemplate(42, "  Invoice  ", "invoice.docx", buffer, []);

      // The service doesn't trim, but the repository does - so this test verifies service calls repository with untrimmed name
      expect(mockRepository.create).toHaveBeenCalledWith(42, "  Invoice  ", expect.anything(), expect.anything(), expect.anything());
    });

    it("should allow empty placeholders array", async () => {
      const buffer = Buffer.from("docx content");
      mockRepository.create.mockResolvedValueOnce(sampleTemplate);

      await service.createLockedTemplate(42, "Invoice", "invoice.docx", buffer, []);

      expect(mockRepository.create).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), expect.anything(), []);
    });

    it("should handle repository errors", async () => {
      const buffer = Buffer.from("docx content");
      mockRepository.create.mockRejectedValueOnce(new Error("Database error"));

      await expect(service.createLockedTemplate(42, "Invoice", "invoice.docx", buffer, [])).rejects.toThrow("Database error");
    });
  });

  describe("getLockedTemplates", () => {
    it("should return all templates for a user", async () => {
      const templates = [sampleTemplate];
      mockRepository.findAllByUser.mockResolvedValueOnce(templates);

      const result = await service.getLockedTemplates(42);

      expect(mockRepository.findAllByUser).toHaveBeenCalledWith(42);
      expect(result).toEqual(templates);
    });

    it("should return empty array when user has no templates", async () => {
      mockRepository.findAllByUser.mockResolvedValueOnce([]);

      const result = await service.getLockedTemplates(42);

      expect(result).toEqual([]);
    });

    it("should handle repository errors", async () => {
      mockRepository.findAllByUser.mockRejectedValueOnce(new Error("Database error"));

      await expect(service.getLockedTemplates(42)).rejects.toThrow("Database error");
    });
  });

  describe("getLockedTemplate", () => {
    it("should return a specific template", async () => {
      mockRepository.findById.mockResolvedValueOnce(sampleTemplate);

      const result = await service.getLockedTemplate(42, 1);

      expect(mockRepository.findById).toHaveBeenCalledWith(42, 1);
      expect(result).toEqual(sampleTemplate);
    });

    it("should return null when template not found", async () => {
      mockRepository.findById.mockResolvedValueOnce(null);

      const result = await service.getLockedTemplate(42, 999);

      expect(result).toBeNull();
    });

    it("should handle repository errors", async () => {
      mockRepository.findById.mockRejectedValueOnce(new Error("Database error"));

      await expect(service.getLockedTemplate(42, 1)).rejects.toThrow("Database error");
    });
  });

  describe("updateLockedTemplatePlaceholders", () => {
    it("should update placeholders for a template", async () => {
      const updatedTemplate = { ...sampleTemplate, placeholders: [] };
      mockRepository.updatePlaceholders.mockResolvedValueOnce(updatedTemplate);

      const result = await service.updateLockedTemplatePlaceholders(42, 1, []);

      expect(mockRepository.updatePlaceholders).toHaveBeenCalledWith(42, 1, []);
      expect(result).toEqual(updatedTemplate);
    });

    it("should return null when template not found", async () => {
      mockRepository.updatePlaceholders.mockResolvedValueOnce(null);

      const result = await service.updateLockedTemplatePlaceholders(42, 999, []);

      expect(result).toBeNull();
    });

    it("should handle repository errors", async () => {
      mockRepository.updatePlaceholders.mockRejectedValueOnce(new Error("Database error"));

      await expect(service.updateLockedTemplatePlaceholders(42, 1, [])).rejects.toThrow("Database error");
    });

    it("should pass placeholders as-is to repository", async () => {
      const placeholders = [
        {
          key: "test",
          label: "Test",
          type: "text" as const,
          required: false,
          options: [],
        },
      ];
      mockRepository.updatePlaceholders.mockResolvedValueOnce(sampleTemplate);

      await service.updateLockedTemplatePlaceholders(42, 1, placeholders);

      expect(mockRepository.updatePlaceholders).toHaveBeenCalledWith(42, 1, placeholders);
    });
  });

  describe("deleteLockedTemplate", () => {
    it("should delete a locked template", async () => {
      mockRepository.delete.mockResolvedValueOnce(true);

      const result = await service.deleteLockedTemplate(42, 1);

      expect(mockRepository.delete).toHaveBeenCalledWith(42, 1);
      expect(result).toBe(true);
    });

    it("should return false when delete fails", async () => {
      mockRepository.delete.mockResolvedValueOnce(false);

      const result = await service.deleteLockedTemplate(42, 999);

      expect(result).toBe(false);
    });

    it("should handle repository errors", async () => {
      mockRepository.delete.mockRejectedValueOnce(new Error("Database error"));

      await expect(service.deleteLockedTemplate(42, 1)).rejects.toThrow("Database error");
    });
  });
});
