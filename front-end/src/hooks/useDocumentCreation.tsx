import { useState } from 'react';
import { documentApiService } from '../services/documentApi';
import type { DocumentFormData, SourceDocument } from '../types/document';

export interface CreatedDocument {
  id: string;
  fileName: string;
  fileType: string;
  documentType: string;
  createdAt: Date;
  downloadUrl?: string;
  blob?: Blob;
}

export const useDocumentCreation = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getSourceDocument = async (sourceDocument: SourceDocument): Promise<File> => {
    try {
      console.log('Fetching source document:', sourceDocument);
      
      const documentPath = sourceDocument.filePath;
      
      if (!documentPath) {
        throw new Error('No filePath provided in document data');
      }
      
      console.log('   - Using filePath:', documentPath);
      
      // Remove any leading slash or absolute path components
      const cleanPath = documentPath.replace(/^\/app\/sharedFiles\//, '').replace(/^\//, '');
      console.log('   - Clean path:', cleanPath);
      
      // Try to fetch using the clean relative path
      const response = await fetch(`/sharedFiles/${cleanPath}`);
      
      console.log('   - Response status:', response.status);
      console.log('   - Response ok:', response.ok);
      console.log('   - Content type:', response.headers.get('content-type'));
      
      if (!response.ok) {
        throw new Error(`Failed to fetch source document: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      
      console.log('📊 Document details:', {
        originalName: sourceDocument.fileName,
        filePath: cleanPath,
        size: blob.size,
        type: blob.type
      });
      
      if (blob.size === 0) {
        throw new Error('Source document is empty (0 bytes)');
      }

      if (blob.size < 10000) {
        console.warn('File size is suspiciously small for a Word document:', blob.size, 'bytes');
      }

      // Check if we got the right content type
      if (!blob.type.includes('word') && !blob.type.includes('docx')) {
        console.warn('Unexpected content type:', blob.type);
      }

      // Use the original file name from the filePath
      const fileName = cleanPath.split('/').pop() || `${sourceDocument.fileName}.docx`;
      
      return new File([blob], fileName, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
      
    } catch (error) {
      console.error('Source document loading failed:', error);
      throw new Error(`Source document loading failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const createDocument = async (
    formData: DocumentFormData, 
    sourceDocument: SourceDocument
  ): Promise<CreatedDocument> => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('Starting document generation process...');
      console.log('Form Data:', formData);
      console.log('Source Document:', sourceDocument);
      
      // Get the actual source document based on user selection
      const sourceFile = await getSourceDocument(sourceDocument);
      
      // Prepare data for document generation
      const requestData = {
        document_name: formData.fileName,
        file: sourceFile,
        data: {}
      };

      console.log('Sending document generation request...');
      
      // Call document generation API
      const blob = await documentApiService.createDocument(requestData);
      
      console.log('Document generated successfully:', {
        fileName: formData.fileName,
        blobSize: blob.size,
        blobType: blob.type
      });
      
      // Create the document object
      const createdDocument: CreatedDocument = {
        id: Date.now().toString(),
        fileName: formData.fileName,
        fileType: formData.fileType,
        documentType: sourceDocument.documentType, // Changed from templateType to documentType
        createdAt: new Date(),
        blob: blob
      };

      return createdDocument;
      
    } catch (err) {
      console.error('Document generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate document');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const downloadDocument = async (document: CreatedDocument): Promise<void> => {
    if (document.blob) {
      await documentApiService.downloadDocument(document.blob, `${document.fileName}.docx`);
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