import { useState } from 'react';
import logger from '../utils/logger';
import { documentApiService } from '../services/documentApi';
import type { DocumentFormData, SourceDocument, GeneratedDocument } from '../types/document';
import { useAuthContext } from '../context/authContext';

export const useDocumentCreation = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuthContext();

  const getSourceDocument = async (sourceDocument: SourceDocument): Promise<File> => {
    try {
      logger.debug('Downloading source document', { fileName: sourceDocument.fileName });


      const response = await fetch(
        `/api/data-fetching/templates/${encodeURIComponent(sourceDocument.fileName)}`,
        {
          method: 'GET',
          headers: {
            'Accept': '*/*'
          }
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to download template', { status: response.status, error: errorText });
        throw new Error(`Failed to download template: ${response.status}`);
      }

      const contentLength = response.headers.get('content-length');
      const contentType = response.headers.get('content-type');

      logger.debug('Download response', {
        status: response.status,
        contentLength,
        contentType
      });

      const blob = await response.blob();

      logger.debug('Downloaded blob', {
        size: blob.size,
        type: blob.type
      });
      if (blob.size < 1024) {
        logger.warn('File size is small for a document', { size: blob.size, fileName: sourceDocument.fileName });
        
        // Check if it's an error message disguised as a file
        const text = await blob.text();
        if (text.trim().startsWith('{') || text.trim().startsWith('[') || contentType?.includes('application/json')) {
          logger.error('Downloaded file appears to be an error message', { preview: text.substring(0, 200) });
          throw new Error('Downloaded file appears to be an error message, not a valid template');
        }
        
        // If it's not JSON, it might just be a small CSV or text template
        logger.info('Accepting small template file (likely CSV or simple text)');
      }

      if (contentType && !(contentType.includes('wordprocessingml') || contentType.includes('spreadsheetml') || contentType.includes('csv') || contentType.includes('ms-excel'))) {
        logger.warn('Unexpected content type', { contentType });
      }

      return new File([blob], sourceDocument.fileName, {
        type: blob.type || 'application/octet-stream'
      });

    } catch (error) {
      logger.error('Error downloading source document', { fileName: sourceDocument.fileName, error });
      throw error;
    }
  };

  const createDocument = async (
    formData: DocumentFormData,
    sourceDocument: SourceDocument
  ): Promise<GeneratedDocument> => {
    setIsLoading(true);
    setError(null);

    try {
      if (!user?.id) {
        throw new Error('User not authenticated');
      }

      logger.debug('Starting document generation process', {
        fileName: formData.fileName,
        sourceDocument: sourceDocument.fileName,
        userId: user.id
      });

      // Get the actual source document based on user selection
      const sourceFile = await getSourceDocument(sourceDocument);

      // Prepare data for document generation
      const requestData = {
        document_name: formData.fileName,
        file: sourceFile,
        data: formData.placeholderData || {},
        userId: user.id,
        projectId: formData.projectId,
        parentId: formData.parentId
      };

      logger.debug('Sending document generation request', {
        fileName: formData.fileName,
        placeholderDataKeys: Object.keys(formData.placeholderData || {})
      });

      // Call document generation API
      const blob = await documentApiService.createDocument(requestData);

      logger.debug('Document generated successfully', {
        fileName: formData.fileName,
        blobSize: blob.size,
        blobType: blob.type
      });

      // Wait a moment for the document to be saved to database
      logger.debug('Waiting for document to be saved to database');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Fetch the latest document list to get the backend ID
      logger.debug('Fetching latest documents to get backend ID');
      const latestDocuments = await documentApiService.getUserDocuments();

      // Find the document we just created
      const foundDoc = latestDocuments.find((doc: any) =>
        doc.documentName === formData.fileName
      );

      logger.debug('Found matching document in backend', { foundDoc: foundDoc?.id });

      // Create the document object with backendId if found
      const createdDocument: GeneratedDocument = {
        id: foundDoc ? foundDoc.id.toString() : Date.now().toString(),
        fileName: formData.fileName,
        fileType: formData.fileType,
        documentType: sourceDocument.documentType,
        projectId: formData.projectId,
        projectName: 'General',
        createdAt: new Date(),
        fileSize: blob.size,
        blob: blob,
        // Add parentId to track folder hierarchy
        parentId: formData.parentId,
        // Explicitly set type
        type: 'document',
        permission: 'owner'
      };

      logger.debug('Document creation complete', { id: createdDocument.id, fileName: createdDocument.fileName });

      return createdDocument;

    } catch (err) {
      logger.error('Document generation failed', { error: err });
      setError(err instanceof Error ? err.message : 'Failed to generate document');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const downloadDocument = async (document: GeneratedDocument): Promise<void> => {
    if (document.blob) {
      const extMatch = document.fileName.match(/\.[^.]+$/);
      let fileName = document.fileName;
      if (!extMatch) {
         fileName += document.fileType === 'csv' ? '.csv' : document.fileType === 'xlsx' ? '.xlsx' : document.fileType === 'xls' ? '.xls' : '.docx';
      }
      await documentApiService.downloadDocument(document.blob, fileName);
    } else {
      throw new Error('No document content available for download');
    }
  };

  return {
    createDocument,
    downloadDocument,
    isLoading,
    error,
  };
};