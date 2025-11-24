import { describe, it, expect, beforeEach, vi } from "vitest";
import { Pool } from "pg";
import { DocumentRepository } from "../../repositories/documentRepository";

vi.mock("pg", () => {
  const mockClient = {
    query: vi.fn(),
    connect: vi.fn(),
    release: vi.fn(),
  };
  const mockPool = {
    query: vi.fn(),
    connect: vi.fn(() => mockClient),
  };
  return { Pool: vi.fn(() => mockPool) };
});

describe("DocumentRepository", () => {
  let pool: Pool;
  let documentRepository: DocumentRepository;

  beforeEach(() => {
    pool = new Pool();
    documentRepository = new DocumentRepository(pool);
    vi.clearAllMocks();
  });

  describe("saveDocument", () => {
    it("should insert a document into the database and return the created document", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const fileContent = Buffer.from("test content");
      const fileSize = fileContent.length;

      const mockRow = {
        id: 1,
        user_id: userId,
        document_name: documentName,
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        file_size: fileSize,
        created_at: new Date(),
      };

      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.saveDocument(
        userId,
        documentName,
        fileContent,
        fileSize
      );

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        documentName: mockRow.document_name,
        mimeType: mockRow.mime_type,
        fileSize: mockRow.file_size,
        createdAt: mockRow.created_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO \"document\""),
        [userId, documentName, fileContent, fileSize]
      );
    });

    it("should handle database errors during document creation", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const fileContent = Buffer.from("test content");
      const fileSize = fileContent.length;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.saveDocument(userId, documentName, fileContent, fileSize)
      ).rejects.toThrow("Database error");
    });
  });

  describe("getUserDocuments", () => {
    it("should return all documents for a user ordered by created_at DESC", async () => {
      const userId = 1;
      const mockRows = [
        {
          id: 2,
          user_id: userId,
          document_name: "Recent Document",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 1024,
          created_at: new Date("2025-01-02"),
        },
        {
          id: 1,
          user_id: userId,
          document_name: "Older Document",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 2048,
          created_at: new Date("2025-01-01"),
        },
      ];

      (pool.query as any).mockResolvedValueOnce({
        rows: mockRows,
      });

      const result = await documentRepository.getUserDocuments(userId);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockRows[0].id,
        userId: mockRows[0].user_id,
        documentName: mockRows[0].document_name,
        mimeType: mockRows[0].mime_type,
        fileSize: mockRows[0].file_size,
        createdAt: mockRows[0].created_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT id, user_id, document_name"),
        [userId]
      );
    });

    it("should return an empty array if user has no documents", async () => {
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.getUserDocuments(userId);

      expect(result).toEqual([]);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT id, user_id, document_name"),
        [userId]
      );
    });

    it("should handle database errors when retrieving user documents", async () => {
      const userId = 1;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.getUserDocuments(userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("getDocument", () => {
    it("should return a document with file content when it exists", async () => {
      const documentId = 1;
      const userId = 1;
      const fileContent = Buffer.from("test content");

      const mockRow = {
        id: documentId,
        user_id: userId,
        document_name: "Test Document",
        file_content: fileContent,
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        file_size: fileContent.length,
        created_at: new Date(),
      };

      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.getDocument(documentId, userId);

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        documentName: mockRow.document_name,
        fileContent: mockRow.file_content,
        mimeType: mockRow.mime_type,
        fileSize: mockRow.file_size,
        createdAt: mockRow.created_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT id, user_id, document_name, file_content"),
        [documentId, userId]
      );
    });

    it("should return null if document does not exist", async () => {
      const documentId = 999;
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.getDocument(documentId, userId);

      expect(result).toBeNull();
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT id, user_id, document_name, file_content"),
        [documentId, userId]
      );
    });

    it("should return null if document belongs to different user", async () => {
      const documentId = 1;
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.getDocument(documentId, userId);

      expect(result).toBeNull();
    });

    it("should handle database errors when retrieving a document", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.getDocument(documentId, userId)
      ).rejects.toThrow("Database error");
    });
  });
});
