import { useState } from 'react';
import { documentApiService } from '../services/documentApi';
import type { DocumentFormData, SourceDocument, GeneratedDocument } from '../types/document';
import { useAuthContext } from '../context/authContext';

export const useDocumentCreation = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuthContext();

  const getSourceDocument = async (sourceDocument: SourceDocument): Promise<File> => {
    try {
      console.log('Downloading source document:', sourceDocument.fileName);


      const response = await fetch(
        `/api/data-fetching/templates/${encodeURIComponent(sourceDocument.fileName)}`,
        {
          method: 'GET',
          headers: {
            'Accept': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          }
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to download template:', errorText);
        throw new Error(`Failed to download template: ${response.status}`);
      }

      const contentLength = response.headers.get('content-length');
      const contentType = response.headers.get('content-type');

      console.log('Download response:', {
        status: response.status,
        contentLength,
        contentType
      });

      const blob = await response.blob();

      console.log('Downloaded blob:', {
        size: blob.size,
        type: blob.type
      });
      if (blob.size < 1024) {
        console.warn('File size is suspiciously small for a Word document:', blob.size);
        const text = await blob.text();
        console.warn('File content (first 200 chars):', text.substring(0, 200));
        throw new Error('Downloaded file appears to be an error message, not a Word document');
      }

      if (contentType && !contentType.includes('wordprocessingml')) {
        console.warn('Unexpected content type:', contentType);
        throw new Error(`Unexpected content type: ${contentType}`);
      }

      return new File([blob], sourceDocument.fileName, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });

    } catch (error) {
      console.error('Error downloading source document:', error);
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

      console.log('Starting document generation process...');
      console.log('Form Data:', formData);
      console.log('Source Document:', sourceDocument);
      console.log('User ID:', user.id);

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

      console.log('Sending document generation request...');
      console.log('Placeholder data being sent:', formData.placeholderData);

      // Call document generation API
      const blob = await documentApiService.createDocument(requestData);

      console.log('Document generated successfully:', {
        fileName: formData.fileName,
        blobSize: blob.size,
        blobType: blob.type
      });

      // Wait a moment for the document to be saved to database
      console.log('Waiting for document to be saved to database...');
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Fetch the latest document list to get the backend ID
      console.log('Fetching latest documents to get backend ID...');
      const latestDocuments = await documentApiService.getUserDocuments();

      // Find the document we just created
      const foundDoc = latestDocuments.find((doc: any) =>
        doc.documentName === formData.fileName
      );

      console.log('Found matching document in backend:', foundDoc);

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

      console.log(' FINAL CREATED DOCUMENT:', createdDocument);

      return createdDocument;

    } catch (err) {
      console.error('Document generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate document');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const downloadDocument = async (document: GeneratedDocument): Promise<void> => {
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