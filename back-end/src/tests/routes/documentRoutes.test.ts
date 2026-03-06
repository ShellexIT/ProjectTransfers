import { describe, it, expect, beforeEach, vi } from "vitest";
import request from "supertest";
import express, { Express, Request, Response, NextFunction } from "express";


// Mock the container
vi.mock("../../container", () => {
  const documentController = {
    storeDocument: vi.fn(),
    getUserDocuments: vi.fn(),
    downloadDocument: vi.fn(),
    getDashboardStats: vi.fn(),
    deleteDocument: vi.fn(),
    deleteMultipleDocuments: vi.fn(),
    shareDocument: vi.fn(),           
    getSharedDocuments: vi.fn(),
    downloadTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    getUnseenShares: vi.fn(),
    markSharesAsSeen: vi.fn(),
     moveDocument: vi.fn(),
  };

  const archiveController = {
    archiveDocument: vi.fn(),
    archiveMultipleDocuments: vi.fn(),
    unarchiveDocument: vi.fn(),
    unarchiveMultipleDocuments: vi.fn(),
    getArchivedDocuments: vi.fn(),
    getArchiveStats: vi.fn(),
    downloadArchivedDocument: vi.fn(),
    archiveOldDocuments: vi.fn(),
  };

  return {
    container: {
      documentController,
      archiveController,
    },
  };
});

