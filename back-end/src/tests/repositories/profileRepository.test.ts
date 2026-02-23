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
    it("should upsert profile data and return the profile without avatar blob", async () => {
      const userId = 1;
      const payload = {
        jobTitle: "Engineer",
        department: "R&D",
        avatarData: Buffer.from("img"),
        avatarMimeType: "image/png",
      };

      const mockRow = {
        user_id: userId,
        job_title: payload.jobTitle,
        department: payload.department,
        avatar_mime_type: payload.avatarMimeType,
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const result = await profileRepository.upsert(userId, payload);

      expect(result).toEqual({
        userId: mockRow.user_id,
        jobTitle: mockRow.job_title,
        department: mockRow.department,
        avatarMimeType: mockRow.avatar_mime_type,
        avatarData: null,
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO profile"),
        [
          userId,
          payload.jobTitle,
          payload.department,
          payload.avatarData,
          payload.avatarMimeType,
          false,
        ]
      );

      // Verify RETURNING clause does not include avatar_data
      const queryString = (pool.query as any).mock.calls[0][0];
      expect(queryString).not.toMatch(/RETURNING.*avatar_data/);
    });
  });

  describe("findByUserId", () => {
    it("should return profile without avatar blob when found", async () => {
      const userId = 2;
      const mockRow = {
        user_id: userId,
        job_title: "Manager",
        department: "Ops",
        avatar_mime_type: "image/jpeg",
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const result = await profileRepository.findByUserId(userId);

      expect(result).toEqual({
        userId: mockRow.user_id,
        jobTitle: mockRow.job_title,
        department: mockRow.department,
        avatarMimeType: mockRow.avatar_mime_type,
        avatarData: null,
      });

      // Verify query does not select avatar_data
      const queryString = (pool.query as any).mock.calls[0][0];
      expect(queryString).not.toContain("avatar_data");
      expect(queryString).toContain("avatar_mime_type");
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

  describe("findAvatarByUserId", () => {
    it("should return only avatar data and mime type when found", async () => {
      const userId = 3;
      const avatarBuffer = Buffer.from("avatar-img");
      const mockRow = {
        avatar_data: avatarBuffer,
        avatar_mime_type: "image/png",
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const result = await profileRepository.findAvatarByUserId(userId);

      expect(result).toEqual({
        avatarData: avatarBuffer,
        avatarMimeType: "image/png",
      });

      // Verify query only selects avatar columns
      const queryString = (pool.query as any).mock.calls[0][0];
      expect(queryString).toContain("avatar_data");
      expect(queryString).toContain("avatar_mime_type");
      expect(queryString).not.toContain("job_title");
      expect(queryString).not.toContain("department");
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("FROM profile WHERE user_id = $1"),
        [userId]
      );
    });

    it("should return null when no profile exists", async () => {
      (pool.query as any).mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const result = await profileRepository.findAvatarByUserId(99);

      expect(result).toBeNull();
    });
  });
});