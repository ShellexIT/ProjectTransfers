import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import adminRoutes from "../../routes/adminRoutes";
import { container } from "../../container";

vi.mock("../../middlewares/adminMiddleware", () => ({
  adminMiddleware: (req: any, res: any, next: any) => next(),
}));

vi.mock("../../middlewares/superAdminMiddleware", () => ({
  superAdminMiddleware: (req: any, res: any, next: any) => next(),
}));

const { mockAdminController, mockSystemSettingsController } = vi.hoisted(
  () => ({
    mockAdminController: {
      getAllUsers: vi.fn((req, res) =>
        res.status(200).send({ route: "getAllUsers" }),
      ),
      updateUserRole: vi.fn((req, res) =>
        res.status(200).send({ route: "updateUserRole" }),
      ),
      getSystemStats: vi.fn((req, res) =>
        res.status(200).send({ route: "getSystemStats" }),
      ),
      getAllDocuments: vi.fn((req, res) =>
        res.status(200).send({ route: "getAllDocuments" }),
      ),
      grantDocumentAccess: vi.fn((req, res) =>
        res.status(200).send({ route: "grantDocumentAccess" }),
      ),
      revokeDocumentAccess: vi.fn((req, res) =>
        res.status(200).send({ route: "revokeDocumentAccess" }),
      ),
      getDocumentAccessList: vi.fn((req, res) =>
        res.status(200).send({ route: "getDocumentAccessList" }),
      ),
      downloadDocument: vi.fn((req, res) =>
        res.status(200).send({ route: "downloadDocument" }),
      ),
      deleteDocument: vi.fn((req, res) =>
        res.status(200).send({ route: "deleteDocument" }),
      ),
      archiveDocument: vi.fn((req, res) =>
        res.status(200).send({ route: "archiveDocument" }),
      ),
      unarchiveDocument: vi.fn((req, res) =>
        res.status(200).send({ route: "unarchiveDocument" }),
      ),
      getUserRoleAuditLogs: vi.fn((req, res) =>
        res.status(200).send({ route: "getUserRoleAuditLogs" }),
      ),
    },
    mockSystemSettingsController: {
      getAllSettings: vi.fn((req, res) =>
        res.status(200).send({ route: "getAllSettings" }),
      ),
      updateSettings: vi.fn((req, res) =>
        res.status(200).send({ route: "updateSettings" }),
      ),
      getAuditLogs: vi.fn((req, res) =>
        res.status(200).send({ route: "getAuditLogs" }),
      ),
    },
  }),
);

vi.mock("../../container", () => ({
  container: {
    adminController: mockAdminController,
    systemSettingsController: mockSystemSettingsController,
  },
}));

const app = express();
app.use(express.json());
app.use("/api/admin", adminRoutes);

describe("adminRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/admin/users calls getAllUsers", async () => {
    const res = await request(app).get("/api/admin/users");
    expect(res.status).toBe(200);
    expect(mockAdminController.getAllUsers).toHaveBeenCalled();
  });

  it("PATCH /api/admin/users/:id/role calls updateUserRole", async () => {
    const res = await request(app)
      .patch("/api/admin/users/1/role")
      .send({ role: "admin" });
    expect(res.status).toBe(200);
    expect(mockAdminController.updateUserRole).toHaveBeenCalled();
  });

  it("GET /api/admin/stats calls getSystemStats", async () => {
    const res = await request(app).get("/api/admin/stats");
    expect(res.status).toBe(200);
    expect(mockAdminController.getSystemStats).toHaveBeenCalled();
  });

  it("GET /api/admin/documents calls getAllDocuments", async () => {
    const res = await request(app).get("/api/admin/documents");
    expect(res.status).toBe(200);
    expect(mockAdminController.getAllDocuments).toHaveBeenCalled();
  });

  it("POST /api/admin/documents/:id/grant-access calls grantDocumentAccess", async () => {
    const res = await request(app).post("/api/admin/documents/1/grant-access");
    expect(res.status).toBe(200);
    expect(mockAdminController.grantDocumentAccess).toHaveBeenCalled();
  });

  it("POST /api/admin/documents/:id/revoke-access calls revokeDocumentAccess", async () => {
    const res = await request(app).post("/api/admin/documents/1/revoke-access");
    expect(res.status).toBe(200);
    expect(mockAdminController.revokeDocumentAccess).toHaveBeenCalled();
  });

  it("GET /api/admin/documents/:id/access calls getDocumentAccessList", async () => {
    const res = await request(app).get("/api/admin/documents/1/access");
    expect(res.status).toBe(200);
    expect(mockAdminController.getDocumentAccessList).toHaveBeenCalled();
  });

  it("GET /api/admin/documents/:id/download calls downloadDocument", async () => {
    const res = await request(app).get("/api/admin/documents/1/download");
    expect(res.status).toBe(200);
    expect(mockAdminController.downloadDocument).toHaveBeenCalled();
  });

  it("DELETE /api/admin/documents/:id calls deleteDocument", async () => {
    const res = await request(app).delete("/api/admin/documents/1");
    expect(res.status).toBe(200);
    expect(mockAdminController.deleteDocument).toHaveBeenCalled();
  });

  it("POST /api/admin/documents/:id/archive calls archiveDocument", async () => {
    const res = await request(app).post("/api/admin/documents/1/archive");
    expect(res.status).toBe(200);
    expect(mockAdminController.archiveDocument).toHaveBeenCalled();
  });

  it("POST /api/admin/documents/:id/unarchive calls unarchiveDocument", async () => {
    const res = await request(app).post("/api/admin/documents/1/unarchive");
    expect(res.status).toBe(200);
    expect(mockAdminController.unarchiveDocument).toHaveBeenCalled();
  });

  it("GET /api/admin/settings calls getAllSettings", async () => {
    const res = await request(app).get("/api/admin/settings");
    expect(res.status).toBe(200);
    expect(mockSystemSettingsController.getAllSettings).toHaveBeenCalled();
  });

  it("PUT /api/admin/settings calls updateSettings", async () => {
    const res = await request(app)
      .put("/api/admin/settings")
      .send({ settings: { KEY: "value" } });
    expect(res.status).toBe(200);
    expect(mockSystemSettingsController.updateSettings).toHaveBeenCalled();
  });

  it("GET /api/admin/settings/audit calls getAuditLogs", async () => {
    const res = await request(app).get("/api/admin/settings/audit");
    expect(res.status).toBe(200);
    expect(mockSystemSettingsController.getAuditLogs).toHaveBeenCalled();
  });

  it("GET /api/admin/settings/audit with query parameters calls getAuditLogs", async () => {
    const res = await request(app).get(
      "/api/admin/settings/audit?limit=100&offset=50",
    );
    expect(res.status).toBe(200);
    expect(mockSystemSettingsController.getAuditLogs).toHaveBeenCalled();
  });
});
