
import { describe, it, expect, vi, beforeEach } from "vitest";

const fsMock = vi.hoisted(() => ({
  existsSync: vi.fn().mockReturnValue(false),
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
  unlinkSync: vi.fn(),
  readFileSync: vi.fn(),
}));

vi.mock("fs", () => ({
  default: fsMock,
  existsSync: fsMock.existsSync,
  mkdirSync: fsMock.mkdirSync,
  writeFileSync: fsMock.writeFileSync,
  unlinkSync: fsMock.unlinkSync,
  readFileSync: fsMock.readFileSync,
}));

const generateDocxFromTipTapMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue(Buffer.from("fake-docx"))
);

vi.mock("../../utils/docxGenerator", () => ({
  generateDocxFromTipTap: generateDocxFromTipTapMock,
}));

vi.mock("../../config/logger.config", () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

const requestToDataFetchingMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ ok: true })
);

vi.mock("../../utils/dataFetchingClient", () => ({
  requestToDataFetching: requestToDataFetchingMock,
}));

vi.mock("../../container", () => ({ container: {} }));

import { TemplateService } from "../../services/templateService";
import type { Template } from "../../repositories/templateRepository";
import type { PlaceholderField } from "../../dto/templateDTO";

// ─── Fixtures ──────────────────────────────────────────────────────────────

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

