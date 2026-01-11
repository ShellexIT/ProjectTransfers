import { describe, it, expect, beforeEach, vi } from "vitest";
import request from "supertest";
import express, { Express, Request, Response, NextFunction } from "express";
import profileRoutes from "../../routes/profileRoutes";

vi.mock("../../middlewares/authMiddleware", () => ({
  authMiddleware: (req: Request, _res: Response, next: NextFunction) => {
    (req as any).userId = 1;
    next();
  },
}));

vi.mock("../../container", () => ({
  container: {
    profileRepository: {
      upsert: vi.fn(),
      findByUserId: vi.fn(),
    },
  },
}));

import { container } from "../../container";

describe("Profile Routes", () => {
  let app: Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use("/api/profile", profileRoutes);
    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).json({ error: err.message });
    });
    vi.clearAllMocks();
  });

  it("PUT /api/profile should upsert profile data", async () => {
    (container.profileRepository.upsert as any).mockResolvedValueOnce({
      userId: 1,
      phone: "555-1234",
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });

    const response = await request(app)
      .put("/api/profile")
      .field("phone", "555-1234")
      .field("jobTitle", "Engineer")
      .field("department", "R&D")
      .expect(200);

    expect(response.body.profile).toEqual({
      userId: 1,
      phone: "555-1234",
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });
    expect(container.profileRepository.upsert).toHaveBeenCalled();
  });

  it("GET /api/profile should return profile", async () => {
    (container.profileRepository.findByUserId as any).mockResolvedValueOnce({
      userId: 1,
      phone: "555-1234",
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });

    const response = await request(app).get("/api/profile").expect(200);

    expect(response.body.profile).toEqual({
      userId: 1,
      phone: "555-1234",
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });
  });

  it("GET /api/profile/avatar should return 404 when missing", async () => {
    (container.profileRepository.findByUserId as any).mockResolvedValueOnce(null);

    const response = await request(app).get("/api/profile/avatar").expect(404);

    expect(response.text).toBe("");
  });

  it("GET /api/profile/avatar should return avatar when present", async () => {
    const buffer = Buffer.from("avatar");
    (container.profileRepository.findByUserId as any).mockResolvedValueOnce({
      userId: 1,
      phone: null,
      jobTitle: null,
      department: null,
      avatarMimeType: "image/png",
      avatarData: buffer,
    });

    const response = await request(app).get("/api/profile/avatar").expect(200);

    expect(response.headers["content-type"]).toContain("image/png");
    expect(response.body).toEqual(buffer);
  });
});
