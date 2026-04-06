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
      const projectId = 10;
      const parentId = 20;
      const fileContent = Buffer.from("test content");
      const fileSize = fileContent.length;

      const mockRow = {
        id: 1,
        user_id: userId,
        document_name: documentName,
        project_id: projectId,
        parent_id: parentId,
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
        projectId,
        parentId,
        fileContent,
        fileSize
      );

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        documentName: mockRow.document_name,
        projectId: mockRow.project_id,
        parentId: mockRow.parent_id,
        mimeType: mockRow.mime_type,
        fileSize: mockRow.file_size,
        createdAt: mockRow.created_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO \"document\""),
        [userId, projectId, parentId, documentName, fileContent, fileSize, undefined]
      );
    });

    it("should handle database errors during document creation", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const projectId = null;
      const parentId = null;
      const fileContent = Buffer.from("test content");
      const fileSize = fileContent.length;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.saveDocument(userId, documentName, projectId, parentId, fileContent, fileSize)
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
        expect.stringContaining("LEFT JOIN \"document_share\" ds"),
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
        expect.stringContaining("LEFT JOIN \"document_share\" ds"),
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
        expect.stringContaining("LEFT JOIN \"document_share\" ds"),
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
        expect.stringContaining("LEFT JOIN \"document_share\" ds"),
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

  describe("archiveDocument", () => {
    it("should archive a document", async () => {
      const documentId = 1;
      const userId = 1;
      const fileContent = Buffer.from("compressed content");
      const isCompressed = true;
      const compressedSize = 1000;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.archiveDocument(
        documentId,
        userId,
        fileContent,
        isCompressed,
        compressedSize
      );

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE \"document\""),
        [documentId, userId, isCompressed, fileContent, compressedSize]
      );
    });

    it("should archive a document without compressedSize", async () => {
      const documentId = 1;
      const userId = 1;
      const fileContent = Buffer.from("uncompressed content");
      const isCompressed = false;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.archiveDocument(
        documentId,
        userId,
        fileContent,
        isCompressed
      );

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE \"document\""),
        [documentId, userId, isCompressed, fileContent, undefined]
      );
    });
  });

  describe("unarchiveDocument", () => {
    it("should unarchive a document", async () => {
      const documentId = 1;
      const userId = 1;
      const fileContent = Buffer.from("decompressed content");

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.unarchiveDocument(documentId, userId, fileContent);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE \"document\""),
        [documentId, userId, fileContent]
      );
    });
  });

  describe("isDocumentCompressed", () => {
    it("should return true if document is compressed", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [{ is_compressed: true }],
      });

      const result = await documentRepository.isDocumentCompressed(
        documentId,
        userId
      );

      expect(result).toBe(true);
    });

    it("should return false if document is not compressed", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [{ is_compressed: false }],
      });

      const result = await documentRepository.isDocumentCompressed(
        documentId,
        userId
      );

      expect(result).toBe(false);
    });

    it("should return false if document not found", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.isDocumentCompressed(
        documentId,
        userId
      );

      expect(result).toBe(false);
    });
  });

  describe("getArchivedDocuments", () => {
    it("should retrieve archived documents for a user", async () => {
      const userId = 1;

      const mockRows = [
        {
          id: 1,
          user_id: userId,
          document_name: "Archived Doc 1",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 100,
          created_at: new Date(),
          archived: true,
          archived_at: new Date(),
          is_compressed: true,
        },
      ];

      (pool.query as any).mockResolvedValueOnce({
        rows: mockRows,
      });

      const result = await documentRepository.getArchivedDocuments(userId);

      expect(result).toHaveLength(1);
      expect(result[0].documentName).toBe("Archived Doc 1");
      expect(result[0].archived).toBe(true);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("WHERE user_id = $1 AND archived = TRUE"),
        [userId]
      );
    });

    it("should retrieve archived documents with limit", async () => {
      const userId = 1;
      const limit = 5;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.getArchivedDocuments(userId, limit);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("LIMIT $2"),
        [userId, limit]
      );
    });
  });

  describe("getArchiveStats", () => {
    it("should retrieve archive statistics", async () => {
      const userId = 1;

      const mockRow = {
        total_archived: "10",
        total_archived_size: "10000",
        total_compressed_size: "3000",
      };

      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.getArchiveStats(userId);

      expect(result.totalArchived).toBe(10);
      expect(result.totalArchivedSize).toBe(10000);
      expect(result.totalCompressedSize).toBe(3000);
      expect(result.compressionRatio).toBe(70);
    });

    it("should handle zero archived documents", async () => {
      const userId = 1;

      const mockRow = {
        total_archived: "0",
        total_archived_size: null,
        total_compressed_size: null,
      };

      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.getArchiveStats(userId);

      expect(result.totalArchived).toBe(0);
      expect(result.totalArchivedSize).toBe(0);
      expect(result.totalCompressedSize).toBe(0);
      expect(result.compressionRatio).toBe(0);
    });
  });

  describe("getOldDocuments", () => {
    it("should retrieve old documents", async () => {
      const userId = 1;
      const olderThanDays = 30;

      const mockRows = [
        {
          id: 1,
          user_id: userId,
          document_name: "Old Doc",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 100,
          created_at: new Date(),
        },
      ];

      (pool.query as any).mockResolvedValueOnce({
        rows: mockRows,
      });

      const result = await documentRepository.getOldDocuments(userId, olderThanDays);

      expect(result).toHaveLength(1);
      expect(result[0].documentName).toBe("Old Doc");
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("created_at < NOW() - INTERVAL '30 days'"),
        [userId]
      );
    });
  });

  describe("DocumentRepository - deleteDocument", () => {
    let pool: Pool;
    let documentRepository: DocumentRepository;

    beforeEach(() => {
      pool = new Pool();
      documentRepository = new DocumentRepository(pool);
      vi.clearAllMocks();
    });

    describe("deleteDocument", () => {
      it("should delete a document as an owner and return the deleted document", async () => {
        const documentId = 1;
        const userId = 1;

        const mockRow = {
          id: documentId,
          user_id: userId,
          document_name: "Test Document",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 1024,
          created_at: new Date(),
        };

        // Mock 1: ownerCheck
        (pool.query as any).mockResolvedValueOnce({
          rows: [mockRow],
        });

        // Mock 2: Actual DELETE
        (pool.query as any).mockResolvedValueOnce({
          rows: [mockRow],
        });

        const result = await documentRepository.deleteDocument(documentId, userId);

        expect(result).toEqual({
          id: mockRow.id,
          userId: mockRow.user_id,
          documentName: mockRow.document_name,
          mimeType: mockRow.mime_type,
          fileSize: mockRow.file_size,
          createdAt: mockRow.created_at,
        });

        expect(pool.query).toHaveBeenCalledWith(
          expect.stringMatching(/DELETE.*FROM.*"document"/s),
          [documentId, userId]
        );
      });

      it("should remove the share record if user is a share recipient and return the simulated document", async () => {
        const documentId = 1;
        const userId = 2; // Not the owner

        const mockShareRow = {
          id: documentId,
          document_name: "Test Shared Document",
          mime_type: "application/pdf",
          file_size: 2048,
          created_at: new Date(),
        };

        // Mock 1: ownerCheck (fails)
        (pool.query as any).mockResolvedValueOnce({
          rows: [],
        });

        // Mock 2: shareCheck (succeeds)
        (pool.query as any).mockResolvedValueOnce({
          rows: [mockShareRow],
        });

        // Mock 3: Actual DELETE from document_share
        (pool.query as any).mockResolvedValueOnce({
          rows: [],
        });

        const result = await documentRepository.deleteDocument(documentId, userId);

        expect(result).toEqual({
          id: documentId,
          userId: userId,
          documentName: mockShareRow.document_name,
          mimeType: mockShareRow.mime_type,
          fileSize: mockShareRow.file_size,
          createdAt: mockShareRow.created_at,
        });

        expect(pool.query).toHaveBeenCalledWith(
          expect.stringContaining('DELETE FROM "document_share"'),
          [documentId, userId]
        );
      });

      it("should return null when document is not owned and not shared (document not found)", async () => {
        const documentId = 999;
        const userId = 1;

        // Mock 1: ownerCheck fails
        (pool.query as any).mockResolvedValueOnce({
          rows: [],
        });

        // Mock 2: shareCheck fails
        (pool.query as any).mockResolvedValueOnce({
          rows: [],
        });

        const result = await documentRepository.deleteDocument(documentId, userId);

        expect(result).toBeNull();
      });

      it("should return null when owner check passes but delete query returns no rows", async () => {
        const documentId = 1;
        const userId = 1;

        // Mock 1: ownerCheck passes
        (pool.query as any).mockResolvedValueOnce({
          rows: [{ id: documentId }],
        });

        // Mock 2: Actual DELETE returns nothing
        (pool.query as any).mockResolvedValueOnce({
          rows: [],
        });

        const result = await documentRepository.deleteDocument(documentId, userId);

        expect(result).toBeNull();
      });

      it("should handle database errors", async () => {
        const documentId = 1;
        const userId = 1;

        const dbError = new Error("Database constraint error");
        (pool.query as any).mockRejectedValueOnce(dbError);

        await expect(documentRepository.deleteDocument(documentId, userId))
          .rejects.toThrow("Database constraint error");
      });
    });
  });

    describe("shareDocument", () => {
    it("should successfully share a document with another user", async () => {
      const documentId = 1;
      const ownerUserId = 1;
      const sharedWithUserId = 2;

      // Mock ownership verification
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      // Mock share insertion
      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.shareDocument(
        documentId,
        ownerUserId,
        sharedWithUserId
      );

      expect(pool.query).toHaveBeenCalledTimes(2);
      
      // Verify ownership check query
      expect(pool.query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("SELECT id FROM \"document\" WHERE id = $1 AND user_id = $2"),
        [documentId, ownerUserId]
      );

      // Verify share insertion query
      expect(pool.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("INSERT INTO \"document_share\""),
        [documentId, ownerUserId, sharedWithUserId]
      );
    });

    it("should throw error when user is not the owner", async () => {
      const documentId = 1;
      const ownerUserId = 1;
      const sharedWithUserId = 2;

      // Mock ownership verification failure
      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await expect(
        documentRepository.shareDocument(documentId, ownerUserId, sharedWithUserId)
      ).rejects.toThrow("Document not found or user is not the owner");

      expect(pool.query).toHaveBeenCalledTimes(1);
    });

    it("should handle duplicate shares gracefully (ON CONFLICT DO NOTHING)", async () => {
      const documentId = 1;
      const ownerUserId = 1;
      const sharedWithUserId = 2;

      // Mock ownership verification
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      // Mock share insertion (duplicate)
      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.shareDocument(
        documentId,
        ownerUserId,
        sharedWithUserId
      );

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("ON CONFLICT (document_id, shared_with_user_id) DO NOTHING"),
        [documentId, ownerUserId, sharedWithUserId]
      );
    });

    it("should handle database errors during sharing", async () => {
      const documentId = 1;
      const ownerUserId = 1;
      const sharedWithUserId = 2;

      (pool.query as any).mockRejectedValueOnce(new Error("Database connection error"));

      await expect(
        documentRepository.shareDocument(documentId, ownerUserId, sharedWithUserId)
      ).rejects.toThrow("Database connection error");
    });
  });

  describe("getSharedDocuments", () => {
    it("should retrieve documents shared with the user", async () => {
      const userId = 2;
      const mockRows = [
        {
          id: 1,
          user_id: 1,
          document_name: "Shared Document 1",
          mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          file_size: 1024,
          created_at: new Date("2025-01-01"),
          archived: false,
          archived_at: null,
        },
        {
          id: 2,
          user_id: 1,
          document_name: "Shared Document 2",
          mime_type: "application/pdf",
          file_size: 2048,
          created_at: new Date("2025-01-02"),
          archived: false,
          archived_at: null,
        },
      ];

      (pool.query as any).mockResolvedValueOnce({
        rows: mockRows,
      });

      const result = await documentRepository.getSharedDocuments(userId);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockRows[0].id,
        userId: mockRows[0].user_id,
        documentName: mockRows[0].document_name,
        mimeType: mockRows[0].mime_type,
        fileSize: mockRows[0].file_size,
        createdAt: mockRows[0].created_at,
        archived: mockRows[0].archived,
        archivedAt: mockRows[0].archived_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INNER JOIN \"document_share\" ds ON d.id = ds.document_id"),
        [userId]
      );
    });

    it("should return empty array when no documents are shared", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.getSharedDocuments(userId);

      expect(result).toEqual([]);
    });

    it("should apply limit when provided", async () => {
      const userId = 2;
      const limit = 5;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.getSharedDocuments(userId, limit);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("LIMIT $2"),
        [userId, limit]
      );
    });

    it("should not return archived documents", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.getSharedDocuments(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("AND d.archived = FALSE"),
        [userId]
      );
    });

    it("should handle database errors", async () => {
      const userId = 2;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.getSharedDocuments(userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("isUserAuthorizedForDocument", () => {
    it("should return true when user owns the document", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockResolvedValueOnce({
        rows: [{ "?column?": 1 }],
      });

      const result = await documentRepository.isUserAuthorizedForDocument(
        documentId,
        userId
      );

      expect(result).toBe(true);
    });

    it("should return true when document is shared with user", async () => {
      const documentId = 1;
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [{ "?column?": 1 }],
      });

      const result = await documentRepository.isUserAuthorizedForDocument(
        documentId,
        userId
      );

      expect(result).toBe(true);
    });

    it("should return false when user has no access", async () => {
      const documentId = 1;
      const userId = 3;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.isUserAuthorizedForDocument(
        documentId,
        userId
      );

      expect(result).toBe(false);
    });

    it("should handle database errors", async () => {
      const documentId = 1;
      const userId = 1;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.isUserAuthorizedForDocument(documentId, userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("revokeShare", () => {
    it("should successfully revoke share access", async () => {
      const documentId = 1;
      const sharedWithUserId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await documentRepository.revokeShare(documentId, sharedWithUserId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("DELETE FROM \"document_share\""),
        [documentId, sharedWithUserId]
      );
    });

    it("should not throw error if share does not exist", async () => {
      const documentId = 1;
      const sharedWithUserId = 2;

      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      await expect(
        documentRepository.revokeShare(documentId, sharedWithUserId)
      ).resolves.not.toThrow();
    });

    it("should handle database errors", async () => {
      const documentId = 1;
      const sharedWithUserId = 2;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.revokeShare(documentId, sharedWithUserId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("getUnseenSharedDocuments", () => {
    it("should return unseen shared documents for a user", async () => {
      const userId = 2;
      const mockRows = [
        {
          id: 10,
          document_name: "Contract.docx",
          owner_username: "alice",
          shared_at: new Date("2026-01-15"),
        },
        {
          id: 11,
          document_name: "Report.docx",
          owner_username: "bob",
          shared_at: new Date("2026-01-16"),
        },
      ];

      (pool.query as any).mockResolvedValueOnce({ rows: mockRows });

      const result = await documentRepository.getUnseenSharedDocuments(userId);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockRows[0].id,
        documentName: mockRows[0].document_name,
        ownerUsername: mockRows[0].owner_username,
        sharedAt: mockRows[0].shared_at,
      });
      expect(result[1]).toEqual({
        id: mockRows[1].id,
        documentName: mockRows[1].document_name,
        ownerUsername: mockRows[1].owner_username,
        sharedAt: mockRows[1].shared_at,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("seen_at IS NULL"),
        [userId]
      );
    });

    it("should filter out archived documents", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.getUnseenSharedDocuments(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("d.archived = FALSE"),
        [userId]
      );
    });

    it("should return results ordered by shared_at DESC", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.getUnseenSharedDocuments(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("ORDER BY ds.shared_at DESC"),
        [userId]
      );
    });

    it("should return empty array when there are no unseen shares", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      const result = await documentRepository.getUnseenSharedDocuments(userId);

      expect(result).toEqual([]);
    });

    it("should join document_share, document, and user tables", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      await documentRepository.getUnseenSharedDocuments(userId);

      const callArg: string = (pool.query as any).mock.calls[0][0];
      expect(callArg).toContain("document_share");
      expect(callArg).toContain("document");
      expect(callArg).toContain("user");
    });

    it("should handle database errors", async () => {
      const userId = 2;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.getUnseenSharedDocuments(userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("markSharedDocumentsAsSeen", () => {
    it("should set seen_at to NOW() for all unseen shares of the user", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rowCount: 3 });

      await documentRepository.markSharedDocumentsAsSeen(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("seen_at = NOW()"),
        [userId]
      );
    });

    it("should only update rows where seen_at IS NULL", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rowCount: 1 });

      await documentRepository.markSharedDocumentsAsSeen(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("seen_at IS NULL"),
        [userId]
      );
    });

    it("should only update shares for the given user", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rowCount: 0 });

      await documentRepository.markSharedDocumentsAsSeen(userId);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("shared_with_user_id = $1"),
        [userId]
      );
    });

    it("should resolve without error when there are no unseen shares", async () => {
      const userId = 2;

      (pool.query as any).mockResolvedValueOnce({ rowCount: 0 });

      await expect(
        documentRepository.markSharedDocumentsAsSeen(userId)
      ).resolves.not.toThrow();
    });

    it("should handle database errors", async () => {
      const userId = 2;

      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.markSharedDocumentsAsSeen(userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("moveDocument", () => {
    it("should move a document to a different project successfully", async () => {
      const documentId = 1;
      const userId = 1;
      const newProjectId = 456;

      // Mock ownership verification
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      const mockRow = {
        id: documentId,
        user_id: userId,
        project_id: newProjectId,
        document_name: "Test Document",
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        file_size: 1024,
        created_at: new Date(),
      };

      // Mock update query
      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.moveDocument(
        documentId,
        userId,
        newProjectId
      );

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        projectId: mockRow.project_id,
        documentName: mockRow.document_name,
        mimeType: mockRow.mime_type,
        fileSize: mockRow.file_size,
        createdAt: mockRow.created_at,
      });

      // Verify ownership check
      expect(pool.query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("SELECT id FROM \"document\" WHERE id = $1 AND user_id = $2"),
        [documentId, userId]
      );

      // Verify update query
      expect(pool.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("SET project_id = $1"),
        [newProjectId, documentId, userId]
      );
    });

    it("should move a document to root (null projectId)", async () => {
      const documentId = 1;
      const userId = 1;

      // Mock ownership verification
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      const mockRow = {
        id: documentId,
        user_id: userId,
        project_id: null,
        document_name: "Test Document",
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        file_size: 1024,
        created_at: new Date(),
      };

      // Mock update query
      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.moveDocument(
        documentId,
        userId,
        null
      );

      expect(result?.projectId).toBeNull();
      expect(pool.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("SET project_id = $1"),
        [null, documentId, userId]
      );
    });

    it("should return null when user does not own the document", async () => {
      const documentId = 1;
      const userId = 2; // Different user
      const newProjectId = 456;

      // Mock ownership verification fails
      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.moveDocument(
        documentId,
        userId,
        newProjectId
      );

      expect(result).toBeNull();
      expect(pool.query).toHaveBeenCalledTimes(1); // No update query
    });

    it("should return null when document does not exist", async () => {
      const documentId = 999;
      const userId = 1;
      const newProjectId = 456;

      // Mock ownership verification fails
      (pool.query as any).mockResolvedValueOnce({
        rows: [],
      });

      const result = await documentRepository.moveDocument(
        documentId,
        userId,
        newProjectId
      );

      expect(result).toBeNull();
    });

    it("should handle database errors during move", async () => {
      const documentId = 1;
      const userId = 1;
      const newProjectId = 456;

      // Mock ownership verification succeeds
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      // Mock update query fails
      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        documentRepository.moveDocument(documentId, userId, newProjectId)
      ).rejects.toThrow("Database error");
    });

    it("should allow moving to the same project (no change)", async () => {
      const documentId = 1;
      const userId = 1;
      const newProjectId = 456;

      // Mock ownership verification
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ id: documentId }],
      });

      const mockRow = {
        id: documentId,
        user_id: userId,
        project_id: newProjectId,
        document_name: "Test Document",
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        file_size: 1024,
        created_at: new Date(),
      };

      // Mock update query
      (pool.query as any).mockResolvedValueOnce({
        rows: [mockRow],
      });

      const result = await documentRepository.moveDocument(
        documentId,
        userId,
        newProjectId
      );

      expect(result?.projectId).toBe(newProjectId);
    });
  });
});