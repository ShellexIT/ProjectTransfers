import { useMemo } from 'react';
import { SourceDocument, DocumentProcessingState } from '../types/document';

export type FolderNode = {
  name: string;
  children: Record<string, FolderNode>;
  files: SourceDocument[];
};

const makeNode = (name: string): FolderNode => ({ name, children: {}, files: [] });

const normalizePath = (doc: SourceDocument): string[] => {
  const rawPath = (doc.filePath) || "";
  const parts = rawPath.split(/[\\/]/).filter(Boolean);
  return parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
    ? parts.slice(1)
    : parts;
};

const getFolderParts = (normalizedParts: string[], fileName: string): string[] => {
  let folderParts = normalizedParts.slice();
  if (folderParts.length > 0) {
    const lastPart = folderParts.at(-1) || "";
    const fName = (fileName || "").toLowerCase();
    const lastLower = lastPart.toLowerCase();
    if (
      fName &&
      (lastLower === fName ||
        lastLower.endsWith(fName) ||
        fName.endsWith(lastLower))
    ) {
      folderParts = folderParts.slice(0, -1);
    }
  }
  return folderParts;
};


const insertDocument = (root: Record<string, FolderNode>, folderParts: string[], doc: SourceDocument) => {
  if (folderParts.length === 0) {
    if (!root["root"]) root["root"] = makeNode("root");
    root["root"].files.push(doc);
    return;
  }

  let currentLevel: Record<string, FolderNode> = root;
  for (let i = 0; i < folderParts.length; i++) {
    const part = folderParts[i];
    if (!currentLevel[part]) currentLevel[part] = makeNode(part);

    if (i === folderParts.length - 1) {
      currentLevel[part].files.push(doc);
    } else {
      currentLevel = currentLevel[part].children;
    }
  }
};

const sortTree = (nodes: Record<string, FolderNode>) => {
  Object.values(nodes).forEach((node) => {
    node.files.sort((a, b) => (a.fileName || "").localeCompare(b.fileName || ""));
    if (Object.keys(node.children).length > 0) sortTree(node.children);
  });
};

export const useFolderTree = (filteredDocumentStates: DocumentProcessingState[]) => {
  return useMemo(() => {
    const root: Record<string, FolderNode> = {};
    const list = filteredDocumentStates.map((d) => d.document);

    for (const doc of list) {
      const normalized = normalizePath(doc);
      const folderParts = getFolderParts(normalized, doc.fileName);
      insertDocument(root, folderParts, doc);
    }

    sortTree(root);
    return root;
  }, [filteredDocumentStates]);
};
