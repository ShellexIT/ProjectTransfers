import { useState, useEffect, useCallback } from 'react';
import { documentApiService } from '../services/dataFetchingApi';
import type { SourceDocument } from '../types/document';

export const useDocuments = () => {
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = async (folder?: string, language?: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const documentsData = await documentApiService.getAllDocuments(folder, language);
      setDocuments(documentsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch documents');
      console.error('Error fetching documents:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const foldersData = await documentApiService.getDocumentFolders();
      setFolders(foldersData);
    } catch (err) {
      console.error('Error fetching folders:', err);
    }
  };

  const fetchAvailableLanguages = useCallback(async () => {
    // Extract unique languages from documents
    const uniqueLanguages = Array.from(new Set(documents.map(doc => doc.language)));
    setLanguages(uniqueLanguages);
  }, [documents]);

  const downloadDocument = async (documentPath: string) => {
    try {
      await documentApiService.downloadDocument(documentPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download document');
      console.error('Error downloading document:', err);
    }
  };

  useEffect(() => {
    fetchDocuments();
    fetchFolders();
  }, []);

  useEffect(() => {
    if (documents.length > 0) {
      fetchAvailableLanguages();
    }
  }, [documents, fetchAvailableLanguages]);

  return {
    documents,
    folders,
    languages,
    isLoading,
    error,
    refetch: fetchDocuments,
    fetchByFolder: (folder: string) => fetchDocuments(folder),
    fetchByLanguage: (language: string) => fetchDocuments(undefined, language),
    downloadDocument
  };
};