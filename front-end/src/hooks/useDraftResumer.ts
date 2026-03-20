import React, { useRef, useEffect } from 'react';
import { Draft, DraftTemplate } from '../services/draftService';
import { DocumentFormData, SourceDocument, DocumentProcessingState, RepeatedFieldsState } from '../types/document';
import { templateApiService } from '../services/dataFetchingApi';
import logger from '../utils/logger';

interface UseDraftResumerProps {
  resumeDraft?: Draft | null;
  documents: SourceDocument[];
  documentsProcessingState: DocumentProcessingState[];
  // eslint-disable-next-line no-unused-vars
  updateDocumentState: (id: string, updates: Partial<DocumentProcessingState>) => void;
  // eslint-disable-next-line no-unused-vars
  getDocumentState: (id: string) => DocumentProcessingState | undefined;
  setCurrentFormIndex: React.Dispatch<React.SetStateAction<number>>;
  setRepeatedFieldsState: React.Dispatch<React.SetStateAction<RepeatedFieldsState>>;
  setIsCheckingRepeatedFields: React.Dispatch<React.SetStateAction<boolean>>;
  // eslint-disable-next-line no-unused-vars
  detectRepeatedFields: (states: DocumentProcessingState[]) => any[];
}

const mergeFormData = (
  fallback: DocumentFormData,
  incoming?: Partial<DocumentFormData>
): DocumentFormData => ({
  ...fallback,
  ...incoming,
});

const handleSingleDraft = (
  draftData: any,
  documents: SourceDocument[],
  // eslint-disable-next-line no-unused-vars
  getDocumentState: (id: string) => DocumentProcessingState | undefined,
  // eslint-disable-next-line no-unused-vars
  updateDocumentState: (id: string, updates: Partial<DocumentProcessingState>) => void,
  setCurrentFormIndex: React.Dispatch<React.SetStateAction<number>>
) => {
  const templateName = draftData.templateName;
  if (!templateName) return;

  const matchingDoc = documents.find((d) => d.fileName === templateName);
  if (!matchingDoc) return;

  const existing = getDocumentState(matchingDoc.id);
  if (existing) {
    updateDocumentState(matchingDoc.id, {
      isSelected: true,
      formData: mergeFormData(
        existing.formData,
        draftData.selectedDocumentFormData as Partial<DocumentFormData> | undefined
      ),
      initialData: draftData.data,
    });
    setCurrentFormIndex(0);
  }
};

const commonBatchSetup = (
  draftData: any,
  documents: SourceDocument[],
  // eslint-disable-next-line no-unused-vars
  getDocumentState: (id: string) => DocumentProcessingState | undefined,
  // eslint-disable-next-line no-unused-vars
  updateDocumentState: (id: string, updates: Partial<DocumentProcessingState>) => void
): { docsToFetch: SourceDocument[], templates: DraftTemplate[] } => {
  const templates = draftData.templates as DraftTemplate[];
  if (!templates || templates.length === 0) return { docsToFetch: [], templates: [] };

  const templateDataMap = new Map(templates.map((t) => [t.name, t]));
  const templateNames = new Set(templates.map((t) => t.name));

  documents.forEach((doc) => {
    const draftTemplate = templateDataMap.get(doc.fileName);
    const docState = getDocumentState(doc.id);
    if (draftTemplate && docState) {
      updateDocumentState(doc.id, {
        isSelected: true,
        formData: mergeFormData(
          docState.formData,
          draftTemplate.formData as Partial<DocumentFormData> | undefined
        ),
      });
    }
  });

  return {
    docsToFetch: documents.filter((d) => templateNames.has(d.fileName)),
    templates
  };
};

