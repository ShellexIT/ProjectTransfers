import { describe, it, expect, beforeEach, vi } from "vitest";
import { Request, Response } from "express";
import { ProjectFolderController } from "../../controllers/projectFolderController";

vi.mock("../../container", () => ({
  container: {
    projectFolderRepository: {
      ensureDefaultProject: vi.fn(),
      getProjects: vi.fn(),
      createProject: vi.fn(),
      updateProject: vi.fn(),
      deleteProject: vi.fn(),
    },
  },
}));

import { container } from "../../container";

describe("ProjectFolderController", () => {
  let controller: ProjectFolderController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let consoleErrorSpy: any;

  beforeEach(() => {
    controller = new ProjectFolderController();
    mockRequest = {
      body: {},
      params: {},
      query: {},
    };
    mockResponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    };
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.clearAllMocks();
  });

  describe("getProjects", () => {
    it("should return projects for the user", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      const mockProjects = [{ id: 1, name: "General" }];

      (container.projectFolderRepository.ensureDefaultProject as any).mockResolvedValueOnce(
        mockProjects[0]
      );
      (container.projectFolderRepository.getProjects as any).mockResolvedValueOnce(
        mockProjects
      );

      await controller.getProjects(mockRequest as Request, mockResponse as Response);

      expect(container.projectFolderRepository.ensureDefaultProject).toHaveBeenCalledWith(
        userId
      );
      expect(container.projectFolderRepository.getProjects).toHaveBeenCalledWith(
        userId
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockProjects,
      });
    });

    it("should return 401 when user is unauthorized", async () => {
      (mockRequest as any).userId = undefined;

      await controller.getProjects(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle errors", async () => {
      const userId = 1;
      (mockRequest as any).userId = userId;
      const error = new Error("Database error");

      (container.projectFolderRepository.ensureDefaultProject as any).mockRejectedValueOnce(
        error
      );

      await controller.getProjects(mockRequest as Request, mockResponse as Response);

      expect(consoleErrorSpy).toHaveBeenCalledWith("Get projects error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to retrieve projects",
        error: "Database error",
      });
    });
  });

  describe("createProject", () => {
    it("should create a project", async () => {
      const userId = 2;
      (mockRequest as any).userId = userId;
      mockRequest.body = { name: "My Project", description: "desc" };

      const mockProject = { id: 1, name: "My Project" };
      (container.projectFolderRepository.createProject as any).mockResolvedValueOnce(
        mockProject
      );

      await controller.createProject(mockRequest as Request, mockResponse as Response);

      expect(container.projectFolderRepository.createProject).toHaveBeenCalledWith(
        userId,
        "My Project",
        "desc"
      );
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockProject,
      });
    });

    it("should return 400 when name is missing", async () => {
      const userId = 2;
      (mockRequest as any).userId = userId;
      mockRequest.body = { name: "" };

      await controller.createProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Project name is required",
      });
    });

    it("should return 401 when user is unauthorized", async () => {
      (mockRequest as any).userId = undefined;

      await controller.createProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle errors", async () => {
      const userId = 2;
      (mockRequest as any).userId = userId;
      mockRequest.body = { name: "My Project" };
      const error = new Error("Create failed");

      (container.projectFolderRepository.createProject as any).mockRejectedValueOnce(
        error
      );

      await controller.createProject(mockRequest as Request, mockResponse as Response);

      expect(consoleErrorSpy).toHaveBeenCalledWith("Create project error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Create failed",
        error: "Create failed",
      });
    });
  });

  describe("updateProject", () => {
    it("should update a project", async () => {
      const userId = 3;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "10" };
      mockRequest.body = { name: "Updated", description: "desc" };

      const mockProject = { id: 10, name: "Updated" };
      (container.projectFolderRepository.updateProject as any).mockResolvedValueOnce(
        mockProject
      );

      await controller.updateProject(mockRequest as Request, mockResponse as Response);

      expect(container.projectFolderRepository.updateProject).toHaveBeenCalledWith(
        userId,
        10,
        { name: "Updated", description: "desc" }
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockProject,
      });
    });

    it("should return 400 when project ID is invalid", async () => {
      const userId = 3;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "invalid" };

      await controller.updateProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid project ID",
      });
    });

    it("should return 404 when project not found", async () => {
      const userId = 3;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "10" };
      mockRequest.body = {};

      (container.projectFolderRepository.updateProject as any).mockResolvedValueOnce(
        null
      );

      await controller.updateProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Project not found",
      });
    });

    it("should return 401 when user is unauthorized", async () => {
      (mockRequest as any).userId = undefined;
      mockRequest.params = { id: "1" };

      await controller.updateProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle errors", async () => {
      const userId = 3;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "10" };
      const error = new Error("Update failed");

      (container.projectFolderRepository.updateProject as any).mockRejectedValueOnce(
        error
      );

      await controller.updateProject(mockRequest as Request, mockResponse as Response);

      expect(consoleErrorSpy).toHaveBeenCalledWith("Update project error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Update failed",
        error: "Update failed",
      });
    });
  });

  describe("deleteProject", () => {
    it("should delete a project", async () => {
      const userId = 4;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "5" };

      (container.projectFolderRepository.deleteProject as any).mockResolvedValueOnce(
        true
      );

      await controller.deleteProject(mockRequest as Request, mockResponse as Response);

      expect(container.projectFolderRepository.deleteProject).toHaveBeenCalledWith(
        userId,
        5
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: "Project deleted",
      });
    });

    it("should return 404 when project not found", async () => {
      const userId = 4;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "5" };

      (container.projectFolderRepository.deleteProject as any).mockResolvedValueOnce(
        false
      );

      await controller.deleteProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Project not found",
      });
    });

    it("should return 400 when project ID is invalid", async () => {
      const userId = 4;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "0" };

      await controller.deleteProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid project ID",
      });
    });

    it("should return 401 when user is unauthorized", async () => {
      (mockRequest as any).userId = undefined;
      mockRequest.params = { id: "1" };

      await controller.deleteProject(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Unauthorized",
      });
    });

    it("should handle errors", async () => {
      const userId = 4;
      (mockRequest as any).userId = userId;
      mockRequest.params = { id: "5" };
      const error = new Error("Cannot delete the default project");

      (container.projectFolderRepository.deleteProject as any).mockRejectedValueOnce(
        error
      );

      await controller.deleteProject(mockRequest as Request, mockResponse as Response);

      expect(consoleErrorSpy).toHaveBeenCalledWith("Delete project error:", error);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: "Cannot delete the default project",
        error: "Cannot delete the default project",
      });
    });
  });
});
