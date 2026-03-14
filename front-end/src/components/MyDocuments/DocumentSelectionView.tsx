import React from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from '../ui/table';
import { useLanguageContext } from '../../context/LanguageContext';
import { DocumentProcessingState, Project, SourceDocument, DocumentFormData } from '../../types/document';
import { FolderNode } from '../../hooks/useFolderTree';

interface DocumentSelectionViewProps {
  selectedFolder: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedFolder: (folder: string) => void;
  // eslint-disable-next-line no-unused-vars
  setCurrentPath: (path: string[]) => void;
  folders: string[];
  searchTerm: string;
  // eslint-disable-next-line no-unused-vars
  setSearchTerm: (term: string) => void;
  selectedCount: number;
  bulkDestinationFolder: string;
  // eslint-disable-next-line no-unused-vars
  setBulkDestinationFolder: (folder: string) => void;
  projects: Project[];
  handleBulkDestinationApply: () => void;
  rootFolders: Record<string, FolderNode>;
  currentPath: string[];
  // eslint-disable-next-line no-unused-vars
  getDocumentState: (id: string) => DocumentProcessingState | undefined;
  // eslint-disable-next-line no-unused-vars
  handleSelectAllInFolder: (files: SourceDocument[]) => void;
  // eslint-disable-next-line no-unused-vars
  handleDocumentSelect: (doc: SourceDocument) => void;
  // eslint-disable-next-line no-unused-vars
  handleDocumentSettingChange: (id: string, field: keyof DocumentFormData, value: string) => void;
  namingConflicts: Record<string, string>;
  onCancel: () => void;
  handleGenerateForms: () => void;
  isCheckingRepeatedFields: boolean;
}

