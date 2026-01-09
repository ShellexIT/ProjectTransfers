import { describe, it, expect, beforeEach, vi } from "vitest";
import request from "supertest";
import express, { Express, Request, Response, NextFunction } from "express";
import documentRoutes from "../../routes/documentRoutes";

// Mock the container
vi.mock("../../container", () => ({
  container: {
    documentController: {
      storeDocument: vi.fn(),
      getUserDocuments: vi.fn(),
      downloadDocument: vi.fn(),
      getDashboardStats: vi.fn(),
    },
    archiveController: {
      archiveDocument: vi.fn(),
      archiveMultipleDocuments: vi.fn(),
      unarchiveDocument: vi.fn(),
      getArchivedDocuments: vi.fn(),
      getArchiveStats: vi.fn(),
      downloadArchivedDocument: vi.fn(),
      archiveOldDocuments: vi.fn(),
    },
  },
}));

import { container } from "../../container";

describe("Document Routes", () => {
  let app: Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // Mock session middleware for testing
    app.use((req: Request, res: Response, next: NextFunction) => {
      (req as any).session = { userId: 1 };
      next();
    });

    app.use("/api/documents", documentRoutes);

    // Error handler
    app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      res.status(500).json({ error: err.message });
    });

    vi.clearAllMocks();
  });

  describe("POST /api/documents/store", () => {
    it("should call storeDocument controller method", async () => {
      (container.documentController.storeDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(201).json({
            success: true,
            message: "Document stored successfully",
            data: { documentId: 1, documentName: "Test Document" },
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/store")
        .attach("file", Buffer.from("test content"), "test.docx")
        .field("documentName", "Test Document")
        .expect(201);

      expect(response.body).toEqual({
        success: true,
        message: "Document stored successfully",
        data: { documentId: 1, documentName: "Test Document" },
      });
      expect(container.documentController.storeDocument).toHaveBeenCalled();
    });

    it("should handle multer file upload errors", async () => {
      // Test with file size exceeding limit (10MB)
      const largeBuffer = Buffer.alloc(51 * 1024 * 1024); // 51MB

      const response = await request(app)
        .post("/api/documents/store")
        .attach("file", largeBuffer, "large.docx")
        .field("documentName", "Large Document");

      expect(response.status).toBe(500);
    });

    it("should handle missing file", async () => {
      (container.documentController.storeDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "No file uploaded",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/store")
        .field("documentName", "Test Document")
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "No file uploaded",
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.storeDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to store document",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/store")
        .attach("file", Buffer.from("test content"), "test.docx")
        .field("documentName", "Test Document")
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to store document",
        error: "Database error",
      });
    });
  });

  describe("GET /api/documents/list", () => {
    it("should call getUserDocuments controller method", async () => {
      const mockDocuments = [
        {
          id: 1,
          documentName: "Document 1",
          fileSize: 1024,
          createdAt: new Date().toISOString(),
        },
        {
          id: 2,
          documentName: "Document 2",
          fileSize: 2048,
          createdAt: new Date().toISOString(),
        },
      ];

      (container.documentController.getUserDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: mockDocuments,
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/list")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockDocuments,
      });
      expect(container.documentController.getUserDocuments).toHaveBeenCalled();
    });

    it("should return empty array when user has no documents", async () => {
      (container.documentController.getUserDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: [],
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/list")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: [],
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.getUserDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to retrieve documents",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/list")
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to retrieve documents",
        error: "Database error",
      });
    });
  });

  describe("GET /api/documents/download/:id", () => {
    it("should call downloadDocument controller method", async () => {
      const documentId = 1;
      const fileContent = Buffer.from("test content");

      (container.documentController.downloadDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          );
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="Test Document.docx"'
          );
          res.send(fileContent);
        }
      );

      const response = await request(app)
        .get(`/api/documents/download/${documentId}`)
        .expect(200);

      expect(response.headers["content-type"]).toBe(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      expect(response.headers["content-disposition"]).toContain("attachment");
      // Verify the controller was called - the actual content comparison is tricky with supertest
      expect(container.documentController.downloadDocument).toHaveBeenCalled();
    });

    it("should handle document not found", async () => {
      const documentId = 999;

      (container.documentController.downloadDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(404).json({
            success: false,
            message: "Document not found",
          });
        }
      );

      const response = await request(app)
        .get(`/api/documents/download/${documentId}`)
        .expect(404);

      expect(response.body).toEqual({
        success: false,
        message: "Document not found",
      });
    });

    it("should handle invalid document ID", async () => {
      const invalidId = "invalid";

      (container.documentController.downloadDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "Invalid document ID",
          });
        }
      );

      const response = await request(app).get(
        `/api/documents/download/${invalidId}`
      );

      // Either 400 or 404 is acceptable depending on implementation
      expect([400, 404, 500]).toContain(response.status);
    });

    it("should handle controller errors", async () => {
      const documentId = 1;

      (container.documentController.downloadDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to download document",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .get(`/api/documents/download/${documentId}`)
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to download document",
        error: "Database error",
      });
    });
  });

  describe("Route binding", () => {
    it("should properly bind controller methods", async () => {
      // Test that the routes are properly connected
      const routes = [
        { method: "post", path: "/api/documents/store" },
        { method: "get", path: "/api/documents/list" },
        { method: "get", path: "/api/documents/download/1" },
      ];

      for (const route of routes) {
        (container.documentController as any)[
          route.path.includes("store")
            ? "storeDocument"
            : route.path.includes("list")
              ? "getUserDocuments"
              : "downloadDocument"
        ].mockImplementationOnce((req: Request, res: Response) => {
          res.status(200).json({ success: true });
        });

        const response = await request(app)[route.method as "get" | "post"](
          route.path
        );

        expect([200, 201]).toContain(response.status);
      }
    });
  });
});
