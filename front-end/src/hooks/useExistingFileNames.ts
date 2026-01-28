import { useState, useEffect } from "react";
import { documentApiService } from "../services/documentApi";

export const useExistingFileNames = () => {
  const [existingFileNames, setExistingFileNames] = useState<Set<string>>(new Set());

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await documentApiService.getUserDocuments();
        if (!mounted) return;
        const names = new Set<string>();
        stored.forEach((d: any) => {
          if (d.documentName) names.add(String(d.documentName).toLowerCase());
        });
        setExistingFileNames(names);
      } catch (err) {
        console.error("Failed to fetch existing documents", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return existingFileNames;
};