const handleConsolidatedDraft = async (
  draftData: any,
  docsToFetch: SourceDocument[],
  // eslint-disable-next-line no-unused-vars
  detectRepeatedFields: (states: DocumentProcessingState[]) => any[],
  // eslint-disable-next-line no-unused-vars
  updateDocumentState: (id: string, updates: Partial<DocumentProcessingState>) => void,
  setRepeatedFieldsState: React.Dispatch<React.SetStateAction<RepeatedFieldsState>>,
  setIsCheckingRepeatedFields: React.Dispatch<React.SetStateAction<boolean>>
) => {
  setIsCheckingRepeatedFields(true);
  try {
    const results = await Promise.all(
      docsToFetch.map((d) =>
        templateApiService.getPlaceholdersForTemplate(d.fileName, d.language)
      )
    );

    const tempDocStates = docsToFetch.map((doc, idx) => ({
      document: doc,
      placeholders: results[idx].placeholders || [],
      formData: {},
      placeholderData: {},
      isSelected: true,
      isCompleted: false,
      showForm: false,
      isExtracting: false,
    } as DocumentProcessingState));

    const repeatedFields = detectRepeatedFields(tempDocStates);

    docsToFetch.forEach((doc, idx) => {
      updateDocumentState(doc.id, {
        placeholders: results[idx].placeholders,
        showForm: true,
      });
    });

    const remappedData = { ...draftData.data };
    if (remappedData?.documents) {
      const remappedDocuments: Record<string, any> = {};
      const savedTemplates = (draftData.templates as { id: string; name: string }[]) || [];
      const savedIdToNameMap = new Map(savedTemplates.map((t) => [t.id, t.name]));

      Object.entries(remappedData.documents).forEach(([savedId, data]) => {
        const templateName = savedIdToNameMap.get(savedId);
        if (templateName) {
          const currentDoc = docsToFetch.find((d) => d.fileName === templateName);
          if (currentDoc) {
            remappedDocuments[currentDoc.id] = data;
          }
        } else {
          remappedDocuments[savedId] = data;
        }
      });
      remappedData.documents = remappedDocuments;
    }

    setRepeatedFieldsState((prev) => ({
      ...prev,
      hasRepeatedFields: true,
      fields: repeatedFields,
      initialData: remappedData,
      userChoice: 'consolidate',
      showCommonForm: true,
    }));
  } finally {
    setIsCheckingRepeatedFields(false);
  }
};

const handleBatchSeparateDraft = async (
  draftData: any,
  docsToFetch: SourceDocument[],
  templates: DraftTemplate[],
  // eslint-disable-next-line no-unused-vars
  updateDocumentState: (id: string, updates: Partial<DocumentProcessingState>) => void,
  setCurrentFormIndex: React.Dispatch<React.SetStateAction<number>>
) => {
  try {
    const savedIndex = draftData.currentIndex || 0;
    const results = await Promise.all(
      docsToFetch.map((d) =>
        templateApiService.getPlaceholdersForTemplate(d.fileName, d.language)
      )
    );

    docsToFetch.forEach((doc, idx) => {
      const templateIndex = templates.findIndex((t) => t.name === doc.fileName);
      updateDocumentState(doc.id, {
        placeholders: results[idx].placeholders,
        showForm: templateIndex === savedIndex,
        isCompleted: templateIndex < savedIndex,
        placeholderData: draftData.data?.[templateIndex] || {},
        initialData: draftData.data?.[templateIndex],
      });
    });

    setCurrentFormIndex(savedIndex);
  } catch (err) {
    logger.error('Error: current form index: ' + err);
  }
};

export const useDraftResumer = ({
  resumeDraft,
  documents,
  documentsProcessingState,
  updateDocumentState,
  getDocumentState,
  setCurrentFormIndex,
  setRepeatedFieldsState,
  setIsCheckingRepeatedFields,
  detectRepeatedFields
}: UseDraftResumerProps) => {
  const hasAttemptedResumeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!resumeDraft || documents.length === 0 || documentsProcessingState.length === 0) return;

    if (hasAttemptedResumeRef.current === resumeDraft.id) return;
    hasAttemptedResumeRef.current = resumeDraft.id;

    const { formData: draftData } = resumeDraft;
    const type = draftData.type || 'single';

    if (type === 'single') {
      handleSingleDraft(
        draftData,
        documents,
        getDocumentState,
        updateDocumentState,
        setCurrentFormIndex
      );
    } else if (type === 'consolidated' || type === 'batch-separate') {
      const { docsToFetch, templates } = commonBatchSetup(
        draftData,
        documents,
        getDocumentState,
        updateDocumentState
      );

      if (docsToFetch.length > 0) {
        if (type === 'consolidated') {
          handleConsolidatedDraft(
            draftData,
            docsToFetch,
            detectRepeatedFields,
            updateDocumentState,
            setRepeatedFieldsState,
            setIsCheckingRepeatedFields
          );
        } else {
          handleBatchSeparateDraft(
            draftData,
            docsToFetch,
            templates,
            updateDocumentState,
            setCurrentFormIndex
          );
        }
      }
    }
  }, [resumeDraft, documents, documentsProcessingState.length, updateDocumentState, setRepeatedFieldsState, detectRepeatedFields, getDocumentState, setCurrentFormIndex, setIsCheckingRepeatedFields]);
};
