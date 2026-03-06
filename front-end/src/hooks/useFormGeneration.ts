import { useCallback } from "react";
import logger from '../utils/logger';
import { templateApiService, type PlaceholdersResponse } from "../services/dataFetchingApi";
import type { DocumentProcessingState, SourceDocument, RepeatedField } from "../types/document";

export const useFormGeneration = ({
  documentsProcessingState,
  getSelectedDocuments,
  updateDocumentState,
  setCurrentFormIndex,
  setIsProcessingCompletion,
  setIsCheckingRepeatedFields,
  setRepeatedFieldsState,
  isProcessingCompletion,
  onNext,
  onNextMultiple,
  setFormData,
}: any) => {

  const detectRepeatedFields = useCallback((selectedDocuments: DocumentProcessingState[]): RepeatedField[] => {
    const documentsWithPlaceholders = selectedDocuments.filter(
      (doc) => doc.placeholders?.length > 0
    );

    if (documentsWithPlaceholders.length < 2) return [];

    const fieldOccurrences: Record<string, Set<string>> = {};

    documentsWithPlaceholders.forEach((docState) => {
      docState.placeholders.forEach((placeholder) => {
        if (!fieldOccurrences[placeholder]) {
          fieldOccurrences[placeholder] = new Set();
        }
        fieldOccurrences[placeholder].add(docState.document.fileName);
      });
    });

    const repeatedFields: RepeatedField[] = [];
    Object.entries(fieldOccurrences).forEach(([placeholder, templatesSet]) => {
      if (templatesSet.size > 1) {
        repeatedFields.push({
          placeholder,
          templates: Array.from(templatesSet),
        });
      }
    });

    return repeatedFields;
  }, []);

  const handleExtractPlaceholders = async (document: SourceDocument): Promise<void> => {
    const documentState = documentsProcessingState.find((d: DocumentProcessingState) => d.document.id === document.id);
    if (!documentState) return;

    updateDocumentState(document.id, { isExtracting: true });

    try {
      const result: PlaceholdersResponse = await templateApiService.getPlaceholdersForTemplate(
        document.fileName,
        document.language
      );

      // Check if template has no placeholders
      if (result.placeholders.length === 0) {
        alert(`The template "${document.fileName}" contains no placeholders. The document will be created as-is without any field replacement.`);
      }

      updateDocumentState(document.id, {
        placeholders: result.placeholders,
        placeholderMeta: result.placeholderMeta || null,
        showForm: true,
        isExtracting: false,
        isCompleted: false,
        hasError: false,
      });
    } catch (err) {
      logger.error('Failed to extract placeholders', { fileName: document.fileName, error: err });
      alert(`Failed to extract placeholders from template "${document.fileName}". Please try again.`);
      updateDocumentState(document.id, { 
        isExtracting: false,
        showForm: true,
        hasError: true,
      });
    }
  };

  const handleGenerateForms = async () => {
    const selectedDocuments = getSelectedDocuments();
    if (selectedDocuments.length === 0) {
      alert("Please select at least one template first");
      return;
    }

    selectedDocuments.forEach((doc: DocumentProcessingState) => {
      updateDocumentState(doc.document.id, {
        placeholders: [],
        placeholderMeta: null,
        placeholderData: {},
        showForm: false,
        isExtracting: false,
        isCompleted: false,
        hasError: false,
      });
    });

    if (selectedDocuments.length === 1) {
      setCurrentFormIndex(0);
      setIsProcessingCompletion(false);
      return;
    }

    setIsCheckingRepeatedFields(true);

    try {
      const extractionPromises = selectedDocuments.map((docState: DocumentProcessingState) =>
        templateApiService.getPlaceholdersForTemplate(
          docState.document.fileName,
          docState.document.language
        )
      );

      const results = await Promise.all(extractionPromises);

      selectedDocuments.forEach((docState: DocumentProcessingState, index: number) => {
        updateDocumentState(docState.document.id, {
          placeholders: results[index].placeholders,
          placeholderMeta: results[index].placeholderMeta || null,
          isExtracting: false,
          hasError: false,
        });
      });

      const repeatedFields = detectRepeatedFields(
        selectedDocuments.map((doc: DocumentProcessingState, idx: number) => ({
          ...doc,
          placeholders: results[idx].placeholders
        }))
      );

      if (repeatedFields.length > 0) {
        setRepeatedFieldsState({
          hasRepeatedFields: true,
          fields: repeatedFields,
          showCommonForm: false,
          commonData: {},
          userChoice: null,
        });
      } else {
        setCurrentFormIndex(0);
        setIsProcessingCompletion(false);
      }

      setIsCheckingRepeatedFields(false);
    } catch (err) {
      logger.error('Failed to extract placeholders for multiple documents', { count: selectedDocuments.length, error: err });
      alert("Failed to extract placeholders from some templates. Please try again.");
      
      selectedDocuments.forEach((doc: DocumentProcessingState) => {
        updateDocumentState(doc.document.id, {
          showForm: true,
          hasError: true,
        });
      });
      
      setCurrentFormIndex(0);
      setIsProcessingCompletion(false);
      setIsCheckingRepeatedFields(false);
    }
  };

  const handleConsolidatedFormSubmit = (allData: Record<string, Record<string, string>>) => {
    const selectedDocuments = getSelectedDocuments();

    selectedDocuments.forEach((docState: DocumentProcessingState) => {
      const documentData = allData[docState.document.id] || {};
      updateDocumentState(docState.document.id, {
        placeholderData: documentData,
        showForm: false,
        isCompleted: true,
      });
    });

    setRepeatedFieldsState({
      hasRepeatedFields: false,
      fields: [],
      showCommonForm: false,
      commonData: {},
      userChoice: null,
    });

    const documentsToProcess = selectedDocuments.map((docState: DocumentProcessingState) => ({
      sourceDocument: docState.document,
      formData: docState.formData,
      placeholderData: allData[docState.document.id] || {},
    }));

    if (onNextMultiple) {
      onNextMultiple(documentsToProcess);
    }
  };

  const handleCommonFormCancel = () => {
    setRepeatedFieldsState({
      hasRepeatedFields: false,
      fields: [],
      showCommonForm: false,
      commonData: {},
      userChoice: null,
    });
    setCurrentFormIndex(-1);
    setIsCheckingRepeatedFields(false);

    getSelectedDocuments().forEach((doc: DocumentProcessingState) => {
      updateDocumentState(doc.document.id, {
        isSelected: false,
        placeholders: [],
        placeholderMeta: null,
        placeholderData: {},
        showForm: false,
        isExtracting: false,
        isCompleted: false,
      });
    });
  };

  const handleDynamicFormSubmit = (documentId: string, placeholderData: Record<string, string>) => {
    updateDocumentState(documentId, {
      placeholderData,
      showForm: false,
      isCompleted: true,
    });

    const selectedDocuments = getSelectedDocuments();
    const currentIndex = selectedDocuments.findIndex((doc: DocumentProcessingState) => doc.document.id === documentId);

    if (currentIndex + 1 < selectedDocuments.length) {
      setCurrentFormIndex(currentIndex + 1);
    }
  };

  const handleDynamicFormCancel = (documentId: string) => {
    updateDocumentState(documentId, {
      showForm: false,
      placeholders: [],
      placeholderMeta: null,
      isCompleted: false,
    });
    setCurrentFormIndex(-1);
    setIsProcessingCompletion(false);
  };

  const processCompletedDocuments = async (selectedDocuments: DocumentProcessingState[]) => {
    if (isProcessingCompletion) return;

    setIsProcessingCompletion(true);

    try {
      if (selectedDocuments.length === 0) return;

      if (selectedDocuments.length === 1) {
        const singleDoc = selectedDocuments[0];
        setFormData(singleDoc.formData);
        await onNext(singleDoc.document, singleDoc.placeholderData, singleDoc.formData);
      } else if (onNextMultiple) {
        const documentsToProcess = selectedDocuments.map((doc: DocumentProcessingState) => ({
          sourceDocument: doc.document,
          formData: doc.formData,
          placeholderData: doc.placeholderData,
        }));
        await onNextMultiple(documentsToProcess);
      } else {
        const firstDoc = selectedDocuments[0];
        setFormData(firstDoc.formData);
        await onNext(firstDoc.document, firstDoc.placeholderData);
      }

      for (const doc of selectedDocuments) {
        updateDocumentState(doc.document.id, {
          isSelected: false,
          placeholders: [],
          placeholderMeta: null,
          placeholderData: {},
          showForm: false,
          isExtracting: false,
          isCompleted: false,
        });
      }
    } catch (error) {
      logger.error('Error processing completed documents', { error });
    } finally {
      setCurrentFormIndex(-1);
      setIsProcessingCompletion(false);
    }
  };

  return {
    handleGenerateForms,
    handleExtractPlaceholders,
    handleConsolidatedFormSubmit,
    handleCommonFormCancel,
    handleDynamicFormSubmit,
    handleDynamicFormCancel,
    processCompletedDocuments,
    detectRepeatedFields,
  };
};