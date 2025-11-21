import React, { useState, useEffect } from "react";
import { useTemplates } from "../../hooks/useTemplates";
import { ChevronLeft } from "lucide-react";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "../ui/table";

import type {
  DocumentSelectionFormProps,
  SourceDocument,
  Project,
} from "../../types/document";
import {
  templateApiService,
  type PlaceholdersResponse,
} from "../../services/dataFetchingApi";
import DynamicPlaceholderForm from "./DynamicPlaceholderForm";
import { useAuthContext } from "../../context/authContext";

interface DocumentSelectionFormPropsWithProjects
  extends DocumentSelectionFormProps {
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
  // eslint-disable-next-line no-unused-vars
  getFolderIdForProject?: (projectId: string) => string | undefined;
}

const DocumentSelectionForm: React.FC<
  DocumentSelectionFormPropsWithProjects
> = ({
  onNext,
  onCancel,
  formData,
  setFormData,
  projects,
  currentFolderId,
  currentFolderName,
  getFolderIdForProject,
}) => {
  const { user } = useAuthContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const documentsPerPage = 5;
  const [selectedTemplate, setSelectedTemplate] =
    useState<SourceDocument | null>(null);
  const { templates: documents, folders, isLoading, error } = useTemplates();

  type FolderNode = {
    name: string;
    children: Record<string, FolderNode>;
    files: typeof documents;
  };

  const [rootFolders, setRootFolders] = useState<Record<string, FolderNode>>(
    {}
  );
  const [currentPath, setCurrentPath] = useState<string[]>([]);

  // New state for placeholder extraction
  const [isExtractingPlaceholders, setIsExtractingPlaceholders] =
    useState(false);
  const [placeholders, setPlaceholders] = useState<string[]>([]);
  const [showDynamicForm, setShowDynamicForm] = useState(false);

  // show folder context in project selection
  useEffect(() => {
    if (currentFolderName) {
      console.log(`Creating document in folder: ${currentFolderName}`);
    }
  }, [currentFolderName]);

  const filteredDocuments = documents.filter((document) => {
    const matchesSearch =
      document.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (document.description &&
        document.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesFolder =
      selectedFolder === "all" || document.folder === selectedFolder;

    return matchesSearch && matchesFolder;
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredDocuments.length / documentsPerPage);
  const startIndex = (currentPage - 1) * documentsPerPage;
  const currentDocuments = filteredDocuments.slice(
    startIndex,
    startIndex + documentsPerPage
  );

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFolder]);

  // Build a nested folder tree from template paths. If the first segment is `sharedFiles`, skip it
  useEffect(() => {
    const list = documents.filter((d) => {
      if (!searchTerm) return true;
      const s = searchTerm.toLowerCase();
      return (
        d.fileName.toLowerCase().includes(s) ||
        (d.description && d.description.toLowerCase().includes(s))
      );
    });

    const makeNode = (name: string): FolderNode => ({
      name,
      children: {},
      files: [],
    });

    const root: Record<string, FolderNode> = {};

    for (const t of list) {
      const rawPath = (t.filePath as string) || "";
      const parts = rawPath.split(/\\|\//).filter(Boolean);

      const normalizedParts =
        parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
          ? parts.slice(1)
          : parts;

      let folderParts = normalizedParts.slice();
      if (folderParts.length > 0) {
        const lastPart = folderParts[folderParts.length - 1] || "";
        const fileName = (t.fileName || "").toLowerCase();
        const lastLower = lastPart.toLowerCase();
        if (
          fileName &&
          (lastLower === fileName ||
            lastLower.endsWith(fileName) ||
            fileName.endsWith(lastLower))
        ) {
          folderParts = folderParts.slice(0, -1);
        }
      }

      if (folderParts.length === 0) {
        if (!root["root"]) root["root"] = makeNode("root");
        root["root"].files.push(t);
        continue;
      }

      let currentLevel = root as Record<string, FolderNode>;
      for (let i = 0; i < folderParts.length; i++) {
        const part = folderParts[i];
        if (!currentLevel[part]) currentLevel[part] = makeNode(part);

        if (i === folderParts.length - 1) {
          currentLevel[part].files.push(t);
        } else {
          const node = currentLevel[part];
          currentLevel = node.children;
        }
      }
    }

    const sortTree = (nodes: Record<string, FolderNode>) => {
      Object.values(nodes).forEach((node) => {
        node.files.sort((a: any, b: any) =>
          (a.fileName || "").localeCompare(b.fileName || "")
        );
        if (Object.keys(node.children).length > 0) sortTree(node.children);
      });
    };

    sortTree(root);
    setRootFolders(root);
  }, [documents, searchTerm]);

  const handleDocumentSelect = (sourceDocument: SourceDocument): void => {
    console.log("🔍 Selected source document details:", {
      id: sourceDocument.id,
      fileName: sourceDocument.fileName,
      filePath: sourceDocument.filePath,
      size: sourceDocument.size,
      folder: sourceDocument.folder,
      sizeFormatted: sourceDocument.sizeFormatted,
    });

    setSelectedTemplate(sourceDocument);

    const newFormData = {
      ...formData,
      fileName: sourceDocument.fileName.replace(".docx", "_generated.docx"),
      fileType: sourceDocument.fileType,
      documentType: sourceDocument.documentType,
    };
    setFormData(newFormData);
  };

  // Handle Generate Form button click
  const handleGenerateForm = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();

    if (!selectedTemplate) {
      alert("Please select a template first");
      return;
    }

    setIsExtractingPlaceholders(true);

    try {
      console.log("Extracting placeholders from:", selectedTemplate.fileName);

      const result: PlaceholdersResponse =
        await templateApiService.getPlaceholdersForTemplate(
          selectedTemplate.fileName,
          selectedTemplate.language
        );

      console.log("Placeholders extracted:", result);
      setPlaceholders(result.placeholders);
      setShowDynamicForm(true);
    } catch (err) {
      console.error("Failed to extract placeholders:", err);
      alert("Failed to extract placeholders from template. Please try again.");
    } finally {
      setIsExtractingPlaceholders(false);
    }
  };

  // Handle dynamic form submission
  const handleDynamicFormSubmit = (data: Record<string, string>) => {
    console.log("Dynamic form data submitted:", data);
    console.log("Template:", selectedTemplate);

    // Pass the placeholder data directly to the parent via onNext
    if (selectedTemplate) {
      // Also update local formData for consistency
      const updatedFormData = {
        ...formData,
        placeholderData: data,
      };
      setFormData(updatedFormData);

      // Pass the template AND the placeholder data to trigger document creation
      onNext(selectedTemplate, data);
    }
  };

  // Handle canceling the dynamic form
  const handleDynamicFormCancel = () => {
    setShowDynamicForm(false);
    setPlaceholders([]);
  };

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();

    if (
      formData.fileName &&
      formData.fileType &&
      formData.documentType &&
      selectedTemplate
    ) {
      // Ensure the output file name has .docx extension
      let outputFileName = formData.fileName;
      if (!outputFileName.toLowerCase().endsWith(".docx")) {
        outputFileName += ".docx";
      }

      // Update formData with the corrected file name
      const updatedFormData = {
        ...formData,
        fileName: outputFileName,
      };
      setFormData(updatedFormData);

      console.log("Submitting with template:", selectedTemplate.fileName);
      console.log("Output file name:", outputFileName);
      console.log("Creating in folder:", currentFolderName || "Root");
      onNext(selectedTemplate);
    } else {
      let errorMessage = "Please ";
      if (!selectedTemplate) errorMessage += "select a source document, ";
      if (!formData.fileName) errorMessage += "enter an output file name, ";
      if (!formData.fileType) errorMessage += "select a file type, ";
      if (!formData.documentType) errorMessage += "select a document type";

      alert(errorMessage.replace(/, $/, ""));
    }
  };

  const handleChange = (field: keyof typeof formData, value: string): void => {
    const newFormData = {
      ...formData,
      [field]: value,
    };

    // ✅ WHEN PROJECT CHANGES: Update parentId to match selected project
    if (field === "projectId" && getFolderIdForProject) {
      const folderId = getFolderIdForProject(value);
      newFormData.parentId = folderId;
    }

    setFormData(newFormData);
  };

  const handleFolderFilter = (folder: string) => {
    setSelectedFolder(folder);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handlePageClick = (page: number) => {
    setCurrentPage(page);
  };

  // Dynamic pagination display
  const getVisiblePages = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);

      if (currentPage <= 2) {
        end = 3;
      }

      if (currentPage >= totalPages - 1) {
        start = totalPages - 2;
      }

      if (start > 2) {
        pages.push("...");
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push("...");
      }

      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#9B9A30]"></div>
          <span className="ml-4 text-gray-600">Loading templates...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl p-6">
        <div className="text-center text-red-500 py-12">
          <p className="text-lg font-semibold">Error loading templates</p>
          <p className="mt-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-[#9B9A30] text-white rounded hover:opacity-90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-6xl mx-auto bg-white rounded-lg shadow-xl"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      {/* Header Section */}
      <div className="w-full h-[54px] border-b border-[#00000014] px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold">Select Template</h1>
          {/*Show current folder context */}
          {currentFolderName && (
            <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              Creating in: {currentFolderName}
            </span>
          )}
        </div>
        <div className="text-sm text-gray-500">
          Showing {startIndex + 1}-
          {Math.min(startIndex + documentsPerPage, filteredDocuments.length)} of{" "}
          {filteredDocuments.length} templates
        </div>
      </div>

      {/* Search and Filter Section */}
      <div className="w-full py-6 px-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          {/* Folder Filter */}
          <div className="w-full sm:w-48">
            <select
              value={selectedFolder}
              onChange={(e) => handleFolderFilter(e.target.value)}
              className="w-full h-10 rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Folders</option>
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder || "Root"}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search templates by name or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 rounded-lg border border-gray-300 bg-white px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {/* Show dynamic form OR template selection form */}
        {showDynamicForm && placeholders.length > 0 ? (
          <DynamicPlaceholderForm
            placeholders={placeholders}
            onSubmit={handleDynamicFormSubmit}
            onCancel={handleDynamicFormCancel}
            templateName={selectedTemplate?.fileName || ""}
            isSubmitting={isLoading}
            currentUserName={user?.username || ""}
          />
        ) : (
          <form onSubmit={handleSubmit}>
            {/* Templates Grid (navigable folder view) */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">
                Available Templates
              </h2>

              {Object.keys(rootFolders).length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  No templates found. Try a different search or filter.
                </div>
              ) : selectedTemplate ? (
                <div className="p-4 border rounded-lg bg-white">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-800">
                        {selectedTemplate.fileName}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {selectedTemplate.description}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mt-2">
                        <span className="bg-gray-100 px-2 py-1 rounded">
                          {selectedTemplate.folder}
                        </span>
                        <span>{selectedTemplate.sizeFormatted}</span>
                      </div>
                      <div className="text-xs text-gray-400 mt-2">
                        Updated:{" "}
                        {selectedTemplate.lastModified
                          ? new Date(
                              selectedTemplate.lastModified
                            ).toLocaleDateString()
                          : "Unknown date"}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(null)}
                        className="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-700 hover:bg-gray-50"
                      >
                        Change template
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="max-h-[48vh] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[40%]">Name</TableHead>
                        <TableHead className="w-[10%]">Type</TableHead>
                        <TableHead className="w-[10%]">Size</TableHead>
                        <TableHead className="w-[20%]">Last Modified</TableHead>
                        <TableHead className="w-[20%]">Language</TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {(() => {
                        const elems: JSX.Element[] = [];

                        const renderFolderRecursive = (
                          node: FolderNode,
                          level: number,
                          pathKey: string
                        ) => {
                          elems.push(
                            <TableRow
                              key={`folder-${pathKey}`}
                              className="bg-muted/10"
                            >
                              <TableCell colSpan={5} className="font-semibold">
                                <span
                                  style={{ paddingLeft: `${level * 16}px` }}
                                >
                                  {node.name}
                                </span>
                              </TableCell>
                            </TableRow>
                          );

                          node.files.forEach((row: any, i: number) =>
                            elems.push(
                              <TableRow
                                key={`${pathKey}-file-${i}`}
                                className={`bg-card cursor-pointer ${
                                  selectedTemplate?.id === row.id
                                    ? "border-[#9B9A30] bg-[#9B9A30]/5"
                                    : ""
                                }`}
                                onClick={() => handleDocumentSelect(row)}
                              >
                                <TableCell
                                  style={{
                                    paddingLeft: `${(level + 1) * 16}px`,
                                  }}
                                >
                                  {row.fileName}
                                </TableCell>
                                <TableCell>{row.fileType || "docx"}</TableCell>
                                <TableCell>{row.sizeFormatted}</TableCell>
                                <TableCell>
                                  {row.lastModified
                                    ? new Date(
                                        row.lastModified
                                      ).toLocaleDateString()
                                    : "Unknown"}
                                </TableCell>
                                <TableCell>{row.language}</TableCell>
                              </TableRow>
                            )
                          );

                          const childKeys = Object.keys(node.children).sort(
                            (a, b) => a.localeCompare(b)
                          );
                          childKeys.forEach((ck) =>
                            renderFolderRecursive(
                              node.children[ck],
                              level + 1,
                              `${pathKey}/${ck}`
                            )
                          );
                        };

                        const getNodeAtPath = (
                          path: string[]
                        ): FolderNode | null => {
                          if (!path || path.length === 0)
                            return {
                              name: "root",
                              children: rootFolders,
                              files: [],
                            } as FolderNode;
                          let children = rootFolders;
                          let node: FolderNode | undefined;
                          for (let i = 0; i < path.length; i++) {
                            node = children[path[i]];
                            if (!node) return null;
                            children = node.children;
                          }
                          return node || null;
                        };

                        const node = getNodeAtPath(currentPath);
                        if (!node) {
                          elems.push(
                            <TableRow key="no-node">
                              <TableCell colSpan={5}>
                                No templates found
                              </TableCell>
                            </TableRow>
                          );
                          return elems;
                        }

                        // Breadcrumb/header with arrow + clickable parent label
                        elems.push(
                          <TableRow
                            key={`breadcrumb-${currentPath.join("/")}`}
                            className="bg-muted/10"
                          >
                            <TableCell colSpan={5} className="font-medium">
                              {currentPath.length === 0 ? null : (
                                <span
                                  role="button"
                                  onClick={() =>
                                    setCurrentPath(currentPath.slice(0, -1))
                                  }
                                  className="inline-flex items-center cursor-pointer"
                                >
                                  <ChevronLeft className="w-4 h-4 mr-2" />
                                  <span>{currentPath.join(" / ")}</span>
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        );

                        // Child folders (clickable)
                        const childKeys = Object.keys(node.children).sort(
                          (a, b) => a.localeCompare(b)
                        );
                        childKeys.forEach((ck) => {
                          const child = node.children[ck];
                          elems.push(
                            <TableRow
                              key={`child-${ck}`}
                              className="cursor-pointer"
                              onClick={() =>
                                setCurrentPath([...currentPath, ck])
                              }
                            >
                              <TableCell colSpan={5} className="font-semibold">
                                <span style={{ paddingLeft: `16px` }}>
                                  {ck}
                                </span>
                                <span className="text-(--sidebar-section) ml-2">
                                  ({Object.keys(child.children).length} folders,{" "}
                                  {child.files.length} files)
                                </span>
                              </TableCell>
                            </TableRow>
                          );
                        });

                        // Files in this folder (already added in renderFolderRecursive for deeper nodes)
                        node.files.forEach((row: any, i: number) => {
                          elems.push(
                            <TableRow
                              key={`file-${i}`}
                              className={`bg-card cursor-pointer ${
                                selectedTemplate?.id === row.id
                                  ? "border-[#9B9A30] bg-[#9B9A30]/5"
                                  : ""
                              }`}
                              onClick={() => handleDocumentSelect(row)}
                            >
                              <TableCell style={{ paddingLeft: `16px` }}>
                                {row.fileName}
                              </TableCell>
                              <TableCell>{row.fileType || "docx"}</TableCell>
                              <TableCell>{row.sizeFormatted}</TableCell>
                              <TableCell>
                                {row.lastModified
                                  ? new Date(
                                      row.lastModified
                                    ).toLocaleDateString()
                                  : "Unknown"}
                              </TableCell>
                              <TableCell>{row.language}</TableCell>
                            </TableRow>
                          );
                        });

                        return elems;
                      })()}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            {/* Form Fields */}
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Project & Location *
                </label>
                <select
                  value={formData.projectId}
                  onChange={(e) => handleChange("projectId", e.target.value)}
                  className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  required
                >
                  <option value="">Select project and location</option>

                  {/* DEFAULT: "Root" */}
                  {!currentFolderId && (
                    <option value="default">Root (General)</option>
                  )}

                  {/* Project folders */}
                  {projects
                    .filter((project) => project.id !== "default")
                    .map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} (Folder)
                      </option>
                    ))}
                </select>

                <div className="text-xs text-gray-500 mt-1">
                  {currentFolderName ? (
                    <p>
                      Creating in: <strong>{currentFolderName}</strong> folder
                    </p>
                  ) : formData.projectId === "default" ? (
                    <p>Document will be created in Root level</p>
                  ) : (
                    <p>
                      Document will be created in the selected project folder
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Output File Name *
                </label>
                <input
                  type="text"
                  value={formData.fileName.replace(".docx", "")}
                  onChange={(e) => handleChange("fileName", e.target.value)}
                  className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  placeholder="Enter output file name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  File Type *
                </label>
                <select
                  value={formData.fileType}
                  onChange={(e) => handleChange("fileType", e.target.value)}
                  className="w-full max-w-[952px] h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  required
                >
                  <option value="">Select file type</option>
                  <option value="quote">Quote</option>
                  <option value="contract">Contract</option>
                  <option value="proposal">Proposal</option>
                  <option value="agreement">Agreement</option>
                  <option value="report">Report</option>
                  <option value="invoice">Invoice</option>
                  <option value="nda">NDA</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-end">
              <button
                type="button"
                onClick={onCancel}
                className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleGenerateForm}
                disabled={!selectedTemplate || isExtractingPlaceholders}
                className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isExtractingPlaceholders ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Extracting...
                  </>
                ) : (
                  "Generate Form"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default DocumentSelectionForm;
