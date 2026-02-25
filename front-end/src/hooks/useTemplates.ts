import { useState, useEffect } from 'react';
import logger from '../utils/logger';
import { templateApiService } from '../services/dataFetchingApi';
import type { SourceDocument } from '../types/document';

export const useTemplates = () => {
  const [templates, setTemplates] = useState<SourceDocument[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTemplates = async (language?: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      logger.debug('Starting template fetch');
      
      // Test connection 
      const isConnected = await templateApiService.testConnection();
      if (!isConnected) {
        throw new Error('Cannot connect to backend service');
      }
      
      logger.debug('Backend connected, fetching templates');
      const templatesData = await templateApiService.getAllTemplates(language);
      
      logger.debug('Templates fetch completed', { count: templatesData.length });
      
      setTemplates(templatesData);
      
      // Extract folders and languages from the fetched data
           const uniqueFolders = Array.from(new Set(
        templatesData
          .map(template => template.folder)
          .filter((folder): folder is string => folder !== undefined && folder !== null)
      ));
      
      const uniqueLanguages = Array.from(new Set(
        templatesData
          .map(template => template.language)
          .filter((lang): lang is string => lang !== undefined && lang !== null)
      ));

      
      logger.debug('Template metadata extracted', { folders: uniqueFolders.length, languages: uniqueLanguages.length });
      
      setFolders(uniqueFolders);
      setLanguages(uniqueLanguages);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch templates';
      logger.error('Error in fetchTemplates', { error: err });
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    logger.debug('useTemplates hook mounted');
    fetchTemplates();
  }, []);

  return {
    templates,
    folders,
    languages,
    isLoading,
    error,
    refetch: fetchTemplates,
    fetchByLanguage: (language: string) => fetchTemplates(language),
  };
};