const DocumentSelectionView: React.FC<DocumentSelectionViewProps> = ({
  selectedFolder,
  setSelectedFolder,
  setCurrentPath,
  folders,
  searchTerm,
  setSearchTerm,
  selectedCount,
  bulkDestinationFolder,
  setBulkDestinationFolder,
  projects,
  handleBulkDestinationApply,
  rootFolders,
  currentPath,
  getDocumentState,
  handleSelectAllInFolder,
  handleDocumentSelect,
  handleDocumentSettingChange,
  namingConflicts,
  onCancel,
  handleGenerateForms,
  isCheckingRepeatedFields,
}) => {
  const { t } = useLanguageContext();

  return (
    <>
      {/* Search & Filter */}
      <div className="w-full py-6 px-6 border-b border-border">
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div className="w-full sm:w-48">
            <select
              value={selectedFolder}
              onChange={(e) => {
                setSelectedFolder(e.target.value);
                setCurrentPath([]); // Reset path on folder change
              }}
              className="w-full h-10 rounded-lg border border-border bg-card px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">{t("DocumentsPage.selection_form.table.all_folders")}</option>
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder || t("DocumentsPage.selection_form.table.root")}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1">
            <input
              type="text"
              placeholder={t("DocumentsPage.selection_form.table.search_placeholder")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 rounded-lg border border-border bg-card px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      </div>

      {/* Document Table */}
      <div className="p-6">
        <form onSubmit={(e) => e.preventDefault()}>
          <div className="mb-8 ">
            <h2 className="text-lg font-semibold text-foreground mb-4 ">
              {t("DocumentsPage.selection_form.table.available_templates")} {selectedCount > 0 && `${t("DocumentsPage.selection_form.header.selected_count", { count: String(selectedCount) })}`}
            </h2>

            {/* Bulk Destination Folder Control */}
            {selectedCount > 0 && (
              <div className="mb-4 p-4 rounded-lg bg-foreground/10">
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <label className="text-sm font-medium text-foreground whitespace-nowrap">
                    {t("DocumentsPage.selection_form.table.set_destination", { count: String(selectedCount) })}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3 flex-1 w-full sm:w-auto">
                    <select
                      value={bulkDestinationFolder}
                      onChange={(e) => setBulkDestinationFolder(e.target.value)}
                      className="flex-1 h-9 px-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card/10 text-foreground text-sm"
                    >
                      <option value="">{t("DocumentsPage.selection_form.table.select_destination_placeholder")}</option>
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}{" "}
                          {project.id === "default" ? t("DocumentsPage.selection_form.settings.general_suffix") : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleBulkDestinationApply}
                      disabled={!bulkDestinationFolder}
                      className="h-9 px-4 bg-[#9B9A30] text-white rounded-md font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {t("DocumentsPage.selection_form.table.apply_to_selected")}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {Object.keys(rootFolders).length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {t("DocumentsPage.selection_form.table.no_templates")}
              </div>
            ) : (
              <div className="max-h-[48vh]  border border-border rounded-lg overflow-y-auto">
                <Table >
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[5%]"></TableHead>
                      <TableHead className="w-[35%]">{t("DocumentsPage.selection_form.table.name")}</TableHead>
                      <TableHead className="w-[10%]">{t("DocumentsPage.selection_form.table.type")}</TableHead>
                      <TableHead className="w-[10%]">{t("DocumentsPage.selection_form.table.size")}</TableHead>
                      <TableHead className="w-[20%]">{t("DocumentsPage.selection_form.table.last_modified")}</TableHead>
                      <TableHead className="w-[20%]">{t("DocumentsPage.selection_form.table.language")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const elems: React.ReactNode[] = [];

                      const getNodeAtPath = (path: string[]) => {
                        if (!path || path.length === 0)
                          return { name: "root", children: rootFolders, files: [] };
                        let children = rootFolders;
                        let node: any;
                        for (const element of path) {
                          node = children[element];
                          if (!node) return null;
                          children = node.children;
                        }
                        return node || null;
                      };

                      const node = getNodeAtPath(currentPath);
                      if (!node) {
                        elems.push(
                          <TableRow key="no-node">
                            <TableCell colSpan={6}>{t("DocumentsPage.selection_form.table.no_templates_error")}</TableCell>
                          </TableRow>
                        );
                        return elems;
                      }

                      // Calculate select all state
                      const filesInCurrentFolder = node.files;
                      const allFilesSelected = filesInCurrentFolder.length > 0 &&
                        filesInCurrentFolder.every((f: SourceDocument) => getDocumentState(f.id)?.isSelected);
                      const someFilesSelected = filesInCurrentFolder.some((f: SourceDocument) => getDocumentState(f.id)?.isSelected);
                      const isIndeterminate = someFilesSelected && !allFilesSelected;

                      const getCheckboxStateClasses = () => {
                        if (allFilesSelected) return "bg-[#9B9A30] border-[#9B9A30]";
                        if (isIndeterminate) return "bg-[#9B9A30]/50 border-[#9B9A30]";
                        return "bg-card border-border";
                      };

                      // Breadcrumb row with select all checkbox
                      elems.push(
                        <TableRow key={`breadcrumb-${currentPath.join("/")}`} className="bg-muted/10">
                          <TableCell className="pl-4">
                            {filesInCurrentFolder.length > 0 && (
                              <button
                                type="button"
                                aria-label={allFilesSelected ? "Deselect all" : "Select all"}
                                className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer p-0 focus:outline-none focus:ring-2 focus:ring-ring ${getCheckboxStateClasses()}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectAllInFolder(filesInCurrentFolder);
                                }}
                              >
                                {allFilesSelected && (
                                  <svg
                                    className="w-3 h-3 text-white"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={3}
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                )}
                                {isIndeterminate && (
                                  <div className="w-2 h-0.5 bg-white rounded" />
                                )}
                              </button>
                            )}
                          </TableCell>
                          <TableCell colSpan={5} className="font-medium">
                            {currentPath.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setCurrentPath(currentPath.slice(0, -1))}
                                className="inline-flex items-center cursor-pointer bg-transparent border-none p-0 text-inherit hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded-sm"
                              >
                                <ChevronLeft className="w-4 h-4 mr-2" />
                                <span>{currentPath.join(" / ")}</span>
                              </button>
                            )}
                          </TableCell>
                        </TableRow>
                      );

                      // Child folders
                      Object.keys(node.children)
                        .sort((a, b) => a.localeCompare(b))
                        .forEach((ck) => {
                          const child = node.children[ck];
                          elems.push(
                            <TableRow
                              key={`child-${ck}`}
                              className="cursor-pointer"
                              onClick={() => setCurrentPath([...currentPath, ck])}
                            >
                              <TableCell></TableCell>
                              <TableCell colSpan={5} className="font-semibold">
                                <span style={{ paddingLeft: `16px` }}>{ck}</span>
                                <span className="text-muted-foreground ml-2">
                                  ({t("DocumentsPage.selection_form.table.folders_count", { count: String(Object.keys(child.children).length) })}, {t("DocumentsPage.selection_form.table.files_count", { count: String(child.files.length) })})
                                </span>
                              </TableCell>
                            </TableRow>
                          );
                        });

                      // Files
                      node.files.forEach((row: any, i: number) => {
                        const docState = getDocumentState(row.id);
                        const isSelected = !!docState?.isSelected;

                        elems.push(
                          <React.Fragment key={`file-${row.id || i}`}>
                            <TableRow
                              className={`bg-card cursor-pointer ${isSelected ? "border-[#9B9A30] bg-[#9B9A30]/" : ""
                                }`}
                              onClick={() => handleDocumentSelect(row)}
                            >
                              <TableCell className="pl-4">
                                <div
                                  className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected
                                    ? "bg-[#9B9A30] border-[#9B9A30]"
                                    : "bg-card border-border"
                                    }`}
                                >
                                  {isSelected && (
                                    <svg
                                      className="w-3 h-3 text-white"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={3}
                                        d="M5 13l4 4L19 7"
                                      />
                                    </svg>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell style={{ paddingLeft: `16px` }}>
                                <span>{row.fileName}</span>
                              </TableCell>
                              <TableCell>{row.fileType || "docx"}</TableCell>
                              <TableCell>{row.sizeFormatted}</TableCell>
                              <TableCell>
                                {row.lastModified
                                  ? new Date(row.lastModified).toLocaleDateString()
                                  : "Unknown"}
                              </TableCell>
                              <TableCell>{row.language}</TableCell>
                            </TableRow>

                            {isSelected && docState && (
                              <TableRow className="bg-accent/10 border-b border-accent/20 dark:bg-accent/20">
                                <TableCell colSpan={6} className="p-4">
                                  <div className="bg-card dark:bg-background/50 rounded-lg border border-border p-4">
                                    <h4 className="font-medium text-foreground mb-3">
                                      {t("DocumentsPage.selection_form.settings.title", { fileName: row.fileName })}
                                    </h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div>
                                        <label className="block text-sm font-medium text-foreground mb-1">
                                          {t("DocumentsPage.selection_form.settings.output_file_name")}
                                        </label>
                                        <input
                                          type="text"
                                          value={docState.formData.fileName.replace(/\.(docx?|csv|xlsx?)$/i, "")}
                                          onChange={(e) => {
                                            const ext = row.fileName.match(/\.[^.]+$/)?.[0].toLowerCase() ?? '.docx';
                                            handleDocumentSettingChange(
                                              row.id,
                                              "fileName",
                                              e.target.value + ext
                                            );
                                          }}
                                          className={`w-full h-9 px-3 border rounded-md focus:outline-none focus:ring-2  dark:bg-background/40 focus:ring-ring bg-card text-foreground text-sm ${namingConflicts[row.id]
                                            ? "border-destructive focus:ring-destructive"
                                            : "border-border"
                                            }`}
                                          placeholder={t("DocumentsPage.selection_form.settings.file_name_placeholder")}
                                          required
                                        />
                                        {namingConflicts[row.id] && (
                                          <p className="text-sm text-destructive mt-2">
                                            {namingConflicts[row.id]}
                                          </p>
                                        )}
                                      </div>

                                      <div>
                                        <label className="block text-sm font-medium text-foreground mb-1">
                                          {t("DocumentsPage.selection_form.settings.destination_folder")}
                                        </label>
                                        <select
                                          value={docState.formData.projectId}
                                          onChange={(e) =>
                                            handleDocumentSettingChange(
                                              row.id,
                                              "projectId",
                                              e.target.value
                                            )
                                          }
                                          className="w-full h-9 px-3 border border-border dark:bg-background/40 rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-card text-foreground text-sm"
                                          required
                                        >
                                          <option value="">{t("DocumentsPage.selection_form.settings.destination_placeholder")}</option>
                                          {projects.map((project) => (
                                            <option key={project.id} value={project.id}>
                                              {project.name}{" "}
                                              {project.id === "default" ? t("DocumentsPage.selection_form.settings.general_suffix") : ""}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        );
                      });
                      return elems;
                    })()}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-48 h-10 border border-border rounded-lg bg-card text-foreground font-medium hover:bg-muted transition-colors"
            >
              {t("DocumentsPage.selection_form.actions.cancel")}
            </button>

            {selectedCount > 0 && (
              <button
                type="button"
                onClick={handleGenerateForms}
                disabled={isCheckingRepeatedFields || Object.keys(namingConflicts).length > 0}
                className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCheckingRepeatedFields ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    {t("DocumentsPage.selection_form.actions.checking")}
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    {t("DocumentsPage.selection_form.actions.generate_forms", { count: String(selectedCount) })}
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
};

export default DocumentSelectionView;
