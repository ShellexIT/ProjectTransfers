// hooks/useArchive.ts
import { useState, useCallback } from "react";
import {
  archiveDocument,
  archiveMultipleDocuments,
  unarchiveDocument,
  getArchivedDocuments,
  getArchiveStats,
  downloadArchivedDocument,
  archiveOldDocuments,
  type ArchivedDocument,
  type ArchiveStats,
  type ArchiveOptions,
  type ArchiveResult,
  type BatchArchiveResult,
  type UnarchiveResult,
} from "../api/archiveApi";

interface UseArchiveState {
  archivedDocuments: ArchivedDocument[];
  archiveStats: ArchiveStats | null;
  isLoading: boolean;
  isArchiving: boolean;
  error: string | null;
}

interface UseArchiveReturn extends UseArchiveState {
  // eslint-disable-next-line no-unused-vars
  fetchArchivedDocuments: (limit?: number) => Promise<void>;
  fetchArchiveStats: () => Promise<void>;
  // eslint-disable-next-line no-unused-vars
  archiveSingleDocument: (
    // eslint-disable-next-line no-unused-vars
    documentId: number,
    // eslint-disable-next-line no-unused-vars
    options?: ArchiveOptions
  ) => Promise<ArchiveResult>;
  // eslint-disable-next-line no-unused-vars
  archiveDocuments: (
    // eslint-disable-next-line no-unused-vars
    documentIds: number[],
    // eslint-disable-next-line no-unused-vars
    options?: ArchiveOptions
  ) => Promise<BatchArchiveResult>;
  // eslint-disable-next-line no-unused-vars
  restoreDocument: (documentId: number) => Promise<UnarchiveResult>;
  // eslint-disable-next-line no-unused-vars
  downloadArchived: (documentId: number) => Promise<void>;
  // eslint-disable-next-line no-unused-vars
  archiveOld: (olderThanDays?: number, options?: ArchiveOptions) => Promise<void>;
  clearError: () => void;
  refreshAll: () => Promise<void>;
}

export function useArchive(): UseArchiveReturn {
  const [state, setState] = useState<UseArchiveState>({
    archivedDocuments: [],
    archiveStats: null,
    isLoading: false,
    isArchiving: false,
    error: null,
  });

  const setLoading = (isLoading: boolean) => {
    setState((prev) => ({ ...prev, isLoading }));
  };

  const setArchiving = (isArchiving: boolean) => {
    setState((prev) => ({ ...prev, isArchiving }));
  };

  const setError = (error: string | null) => {
    setState((prev) => ({ ...prev, error }));
  };

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const fetchArchivedDocuments = useCallback(async (limit?: number) => {
    setLoading(true);
    setError(null);
    try {
      const documents = await getArchivedDocuments(limit);
      setState((prev) => ({
        ...prev,
        archivedDocuments: documents,
        isLoading: false,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch archived documents";
      setError(message);
      setLoading(false);
    }
  }, []);

  const fetchArchiveStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const stats = await getArchiveStats();
      setState((prev) => ({
        ...prev,
        archiveStats: stats,
        isLoading: false,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch archive statistics";
      setError(message);
      setLoading(false);
    }
  }, []);

  const archiveSingleDocument = useCallback(
    async (documentId: number, options?: ArchiveOptions): Promise<ArchiveResult> => {
      setArchiving(true);
      setError(null);
      try {
        const result = await archiveDocument(documentId, options);
        setArchiving(false);
        // Dispatch event for other components to react
        window.dispatchEvent(new CustomEvent('document-archived', { detail: { documentId } }));
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to archive document";
        setError(message);
        setArchiving(false);
        throw err;
      }
    },
    []
  );

  const archiveDocuments = useCallback(
    async (documentIds: number[], options?: ArchiveOptions): Promise<BatchArchiveResult> => {
      setArchiving(true);
      setError(null);
      try {
        const result = await archiveMultipleDocuments(documentIds, options);
        setArchiving(false);
        // Dispatch event for other components to react
        window.dispatchEvent(new CustomEvent('documents-archived', { detail: { documentIds } }));
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to archive documents";
        setError(message);
        setArchiving(false);
        throw err;
      }
    },
    []
  );

  const restoreDocument = useCallback(
    async (documentId: number): Promise<UnarchiveResult> => {
      setArchiving(true);
      setError(null);
      try {
        const result = await unarchiveDocument(documentId);
        setState((prev) => ({
          ...prev,
          archivedDocuments: prev.archivedDocuments.filter((doc) => doc.id !== documentId),
          isArchiving: false,
        }));
        // Dispatch event for other components to react
        window.dispatchEvent(new CustomEvent('document-unarchived', { detail: { documentId } }));
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to restore document";
        setError(message);
        setArchiving(false);
        throw err;
      }
    },
    []
  );

  const downloadArchived = useCallback(async (documentId: number) => {
    setLoading(true);
    setError(null);
    try {
      await downloadArchivedDocument(documentId);
      setLoading(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to download archived document";
      setError(message);
      setLoading(false);
      throw err;
    }
  }, []);

  const archiveOld = useCallback(
    async (olderThanDays: number = 30, options?: ArchiveOptions) => {
      setArchiving(true);
      setError(null);
      try {
        await archiveOldDocuments(olderThanDays, options);
        setArchiving(false);
        // Dispatch event for other components to react
        window.dispatchEvent(new CustomEvent('documents-archived', { detail: { olderThanDays } }));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to archive old documents";
        setError(message);
        setArchiving(false);
        throw err;
      }
    },
    []
  );

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchArchivedDocuments(), fetchArchiveStats()]);
  }, [fetchArchivedDocuments, fetchArchiveStats]);

  return {
    ...state,
    fetchArchivedDocuments,
    fetchArchiveStats,
    archiveSingleDocument,
    archiveDocuments,
    restoreDocument,
    downloadArchived,
    archiveOld,
    clearError,
    refreshAll,
  };
}

export default useArchive;