import { useState, useEffect } from "react";
import logger from '../utils/logger';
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
        logger.error("Failed to fetch existing documents", { error: err });
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return existingFileNames;
};