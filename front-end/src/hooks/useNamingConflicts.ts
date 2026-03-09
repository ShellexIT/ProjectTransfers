import { useState, useEffect } from "react";
import type { DocumentProcessingState } from "../types/document";

const normalizeFileName = (name: string) =>
  name.replace(/\.(docx?|csv|xlsx?)$/i, "").trim().toLowerCase();

export const useNamingConflicts = (
  documentsProcessingState: DocumentProcessingState[],
  existingFileNames: Set<string>
) => {
  const [namingConflicts, setNamingConflicts] = useState<Record<string, string>>({});

  useEffect(() => {
    const conflicts: Record<string, string> = {};
    const selected = documentsProcessingState.filter((d) => d.isSelected);

    // Check duplicates among selected
    const seen: Record<string, string[]> = {};
    selected.forEach((s) => {
      const n = normalizeFileName(s.formData.fileName || "");
      if (!n) return;
      seen[n] = seen[n] || [];
      seen[n].push(s.document.id);
    });

    Object.entries(seen).forEach(([name, ids]) => {
      if (ids.length > 1) {
        ids.forEach((id) => {
          conflicts[id] = `A selected document is already using the name "${name}"`;
        });
      }
    });

    // Check against backend
    selected.forEach((s) => {
      const n = normalizeFileName(s.formData.fileName || "");
      if (!n) return;
      if (existingFileNames.has(`${n}.docx`.toLowerCase()) || existingFileNames.has(`${n}.csv`.toLowerCase()) || existingFileNames.has(`${n}.xlsx`.toLowerCase()) || existingFileNames.has(`${n}.xls`.toLowerCase()) || existingFileNames.has(n)) {
        conflicts[s.document.id] = `A document named "${n}" already exists. Please choose a different name.`;
      }
    });

    setNamingConflicts(conflicts);
  }, [documentsProcessingState, existingFileNames]);

  return namingConflicts;
};