import { useState, useEffect } from 'react';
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
      console.log('🔄 Starting template fetch...');
      
      // Test connection first
      const isConnected = await templateApiService.testConnection();
      if (!isConnected) {
        throw new Error('Cannot connect to backend service');
      }
      
      console.log('🌐 Backend connected, fetching templates...');
      const templatesData = await templateApiService.getAllTemplates(language);
      
      console.log('✅ Templates fetch completed:', templatesData);
      
      setTemplates(templatesData);
      
      // Extract folders and languages from the fetched data
      const uniqueFolders = Array.from(new Set(templatesData.map(template => template.folder)));
      const uniqueLanguages = Array.from(new Set(templatesData.map(template => template.language)));
      
      console.log('Unique folders found:', uniqueFolders);
      console.log('Unique languages found:', uniqueLanguages);
      
      setFolders(uniqueFolders);
      setLanguages(uniqueLanguages);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch templates';
      console.error('Error in fetchTemplates:', err);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    console.log('useTemplates hook mounted');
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