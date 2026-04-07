import { describe, it, expect, vi, beforeEach } from "vitest";
import { LockedTemplateRepository, type LockedPlaceholder } from "../../repositories/lockedTemplateRepository";
import { Pool } from "pg";

describe("LockedTemplateRepository", () => {
  let repository: LockedTemplateRepository;
  let mockPool: any;

  const samplePlaceholder: LockedPlaceholder = {
    key: "clientName",
    label: "Client Name",
    type: "text",
    required: true,
    options: [],
  };

  const sampleRow = {
    id: 1,
    user_id: 42,
    name: "Invoice Template",
    original_filename: "invoice.docx",
    placeholders: `[${JSON.stringify(samplePlaceholder)}]`,
    template_blob: Buffer.from("docx content"),
    created_at: new Date("2024-01-01"),
    updated_at: new Date("2024-01-02"),
  };

  beforeEach(() => {
    mockPool = {
      query: vi.fn(),
    };
    repository = new LockedTemplateRepository(mockPool as any);
  });

  describe("create", () => {
    it("should insert a locked template and return the created template", async () => {
      const placeholders = [samplePlaceholder];
      const buffer = Buffer.from("docx content");

      mockPool.query.mockResolvedValueOnce({
        rows: [sampleRow],
      });

      const result = await repository.create(42, "Invoice Template", "invoice.docx", buffer, placeholders);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO"),
        [42, "Invoice Template", "invoice.docx", buffer, JSON.stringify(placeholders)]
      );
      expect(result.id).toBe(1);
      expect(result.userId).toBe(42);
      expect(result.name).toBe("Invoice Template");
      expect(result.originalFilename).toBe("invoice.docx");
      expect(result.placeholders).toBe(`[${JSON.stringify(samplePlaceholder)}]`);
    });

    it("should trim whitespace from template name", async () => {
      const buffer = Buffer.from("docx content");
      mockPool.query.mockResolvedValueOnce({ rows: [sampleRow] });

      await repository.create(42, "  Template Name  ", "file.docx", buffer, []);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO"),
        [42, "Template Name", "file.docx", buffer, "[]"]
      );
    });
  });

  describe("findById", () => {
    it("should return a locked template by id and userId", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [sampleRow],
      });

      const result = await repository.findById(42, 1);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT *"),
        [1, 42]
      );
      expect(result).not.toBeNull();
      expect(result?.id).toBe(1);
      expect(result?.userId).toBe(42);
      expect(result?.templateBlob).toEqual(Buffer.from("docx content"));
    });

    it("should return null when template not found", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [],
      });

      const result = await repository.findById(42, 999);

      expect(result).toBeNull();
    });

    it("should verify userId and templateId match in query", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await repository.findById(99, 5);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE id = $1 AND user_id = $2"),
        [5, 99]
      );
    });
  });

  describe("findAllByUser", () => {
    it("should return all locked templates for a user ordered by updated_at DESC", async () => {
      const row1 = { ...sampleRow, id: 1, updated_at: new Date("2024-01-02") };
      const row2 = { ...sampleRow, id: 2, updated_at: new Date("2024-01-01") };

      mockPool.query.mockResolvedValueOnce({
        rows: [row1, row2],
      });

      const result = await repository.findAllByUser(42);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("ORDER BY updated_at DESC"),
        [42]
      );
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(1);
      expect(result[1].id).toBe(2);
      expect(result[0].updatedAt).toEqual(new Date("2024-01-02"));
    });

    it("should return empty array when user has no templates", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [],
      });

      const result = await repository.findAllByUser(42);

      expect(result).toEqual([]);
    });

    it("should exclude templateBlob from returned templates", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [sampleRow],
      });

      const result = await repository.findAllByUser(42);

      expect(result[0]).not.toHaveProperty("templateBlob");
      expect(result[0]).toHaveProperty("id");
      expect(result[0]).toHaveProperty("name");
    });

    it("should handle null placeholders", async () => {
      const rowWithNullPlaceholders = { ...sampleRow, placeholders: null };
      mockPool.query.mockResolvedValueOnce({
        rows: [rowWithNullPlaceholders],
      });

      const result = await repository.findAllByUser(42);

      expect(result[0].placeholders).toEqual([]);
    });
  });

  describe("updatePlaceholders", () => {
    it("should update placeholders for a template and return updated template", async () => {
      const newPlaceholder: LockedPlaceholder = {
        key: "invoiceDate",
        label: "Invoice Date",
        type: "date",
        required: true,
        options: [],
      };

      mockPool.query.mockResolvedValueOnce({
        rows: [sampleRow],
      });

      const result = await repository.updatePlaceholders(42, 1, [newPlaceholder]);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE"),
        [JSON.stringify([newPlaceholder]), 1, 42]
      );
      expect(result).not.toBeNull();
      expect(result?.id).toBe(1);
    });

    it("should return null when template not found for update", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [],
      });

      const result = await repository.updatePlaceholders(42, 999, []);

      expect(result).toBeNull();
    });

    it("should update timestamp when placeholders are updated", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [sampleRow],
      });

      await repository.updatePlaceholders(42, 1, []);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("CURRENT_TIMESTAMP"),
        expect.any(Array)
      );
    });

    it("should verify userId and templateId match in update", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await repository.updatePlaceholders(99, 5, []);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE id = $2 AND user_id = $3"),
        expect.arrayContaining([expect.anything(), 5, 99])
      );
    });
  });

  describe("delete", () => {
    it("should delete a locked template and return true", async () => {
      mockPool.query.mockResolvedValueOnce({
        rowCount: 1,
      });

      const result = await repository.delete(42, 1);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("DELETE FROM"),
        [1, 42]
      );
      expect(result).toBe(true);
    });

    it("should return false when delete affects no rows", async () => {
      mockPool.query.mockResolvedValueOnce({
        rowCount: 0,
      });

      const result = await repository.delete(42, 999);

      expect(result).toBe(false);
    });

    it("should return false when rowCount is null", async () => {
      mockPool.query.mockResolvedValueOnce({
        rowCount: null,
      });

      const result = await repository.delete(42, 1);

      expect(result).toBe(false);
    });

    it("should verify userId and templateId match in delete", async () => {
      mockPool.query.mockResolvedValueOnce({ rowCount: 1 });

      await repository.delete(99, 5);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE id = $1 AND user_id = $2"),
        [5, 99]
      );
    });
  });

  describe("mapRow (private)", () => {
    it("should correctly map database row to LockedTemplate", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [sampleRow] });

      const result = await repository.findById(42, 1);

      expect(result).toEqual({
        id: 1,
        userId: 42,
        name: "Invoice Template",
        originalFilename: "invoice.docx",
        placeholders: `[${JSON.stringify(samplePlaceholder)}]`,
        templateBlob: Buffer.from("docx content"),
        createdAt: new Date("2024-01-01"),
        updatedAt: new Date("2024-01-02"),
      });
    });

    it("should handle empty placeholders array", async () => {
      const rowWithEmptyPlaceholders = { ...sampleRow, placeholders: "[]" };
      mockPool.query.mockResolvedValueOnce({ rows: [rowWithEmptyPlaceholders] });

      const result = await repository.findById(42, 1);

      expect(result?.placeholders).toBe("[]");
    });
  });
});