function makeRepo(overrides: Partial<Record<string, any>> = {}) {
  return {
    create: vi.fn().mockResolvedValue(sampleTemplate),
    findById: vi.fn().mockResolvedValue(sampleTemplate),
    findAllByUser: vi.fn().mockResolvedValue([sampleTemplate]),
    findPublishedByUser: vi.fn().mockResolvedValue([{ ...sampleTemplate, isPublished: true }]),
    findPublishedByName: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue(sampleTemplate),
    delete: vi.fn().mockResolvedValue(sampleTemplate),
    duplicate: vi.fn().mockResolvedValue({ ...sampleTemplate, name: "Invoice (copy)" }),
    getStats: vi.fn().mockResolvedValue({ total: 1, published: 0, draft: 1 }),
    ...overrides,
  };
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("TemplateService", () => {
  let repo: ReturnType<typeof makeRepo>;
  let service: TemplateService;

  beforeEach(() => {
    vi.clearAllMocks();
    fsMock.existsSync.mockReturnValue(false);
    generateDocxFromTipTapMock.mockResolvedValue(Buffer.from("fake-docx"));
    requestToDataFetchingMock.mockResolvedValue({ ok: true });
    repo = makeRepo();
    service = new TemplateService(repo as any);
  });

  // ── createTemplate ─────────────────────────────────────────────────────────
  describe("createTemplate", () => {
    it("creates and returns template for valid DTO", async () => {
      const result = await service.createTemplate(42, {
        name: "Invoice",
        contentJson: { type: "doc", content: [] },
        placeholders: [validPlaceholder],
      });
      expect(repo.create).toHaveBeenCalledOnce();
      expect(result.name).toBe("Invoice");
    });

    it("throws validation error when name is empty", async () => {
      await expect(
        service.createTemplate(42, { name: "", contentJson: {}, placeholders: [] })
      ).rejects.toThrow("Template name is required");
    });

    it("throws validation error when contentJson is missing", async () => {
      await expect(
        service.createTemplate(42, { name: "Test", contentJson: null as any, placeholders: [] })
      ).rejects.toThrow(/content/i);
    });

    it("extracts placeholder nodes from TipTap content JSON", async () => {
      const contentWithPlaceholder = {
        type: "doc",
        content: [{
          type: "paragraph",
          content: [{
            type: "placeholder",
            attrs: { key: "amount", label: "Amount", fieldType: "number", required: true, defaultValue: "0", options: [] },
          }],
        }],
      };
      await service.createTemplate(42, { name: "Invoice", contentJson: contentWithPlaceholder, placeholders: [] });
      expect(repo.create).toHaveBeenCalledWith(
        42, "Invoice", null, "general", contentWithPlaceholder,
        expect.arrayContaining([expect.objectContaining({ key: "amount", type: "number" })]),
        false
      );
    });

    it("merges extracted placeholders with provided metadata overrides", async () => {
      const content = {
        type: "doc",
        content: [{
          type: "placeholder",
          attrs: { key: "city", label: "City", fieldType: "text", required: true, defaultValue: "", options: [] },
        }],
      };
      const override: PlaceholderField = { key: "city", label: "City Override", type: "text", required: false, defaultValue: "Paris", options: [] };
      await service.createTemplate(42, { name: "T", contentJson: content, placeholders: [override] });
      expect(repo.create).toHaveBeenCalledWith(
        42, "T", null, "general", content,
        expect.arrayContaining([expect.objectContaining({ label: "City Override", defaultValue: "Paris" })]),
        false
      );
    });

    it("does NOT call generateDocxFromTipTap when isPublished is false", async () => {
      await service.createTemplate(42, { name: "Invoice", contentJson: { type: "doc" }, placeholders: [], isPublished: false });
      expect(generateDocxFromTipTapMock).not.toHaveBeenCalled();
    });

    it("does NOT call generateDocxFromTipTap during create, even when isPublished is true", async () => {
      repo.create.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.createTemplate(42, { name: "Invoice", contentJson: { type: "doc" }, placeholders: [], isPublished: true });
      expect(generateDocxFromTipTapMock).not.toHaveBeenCalled();
    });

    it("uses 'general' as default category when not provided", async () => {
      await service.createTemplate(42, { name: "T", contentJson: {}, placeholders: [] });
      expect(repo.create).toHaveBeenCalledWith(42, "T", null, "general", {}, [], false);
    });
  });

  // ── getTemplate ────────────────────────────────────────────────────────────
  describe("getTemplate", () => {
    it("delegates to repository findById", async () => {
      const result = await service.getTemplate(1, 42);
      expect(repo.findById).toHaveBeenCalledWith(1, 42);
      expect(result).toEqual(sampleTemplate);
    });

    it("returns null when template not found", async () => {
      repo.findById.mockResolvedValueOnce(null);
      const result = await service.getTemplate(999, 42);
      expect(result).toBeNull();
    });
  });

  // ── getUserTemplates ───────────────────────────────────────────────────────
  describe("getUserTemplates", () => {
    it("returns all templates for user", async () => {
      const results = await service.getUserTemplates(42);
      expect(repo.findAllByUser).toHaveBeenCalledWith(42);
      expect(results).toHaveLength(1);
    });

    it("returns empty array when user has no templates", async () => {
      repo.findAllByUser.mockResolvedValueOnce([]);
      expect(await service.getUserTemplates(42)).toEqual([]);
    });
  });

  // ── getPublishedTemplates ──────────────────────────────────────────────────
  describe("getPublishedTemplates", () => {
    it("delegates to findPublishedByUser and returns results", async () => {
      const results = await service.getPublishedTemplates(42);
      expect(repo.findPublishedByUser).toHaveBeenCalledWith(42);
      expect(results[0].isPublished).toBe(true);
    });
  });

  // ── updateTemplate ─────────────────────────────────────────────────────────
  describe("updateTemplate", () => {
    it("updates and returns the template", async () => {
      const result = await service.updateTemplate(1, 42, { name: "New Name" });
      expect(repo.update).toHaveBeenCalledOnce();
      expect(result).toEqual(sampleTemplate);
    });

    it("returns null when template not found", async () => {
      repo.update.mockResolvedValueOnce(null);
      expect(await service.updateTemplate(999, 42, { name: "X" })).toBeNull();
    });

    it("does NOT call generateDocxFromTipTap when template is published after update", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.updateTemplate(1, 42, { isPublished: true });
      expect(generateDocxFromTipTapMock).not.toHaveBeenCalled();
    });

    it("does not attempt local file unlink when template is unpublished", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: false });
      await service.updateTemplate(1, 42, { isPublished: false });
      expect(fsMock.unlinkSync).not.toHaveBeenCalled();
    });

    it("re-extracts placeholders when both contentJson and placeholders are provided", async () => {
      const content = {
        type: "doc",
        content: [{
          type: "placeholder",
          attrs: { key: "field1", label: "Field 1", fieldType: "text", required: true, defaultValue: "", options: [] },
        }],
      };
      const override: PlaceholderField = { key: "field1", label: "Override", type: "text", required: true, defaultValue: "", options: [] };
      await service.updateTemplate(1, 42, { contentJson: content, placeholders: [override] });
      const updateArgs = repo.update.mock.calls[0][2];
      expect(updateArgs.placeholders).toEqual(
        expect.arrayContaining([expect.objectContaining({ key: "field1", label: "Override" })])
      );
    });
  });

  // ── deleteTemplate ─────────────────────────────────────────────────────────
  describe("deleteTemplate", () => {
    it("deletes template and returns it", async () => {
      const result = await service.deleteTemplate(1, 42);
      expect(repo.delete).toHaveBeenCalledWith(1, 42);
      expect(result).toEqual(sampleTemplate);
    });

    it("requests exported docx deletion through data-fetching client", async () => {
      await service.deleteTemplate(1, 42);
      expect(requestToDataFetchingMock).toHaveBeenCalledWith("/delete-doc", "DELETE", {
        filename: "Invoice.docx",
        relative_path: "custom",
      });
    });

    it("does not crash when docx file does not exist on disk", async () => {
      fsMock.existsSync.mockReturnValue(false);
      await expect(service.deleteTemplate(1, 42)).resolves.not.toThrow();
    });

    it("still calls repo.delete when findById returns null", async () => {
      repo.findById.mockResolvedValueOnce(null);
      repo.delete.mockResolvedValueOnce(null);
      const result = await service.deleteTemplate(999, 42);
      expect(repo.delete).toHaveBeenCalledWith(999, 42);
      expect(result).toBeNull();
    });
  });

  // ── duplicateTemplate ──────────────────────────────────────────────────────
  describe("duplicateTemplate", () => {
    it("duplicates with auto-generated '(copy)' suffix when no name given", async () => {
      await service.duplicateTemplate(1, 42);
      expect(repo.duplicate).toHaveBeenCalledWith(1, 42, "Invoice (copy)");
    });

    it("duplicates with custom name when provided", async () => {
      await service.duplicateTemplate(1, 42, "My Custom Copy");
      expect(repo.duplicate).toHaveBeenCalledWith(1, 42, "My Custom Copy");
    });

    it("returns the duplicated template", async () => {
      const result = await service.duplicateTemplate(1, 42);
      expect(result.name).toBe("Invoice (copy)");
    });

    it("throws when original template not found", async () => {
      repo.findById.mockResolvedValueOnce(null);
      await expect(service.duplicateTemplate(999, 42)).rejects.toThrow("Template not found");
    });
  });

  // ── publishTemplate ────────────────────────────────────────────────────────
  describe("publishTemplate", () => {
    it("calls repo.update with isPublished: true", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.publishTemplate(1, 42);
      expect(repo.update).toHaveBeenCalledWith(1, 42, { isPublished: true });
    });

    it("calls generateDocxFromTipTap on publish", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.publishTemplate(1, 42);
      expect(generateDocxFromTipTapMock).toHaveBeenCalledOnce();
    });

    it("returns null and does NOT call generateDocxFromTipTap when template not found", async () => {
      repo.update.mockResolvedValueOnce(null);
      const result = await service.publishTemplate(999, 42);
      expect(result).toBeNull();
      expect(generateDocxFromTipTapMock).not.toHaveBeenCalled();
    });
  });

  // ── exportTemplate ────────────────────────────────────────────────────────
  describe("exportTemplate", () => {
    it("returns null when template is not found", async () => {
      repo.findById.mockResolvedValueOnce(null);
      const result = await service.exportTemplate(999, 42, "custom/path");
      expect(result).toBeNull();
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("uses fallback folder when relativePath is invalid", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue("ok"),
      } as any);

      await service.exportTemplate(1, 42, "../unsafe");

      const fetchUrl = fetchMock.mock.calls[0]?.[0] as string;
      const fetchBody = fetchMock.mock.calls[0]?.[1]?.body as FormData;
      expect(fetchUrl).toContain("/upload-doc");
      expect(fetchBody.get("relative_path")).toBe("custom");
      fetchMock.mockRestore();
    });

    it("uses sanitized provided folder when relativePath is valid", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue("ok"),
      } as any);

      await service.exportTemplate(1, 42, " team/docs ");
      const fetchBody = fetchMock.mock.calls[0]?.[1]?.body as FormData;
      expect(fetchBody.get("relative_path")).toBe("team/docs");
      fetchMock.mockRestore();
    });

    it("returns updated template when repo.update succeeds", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue("ok"),
      } as any);
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });

      const result = await service.exportTemplate(1, 42, "custom");

      expect(repo.update).toHaveBeenCalledWith(1, 42, { isPublished: true });
      expect(result).toEqual(expect.objectContaining({ isPublished: true }));
      fetchMock.mockRestore();
    });

    it("returns original template when repo.update returns null", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue("ok"),
      } as any);
      repo.update.mockResolvedValueOnce(null);

      const result = await service.exportTemplate(1, 42, "custom");

      expect(result).toEqual(sampleTemplate);
      fetchMock.mockRestore();
    });
  });

  // ── unpublishTemplate ──────────────────────────────────────────────────────
  describe("unpublishTemplate", () => {
    it("calls repo.update with isPublished: false", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: false });
      await service.unpublishTemplate(1, 42);
      expect(repo.update).toHaveBeenCalledWith(1, 42, { isPublished: false });
    });

    it("requests exported docx deletion through data-fetching client", async () => {
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: false });
      await service.unpublishTemplate(1, 42);
      expect(requestToDataFetchingMock).toHaveBeenCalledWith("/delete-doc", "DELETE", {
        filename: "Invoice.docx",
        relative_path: "custom",
      });
    });

    it("returns null when template not found", async () => {
      repo.update.mockResolvedValueOnce(null);
      expect(await service.unpublishTemplate(999, 42)).toBeNull();
    });
  });

  // ── getTemplateStats ───────────────────────────────────────────────────────
  describe("getTemplateStats", () => {
    it("delegates to repository and returns stats", async () => {
      const stats = await service.getTemplateStats(42);
      expect(repo.getStats).toHaveBeenCalledWith(42);
      expect(stats).toEqual({ total: 1, published: 0, draft: 1 });
    });
  });

  describe("side effects robustness", () => {
    it("publishTemplate does not throw when upload returns non-ok", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockResolvedValue({
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue("boom"),
      } as any);
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });

      await expect(service.publishTemplate(1, 42)).resolves.toEqual(
        expect.objectContaining({ isPublished: true })
      );
      fetchMock.mockRestore();
    });

    it("deleteTemplate does not throw when requestToDataFetching throws synchronously", async () => {
      requestToDataFetchingMock.mockImplementationOnce(() => {
        throw new Error("sync fail");
      });

      await expect(service.deleteTemplate(1, 42)).resolves.toEqual(sampleTemplate);
    });

    it("unpublishTemplate does not throw when requestToDataFetching throws synchronously", async () => {
      requestToDataFetchingMock.mockImplementationOnce(() => {
        throw new Error("sync fail");
      });
      repo.update.mockResolvedValueOnce({ ...sampleTemplate, isPublished: false });

      await expect(service.unpublishTemplate(1, 42)).resolves.toEqual(
        expect.objectContaining({ isPublished: false })
      );
    });
  });

  // ── getPlaceholdersByDocxFilename ──────────────────────────────────────────
  describe("getPlaceholdersByDocxFilename", () => {
    it("returns placeholders when exact base name matches a published template", async () => {
      repo.findPublishedByName.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      const result = await service.getPlaceholdersByDocxFilename(42, "Invoice.docx");
      expect(result).toEqual([validPlaceholder]);
    });

    it("strips .docx extension before querying the repository", async () => {
      repo.findPublishedByName.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.getPlaceholdersByDocxFilename(42, "Invoice.docx");
      expect(repo.findPublishedByName).toHaveBeenCalledWith(42, "Invoice");
    });

    it("strips .DOCX extension case-insensitively", async () => {
      repo.findPublishedByName.mockResolvedValueOnce({ ...sampleTemplate, isPublished: true });
      await service.getPlaceholdersByDocxFilename(42, "Invoice.DOCX");
      expect(repo.findPublishedByName).toHaveBeenCalledWith(42, "Invoice");
    });

    it("passes the correct userId to the repository", async () => {
      repo.findPublishedByName.mockResolvedValue(null);
      await service.getPlaceholdersByDocxFilename(99, "contract.docx");
      expect(repo.findPublishedByName).toHaveBeenCalledWith(99, expect.any(String));
    });

    it("tries the underscore-to-space variant when base name misses", async () => {
      repo.findPublishedByName
        .mockResolvedValueOnce(null) // "Invoice_2024" miss
        .mockResolvedValueOnce({ ...sampleTemplate, name: "Invoice 2024", isPublished: true }); // "Invoice 2024" hit
      const result = await service.getPlaceholdersByDocxFilename(42, "Invoice_2024.docx");
      expect(result).toEqual([validPlaceholder]);
      expect(repo.findPublishedByName).toHaveBeenCalledTimes(2);
      expect(repo.findPublishedByName).toHaveBeenNthCalledWith(2, 42, "Invoice 2024");
    });

    it("returns null when no name variant matches", async () => {
      repo.findPublishedByName.mockResolvedValue(null);
      const result = await service.getPlaceholdersByDocxFilename(42, "unknown.docx");
      expect(result).toBeNull();
    });

    it("returns null when matching template has an empty placeholders array", async () => {
      repo.findPublishedByName.mockResolvedValueOnce({ ...sampleTemplate, placeholders: [], isPublished: true });
      const result = await service.getPlaceholdersByDocxFilename(42, "Invoice.docx");
      expect(result).toBeNull();
    });

    it("returns null when matching template has undefined placeholders", async () => {
      repo.findPublishedByName.mockResolvedValueOnce({ ...sampleTemplate, placeholders: undefined, isPublished: true });
      const result = await service.getPlaceholdersByDocxFilename(42, "Invoice.docx");
      expect(result).toBeNull();
    });

    it("returns null (does not throw) when the repository rejects", async () => {
      repo.findPublishedByName.mockRejectedValue(new Error("DB error"));
      const result = await service.getPlaceholdersByDocxFilename(42, "Invoice.docx");
      expect(result).toBeNull();
    });

    it("handles filenames with no extension gracefully", async () => {
      repo.findPublishedByName.mockResolvedValue(null);
      await expect(service.getPlaceholdersByDocxFilename(42, "nodocext")).resolves.toBeNull();
    });
  });
});
