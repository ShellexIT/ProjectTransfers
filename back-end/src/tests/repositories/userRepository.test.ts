import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { Pool } from "pg";
import { UserRepository } from "../../repositories/userRepository";

vi.mock("pg", () => {
  const mockPool = {
    query: vi.fn(),
  };
  return { Pool: vi.fn(() => mockPool) };
});

describe("UserRepository", () => {
  let pool: Pool;
  let userRepository: UserRepository;

  beforeAll(() => {
    pool = new Pool();
    userRepository = new UserRepository(pool);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("createUser", () => {
    it("should create a user and return the user object", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            email: "test@example.com",
            username: "testuser",
            email_verified: false,
          },
        ],
      });

      const dto = {
        email: "test@example.com",
        username: "testuser",
        password: "securepassword",
      };

      const result = await userRepository.createUser(dto, "hashedpassword");

      expect(result).toMatchObject({
        id: 1,
        email: "test@example.com",
        username: "testuser",
        emailVerified: false,
      });
      expect(pool.query).toHaveBeenCalled();
    });

    it("should throw an error if no rows are returned", async () => {
      (pool.query as any).mockResolvedValueOnce({ rowCount: 0, rows: [] });

      const dto = {
        email: "test@example.com",
        username: "testuser",
        password: "securepassword",
      };

      await expect(
        userRepository.createUser(dto, "hashedpassword")
      ).rejects.toThrow("An error occurred while creating the user");
    });

    it("should handle unique constraint violation for email", async () => {
      (pool.query as any).mockRejectedValueOnce({
        code: "23505",
        detail: "Key (email)=(test@example.com) already exists.",
      });

      const dto = {
        email: "test@example.com",
        username: "testuser",
        password: "securepassword",
      };

      await expect(
        userRepository.createUser(dto, "hashedpassword")
      ).rejects.toThrow("Email already exists");
    });

    it("should handle unique constraint violation for username", async () => {
      (pool.query as any).mockRejectedValueOnce({
        code: "23505",
        detail: "Key (username)=(testuser) already exists.",
      });

      const dto = {
        email: "test@example.com",
        username: "testuser",
        password: "securepassword",
      };

      await expect(
        userRepository.createUser(dto, "hashedpassword")
      ).rejects.toThrow("Username already exists");
    });
  });

  describe("getUserPasswordHash", () => {
    it("should return the password hash for a valid user ID", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ password_hash: "hashedpassword", auth_provider: "local" }],
      });

      const result = await userRepository.getUserPasswordHash(1);

      expect(result).toBe("hashedpassword");
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT password_hash"),
        [1]
      );
    });

    it("should throw an error for an invalid user ID", async () => {
      (pool.query as any).mockResolvedValueOnce({ rowCount: 0, rows: [] });

      await expect(userRepository.getUserPasswordHash(1)).rejects.toThrow(
        "Invalid user ID"
      );
    });
  });

  describe("findByEmail", () => {
    it("should return a user object if email is found", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            email: "test@example.com",
            username: "testuser",
            email_verified: false,
          },
        ],
      });

      const result = await userRepository.findByEmail("test@example.com");

      expect(result).toMatchObject({
        id: 1,
        email: "test@example.com",
        username: "testuser",
      });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SELECT id, email"),
        ["test@example.com"]
      );
    });

    it("should return null if email is not found", async () => {
      (pool.query as any).mockResolvedValueOnce({ rowCount: 0, rows: [] });

      const result = await userRepository.findByEmail("unknown@example.com");

      expect(result).toBeNull();
    });
  });

  describe("setUserAsEmailVerified", () => {
    it("should update the email_verified field for the user", async () => {
      (pool.query as any).mockResolvedValueOnce({});

      await userRepository.setUserAsEmailVerified(1);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE"),
        [1]
      );
    });
  });

  describe("updatePasswordHash", () => {
    it("should update the password hash for the user", async () => {
      // Mock the check query to return auth_provider
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ auth_provider: "local" }],
      });
      // Mock the update query
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
      });

      await userRepository.updatePasswordHash(1, "newhashedpassword");

      expect(pool.query).toHaveBeenCalledTimes(2);
    });
  });

  describe("findById", () => {
    it("should return a user object for a valid user ID", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            email: "test@example.com",
            username: "testuser",
            email_verified: false,
          },
        ],
      });

      const result = await userRepository.findById(1);

      expect(result).toMatchObject({
        id: 1,
        email: "test@example.com",
        username: "testuser",
      });
    });

    it("should return null for an invalid user ID", async () => {
      (pool.query as any).mockResolvedValueOnce({ rowCount: 0, rows: [] });

      const result = await userRepository.findById(999);

      expect(result).toBeNull();
    });
  });

  describe("updateAzureAdUser", () => {
    it("should update Azure AD user with all fields", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            email: "updated@example.com",
            username: "azureuser",
            display_name: "Updated User",
            azure_groups: JSON.stringify(["group1", "group2"]),
            role: "admin",
            auth_provider: "azure_ad",
            azure_ad_id: "azure-123",
          },
        ],
      });

      const result = await userRepository.updateAzureAdUser("azure-123", {
        email: "updated@example.com",
        displayName: "Updated User",
        groups: ["group1", "group2"],
        role: "admin",
      });

      expect(result.email).toBe("updated@example.com");
      expect(result.displayName).toBe("Updated User");
      expect(result.role).toBe("admin");
    });

    it("should throw error if Azure AD user not found", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 0,
        rows: [],
      });

      await expect(
        userRepository.updateAzureAdUser("invalid-id", { email: "test@example.com" })
      ).rejects.toThrow("Azure AD user not found");
    });
  });

  describe("updateLastLogin", () => {
    it("should update last login timestamp", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
      });

      await userRepository.updateLastLogin(1);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE"),
        [1]
      );
    });
  });

  describe("findByEmailAndProvider", () => {
    it("should find user by email and provider", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 1,
            email: "test@example.com",
            username: "testuser",
            auth_provider: "local",
          },
        ],
      });

      const result = await userRepository.findByEmailAndProvider("test@example.com", "local");

      expect(result).toMatchObject({
        email: "test@example.com",
        authProvider: "local",
      });
    });

    it("should return null if user not found", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rowCount: 0,
        rows: [],
      });

      const result = await userRepository.findByEmailAndProvider("notfound@example.com", "local");

      expect(result).toBeNull();
    });
  });

  describe("emailExists", () => {
    it("should return true if email exists", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ exists: true }],
      });

      const result = await userRepository.emailExists("test@example.com");

      expect(result).toBe(true);
    });

    it("should return false if email does not exist", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rows: [{ exists: false }],
      });

      const result = await userRepository.emailExists("notfound@example.com");

      expect(result).toBe(false);
    });
  });

  describe("getUserStats", () => {
    it("should return user statistics", async () => {
      (pool.query as any).mockResolvedValueOnce({
        rows: [
          {
            total: "100",
            local: "70",
            azure_ad: "30",
            verified: "80",
          },
        ],
      });

      const result = await userRepository.getUserStats();

      expect(result).toEqual({
        total: 100,
        local: 70,
        azureAd: 30,
        verified: 80,
      });
    });
  });
});