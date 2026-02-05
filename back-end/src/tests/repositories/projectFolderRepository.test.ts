import { describe, it, expect, beforeEach, vi } from "vitest";
import { Pool } from "pg";
import { ProjectFolderRepository } from "../../repositories/projectFolderRepository";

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

describe("ProjectFolderRepository", () => {
  let pool: Pool;
  let repository: ProjectFolderRepository;
  let mockClient: any;

  beforeEach(() => {
    pool = new Pool();
    mockClient = (pool as any).connect(); 
    repository = new ProjectFolderRepository(pool);
    vi.clearAllMocks();
  });

  describe("ensureDefaultProject", () => {
    it("should upsert and return the default project", async () => {
      const userId = 1;
      const mockRow = {
        id: 10,
        user_id: userId,
        name: "General",
        description: "Default project for documents",
        is_default: true,
        created_at: new Date(),
        updated_at: new Date(),
        document_count: 0,
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow] });

      const result = await repository.ensureDefaultProject(userId);

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        name: mockRow.name,
        description: mockRow.description,
        isDefault: mockRow.is_default,
        createdAt: mockRow.created_at,
        updatedAt: mockRow.updated_at,
        documentCount: 0,
      });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO \"project_folder\""),
        [userId]
      );
    });
  });

  describe("getProjects", () => {
    it("should return all projects with document counts", async () => {
      const userId = 2;
      const mockRows = [
        {
          id: 1,
          user_id: userId,
          name: "General",
          description: "Default project for documents",
          is_default: true,
          created_at: new Date(),
          updated_at: new Date(),
          document_count: "3",
        },
        {
          id: 2,
          user_id: userId,
          name: "Other",
          description: null,
          is_default: false,
          created_at: new Date(),
          updated_at: new Date(),
          document_count: "0",
        },
      ];

      (pool.query as any).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getProjects(userId);

      expect(result).toHaveLength(2);
      expect(result[0].documentCount).toBe(3);
      expect(result[1].documentCount).toBe(0);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("FROM \"project_folder\" p"),
        [userId]
      );
    });
  });

  describe("createProject", () => {
    it("should create a project and return it", async () => {
      const userId = 3;
      const name = "New Project";
      const description = "Test";
      const mockRow = {
        id: 5,
        user_id: userId,
        name,
        description,
        is_default: false,
        created_at: new Date(),
        updated_at: new Date(),
        document_count: 0,
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow] });

      const result = await repository.createProject(userId, name, description);

      expect(result).toEqual({
        id: mockRow.id,
        userId: mockRow.user_id,
        name: mockRow.name,
        description: mockRow.description,
        isDefault: mockRow.is_default,
        createdAt: mockRow.created_at,
        updatedAt: mockRow.updated_at,
        documentCount: 0,
      });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO \"project_folder\""),
        [userId, name, description]
      );
    });
  });

  describe("updateProject", () => {
    it("should update a project and return it", async () => {
      const userId = 4;
      const projectId = 9;
      const mockRow = {
        id: projectId,
        user_id: userId,
        name: "Updated",
        description: "Updated desc",
        is_default: false,
        created_at: new Date(),
        updated_at: new Date(),
        document_count: 0,
      };

      (pool.query as any).mockResolvedValueOnce({ rows: [mockRow] });

      const result = await repository.updateProject(userId, projectId, {
        name: "Updated",
        description: "Updated desc",
      });

      expect(result?.name).toBe("Updated");
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE \"project_folder\""),
        [projectId, userId, "Updated", "Updated desc"]
      );
    });

    it("should return null when project not found", async () => {
      const userId = 4;
      const projectId = 99;

      (pool.query as any).mockResolvedValueOnce({ rows: [] });

      const result = await repository.updateProject(userId, projectId, {
        name: "Missing",
      });

      expect(result).toBeNull();
    });
  });

  describe("deleteProject", () => {
    it("should return false when project does not exist", async () => {
      const userId = 1;
      const projectId = 99;
      mockClient.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await repository.deleteProject(userId, projectId);

      expect(result).toBe(false);
      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("SELECT is_default"),
        [projectId, userId]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(3, 'ROLLBACK');
    });

    it("should throw when deleting default project", async () => {
      const userId = 1;
      const projectId = 1;

      mockClient.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [{ is_default: true }],
        })
        .mockResolvedValueOnce({ rows: [] });

      await expect(repository.deleteProject(userId, projectId)).rejects.toThrow(
        "Cannot delete the default project"
      );

      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("SELECT is_default"),
        [projectId, userId]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(3, 'ROLLBACK');
    });

    it("should delete a non-default project", async () => {
      const userId = 1;
      const projectId = 2;

      mockClient.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [{ is_default: false }]
        })
        .mockResolvedValueOnce({
          rows: [],
          rowCount: 1
        })
        .mockResolvedValueOnce({
          rows: [],
          rowCount: 1
        })
        .mockResolvedValueOnce({ rows: [] });

      const result = await repository.deleteProject(userId, projectId);

      expect(result).toBe(true);

      expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(mockClient.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("SELECT is_default"),
        [projectId, userId]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining("DELETE FROM \"document\""),
        [projectId, userId]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(
        4,
        expect.stringContaining("DELETE FROM \"project_folder\""),
        [projectId, userId]
      );
      expect(mockClient.query).toHaveBeenNthCalledWith(5, 'COMMIT');
    });

    it("should rollback on error", async () => {
      const userId = 1;
      const projectId = 2;

      mockClient.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [{ is_default: false }]
        })
        .mockRejectedValueOnce(new Error("Database error"))
        .mockResolvedValueOnce({ rows: [] });

      await expect(repository.deleteProject(userId, projectId)).rejects.toThrow(
        "Database error"
      );

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.query).not.toHaveBeenCalledWith('COMMIT');
    });
  });
});