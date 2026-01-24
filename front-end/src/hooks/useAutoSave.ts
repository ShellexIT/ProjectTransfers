
import { useState, useEffect, useRef, useCallback } from "react";
import { useDebounce } from "./useDebounce";
import { draftApiService, Draft } from "../services/draftService";

interface UseAutoSaveProps<T> {
    draftId?: number | null;
    formData: T;
    // eslint-disable-next-line no-unused-vars
    onDraftCreated?: (id: number) => void;
    // eslint-disable-next-line no-unused-vars
    onDraftSaved?: (lastSaved: Date) => void;
    // eslint-disable-next-line no-unused-vars
    onError?: (error: string) => void;
    enabled?: boolean;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

export function useAutoSave<T>({
    draftId,
    formData,
    onDraftCreated: _onDraftCreated,
    onDraftSaved: _onDraftSaved,
    onError: _onError,
    enabled = true,
}: UseAutoSaveProps<T>) {
    console.log("[useAutoSave] Hook called. Enabled:", enabled);
    const [status, setStatus] = useState<SaveStatus>("idle");
    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    // Debounce the form data to avoid too many API calls
    const debouncedFormData = useDebounce(formData, 2000); // 2 seconds delay

    // Keep track of the latest data to handle immediate saves (e.g. on unload)
    const currentDataRef = useRef(formData);
    const currentDraftIdRef = useRef(draftId);

    useEffect(() => {
        currentDataRef.current = formData;
    }, [formData]);

    useEffect(() => {
        currentDraftIdRef.current = draftId;
    }, [draftId]);

    // Use refs for callbacks to ensure saveDraft doesn't change when they do
    const onDraftCreatedRef = useRef(_onDraftCreated);
    const onDraftSavedRef = useRef(_onDraftSaved);
    const onErrorRef = useRef(_onError);

    useEffect(() => {
        onDraftCreatedRef.current = _onDraftCreated;
        onDraftSavedRef.current = _onDraftSaved;
        onErrorRef.current = _onError;
    }, [_onDraftCreated, _onDraftSaved, _onError]);

    const saveDraft = useCallback(
        async (data: T, id: number | null | undefined, isUnload = false) => {
            if (!enabled) return;
            console.log("[useAutoSave] saveDraft called. ID:", id, "Data:", data);

            try {
                if (!isUnload) setStatus("saving");

                let result: Draft;
                if (id) {
                    console.log("[useAutoSave] Calling updateDraft");
                    result = await draftApiService.updateDraft(id, {
                        formData: data,
                    });
                } else {
                    console.log("[useAutoSave] Calling createDraft");
                    result = await draftApiService.createDraft({
                        formData: data,
                    });
                    if (onDraftCreatedRef.current) {
                        console.log("[useAutoSave] Draft created. Calling onDraftCreated with ID:", result.id);
                        onDraftCreatedRef.current(result.id);
                    }
                }
                console.log("[useAutoSave] Save success:", result);

                const savedDate = new Date(result.lastModified);
                if (!isUnload) {
                    setLastSaved(savedDate);
                    setStatus("saved");
                    if (onDraftSavedRef.current) onDraftSavedRef.current(savedDate);
                }
            } catch (error: any) {
                console.error("[useAutoSave] Auto-save error:", error);
                if (!isUnload) {
                    setStatus("error");
                    if (onErrorRef.current) onErrorRef.current(error.message);
                }
            }
        },
        [enabled] // Removed callback deps
    );

    // Effect to trigger save when debounced data changes
    // Track previous data to avoid saving same data when draftId changes
    const previousDebouncedDataRef = useRef<T | null>(null);

    // Effect to trigger save when debounced data changes
    useEffect(() => {
        console.log("[useAutoSave] Effect triggered. DebouncedData:", debouncedFormData, "DraftID:", draftId);

        if (!enabled) return;

        // Skip if data hasn't changed from what we last attempted to save
        // Exception: If we just got a draftId (creation success), we don't need to save again immediately
        // unless the data ALREADY changed during the creation request.
        // However, usually we can just let it skip if data is strictly equal.
        // But debouncedFormData is a new object every time if parent creates it new.
        // We rely on useDebounce to be stable? No, user says 'ConsolidatedPlaceholderForm' creates new object.
        // So we need deep comparison? Or relying on JSON.stringify?

        const isDataChanged = JSON.stringify(debouncedFormData) !== JSON.stringify(previousDebouncedDataRef.current);

        if (isDataChanged) {
            console.log("[useAutoSave] Data changed, triggering save.");
            previousDebouncedDataRef.current = debouncedFormData;
            saveDraft(debouncedFormData, draftId);
        } else {
            console.log("[useAutoSave] Data unchanged, skipping save.");
        }
    }, [debouncedFormData, enabled, saveDraft, draftId]);

    // Handle beforeunload to save immediately when closing tab
    useEffect(() => {
        const handleBeforeUnload = () => {
            if (currentDataRef.current) {
                console.log("[useAutoSave] beforeunload triggered");
                const data = currentDataRef.current;
                const id = currentDraftIdRef.current;
                saveDraft(data, id, true);
            }
        };

        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
        };
    }, [saveDraft]);

    return { status, lastSaved, saveDraft };
}
