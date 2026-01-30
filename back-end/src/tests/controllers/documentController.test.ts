import { describe, it, expect, beforeEach, vi } from "vitest";
import { Request, Response } from "express";
import { DocumentController } from "../../controllers/documentController";

// Mock the container
vi.mock("../../container", () => ({
  container: {
    documentService: {
      storeGeneratedDocument: vi.fn(),
      getUserDocuments: vi.fn(),
      getDocument: vi.fn(),
      getDashboardStats: vi.fn(),
      deleteDocument: vi.fn(),
    },
    documentRepository: {
      shareDocument: vi.fn(),
      getSharedDocuments: vi.fn(),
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

    // Spy on console methods
    consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => { });
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => { });
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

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
        fileBuffer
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
        fileBuffer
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
});
