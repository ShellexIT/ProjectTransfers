import { useState, useEffect } from 'react';
import type { Project } from '../types/document';

export const useProjects = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = () => {
    setIsLoading(true);
    try {
      const savedProjects = localStorage.getItem('document-projects');
      if (savedProjects) {
        setProjects(JSON.parse(savedProjects));
      } else {
        const defaultProject: Project = {
          id: 'default',
          name: 'General',
          description: 'Default project for documents',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          documentCount: 0
        };
        setProjects([defaultProject]);
        localStorage.setItem('document-projects', JSON.stringify([defaultProject]));
      }
    } catch (err) {
      setError('Failed to load projects');
      console.error('Error loading projects:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const createProject = (name: string, description?: string): Project => {
    const newProject: Project = {
      id: `project-${Date.now()}`,
      name,
      description,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      documentCount: 0
    };

    const updatedProjects = [...projects, newProject];
    setProjects(updatedProjects);
    localStorage.setItem('document-projects', JSON.stringify(updatedProjects));
    return newProject;
  };

  const updateProject = (id: string, updates: Partial<Project>): void => {
    const updatedProjects = projects.map(project =>
      project.id === id ? { ...project, ...updates, updatedAt: new Date().toISOString() } : project
    );
    setProjects(updatedProjects);
    localStorage.setItem('document-projects', JSON.stringify(updatedProjects));
  };

  const deleteProject = (id: string): void => {
    if (id === 'default') {
      throw new Error('Cannot delete the default project');
    }
    const updatedProjects = projects.filter(project => project.id !== id);
    setProjects(updatedProjects);
    localStorage.setItem('document-projects', JSON.stringify(updatedProjects));
  };

  const incrementProjectDocumentCount = (projectId: string): void => {
    const project = projects.find(p => p.id === projectId);
    if (project) {
      updateProject(projectId, { documentCount: project.documentCount + 1 });
    }
  };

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