import { container } from "../../container";
import documentRoutes from "../../routes/documentRoutes";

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

  describe("DELETE /api/documents/:id", () => {
    it("should call deleteDocument controller method", async () => {
      const documentId = 1;

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            message: "Document deleted!",
            data: {
              id: documentId,
              documentName: "Test Document",
              fileSize: 1024,
              deletedAt: new Date().toISOString(),
            },
          });
        }
      );

      const response = await request(app)
        .delete(`/api/documents/${documentId}`)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: "Document deleted!",
        data: {
          id: documentId,
          documentName: "Test Document",
          fileSize: 1024,
          deletedAt: expect.any(String),
        },
      });
      expect(container.documentController.deleteDocument).toHaveBeenCalled();
    });

    it("should handle unauthorized deletion attempt", async () => {
      const documentId = 1;

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(401).json({
            success: false,
            message: "Unauthorized - invalid user ID",
          });
        }
      );

      const response = await request(app)
        .delete(`/api/documents/${documentId}`)
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        message: "Unauthorized - invalid user ID",
      });
    });

    it("should handle document not found", async () => {
      const documentId = 999;

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(404).json({
            success: false,
            message: "Document not found or you do not have permission",
          });
        }
      );

      const response = await request(app)
        .delete(`/api/documents/${documentId}`)
        .expect(404);

      expect(response.body).toEqual({
        success: false,
        message: "Document not found or you do not have permission",
      });
    });

    it("should handle invalid document ID", async () => {
      const invalidId = "invalid";

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "Invalid document ID",
          });
        }
      );

      const response = await request(app)
        .delete(`/api/documents/${invalidId}`)
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "Invalid document ID",
      });
    });

    it("should handle controller errors", async () => {
      const documentId = 1;

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to delete document",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .delete(`/api/documents/${documentId}`)
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to delete document",
        error: "Database error",
      });
    });

    it("should pass document ID parameter to controller", async () => {
      const documentId = 123;
      let capturedDocumentId: number | undefined;

      (container.documentController.deleteDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          capturedDocumentId = parseInt(req.params.id);
          res.status(200).json({ success: true });
        }
      );

      await request(app).delete(`/api/documents/${documentId}`).expect(200);

      expect(capturedDocumentId).toBe(documentId);
    });
  });

  // NEW TESTS FOR SHARING FUNCTIONALITY
  describe("POST /api/documents/share", () => {
    it("should call shareDocument controller method", async () => {
      (container.documentController.shareDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            message: "Document shared with 2 user(s)",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/share")
        .send({
          documentId: 1,
          userIds: [2, 3],
        })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: "Document shared with 2 user(s)",
      });
      expect(container.documentController.shareDocument).toHaveBeenCalled();
    });

    it("should handle missing documentId", async () => {
      (container.documentController.shareDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "Document ID and user IDs are required",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/share")
        .send({
          userIds: [2, 3],
        })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "Document ID and user IDs are required",
      });
    });

    it("should handle missing userIds", async () => {
      (container.documentController.shareDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "Document ID and user IDs are required",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/share")
        .send({
          documentId: 1,
        })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "Document ID and user IDs are required",
      });
    });

    it("should handle empty userIds array", async () => {
      (container.documentController.shareDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(400).json({
            success: false,
            message: "Document ID and user IDs are required",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/share")
        .send({
          documentId: 1,
          userIds: [],
        })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "Document ID and user IDs are required",
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.shareDocument as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to share document",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .post("/api/documents/share")
        .send({
          documentId: 1,
          userIds: [2, 3],
        })
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to share document",
        error: "Database error",
      });
    });
  });

  describe("GET /api/documents/shared", () => {
    it("should call getSharedDocuments controller method", async () => {
      const mockSharedDocuments = [
        {
          id: 1,
          documentName: "Shared Document 1",
          fileSize: 1024,
          createdAt: new Date().toISOString(),
          sharedBy: "John Doe",
        },
        {
          id: 2,
          documentName: "Shared Document 2",
          fileSize: 2048,
          createdAt: new Date().toISOString(),
          sharedBy: "Jane Smith",
        },
      ];

      (container.documentController.getSharedDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: mockSharedDocuments,
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/shared")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockSharedDocuments,
      });
      expect(container.documentController.getSharedDocuments).toHaveBeenCalled();
    });

    it("should return empty array when no documents are shared", async () => {
      (container.documentController.getSharedDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: [],
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/shared")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: [],
      });
    });

    it("should handle limit query parameter", async () => {
      (container.documentController.getSharedDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: [],
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/shared?limit=10")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: [],
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.getSharedDocuments as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to retrieve shared documents",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/shared")
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to retrieve shared documents",
        error: "Database error",
      });
    });
  });

  describe("GET /api/documents/share/unseen", () => {
    it("should call getUnseenShares controller method", async () => {
      const mockShares = [
        {
          id: 10,
          documentName: "Contract.docx",
          ownerUsername: "alice",
          sharedAt: new Date("2026-01-15").toISOString(),
        },
        {
          id: 11,
          documentName: "Report.docx",
          ownerUsername: "bob",
          sharedAt: new Date("2026-01-16").toISOString(),
        },
      ];

      (container.documentController.getUnseenShares as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: mockShares,
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/share/unseen")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockShares,
      });
      expect(container.documentController.getUnseenShares).toHaveBeenCalled();
    });

    it("should return empty array when there are no unseen shares", async () => {
      (container.documentController.getUnseenShares as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            data: [],
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/share/unseen")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: [],
      });
    });

    it("should return 401 when unauthorized", async () => {
      (container.documentController.getUnseenShares as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(401).json({
            success: false,
            message: "Unauthorized",
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/share/unseen")
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.getUnseenShares as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to retrieve unseen shares",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .get("/api/documents/share/unseen")
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to retrieve unseen shares",
        error: "Database error",
      });
    });
  });

  describe("PATCH /api/documents/share/mark-seen", () => {
    it("should call markSharesAsSeen controller method", async () => {
      (container.documentController.markSharesAsSeen as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(200).json({
            success: true,
            message: "Shares marked as seen",
          });
        }
      );

      const response = await request(app)
        .patch("/api/documents/share/mark-seen")
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: "Shares marked as seen",
      });
      expect(container.documentController.markSharesAsSeen).toHaveBeenCalled();
    });

    it("should return 401 when unauthorized", async () => {
      (container.documentController.markSharesAsSeen as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(401).json({
            success: false,
            message: "Unauthorized",
          });
        }
      );

      const response = await request(app)
        .patch("/api/documents/share/mark-seen")
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle controller errors", async () => {
      (container.documentController.markSharesAsSeen as any).mockImplementationOnce(
        (req: Request, res: Response) => {
          res.status(500).json({
            success: false,
            message: "Failed to mark shares as seen",
            error: "Database error",
          });
        }
      );

      const response = await request(app)
        .patch("/api/documents/share/mark-seen")
        .expect(500);

      expect(response.body).toEqual({
        success: false,
        message: "Failed to mark shares as seen",
        error: "Database error",
      });
    });
  });

  describe("Route binding", () => {
    it("should properly bind controller methods", async () => {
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

  describe("PATCH /api/documents/:id/move", () => {
  it("should call moveDocument controller method", async () => {
    const documentId = 123;
    const newProjectId = 456;

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(200).json({
          success: true,
          message: "Document moved successfully",
          data: {
            id: documentId,
            documentName: "Test Document",
            projectId: newProjectId,
          },
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${documentId}/move`)
      .send({ projectId: newProjectId })
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Document moved successfully",
      data: {
        id: documentId,
        documentName: "Test Document",
        projectId: newProjectId,
      },
    });
    expect(container.documentController.moveDocument).toHaveBeenCalled();
  });

  it("should handle moving document to root (null projectId)", async () => {
    const documentId = 123;

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(200).json({
          success: true,
          message: "Document moved successfully",
          data: {
            id: documentId,
            documentName: "Test Document",
            projectId: null,
          },
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${documentId}/move`)
      .send({ projectId: null })
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Document moved successfully",
      data: {
        id: documentId,
        documentName: "Test Document",
        projectId: null,
      },
    });
  });

  it("should handle document not found", async () => {
    const documentId = 999;

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(404).json({
          success: false,
          message: "Document not found or you do not have permission",
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${documentId}/move`)
      .send({ projectId: 456 })
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      message: "Document not found or you do not have permission",
    });
  });

  it("should handle unauthorized access", async () => {
    const documentId = 123;

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${documentId}/move`)
      .send({ projectId: 456 })
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Unauthorized",
    });
  });

  it("should handle invalid document ID", async () => {
    const invalidId = "invalid";

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(400).json({
          success: false,
          message: "Invalid document ID",
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${invalidId}/move`)
      .send({ projectId: 456 })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid document ID",
    });
  });

  it("should handle controller errors", async () => {
    const documentId = 123;

    (container.documentController.moveDocument as any).mockImplementationOnce(
      (req: Request, res: Response) => {
        res.status(500).json({
          success: false,
          message: "Failed to move document",
          error: "Database error",
        });
      }
    );

    const response = await request(app)
      .patch(`/api/documents/${documentId}/move`)
      .send({ projectId: 456 })
      .expect(500);

    expect(response.body).toEqual({
      success: false,
      message: "Failed to move document",
      error: "Database error",
    });
  });
});
});
