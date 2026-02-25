import { useState, useEffect } from 'react';
import logger from '../utils/logger';
import type { Project } from '../types/document';
import { projectFolderApiService } from '../services/projectFolderApi';

export const useProjects = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setIsLoading(true);
    try {
      const projects = await projectFolderApiService.getProjects();
      setProjects(projects);
    } catch (err) {
      setError('Failed to load projects');
      logger.error('Error loading projects', { error: err });
    } finally {
      setIsLoading(false);
    }
    
  }

  

  const createProject = async (name: string, description?: string): Promise<Project> => {
    const newProject = await projectFolderApiService.createProject(name, description);

    if (!newProject) {
      throw new Error('Failed to create project');
    } 

    setProjects((prev) => [...prev, newProject]);
    return newProject;
  };

  const updateProject = async (id: string, updates: Partial<Project>): Promise<void> => {
    const updated = await projectFolderApiService.updateProject(id, updates);

    if (!updated) {
      return;
    }
    setProjects((prev) => prev.map(project => project.id === id ? { ...project, ...updated } : project));
  }

  const deleteProject = async (id: string): Promise<void> => {
    const project = projects.find((p) => p.id === id);
    if (project?.isDefault) {
      throw new Error('Cannot delete the default project');
    }

    await projectFolderApiService.deleteProject(id);
    setProjects((prev) => prev.filter(project => project.id !== id));
  }

  const incrementProjectDocumentCount = (projectId: string): void => {
    const project = projects.find(p => p.id === projectId);
    if (project) {
      setProjects((prev) => prev.map(p => p.id === projectId ? { ...p, documentCount: p.documentCount + 1 } : p));
    }
  }

  return {
    projects,
    isLoading,
    error,
    createProject,
    updateProject,
    deleteProject,
    incrementProjectDocumentCount,
    reloadProjects: loadProjects
  };
};