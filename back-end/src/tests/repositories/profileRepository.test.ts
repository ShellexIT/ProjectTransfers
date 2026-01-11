import { describe, it, expect, beforeEach, vi } from "vitest";
import { Pool } from "pg";
import { ProfileRepository } from "../../repositories/profileRepository";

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

describe("ProfileRepository", () => {
  let pool: Pool;
  let profileRepository: ProfileRepository;

  beforeEach(() => {
    pool = new Pool();
    profileRepository = new ProfileRepository(pool);
    vi.clearAllMocks();
  });

  describe("upsert", () => {
    it("should upsert profile data and return the profile", async () => {
      const userId = 1;
      const payload = {
        phone: "555-1234",
        jobTitle: "Engineer",
        department: "R&D",
        avatarData: Buffer.from("img"),
        avatarMimeType: "image/png",
      };

      const mockRow = {
        user_id: userId,
        phone: payload.phone,
        job_title: payload.jobTitle,
        department: payload.department,
        avatar_mime_type: payload.avatarMimeType,
        avatar_data: payload.avatarData,
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const result = await profileRepository.upsert(userId, payload);

      expect(result).toEqual({
        userId: mockRow.user_id,
        phone: mockRow.phone,
        jobTitle: mockRow.job_title,
        department: mockRow.department,
        avatarMimeType: mockRow.avatar_mime_type,
        avatarData: mockRow.avatar_data,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO profile"),
        [
          userId,
          payload.phone,
          payload.jobTitle,
          payload.department,
          payload.avatarData,
          payload.avatarMimeType,
        ]
      );
    });

    it("should handle database errors", async () => {
      (pool.query as any).mockRejectedValueOnce(new Error("Database error"));

      await expect(
        profileRepository.upsert(1, { phone: "555-1234" })
      ).rejects.toThrow("Database error");
    });
  });

  describe("findByUserId", () => {
    it("should return profile when found", async () => {
      const userId = 2;
      const mockRow = {
        user_id: userId,
        phone: "555-9999",
        job_title: "Manager",
        department: "Ops",
        avatar_mime_type: "image/jpeg",
        avatar_data: Buffer.from("img"),
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const result = await profileRepository.findByUserId(userId);

      expect(result).toEqual({
        userId: mockRow.user_id,
        phone: mockRow.phone,
        jobTitle: mockRow.job_title,
        department: mockRow.department,
        avatarMimeType: mockRow.avatar_mime_type,
        avatarData: mockRow.avatar_data,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("FROM profile WHERE user_id = $1"),
        [userId]
      );
    });

    it("should return null when no profile exists", async () => {
      (pool.query as any).mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const result = await profileRepository.findByUserId(99);

      expect(result).toBeNull();
    });
  });
});
