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
      findAvatarByUserId: vi.fn(),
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
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });

    const response = await request(app)
      .put("/api/profile")
      .field("jobTitle", "Engineer")
      .field("department", "R&D")
      .expect(200);

    expect(response.body.profile).toEqual({
      userId: 1,
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: null,
      avatarData: null,
    });
    expect(container.profileRepository.upsert).toHaveBeenCalled();
  });

  it("GET /api/profile should return profile without avatar blob", async () => {
    (container.profileRepository.findByUserId as any).mockResolvedValueOnce({
      userId: 1,
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: "image/png",
      avatarData: null,
    });

    const response = await request(app).get("/api/profile").expect(200);

    expect(response.body.profile).toEqual({
      userId: 1,
      jobTitle: "Engineer",
      department: "R&D",
      avatarMimeType: "image/png",
      avatarData: null,
    });

    // Should use findByUserId, NOT findAvatarByUserId
    expect(container.profileRepository.findByUserId).toHaveBeenCalledWith(1);
    expect(container.profileRepository.findAvatarByUserId).not.toHaveBeenCalled();
  });

  describe("GET /api/profile/avatar", () => {
    it("should return 404 when no profile exists", async () => {
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce(null);

      const response = await request(app).get("/api/profile/avatar").expect(404);

      expect(response.text).toBe("");
      expect(container.profileRepository.findAvatarByUserId).toHaveBeenCalledWith(1);
    });

    it("should return 404 when profile exists but no avatar", async () => {
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: null,
        avatarMimeType: null,
      });

      await request(app).get("/api/profile/avatar").expect(404);
    });

    it("should return avatar with correct content type", async () => {
      const buffer = Buffer.from("avatar");
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: buffer,
        avatarMimeType: "image/png",
      });

      const response = await request(app).get("/api/profile/avatar").expect(200);

      expect(response.headers["content-type"]).toContain("image/png");
      expect(response.body).toEqual(buffer);
    });

    it("should return Cache-Control and ETag headers", async () => {
      const buffer = Buffer.from("avatar");
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: buffer,
        avatarMimeType: "image/png",
      });

      const response = await request(app).get("/api/profile/avatar").expect(200);

      expect(response.headers["cache-control"]).toBe("private, max-age=3600, must-revalidate");
      expect(response.headers["etag"]).toBeDefined();
    });

    it("should return 304 when If-None-Match matches ETag", async () => {
      const buffer = Buffer.from("avatar");

      // First request to get the ETag
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: buffer,
        avatarMimeType: "image/png",
      });

      const firstResponse = await request(app).get("/api/profile/avatar").expect(200);
      const etag = firstResponse.headers["etag"];

      // Second request with If-None-Match
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: buffer,
        avatarMimeType: "image/png",
      });

      await request(app)
        .get("/api/profile/avatar")
        .set("If-None-Match", etag)
        .expect(304);
    });

    it("should return 200 when If-None-Match does not match", async () => {
      const buffer = Buffer.from("avatar");
      (container.profileRepository.findAvatarByUserId as any).mockResolvedValueOnce({
        avatarData: buffer,
        avatarMimeType: "image/png",
      });

      const response = await request(app)
        .get("/api/profile/avatar")
        .set("If-None-Match", "stale-etag-value")
        .expect(200);

      expect(response.body).toEqual(buffer);
    });
  });
});