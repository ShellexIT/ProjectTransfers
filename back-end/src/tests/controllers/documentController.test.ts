import { describe, it, expect, beforeEach, vi } from "vitest";
import { Request, Response } from "express";
import { DocumentController } from "../../controllers/documentController";
import logger from "../../config/logger.config";

// Mock the container
vi.mock("../../container", () => ({
  container: {
    documentService: {
      storeGeneratedDocument: vi.fn(),
      getUserDocuments: vi.fn(),
      getDocument: vi.fn(),
      getDashboardStats: vi.fn(),
      deleteDocument: vi.fn(),
      deleteMultipleDocuments: vi.fn(),
      moveDocument: vi.fn(),
    },
    documentRepository: {
      shareDocument: vi.fn(),
      getSharedDocuments: vi.fn(),
      getUnseenSharedDocuments: vi.fn(),
      markSharedDocumentsAsSeen: vi.fn(),
      countUserDocuments: vi.fn(),
    },
    systemSettingsService: {
      getSetting: vi.fn(),
    },
  },
}));

import { container } from "../../container";

describe("DocumentController", () => {
  let documentController: DocumentController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let consoleInfoSpy: any;
  let consoleWarnSpy: any;
  let consoleErrorSpy: any;

  beforeEach(() => {
    documentController = new DocumentController();

    mockRequest = {
      body: {},
      headers: {},
      params: {},
      query: {},
      file: undefined,
      session: undefined,
    };

    mockResponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
      setHeader: vi.fn().mockReturnThis(),
    };

    // Spy on logger methods
    consoleInfoSpy = vi.spyOn(logger, "info").mockImplementation(() => logger);
    consoleWarnSpy = vi.spyOn(logger, "warn").mockImplementation(() => logger);
    consoleErrorSpy = vi.spyOn(logger, "error").mockImplementation(() => logger);

    vi.clearAllMocks();
  });

  describe("storeDocument", () => {
    it("should store a document successfully with session userId", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const fileBuffer = Buffer.from("test content");

      mockRequest.body = { documentName };
      mockRequest.file = {
        buffer: fileBuffer,
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;
      (mockRequest as any).userId = userId;

      const mockDocument = {
        id: 1,
        documentName,
      };

      (container.documentService.storeGeneratedDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.storeGeneratedDocument).toHaveBeenCalledWith(
        userId,
        documentName,
        null,
        null,
        fileBuffer,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Document stored successfully",
        data: {
          documentId: mockDocument.id,
          documentName: mockDocument.documentName,
        },
      });
    });

    it("should store a document successfully with body userId", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const fileBuffer = Buffer.from("test content");

      mockRequest.body = { documentName, userId };
      mockRequest.file = {
        buffer: fileBuffer,
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;

      const mockDocument = {
        id: 1,
        documentName,
      };

      (container.documentService.storeGeneratedDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.storeGeneratedDocument).toHaveBeenCalledWith(
        userId,
        documentName,
        null,
        null,
        fileBuffer,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });

    it("should allow internal service without userId", async () => {
      const documentName = "Internal Service Document";
      const fileBuffer = Buffer.from("test content");

      mockRequest.body = { documentName };
      mockRequest.headers = { "x-internal-service": "document-creation-service" };
      mockRequest.file = {
        buffer: fileBuffer,
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;

      const mockDocument = {
        id: 1,
        documentName,
      };

      (container.documentService.storeGeneratedDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });

    it("should return 401 when no session or internal service header", async () => {
      mockRequest.body = { documentName: "Test" };
      mockRequest.file = {
        buffer: Buffer.from("test"),
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        "Unauthorized document storage attempt"
      );
      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized - no session found",
      });
    });

    it("should return 400 when no file is uploaded", async () => {
      mockRequest.body = { documentName: "Test Document" };
      (mockRequest as any).userId = 1;
      mockRequest.file = undefined;

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "No file uploaded",
      });
    });

    it("should return 400 when documentName is missing", async () => {
      mockRequest.body = {};
      (mockRequest as any).userId = 1;
      mockRequest.file = {
        buffer: Buffer.from("test"),
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document name is required",
      });
    });

    it("should handle service errors", async () => {
      const userId = 1;
      const documentName = "Test Document";
      const fileBuffer = Buffer.from("test content");

      mockRequest.body = { documentName };
      mockRequest.file = {
        buffer: fileBuffer,
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;
      (mockRequest as any).userId = userId;

      const error = new Error("Database error");
      (container.documentService.storeGeneratedDocument as any).mockRejectedValueOnce(
        error
      );

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Document storage error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to store document",
        error: "Database error",
      });
    });

    it("should reject storage when MAX_DOCUMENTS_PER_USER limit is met", async () => {
      const userId = 1;
      const documentName = "Overlimit Document";

      mockRequest.body = { documentName };
      mockRequest.file = {
        buffer: Buffer.from("test"),
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;
      (mockRequest as any).userId = userId;
      (mockRequest as any).userRole = 'user';

      // Mock setting to '1'
      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce('1');
      // Mock existing documents count to '1' (which is >= limit)
      (container.documentRepository.countUserDocuments as any).mockResolvedValueOnce(1);

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(507);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        errorCode: 'DOCUMENT_LIMIT_REACHED',
        message: "You have reached the maximum of 1 document allowed per user. Please delete some documents before creating new ones.",
      });
      // Should not have called actual store
      expect(container.documentService.storeGeneratedDocument).not.toHaveBeenCalled();
    });

    it("should allow storage hitting MAX_DOCUMENTS_PER_USER if user is admin", async () => {
      const userId = 1;
      const documentName = "Admin Overlimit Document";
      mockRequest.body = { documentName };
      mockRequest.file = {
        buffer: Buffer.from("test"),
        originalname: "test.docx",
        mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      } as any;
      (mockRequest as any).userId = userId;
      (mockRequest as any).userRole = 'admin';

      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce('1');
      // Even if countUserDocuments would return > 1, admin bypasses it. Actually, counter isn't even called.
      const mockDocument = { id: 1, documentName };
      (container.documentService.storeGeneratedDocument as any).mockResolvedValueOnce(mockDocument);

      await documentController.storeDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(container.documentService.storeGeneratedDocument).toHaveBeenCalled();
    });
  });

  describe("getUserDocuments", () => {
    it("should retrieve user documents successfully", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const mockDocuments = [
        {
          id: 1,
          documentName: "Document 1",
          fileSize: 1024,
          createdAt: new Date(),
        },
        {
          id: 2,
          documentName: "Document 2",
          fileSize: 2048,
          createdAt: new Date(),
        },
      ];

      (container.documentService.getUserDocuments as any).mockResolvedValueOnce(
        mockDocuments
      );

      await documentController.getUserDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.getUserDocuments).toHaveBeenCalledWith(
        userId,
        undefined
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockDocuments,
      });
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;

      await documentController.getUserDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle service errors", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const error = new Error("Database error");
      (container.documentService.getUserDocuments as any).mockRejectedValueOnce(
        error
      );

      await documentController.getUserDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Get documents error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to retrieve documents",
        error: "Database error",
      });
    });

    it("should retrieve user documents with limit parameter", async () => {
      const userId = 1;
      const limit = 5;
      (mockRequest as any).userId = userId;
      mockRequest.query = { limit: limit.toString() };

      const mockDocuments = [
        {
          id: 1,
          documentName: "Document 1",
          fileSize: 1024,
          createdAt: new Date(),
        },
      ];

      (container.documentService.getUserDocuments as any).mockResolvedValueOnce(
        mockDocuments
      );

      await documentController.getUserDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.getUserDocuments).toHaveBeenCalledWith(
        userId,
        limit
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockDocuments,
      });
    });
  });

  describe("getDashboardStats", () => {
    it("should retrieve dashboard stats successfully", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const mockStats = {
        totalDocuments: 10,
        completedToday: 3,
      };

      (container.documentService.getDashboardStats as any).mockResolvedValueOnce(
        mockStats
      );

      await documentController.getDashboardStats(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.getDashboardStats).toHaveBeenCalledWith(
        userId
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockStats,
      });
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;

      await documentController.getDashboardStats(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle service errors", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const error = new Error("Database error");
      (container.documentService.getDashboardStats as any).mockRejectedValueOnce(
        error
      );

      await documentController.getDashboardStats(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Get dashboard stats error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to retrieve dashboard stats",
        error: "Database error",
      });
    });
  });

  describe("downloadDocument", () => {
    it("should download a document successfully without adding extra .docx extension", async () => {
      const userId = 1;
      const documentId = 1;
      const fileContent = Buffer.from("test content");

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const mockDocument = {
        id: documentId,
        documentName: "Test Document.docx",
        fileContent,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: fileContent.length,
        createdAt: new Date(),
      };

      (container.documentService.getDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.getDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        "Content-Type",
        mockDocument.mimeType
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        "Content-Disposition",
        `attachment; filename="Test Document.docx"`
      );
      expect(mockResponse.send).toHaveBeenCalledWith(fileContent);
    });

    it("should add .docx extension when document name does not have it", async () => {
      const userId = 1;
      const documentId = 1;
      const fileContent = Buffer.from("test content");

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const mockDocument = {
        id: documentId,
        documentName: "Test Document",
        fileContent,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: fileContent.length,
        createdAt: new Date(),
      };

      (container.documentService.getDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.getDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        "Content-Type",
        mockDocument.mimeType
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        "Content-Disposition",
        `attachment; filename="Test Document.docx"`
      );
      expect(mockResponse.send).toHaveBeenCalledWith(fileContent);
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;
      mockRequest.params = { id: "1" };

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should return 404 when document does not exist", async () => {
      const userId = 1;
      const documentId = 999;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      (container.documentService.getDocument as any).mockResolvedValueOnce(null);

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document not found",
      });
    });

    it("should return 404 when document has no file content", async () => {
      const userId = 1;
      const documentId = 1;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const mockDocument = {
        id: documentId,
        documentName: "Test Document",
        fileContent: null,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize: 0,
        createdAt: new Date(),
      };

      (container.documentService.getDocument as any).mockResolvedValueOnce(
        mockDocument
      );

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document not found",
      });
    });

    it("should handle service errors", async () => {
      const userId = 1;
      const documentId = 1;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const error = new Error("Database error");
      (container.documentService.getDocument as any).mockRejectedValueOnce(error);

      await documentController.downloadDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Download document error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to download document",
        error: "Database error",
      });
    });
  });

  describe("deleteDocument", () => {
    it("should delete a document successfully", async () => {
      const userId = 1;
      const documentId = 123;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const mockDeletedDocument = {
        id: documentId,
        documentName: "Test Document",
        fileSize: 1024,
        deletedAt: new Date().toISOString()
      };

      (container.documentService.deleteDocument as any).mockResolvedValueOnce(
        mockDeletedDocument
      );

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.deleteDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Document deleted!",
        data: {
          id: mockDeletedDocument.id,
          documentName: mockDeletedDocument.documentName,
          fileSize: mockDeletedDocument.fileSize,
          deletedAt: expect.any(String)
        }
      });
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;
      mockRequest.params = { id: "1" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized - invalid user ID"
      });
    });

    it("should return 401 when userId is invalid (non-positive number)", async () => {
      (mockRequest as any).userId = 0;
      mockRequest.params = { id: "1" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized - invalid user ID"
      });
    });

    it("should return 401 when userId is not a number", async () => {
      (mockRequest as any).userId = "not-a-number";
      mockRequest.params = { id: "1" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized - invalid user ID"
      });
    });

    it("should return 400 when documentId is invalid (non-positive number)", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "0" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid document ID"
      });
    });

    it("should return 400 when documentId is not a number", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "invalid" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid document ID"
      });
    });

    it("should return 400 when documentId is missing from params", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      mockRequest.params = {};

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid document ID"
      });
    });

    it("should return 404 when document does not exist or user has no permission", async () => {
      const userId = 1;
      const documentId = 999;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      // Service returns null when document not found or user has no permission
      (container.documentService.deleteDocument as any).mockResolvedValueOnce(null);

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.deleteDocument).toHaveBeenCalledWith(
        documentId,
        userId
      );
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        `Delete failed: Document ${documentId} cannot be deleted for user ${userId}`
      );
      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document not found or you do not have permission"
      });
    });

    it("should handle service errors gracefully", async () => {
      const userId = 1;
      const documentId = 123;

      (mockRequest as any).userId = userId;
      mockRequest.params = { id: documentId.toString() };

      const error = new Error("Database constraint violation");
      (container.documentService.deleteDocument as any).mockRejectedValueOnce(error);

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Delete document error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to delete document",
        error: error.message
      });
    });

    it("should handle errors when documentId cannot be parsed", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "123abc" };

      await documentController.deleteDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid document ID"
      });
      // Ensure service is not called when validation fails
      expect(container.documentService.deleteDocument).not.toHaveBeenCalled();
    });
  });

  describe("deleteMultipleDocuments", () => {
    it("should delete multiple documents successfully", async () => {
      const userId = 1;
      const documentIds = [1, 2, 3];

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentIds };

      (container.documentService.deleteMultipleDocuments as any).mockResolvedValueOnce({
        success: 3,
        failed: 0,
        results: [],
      });

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentService.deleteMultipleDocuments).toHaveBeenCalledWith(
        documentIds,
        userId
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Deleted 3 documents successfully",
        data: { success: 3, failed: 0, results: [] },
      });
    });

    it("should return 401 when user is not authenticated", async () => {
      mockRequest.body = { documentIds: [1, 2] };

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
      expect(container.documentService.deleteMultipleDocuments).not.toHaveBeenCalled();
    });

    it("should return 400 when documentIds is missing", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = {};

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "documentIds array is required and must not be empty",
      });
    });

    it("should return 400 when documentIds is empty", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { documentIds: [] };

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "documentIds array is required and must not be empty",
      });
    });

    it("should return 400 when documentIds contains invalid values", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { documentIds: [1, -2, 3] };

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "All document IDs must be positive numbers",
      });
      expect(container.documentService.deleteMultipleDocuments).not.toHaveBeenCalled();
    });

    it("should handle service errors", async () => {
      const userId = 1;
      const documentIds = [1, 2];

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentIds };

      const error = new Error("Database error");
      (container.documentService.deleteMultipleDocuments as any).mockRejectedValueOnce(
        error
      );

      await documentController.deleteMultipleDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Delete multiple documents error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to delete documents",
        error: "Database error",
      });
    });
  });

  describe("shareDocument", () => {
    it("should successfully share a document with a single user", async () => {
      const userId = 1;
      const documentId = 1;
      const userIds = [2];

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentId, userIds };

      (container.documentRepository.shareDocument as any).mockResolvedValue(undefined);

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.shareDocument).toHaveBeenCalledWith(
        documentId,
        userId,
        userIds[0]
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Document shared with 1 user(s)",
      });
    });

    it("should successfully share a document with multiple users", async () => {
      const userId = 1;
      const documentId = 1;
      const userIds = [2, 3, 4];

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentId, userIds };

      (container.documentRepository.shareDocument as any).mockResolvedValue(undefined);

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.shareDocument).toHaveBeenCalledTimes(3);
      expect(container.documentRepository.shareDocument).toHaveBeenNthCalledWith(
        1,
        documentId,
        userId,
        2
      );
      expect(container.documentRepository.shareDocument).toHaveBeenNthCalledWith(
        2,
        documentId,
        userId,
        3
      );
      expect(container.documentRepository.shareDocument).toHaveBeenNthCalledWith(
        3,
        documentId,
        userId,
        4
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Document shared with 3 user(s)",
      });
    });

    it("should return 401 when user is not authenticated", async () => {
      (mockRequest as any).userId = undefined;
      mockRequest.body = { documentId: 1, userIds: [2] };

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
      expect(container.documentRepository.shareDocument).not.toHaveBeenCalled();
    });

    it("should return 400 when documentId is missing", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { userIds: [2] };

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document ID and user IDs are required",
      });
      expect(container.documentRepository.shareDocument).not.toHaveBeenCalled();
    });

    it("should return 400 when userIds is missing", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { documentId: 1 };

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document ID and user IDs are required",
      });
      expect(container.documentRepository.shareDocument).not.toHaveBeenCalled();
    });

    it("should return 400 when userIds is not an array", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { documentId: 1, userIds: "not-an-array" };

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document ID and user IDs are required",
      });
      expect(container.documentRepository.shareDocument).not.toHaveBeenCalled();
    });

    it("should return 400 when userIds is an empty array", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.body = { documentId: 1, userIds: [] };

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document ID and user IDs are required",
      });
      expect(container.documentRepository.shareDocument).not.toHaveBeenCalled();
    });

    it("should handle repository errors gracefully", async () => {
      const userId = 1;
      const documentId = 1;
      const userIds = [2];
      const error = new Error("Document not found or user is not the owner");

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentId, userIds };

      (container.documentRepository.shareDocument as any).mockRejectedValueOnce(error);

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith("Share document error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Document not found or user is not the owner",
        error: "Document not found or user is not the owner",
      });
    });

    it("should handle database errors", async () => {
      const userId = 1;
      const documentId = 1;
      const userIds = [2];
      const error = new Error("Database connection error");

      (mockRequest as any).userId = userId;
      mockRequest.body = { documentId, userIds };

      (container.documentRepository.shareDocument as any).mockRejectedValueOnce(error);

      await documentController.shareDocument(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith("Share document error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Database connection error",
        error: "Database connection error",
      });
    });
  });

  describe("getSharedDocuments", () => {
    it("should successfully retrieve documents shared with user", async () => {
      const userId = 1;
      const mockDocuments = [
        {
          id: 1,
          userId: 2,
          documentName: "Shared Document 1",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileSize: 1024,
          createdAt: new Date("2025-01-01"),
          archived: false,
          archivedAt: null,
        },
        {
          id: 2,
          userId: 3,
          documentName: "Shared Document 2",
          mimeType: "application/pdf",
          fileSize: 2048,
          createdAt: new Date("2025-01-02"),
          archived: false,
          archivedAt: null,
        },
      ];

      (mockRequest as any).userId = userId;

      (container.documentRepository.getSharedDocuments as any).mockResolvedValueOnce(
        mockDocuments
      );

      await documentController.getSharedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.getSharedDocuments).toHaveBeenCalledWith(
        userId,
        undefined
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockDocuments,
      });
    });

    it("should return empty array when no documents are shared", async () => {
      const userId = 1;

      (mockRequest as any).userId = userId;

      (container.documentRepository.getSharedDocuments as any).mockResolvedValueOnce([]);

      await documentController.getSharedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: [],
      });
    });

    it("should return 401 when user is not authenticated", async () => {
      (mockRequest as any).userId = undefined;

      await documentController.getSharedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
      expect(container.documentRepository.getSharedDocuments).not.toHaveBeenCalled();
    });

    it("should apply limit parameter when provided", async () => {
      const userId = 1;
      const limit = 5;

      (mockRequest as any).userId = userId;
      mockRequest.query = { limit: limit.toString() };

      (container.documentRepository.getSharedDocuments as any).mockResolvedValueOnce([]);

      await documentController.getSharedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.getSharedDocuments).toHaveBeenCalledWith(
        userId,
        limit
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });

    it("should handle repository errors", async () => {
      const userId = 1;
      const error = new Error("Database error");

      (mockRequest as any).userId = userId;

      (container.documentRepository.getSharedDocuments as any).mockRejectedValueOnce(error);

      await documentController.getSharedDocuments(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Get shared documents error:",
        error
      );
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to retrieve shared documents",
        error: "Database error",
      });
    });
  });

  describe("downloadTemplate", () => {
    beforeEach(() => {
      // Mock global fetch
      global.fetch = vi.fn();
    });

    it("should download template successfully with filename only", async () => {
      const userId = 1;
      const filename = "test.docx";
      const mockFileContent = "mock file content";
      const mockArrayBuffer = new ArrayBuffer(mockFileContent.length);
      const view = new Uint8Array(mockArrayBuffer);
      for (let i = 0; i < mockFileContent.length; i++) {
        view[i] = mockFileContent.charCodeAt(i);
      }

      (mockRequest as any).userId = userId;
      mockRequest.query = { filename };

      const mockFetchResponse = {
        ok: true,
        status: 200,
        arrayBuffer: vi.fn().mockResolvedValue(mockArrayBuffer),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(global.fetch).toHaveBeenCalledWith(
        "http://sda-data-fetching:5000/download-doc?filename=test.docx",
        expect.objectContaining({
          method: "GET",
          headers: { "x-internal-service": "sda-back-end" }
        })
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      expect(mockResponse.setHeader).toHaveBeenCalledWith("Content-Disposition", `attachment; filename="${filename}"`);
      expect(mockResponse.setHeader).toHaveBeenCalledWith("Content-Length", mockFileContent.length.toString());
      expect(mockResponse.send).toHaveBeenCalled();
    });

    it("should download template with relative_path", async () => {
      const userId = 1;
      const filename = "test.docx";
      const relativePath = "templates/legal";
      const mockBuffer = Buffer.from("mock file content");

      (mockRequest as any).userId = userId;
      mockRequest.query = { filename, relative_path: relativePath };

      const mockFetchResponse = {
        ok: true,
        status: 200,
        arrayBuffer: vi.fn().mockResolvedValue(mockBuffer.buffer),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(global.fetch).toHaveBeenCalledWith(
        "http://sda-data-fetching:5000/download-doc?filename=test.docx&relative_path=templates%2Flegal",
        expect.any(Object)
      );
    });

    it("should return 401 when no session exists", async () => {
      mockRequest.query = { filename: "test.docx" };

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized"
      });
    });

    it("should return 400 when filename is missing", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = {};

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Filename is required"
      });
    });

    it("should return 404 when file not found", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "nonexistent.docx" };

      const mockFetchResponse = {
        ok: false,
        status: 404,
        json: vi.fn().mockResolvedValue({
          error: "File not found",
          status_code: 404,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "File not found"
      });
    });

    it("should return 415 when file type is invalid", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.exe" };

      const mockFetchResponse = {
        ok: false,
        status: 415,
        json: vi.fn().mockResolvedValue({
          error: "Only .doc and .docx files are allowed",
          status_code: 415,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(415);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Only .doc and .docx files are allowed"
      });
    });

    it("should return 400 for path traversal attempts", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx", relative_path: "../../etc" };

      const mockFetchResponse = {
        ok: false,
        status: 400,
        json: vi.fn().mockResolvedValue({
          error: "Path traversal detected",
          status_code: 400,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Path traversal detected"
      });
    });

    it("should return 502 when data-fetching service is unreachable", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx" };

      const error = new Error("fetch failed");
      (error as any).code = "ECONNREFUSED";
      (global.fetch as any).mockRejectedValueOnce(error);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(502);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Data-fetching service is unavailable"
      });
    });

    it("should return 500 for unexpected errors", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx" };

      const error = new Error("Unexpected error");
      (global.fetch as any).mockRejectedValueOnce(error);

      await documentController.downloadTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to download template",
        error: "Unexpected error"
      });
    });
  });

  describe("getUnseenShares", () => {
    it("should return unseen shared documents successfully", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const mockShares = [
        {
          id: 10,
          documentName: "Contract.docx",
          ownerUsername: "alice",
          sharedAt: new Date("2026-01-15"),
        },
        {
          id: 11,
          documentName: "Report.docx",
          ownerUsername: "bob",
          sharedAt: new Date("2026-01-16"),
        },
      ];

      (container.documentRepository.getUnseenSharedDocuments as any).mockResolvedValueOnce(
        mockShares
      );

      await documentController.getUnseenShares(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.getUnseenSharedDocuments).toHaveBeenCalledWith(userId);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockShares,
      });
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;

      await documentController.getUnseenShares(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should return empty array when there are no unseen shares", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      (container.documentRepository.getUnseenSharedDocuments as any).mockResolvedValueOnce([]);

      await documentController.getUnseenShares(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: [],
      });
    });

    it("should handle repository errors", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const error = new Error("Database error");
      (container.documentRepository.getUnseenSharedDocuments as any).mockRejectedValueOnce(error);

      await documentController.getUnseenShares(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith("Get unseen shares error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to retrieve unseen shares",
        error: "Database error",
      });
    });
  });

  describe("markSharesAsSeen", () => {
    it("should mark all unseen shares as seen successfully", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      (container.documentRepository.markSharedDocumentsAsSeen as any).mockResolvedValueOnce(
        undefined
      );

      await documentController.markSharesAsSeen(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(container.documentRepository.markSharedDocumentsAsSeen).toHaveBeenCalledWith(userId);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Shares marked as seen",
      });
    });

    it("should return 401 when no session exists", async () => {
      (mockRequest as any).userId = undefined;

      await documentController.markSharesAsSeen(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle repository errors", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      const error = new Error("Database error");
      (container.documentRepository.markSharedDocumentsAsSeen as any).mockRejectedValueOnce(error);

      await documentController.markSharesAsSeen(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith("Mark shares as seen error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to mark shares as seen",
        error: "Database error",
      });
    });

    it("should be a no-op when there are no unseen shares (resolves cleanly)", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;

      // Repository updates 0 rows — still resolves without error
      (container.documentRepository.markSharedDocumentsAsSeen as any).mockResolvedValueOnce(
        undefined
      );

      await documentController.markSharesAsSeen(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Shares marked as seen",
      });
    });
  });

  describe("deleteTemplate", () => {
    beforeEach(() => {
      // Mock global fetch
      global.fetch = vi.fn();
    });

    it("should delete template successfully", async () => {
      const userId = 1;
      const filename = "test.docx";

      (mockRequest as any).userId = userId;
      mockRequest.query = { filename };

      const mockFetchResponse = {
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          message: "deleted",
          filename: "test.docx",
          path: "/sharedFiles/test.docx"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(global.fetch).toHaveBeenCalledWith(
        "http://sda-data-fetching:5000/delete-doc?filename=test.docx",
        expect.objectContaining({
          method: "DELETE",
          headers: { "x-internal-service": "sda-back-end" }
        })
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Template deleted successfully",
        data: {
          filename: "test.docx",
          path: "/sharedFiles/test.docx"
        }
      });
    });

    it("should delete template with relative_path", async () => {
      const userId = 1;
      const filename = "test.docx";
      const relativePath = "templates/legal";

      (mockRequest as any).userId = userId;
      mockRequest.query = { filename, relative_path: relativePath };

      const mockFetchResponse = {
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          message: "deleted",
          filename: "test.docx",
          path: "/sharedFiles/templates/legal/test.docx"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(global.fetch).toHaveBeenCalledWith(
        "http://sda-data-fetching:5000/delete-doc?filename=test.docx&relative_path=templates%2Flegal",
        expect.any(Object)
      );
    });

    it("should return 401 when no session exists", async () => {
      mockRequest.query = { filename: "test.docx" };

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized"
      });
    });

    it("should return 400 when filename is missing", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = {};

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Filename is required"
      });
    });

    it("should return 404 when file not found", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "nonexistent.docx" };

      const mockFetchResponse = {
        ok: false,
        status: 404,
        json: vi.fn().mockResolvedValue({
          error: "File not found",
          status_code: 404,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "File not found"
      });
    });

    it("should return 415 for invalid file type", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.exe" };

      const mockFetchResponse = {
        ok: false,
        status: 415,
        json: vi.fn().mockResolvedValue({
          error: "Only .doc and .docx files are allowed",
          status_code: 415,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(415);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Only .doc and .docx files are allowed"
      });
    });

    it("should return 400 for path traversal attempts", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx", relative_path: "../../etc" };

      const mockFetchResponse = {
        ok: false,
        status: 400,
        json: vi.fn().mockResolvedValue({
          error: "Path traversal detected",
          status_code: 400,
          timestamp: "2026-02-04T12:00:00"
        }),
      };

      (global.fetch as any).mockResolvedValueOnce(mockFetchResponse);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Path traversal detected"
      });
    });

    it("should return 502 when data-fetching service is unreachable", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx" };

      const error = new Error("fetch failed");
      (error as any).code = "ECONNREFUSED";
      (global.fetch as any).mockRejectedValueOnce(error);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(502);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Data-fetching service is unavailable"
      });
    });

    it("should return 500 for unexpected errors", async () => {
      (mockRequest as any).userId = 1;
      mockRequest.query = { filename: "test.docx" };

      const error = new Error("Unexpected error");
      (global.fetch as any).mockRejectedValueOnce(error);

      await documentController.deleteTemplate(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to delete template",
        error: "Unexpected error"
      });
    });
  });
  
  describe("moveDocument", () => {
  it("should move a document successfully", async () => {
    const userId = 1;
    const documentId = 123;
    const newProjectId = 456;

    (mockRequest as any).userId = userId;
    mockRequest.params = { id: documentId.toString() };
    mockRequest.body = { projectId: newProjectId };

    const mockMovedDocument = {
      id: documentId,
      documentName: "Test Document",
      projectId: newProjectId,
    };

    (container.documentService.moveDocument as any).mockResolvedValueOnce(
      mockMovedDocument
    );

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(container.documentService.moveDocument).toHaveBeenCalledWith(
      documentId,
      userId,
      newProjectId
    );
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: true,
      message: "Document moved successfully",
      data: {
        id: mockMovedDocument.id,
        documentName: mockMovedDocument.documentName,
        projectId: mockMovedDocument.projectId,
      },
    });
  });

  it("should move a document to root (null projectId)", async () => {
    const userId = 1;
    const documentId = 123;

    (mockRequest as any).userId = userId;
    mockRequest.params = { id: documentId.toString() };
    mockRequest.body = { projectId: null };

    const mockMovedDocument = {
      id: documentId,
      documentName: "Test Document",
      projectId: null,
    };

    (container.documentService.moveDocument as any).mockResolvedValueOnce(
      mockMovedDocument
    );

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(container.documentService.moveDocument).toHaveBeenCalledWith(
      documentId,
      userId,
      null
    );
    expect(mockResponse.status).toHaveBeenCalledWith(200);
  });

  it("should return 401 when user is not authenticated", async () => {
    (mockRequest as any).userId = undefined;
    mockRequest.params = { id: "123" };
    mockRequest.body = { projectId: 456 };

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(mockResponse.status).toHaveBeenCalledWith(401);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: "Unauthorized",
    });
    expect(container.documentService.moveDocument).not.toHaveBeenCalled();
  });

  it("should return 400 when documentId is invalid", async () => {
    const userId = 1;
    (mockRequest as any).userId = userId;
    mockRequest.params = { id: "invalid" };
    mockRequest.body = { projectId: 456 };

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: "Invalid document ID",
    });
  });

  it("should return 404 when document not found or no permission", async () => {
    const userId = 1;
    const documentId = 999;

    (mockRequest as any).userId = userId;
    mockRequest.params = { id: documentId.toString() };
    mockRequest.body = { projectId: 456 };

    (container.documentService.moveDocument as any).mockResolvedValueOnce(null);

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: "Document not found or you do not have permission",
    });
  });

  it("should handle service errors", async () => {
    const userId = 1;
    const documentId = 123;

    (mockRequest as any).userId = userId;
    mockRequest.params = { id: documentId.toString() };
    mockRequest.body = { projectId: 456 };

    const error = new Error("Database error");
    (container.documentService.moveDocument as any).mockRejectedValueOnce(error);

    await documentController.moveDocument(
      mockRequest as Request,
      mockResponse as Response
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith("Move document error:", error);
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: "Failed to move document",
      error: "Database error",
    });
  });
});
});