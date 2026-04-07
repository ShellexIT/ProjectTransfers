import { useCallback } from 'react';
import { DocumentProcessingState } from '../types/document';

export const useUniqueFileName = (
  existingFileNames: string[] | Set<string>,
  documentsProcessingState: DocumentProcessingState[]
) => {
  const generateUniqueFileName = useCallback(
    (baseName: string, excludeDocumentId?: string): string => {
      const normalizeFileName = (name: string) => name.trim().toLowerCase();
      const baseNormalized = normalizeFileName(baseName);
      const allExistingNames = new Set<string>();

      existingFileNames.forEach((name) => {
        allExistingNames.add(normalizeFileName(name));
      });

      documentsProcessingState.forEach((docState) => {
        if (docState.document.id !== excludeDocumentId) {
          allExistingNames.add(normalizeFileName(docState.formData.fileName));
        }
      });

      if (!allExistingNames.has(baseNormalized)) {
        return baseNormalized;
      }

      let counter = 1;
      while (true) {
        const candidateName = `${baseNormalized} (${counter})`;
        if (!allExistingNames.has(candidateName)) {
          return candidateName;
        }
        counter++;
      }
    },
    [documentsProcessingState, existingFileNames]
  );

  return generateUniqueFileName;
};
