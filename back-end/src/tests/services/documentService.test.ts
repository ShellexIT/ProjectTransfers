import { describe, it, expect, beforeEach, vi } from "vitest";
import { DocumentService } from "../../services/documentService";
import { DocumentRepository } from "../../repositories/documentRepository";

vi.mock("../../repositories/documentRepository");

describe("DocumentService", () => {
  let documentService: DocumentService;
  let mockDocumentRepository: any;

  beforeEach(() => {
    mockDocumentRepository = {
      saveDocument: vi.fn(),
      getUserDocuments: vi.fn(),
      getDocument: vi.fn(),
      getDashboardStats: vi.fn(),
       deleteDocument: vi.fn(),
       moveDocument: vi.fn(),
    };
    documentService = new DocumentService(mockDocumentRepository);
    vi.clearAllMocks();
  });

  describe("storeGeneratedDocument", () => {
    it("should store a document with correct parameters", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const projectId = null;
      const parentId = null;
      const fileBuffer = Buffer.from("test file content");
      const expectedFileSize = fileBuffer.length;

      const mockDocument = {
        id: 1,
        userId,
        documentName,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: expectedFileSize,
        createdAt: new Date(),
      };

      mockDocumentRepository.saveDocument.mockResolvedValueOnce(mockDocument);

      const result = await documentService.storeGeneratedDocument(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer
      );

      expect(mockDocumentRepository.saveDocument).toHaveBeenCalledWith(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer,
        expectedFileSize,
        undefined
      );
      expect(result).toEqual(mockDocument);
    });

    it("should calculate file size correctly from buffer", async () => {
      const userId = 1;
      const documentName = "Large Document";
      const projectId = null;
      const parentId = null;
      const fileBuffer = Buffer.alloc(5000); // 5KB buffer
      const expectedFileSize = 5000;

      const mockDocument = {
        id: 1,
        userId,
        documentName,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: expectedFileSize,
        createdAt: new Date(),
      };

      mockDocumentRepository.saveDocument.mockResolvedValueOnce(mockDocument);

      await documentService.storeGeneratedDocument(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer
      );

      expect(mockDocumentRepository.saveDocument).toHaveBeenCalledWith(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer,
        expectedFileSize,
        undefined
      );
    });

    it("should handle empty buffer", async () => {
      const userId = 1;
      const documentName = "Empty Document";
      const projectId = null;
      const parentId = null;
      const fileBuffer = Buffer.from("");

      const mockDocument = {
        id: 1,
        userId,
        documentName,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: 0,
        createdAt: new Date(),
      };

      mockDocumentRepository.saveDocument.mockResolvedValueOnce(mockDocument);

      const result = await documentService.storeGeneratedDocument(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer
      );

      expect(mockDocumentRepository.saveDocument).toHaveBeenCalledWith(
        userId,
        documentName,
        projectId,
        parentId,
        fileBuffer,
        0,
        undefined
      );
      expect(result).toEqual(mockDocument);
    });

    it("should propagate repository errors", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const projectId = null;
      const parentId = null;
      const fileBuffer = Buffer.from("test content");

      mockDocumentRepository.saveDocument.mockRejectedValueOnce(
        new Error("Database error")
      );

      await expect(
        documentService.storeGeneratedDocument(userId, documentName, projectId, parentId, fileBuffer)
      ).rejects.toThrow("Database error");
    });
  });

  describe("getUserDocuments", () => {
    it("should retrieve all documents for a user", async () => {
      const userId = 1;
      const mockDocuments = [
        {
          id: 1,
          userId,
          documentName: "Document 1",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileSize: 1024,
          createdAt: new Date("2025-01-01"),
        },
        {
          id: 2,
          userId,
          documentName: "Document 2",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileSize: 2048,
          createdAt: new Date("2025-01-02"),
        },
      ];

      mockDocumentRepository.getUserDocuments.mockResolvedValueOnce(
        mockDocuments
      );

      const result = await documentService.getUserDocuments(userId);

      expect(mockDocumentRepository.getUserDocuments).toHaveBeenCalledWith(
        userId,
        undefined
      );
      expect(result).toEqual(mockDocuments);
      expect(result).toHaveLength(2);
    });

    it("should return empty array when user has no documents", async () => {
      const userId = 1;

      mockDocumentRepository.getUserDocuments.mockResolvedValueOnce([]);

      const result = await documentService.getUserDocuments(userId);

      expect(mockDocumentRepository.getUserDocuments).toHaveBeenCalledWith(
        userId,
        undefined
      );
      expect(result).toEqual([]);
    });

    it("should propagate repository errors", async () => {
      const userId = 1;

      mockDocumentRepository.getUserDocuments.mockRejectedValueOnce(
        new Error("Database error")
      );

      await expect(
        documentService.getUserDocuments(userId)
      ).rejects.toThrow("Database error");
    });

    it("should retrieve documents with limit parameter", async () => {
      const userId = 1;
      const limit = 5;
      const mockDocuments = [
        {
          id: 1,
          userId,
          documentName: "Document 1",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileSize: 1024,
          createdAt: new Date("2025-01-01"),
        },
      ];

      mockDocumentRepository.getUserDocuments.mockResolvedValueOnce(
        mockDocuments
      );

      const result = await documentService.getUserDocuments(userId, limit);

      expect(mockDocumentRepository.getUserDocuments).toHaveBeenCalledWith(
        userId,
        limit
      );
      expect(result).toEqual(mockDocuments);
    });
  });

  describe("getDashboardStats", () => {
    it("should retrieve dashboard statistics for a user", async () => {
      const userId = 1;
      const mockStats = {
        totalDocuments: 10,
        completedToday: 3,
      };

      mockDocumentRepository.getDashboardStats.mockResolvedValueOnce(mockStats);

      const result = await documentService.getDashboardStats(userId);

      expect(mockDocumentRepository.getDashboardStats).toHaveBeenCalledWith(userId);
      expect(result).toEqual(mockStats);
      expect(result.totalDocuments).toBe(10);
      expect(result.completedToday).toBe(3);
    });

    it("should return zero stats when user has no documents", async () => {
      const userId = 1;
      const mockStats = {
        totalDocuments: 0,
        completedToday: 0,
      };

      mockDocumentRepository.getDashboardStats.mockResolvedValueOnce(mockStats);

      const result = await documentService.getDashboardStats(userId);

      expect(mockDocumentRepository.getDashboardStats).toHaveBeenCalledWith(userId);
      expect(result.totalDocuments).toBe(0);
      expect(result.completedToday).toBe(0);
    });

    it("should propagate repository errors", async () => {
      const userId = 1;

      mockDocumentRepository.getDashboardStats.mockRejectedValueOnce(
        new Error("Database error")
      );

      await expect(
        documentService.getDashboardStats(userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("getDocument", () => {
    it("should retrieve a specific document for a user", async () => {
      const documentId = 1;
      const userId = 1;
      const mockDocument = {
        id: documentId,
        userId,
        documentName: "Test Document",
        fileContent: Buffer.from("test content"),
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: 12,
        createdAt: new Date(),
      };

      mockDocumentRepository.getDocument.mockResolvedValueOnce(mockDocument);

      const result = await documentService.getDocument(documentId, userId);

      expect(mockDocumentRepository.getDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(result).toEqual(mockDocument);
    });

    it("should return null when document does not exist", async () => {
      const documentId = 999;
      const userId = 1;

      mockDocumentRepository.getDocument.mockResolvedValueOnce(null);

      const result = await documentService.getDocument(documentId, userId);

      expect(mockDocumentRepository.getDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(result).toBeNull();
    });

    it("should return null when document belongs to different user", async () => {
      const documentId = 1;
      const userId = 2;

      mockDocumentRepository.getDocument.mockResolvedValueOnce(null);

      const result = await documentService.getDocument(documentId, userId);

      expect(result).toBeNull();
    });

    it("should propagate repository errors", async () => {
      const documentId = 1;
      const userId = 1;

      mockDocumentRepository.getDocument.mockRejectedValueOnce(
        new Error("Database error")
      );

      await expect(
        documentService.getDocument(documentId, userId)
      ).rejects.toThrow("Database error");
    });
  });

  describe("deleteDocument", () => {
    it("should delete a document successfully", async () => {
      const documentId = 1;
      const userId = 1;

      const mockDeletedDocument = {
        id: documentId,
        userId: userId,
        documentName: "Test Document",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: 1024,
        createdAt: new Date(),
      };

      mockDocumentRepository.deleteDocument.mockResolvedValueOnce(mockDeletedDocument);

      const result = await documentService.deleteDocument(documentId, userId);

      expect(mockDocumentRepository.deleteDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(result).toEqual(mockDeletedDocument);
    });

    it("should return null when document not found", async () => {
      const documentId = 999;
      const userId = 1;

      mockDocumentRepository.deleteDocument.mockResolvedValueOnce(null);

      const result = await documentService.deleteDocument(documentId, userId);

      expect(mockDocumentRepository.deleteDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(result).toBeNull();
    });

    it("should return null when document belongs to different user", async () => {
      const documentId = 1;
      const userId = 2;

      mockDocumentRepository.deleteDocument.mockResolvedValueOnce(null);

      const result = await documentService.deleteDocument(documentId, userId);

      expect(result).toBeNull();
    });

    it("should propagate repository errors", async () => {
      const documentId = 1;
      const userId = 1;

      const error = new Error("Database constraint error");
      mockDocumentRepository.deleteDocument.mockRejectedValueOnce(error);

      await expect(
        documentService.deleteDocument(documentId, userId)
      ).rejects.toThrow("Database constraint error");
    });
  });

  describe("deleteMultipleDocuments", () => {
    it("should delete multiple documents successfully", async () => {
      const userId = 1;
      const documentIds = [1, 2, 3];

      mockDocumentRepository.deleteDocument
        .mockResolvedValueOnce({
          id: 1,
          documentName: "Doc 1",
          fileSize: 100,
        })
        .mockResolvedValueOnce({
          id: 2,
          documentName: "Doc 2",
          fileSize: 200,
        })
        .mockResolvedValueOnce({
          id: 3,
          documentName: "Doc 3",
          fileSize: 300,
        });

      const result = await documentService.deleteMultipleDocuments(documentIds, userId);

      expect(mockDocumentRepository.deleteDocument).toHaveBeenCalledTimes(3);
      expect(result.success).toBe(3);
      expect(result.failed).toBe(0);
      expect(result.results).toHaveLength(3);
    });

    it("should handle mixed success and failure", async () => {
      const userId = 1;
      const documentIds = [1, 2, 3];

      mockDocumentRepository.deleteDocument
        .mockResolvedValueOnce({
          id: 1,
          documentName: "Doc 1",
          fileSize: 100,
        })
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(new Error("Delete failed"));

      const result = await documentService.deleteMultipleDocuments(documentIds, userId);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(2);
      expect(result.results).toEqual([
        expect.objectContaining({ documentId: 1, success: true }),
        expect.objectContaining({
          documentId: 2,
          success: false,
          error: "Document not found or no permission",
        }),
        expect.objectContaining({
          documentId: 3,
          success: false,
          error: "Delete failed",
        }),
      ]);
    });
  });

  describe("moveDocument", () => {
  it("should move a document to a different project successfully", async () => {
    const documentId = 1;
    const userId = 1;
    const newProjectId = 456;

    const mockMovedDocument = {
      id: documentId,
      userId: userId,
      projectId: newProjectId,
      documentName: "Test Document",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 1024,
      createdAt: new Date(),
    };

    mockDocumentRepository.moveDocument.mockResolvedValueOnce(mockMovedDocument);

    const result = await documentService.moveDocument(
      documentId,
      userId,
      newProjectId
    );

    expect(mockDocumentRepository.moveDocument).toHaveBeenCalledWith(
      documentId,
      userId,
      newProjectId
    );
    expect(result).toEqual(mockMovedDocument);
    expect(result?.projectId).toBe(newProjectId);
  });

  it("should move a document to root (null projectId)", async () => {
    const documentId = 1;
    const userId = 1;

    const mockMovedDocument = {
      id: documentId,
      userId: userId,
      projectId: null,
      documentName: "Test Document",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 1024,
      createdAt: new Date(),
    };

    mockDocumentRepository.moveDocument.mockResolvedValueOnce(mockMovedDocument);

    const result = await documentService.moveDocument(
      documentId,
      userId,
      null
    );

    expect(mockDocumentRepository.moveDocument).toHaveBeenCalledWith(
      documentId,
      userId,
      null
    );
    expect(result?.projectId).toBeNull();
  });

  it("should return null when document not found", async () => {
    const documentId = 999;
    const userId = 1;
    const newProjectId = 456;

    mockDocumentRepository.moveDocument.mockResolvedValueOnce(null);

    const result = await documentService.moveDocument(
      documentId,
      userId,
      newProjectId
    );

    expect(mockDocumentRepository.moveDocument).toHaveBeenCalledWith(
      documentId,
      userId,
      newProjectId
    );
    expect(result).toBeNull();
  });

  it("should return null when user does not own the document", async () => {
    const documentId = 1;
    const userId = 2; // Different user
    const newProjectId = 456;

    mockDocumentRepository.moveDocument.mockResolvedValueOnce(null);

    const result = await documentService.moveDocument(
      documentId,
      userId,
      newProjectId
    );

    expect(result).toBeNull();
  });

  it("should propagate repository errors", async () => {
    const documentId = 1;
    const userId = 1;
    const newProjectId = 456;

    const error = new Error("Database error");
    mockDocumentRepository.moveDocument.mockRejectedValueOnce(error);

    await expect(
      documentService.moveDocument(documentId, userId, newProjectId)
    ).rejects.toThrow("Database error");
  });
});
});
