import { Request, Response } from "express";
import { container } from "../container";

export class ProjectFolderController {
  async getProjects(req: Request, res: Response) {
    try {
      const userId = (req as any).userId as number;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }

      await container.projectFolderRepository.ensureDefaultProject(userId);
      const projects = await container.projectFolderRepository.getProjects(userId);

      return res.status(200).json({ success: true, data: projects });
    } catch (error: any) {
      console.error("Get projects error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to retrieve projects",
        error: error.message
      });
    }
  }

  async createProject(req: Request, res: Response) {
    try {
      const userId = (req as any).userId as number;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }

      const { name, description } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ success: false, message: "Project name is required" });
      }

      const project = await container.projectFolderRepository.createProject(
        userId,
        name.trim(),
        description
      );
      return res.status(201).json({ success: true, data: project });
    } catch (error: any) {
      console.error("Create project error:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to create project",
        error: error.message
      });
    }
  }

  async updateProject(req: Request, res: Response) {
    try {
      const userId = (req as any).userId as number;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }

      const projectId = Number(req.params.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ success: false, message: "Invalid project ID" });
      }

      const { name, description } = req.body;
      const project = await container.projectFolderRepository.updateProject(userId, projectId, {
        name,
        description
      });

      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      return res.status(200).json({ success: true, data: project });
    } catch (error: any) {
      console.error("Update project error:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to update project",
        error: error.message
      });
    }
  }

  async deleteProject(req: Request, res: Response) {
    try {
      const userId = (req as any).userId as number;
      if (!userId) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
      }

      const projectId = Number(req.params.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ success: false, message: "Invalid project ID" });
      }

      const deleted = await container.projectFolderRepository.deleteProject(userId, projectId);
      if (!deleted) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      return res.status(200).json({ success: true, message: "Project deleted" });
    } catch (error: any) {
      console.error("Delete project error:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to delete project",
        error: error.message
      });
    }
  }
}

export default new ProjectFolderController();