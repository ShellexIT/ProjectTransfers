import logger from '../utils/logger';
import type { Project } from "../types/document";

class ProjectFolderApiService {
  async getProjects(): Promise<Project[]> {
    try {
      const response = await fetch("/api/project-folders", {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json"
        }
      });

      if (!response.ok) {
        logger.error('Failed to fetch projects', { status: response.status });
        return [];
      }

      const result = await response.json();
      if (!result.success || !result.data) return [];

      return result.data.map((p: any) => ({
        id: p.id.toString(),
        name: p.name,
        description: p.description ?? undefined,
        isDefault: Boolean(p.isDefault ?? p.is_default),
        createdAt: p.createdAt || p.created_at,
        updatedAt: p.updatedAt || p.updated_at,
        documentCount: Number(p.documentCount ?? p.document_count ?? 0)
      })) as Project[];
    } catch (error) {
      logger.error('Error fetching projects', { error });
      return [];
    }
  }

  async createProject(name: string, description?: string): Promise<Project | null> {
    try {
      const response = await fetch("/api/project-folders", {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, description })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to create project");
      }

      const result = await response.json();
      if (!result.success || !result.data) return null;

      const p = result.data;
      return {
        id: p.id.toString(),
        name: p.name,
        description: p.description ?? undefined,
        isDefault: Boolean(p.isDefault ?? p.is_default),
        createdAt: p.createdAt || p.created_at,
        updatedAt: p.updatedAt || p.updated_at,
        documentCount: Number(p.documentCount ?? p.document_count ?? 0)
      };
    } catch (error) {
      logger.error('Error creating project', { name, error });
      throw error;
    }
  }

  async updateProject(projectId: string, updates: Partial<Project>): Promise<Project | null> {
    try {
      const response = await fetch(`/api/project-folders/${projectId}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: updates.name,
          description: updates.description
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to update project");
      }

      const result = await response.json();
      if (!result.success || !result.data) return null;

      const p = result.data;
      return {
        id: p.id.toString(),
        name: p.name,
        description: p.description ?? undefined,
        isDefault: Boolean(p.isDefault ?? p.is_default),
        createdAt: p.createdAt || p.created_at,
        updatedAt: p.updatedAt || p.updated_at,
        documentCount: Number(p.documentCount ?? p.document_count ?? 0)
      };
    } catch (error) {
      logger.error('Error updating project', { projectId, error });
      throw error;
    }
  }

  async deleteProject(projectId: string): Promise<void> {
    try {
      const response = await fetch(`/api/project-folders/${projectId}`, {
        method: "DELETE",
        credentials: "include",
        headers: {
          Accept: "application/json"
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to delete project");
      }
    } catch (error) {
      logger.error('Error deleting project', { projectId, error });
      throw error;
    }
  }
}

export const projectFolderApiService = new ProjectFolderApiService();
