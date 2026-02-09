import React, { useEffect, useState, useCallback } from "react";
import { Plus, Search, X, ChevronLeft, Star, Download, Trash2 } from "lucide-react";
import { useLoaderData, useNavigate} from "react-router-dom";
import Sidebar from "../components/ui/Sidebar";
import { useAuthContext, type User } from "../context/authContext";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "../components/ui/table";
import { Button } from "../components/ui/button";
import { templateApiService} from "../services/dataFetchingApi";
import { templateFavoriteApi } from "../services/templateFavoriteApi";
import { formatLastOpenedDate } from "../utils/formatting";
import { SourceDocument } from "../types/document";
import Header from "../components/ui/Header";
import {useLanguageContext} from "../context/LanguageContext";

export default function TemplatePage() {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();
  const { t } = useLanguageContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);

  const [templates, setTemplates] = useState<SourceDocument[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "favs">("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [templateType, setTemplateType] = useState<string>("");
  const [favoriteStatus, setFavoriteStatus] = useState<Record<string, boolean>>({});
  const [isLoadingFavorites, setIsLoadingFavorites] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [selectedTemplates, setSelectedTemplates] = useState<Set<string>>(new Set());

  type FolderNode = {
    name: string;
    children: Record<string, FolderNode>;
    files: SourceDocument[];
  };

  const [rootFolders, setRootFolders] = useState<Record<string, FolderNode>>({});
  const [currentPath, setCurrentPath] = useState<string[]>([]);

  const [favoritesLoaded, setFavoritesLoaded] = useState(false);

// Load favorite status ONCE when templates are first loaded
useEffect(() => {
  async function loadFavoriteStatus() {
    if (templates.length === 0 || favoritesLoaded) return;

    setIsLoadingFavorites(true);
    try {
      const templateList = templates.map(t => ({
        name: t.fileName,
        path: t.filePath,
      }));

      const status = await templateFavoriteApi.getFavoriteStatus(templateList);
      setFavoriteStatus(status);
      setFavoritesLoaded(true);
    } catch (error) {
      console.error("Error loading favorite status:", error);
    } finally {
      setIsLoadingFavorites(false);
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  loadFavoriteStatus();
}, [templates.length, favoritesLoaded]);

  /**
   * Extract relative path from full file path
   * Example: "sharedFiles/Invoices/template.docx" -> "Invoices"
   * Example: "sharedFiles\\Quotes\\FR\\template.docx" -> "Quotes\\FR"
   */
  const extractRelativePath = (filePath: string, fileName: string): string | undefined => {
    if (!filePath) return undefined;
    
    // Normalize path separators
    const normalizedPath = filePath.replace(/\\/g, '/');
    
    // Remove "sharedFiles/" or "sharedfiles/" prefix if present
    let pathWithoutPrefix = normalizedPath;
    if (normalizedPath.toLowerCase().startsWith('sharedfiles/')) {
      pathWithoutPrefix = normalizedPath.substring('sharedfiles/'.length);
    }
    
    // Remove filename from the end
    const parts = pathWithoutPrefix.split('/');
    const lastPart = parts[parts.length - 1];
    
    // Check if last part is the filename
    if (lastPart.toLowerCase() === fileName.toLowerCase()) {
      parts.pop();
    }
    
    // Join remaining parts
    const relativePath = parts.join('/');
    return relativePath || undefined;
  };

  const handleDownloadTemplate = async (
    template: SourceDocument,
    e: React.MouseEvent
  ) => {
    e.stopPropagation(); // Prevent row click

    try {
      setIsDownloading(template.id);
      
      const filename = template.fileName;
      const relativePath = extractRelativePath(template.filePath, template.fileName);
      
      console.log('Downloading:', { filename, relativePath });
      
      await templateApiService.downloadTemplateFromBackend(filename, relativePath);
      
      // Show success message
      alert(t("TemplatesPage.table.download_success"));
      
    } catch (error) {
      console.error('Error downloading template:', error);
      alert(t("TemplatesPage.table.download_error"));
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDeleteTemplate = async (
    template: SourceDocument,
    e: React.MouseEvent
  ) => {
    e.stopPropagation(); // Prevent row click

    // Show confirmation dialog
    const confirmMessage = `${t("TemplatesPage.table.delete_confirm")}\n\nTemplate: ${template.fileName}`;
    const confirmed = window.confirm(confirmMessage);
    
    if (!confirmed) {
      return; // User cancelled
    }

    try {
      setIsDeleting(template.id);
      
      const filename = template.fileName;
      const relativePath = extractRelativePath(template.filePath, template.fileName);
      
      console.log('Deleting:', { filename, relativePath });
      
      await templateApiService.deleteTemplateFromBackend(filename, relativePath);
      
      // Remove from templates list
      setTemplates(prevTemplates => 
        prevTemplates.filter(t => t.id !== template.id)
      );
      
      // Remove from favorites if present
      setFavoriteStatus(prev => {
        const updated = { ...prev };
        delete updated[template.filePath];
        return updated;
      });
      
      // Show success message
      alert(t("TemplatesPage.table.delete_success"));
      
    } catch (error) {
      console.error('Error deleting template:', error);
      alert(t("TemplatesPage.table.delete_error"));
    } finally {
      setIsDeleting(null);
    }
  };

  const handleToggleFavorite = async (
    template: SourceDocument,
    e: React.MouseEvent
  ) => {
    e.stopPropagation(); // Prevent row click
    try {
      const result = await templateFavoriteApi.toggleFavorite(
        template.fileName,
        template.filePath
      );
      const key = template.filePath;
      
      // Update favorite status
      setFavoriteStatus(prev => ({
        ...prev,
        [key]: result.isFavorite,
      }));
      
      // Update template's isFavorite field
      setTemplates(prevTemplates =>
        prevTemplates.map(t =>
          t.id === template.id ? { ...t, isFavorite: result.isFavorite } : t
        )
      );
      
      // Check if we need to navigate back
      // This happens when:
      // 1. In favorites tab (activeTab === "favs")
      // 2. When viewing a specific folder (currentPath.length > 0)
      // 3. Right when a template unfavorited(result.isFavorite is false)
      if (activeTab === "favs" && currentPath.length > 0 && !result.isFavorite) {
        // Get the current node to check files in this folder
        const getNodeAtPath = (path: string[]): FolderNode | null => {
          if (!path || path.length === 0) return null;
          let children = rootFolders;
          let node: FolderNode | undefined;
          for (let i = 0; i < path.length; i++) {
            node = children[path[i]];
            if (!node) return null;
            children = node.children;
          }
          return node || null;
        };
        
        const currentNode = getNodeAtPath(currentPath);
        
        // Count remaining favorites in current folder after this change
        // to heck the files in the current node, excluding the one that was just unfavorited
        const remainingFavoritesInFolder = currentNode?.files.filter(
          t => t.id !== template.id // Exclude the one we just unfavorited
        ).length || 0;
        
        // If no favorites remain in this folder, navigate back to root favorites
        if (remainingFavoritesInFolder === 0) {
          setCurrentPath([]); // Navigate back to root
        }
      }
    } catch (error) {
      console.error("Error toggling favorite:", error);
      // Optionally show error toast/notification
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplates(prev => {
      const newSet = new Set(prev);
      if (newSet.has(templateId)) {
        newSet.delete(templateId);
      } else {
        newSet.add(templateId);
      }
      return newSet;
    });
  };

  const handleSelectAllInFolder = (files: SourceDocument[]) => {
    const fileIds = files.map(f => f.id);
    const allSelected = fileIds.every(id => selectedTemplates.has(id));

    setSelectedTemplates(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        // Deselect all files in this folder
        fileIds.forEach(id => newSet.delete(id));
      } else {
        // Select all files in this folder
        fileIds.forEach(id => newSet.add(id));
      }
      return newSet;
    });
  };

  const handleBulkDownload = async () => {
    if (selectedTemplates.size === 0) return;

    const selectedIds = Array.from(selectedTemplates);
    const templatesToDownload = templates.filter(t => selectedIds.includes(t.id));
    
    let successCount = 0;
    let failedCount = 0;
    const failedTemplates: string[] = [];

    for (const template of templatesToDownload) {
      try {
        setIsDownloading(template.id);
        
        const filename = template.fileName;
        const relativePath = extractRelativePath(template.filePath, template.fileName);
        
        await templateApiService.downloadTemplateFromBackend(filename, relativePath);
        successCount++;
        
      } catch (error) {
        console.error(`Error downloading template ${template.fileName}:`, error);
        failedCount++;
        failedTemplates.push(template.fileName);
      } finally {
        setIsDownloading(null);
      }
    }

    // Show summary message
    if (failedCount === 0) {
      alert(t("TemplatesPage.table.bulk_download_success", { count: String(successCount) }));
    } else {
      alert(
        t("TemplatesPage.table.bulk_download_partial", { 
          successCount: String(successCount), 
          failedCount: String(failedCount), 
          failedFiles: failedTemplates.join(', ') 
        })
      );
    }

    // Clear selection after operation
    setSelectedTemplates(new Set());
  };

  const handleBulkDelete = async () => {
    if (selectedTemplates.size === 0) return;

    const selectedIds = Array.from(selectedTemplates);
    const templatesToDelete = templates.filter(t => selectedIds.includes(t.id));
    
    // Show confirmation dialog with name limiting
    const templateNames = templatesToDelete.map(t => t.fileName);
    const displayNames = templateNames.slice(0, 10);
    const remainingCount = templateNames.length - 10;
    const namesList = displayNames.map(name => `• ${name}`).join('\n');
    const moreText = remainingCount > 0 
      ? `\n${t("TemplatesPage.table.bulk_delete_confirm_more", { count: String(remainingCount) })}`
      : '';

    const confirmMessage = 
      `${t("TemplatesPage.table.bulk_delete_confirm_message", { count: String(templatesToDelete.length) })}\n\n` +
      `${t("TemplatesPage.table.bulk_delete_confirm_warning")}\n\n` +
      `${t("TemplatesPage.table.bulk_delete_confirm_list")}\n${namesList}${moreText}`;
    
    const confirmed = window.confirm(confirmMessage);
    
    if (!confirmed) {
      return; // User cancelled
    }

    let successCount = 0;
    let failedCount = 0;
    const failedTemplates: string[] = [];

    for (const template of templatesToDelete) {
      try {
        setIsDeleting(template.id);
        
        const filename = template.fileName;
        const relativePath = extractRelativePath(template.filePath, template.fileName);
        
        await templateApiService.deleteTemplateFromBackend(filename, relativePath);
        
        // Remove from templates list
        setTemplates(prevTemplates => 
          prevTemplates.filter(t => t.id !== template.id)
        );
        
        // Remove from favorites if present
        setFavoriteStatus(prev => {
          const updated = { ...prev };
          delete updated[template.filePath];
          return updated;
        });
        
        successCount++;
        
      } catch (error) {
        console.error(`Error deleting template ${template.fileName}:`, error);
        failedCount++;
        failedTemplates.push(template.fileName);
      } finally {
        setIsDeleting(null);
      }
    }

    // Show summary message
    if (failedCount === 0) {
      alert(t("TemplatesPage.table.bulk_delete_success", { count: String(successCount) }));
    } else {
      alert(
        t("TemplatesPage.table.bulk_delete_partial", { 
          successCount: String(successCount), 
          failedCount: String(failedCount), 
          failedFiles: failedTemplates.join(', ') 
        })
      );
    }

    // Clear selection after operation
    setSelectedTemplates(new Set());
  };

  const filteredTemplatesList = useCallback(
    (term: string) => {
      let list = templates;

      // Filter by active tab (all vs favorites)
      if (activeTab === "favs") {
        list = list.filter((tmpl: SourceDocument) => favoriteStatus[tmpl.filePath] === true);
      }

      // Filter by search term
      if (term !== "") {
        list = list.filter((tmpl: SourceDocument) =>
          tmpl.fileName.toLowerCase().includes(term.toLowerCase())
        );
      }

      // Filter by template type
      if (templateType && templateType !== "") {
        list = list.filter((tmpl: SourceDocument) => {
          const ft = (tmpl.fileType || "").toLowerCase();
          return ft === templateType.toLowerCase();
        });
      }

      return list;
    },
    [templates, templateType, activeTab]
  );

  const tabsStyling = (tabName: "all" | "favs") => ({
    display: "flex",
    padding: "0.25rem 1rem",
    borderBottom: `2px solid ${
      activeTab === tabName ? "var(--tab-highlight)" : "var(--tab-inactive)"
    }`,
    color: activeTab === tabName ? "var(--tab-highlight)" : "var(--foreground)",
    cursor: "pointer",
  });

  useEffect(() => {
    async function fetchTemplates() {
      try {
        const templateDocs = await templateApiService.getAllTemplates();
        setTemplates(templateDocs);
        setFavoritesLoaded(false); // Reset so favorites reload
      } catch (error) {
        console.error("Error fetching documents:", error);
      }
    }
    fetchTemplates();
  }, []);

  useEffect(() => {
    const list = filteredTemplatesList(searchTerm);

    const makeNode = (name: string): FolderNode => ({
      name,
      children: {},
      files: [],
    });

    const root: Record<string, FolderNode> = {};

    for (const t of list) {
      const rawPath = t.filePath || "";
      const parts = rawPath.split(/\\|\//).filter(Boolean);

      const normalizedParts =
        parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
          ? parts.slice(1)
          : parts;

      let folderParts = normalizedParts.slice();
      if (folderParts.length > 0) {
        const lastPart = folderParts[folderParts.length - 1] || "";
        const fileName = (t.fileName|| "").toLowerCase();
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

      let currentLevel = root;
      for (let i = 0; i < folderParts.length; i++) {
        const part = folderParts[i];
        if (!currentLevel[part]) currentLevel[part] = makeNode(part);

        if (i === folderParts.length - 1) {
          currentLevel[part].files.push(t);
        } else {
          currentLevel = currentLevel[part].children;
        }
      }
    }

    const sortTree = (nodes: Record<string, FolderNode>) => {
      Object.values(nodes).forEach((node) => {
        node.files.sort((a, b) => a.fileName.localeCompare(b.fileName));
        if (Object.keys(node.children).length > 0) sortTree(node.children);
      });
    };

    sortTree(root);
    setRootFolders(root);
  }, [filteredTemplatesList, searchTerm]);

  // Clear selection when navigating folders
  useEffect(() => {
    setSelectedTemplates(new Set());
  }, [currentPath]);

  return (
    <div
      className="flex flex-row min-h-screen"
      style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}
    >
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      <div
        className="w-full min-h-screen font-sans"
        style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}
      >
        {/* Header */}
        <Header location="Templates" />

        {/* Main Content */}
        <main className="w-full h-screen px-6">
          {/* Tabs, search bar, and new template button */}
          <div className="flex justify-between items-center m-2 gap-3">
            <div className="flex">
              <button style={tabsStyling("all")} onClick={() => setActiveTab("all")}>
                {t("TemplatesPage.tabs.all")}
              </button>
              <button style={tabsStyling("favs")} onClick={() => setActiveTab("favs")}>
                {t("TemplatesPage.tabs.favorites")}
              </button>
            </div>

            <div className="flex w-full gap-2">
              <div
                style={{
                  border: "1px solid var(--muted)",
                  borderRadius: "var(--radius)",
                  padding: "0.25rem",
                  display: "flex",
                  alignItems: "center",
                  flex: 2,
                }}
              >
                <Search style={{ color: "var(--muted-foreground)" }} />
                <input
                  className="w-full bg-transparent outline-none px-2"
                  id="template-search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value.trimStart())}
                  placeholder={t("TemplatesPage.search_placeholder")}
                  style={{ color: "var(--foreground)" }}
                />
                {searchTerm.length > 0 && (
                  <X
                    style={{ cursor: "pointer", color: "var(--muted-foreground)" }}
                    onClick={() => setSearchTerm("")}
                  />
                )}
              </div>

              <select
                onChange={(e) => setTemplateType(e.target.value)}
                style={{
                  flex: 1,
                  border: "1px solid var(--muted)",
                  borderRadius: "var(--radius)",
                  backgroundColor: "var(--background)",
                  color: "var(--foreground)",
                  padding: "0.25rem",
                }}
              >
                <option value="">{t("TemplatesPage.filter.label")}</option>
                <option value="quotes">{t("TemplatesPage.filter.quotes")}</option>
                <option value="invoices">{t("TemplatesPage.filter.invoices")}</option>
              </select>
            </div>

            <Button  className="text-left hover:bg-muted flex items-center gap-3"
            style={{ fontFamily: 'Inter, sans-serif' }} onClick={() => navigate('/upload-template')}>
              <div>
                <Plus size={16} strokeWidth={2} />
              </div>
              <span>{t("TemplatesPage.add_template")}</span>
            </Button>
          </div>

          <p style={{ margin: "0.5rem", color: "var(--muted-foreground)", fontWeight: 600 }}>
            {filteredTemplatesList(searchTerm).length} {t("TemplatesPage.total_templates")}
          </p>

          {/* Bulk Actions Bar */}
          {selectedTemplates.size > 0 && (
            <div
              style={{
                margin: "0.5rem",
                padding: "0.75rem 1rem",
                backgroundColor: "var(--muted)",
                borderRadius: "var(--radius)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <span style={{ fontWeight: 500, color: "var(--foreground)" }}>
                {t("TemplatesPage.table.selected_count", { count: String(selectedTemplates.size) })}
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Button
                  onClick={handleBulkDownload}
                  disabled={isDownloading !== null || isDeleting !== null}
                  style={{
                    backgroundColor: "#9B9A30",
                    color: "white",
                    padding: "0.5rem 1rem",
                    borderRadius: "var(--radius)",
                    border: "none",
                    cursor: isDownloading !== null || isDeleting !== null ? "not-allowed" : "pointer",
                    opacity: isDownloading !== null || isDeleting !== null ? 0.6 : 1,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    fontFamily: "Inter, sans-serif",
                  }}
                  className="hover:opacity-90 transition-opacity"
                >
                  <Download size={16} />
                  <span>{t("TemplatesPage.table.bulk_download", { count: String(selectedTemplates.size) })}</span>
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  disabled={isDownloading !== null || isDeleting !== null}
                  style={{
                    backgroundColor: "var(--destructive)",
                    color: "white",
                    padding: "0.5rem 1rem",
                    borderRadius: "var(--radius)",
                    border: "none",
                    cursor: isDownloading !== null || isDeleting !== null ? "not-allowed" : "pointer",
                    opacity: isDownloading !== null || isDeleting !== null ? 0.6 : 1,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    fontFamily: "Inter, sans-serif",
                  }}
                  className="hover:opacity-90 transition-opacity"
                >
                  <Trash2 size={16} />
                  <span>{t("TemplatesPage.table.bulk_delete", { count: String(selectedTemplates.size) })}</span>
                </Button>
              </div>
            </div>
          )}

          <div
            style={{
              margin: "0.5rem",
              overflow: "hidden",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <div style={{ maxHeight: "75vh", overflowY: "auto" }}>
              <Table style={{ backgroundColor: "var(--card)", color: "var(--card-foreground)" }}>
                <TableHeader>
                  <TableRow>
                    <TableHead style={{ width: "5%" }}></TableHead>
                    <TableHead style={{ width: "5%" }}></TableHead>
                    <TableHead style={{ width: "25%" }}>{t("TemplatesPage.table.name")}</TableHead>
                    <TableHead style={{ width: "10%" }}>{t("TemplatesPage.table.type")}</TableHead>
                    <TableHead style={{ width: "10%" }}>{t("TemplatesPage.table.size")}</TableHead>
                    <TableHead style={{ width: "15%" }}>{t("TemplatesPage.table.last_modified")}</TableHead>
                    <TableHead style={{ width: "15%" }}>{t("TemplatesPage.table.language")}</TableHead>
                    <TableHead style={{ width: "15%", textAlign: "center" }}>{t("TemplatesPage.table.actions")}</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {Object.keys(rootFolders).length === 0 && !isLoadingFavorites && (
                    <TableRow className="pointer-events-none">
                      <TableCell colSpan={7} style={{ textAlign: "center", color: "var(--sidebar-section)" }}>
                        {activeTab === "favs" 
                          ? t("TemplatesPage.table.no_favorites") || "No favorite templates"
                          : t("TemplatesPage.table.no_templates")}
                      </TableCell>
                    </TableRow>
                  )}

                  {(() => {
                    const elems: any[] = [];

                    const getNodeAtPath = (path: string[]): FolderNode | null => {
                      if (!path || path.length === 0)
                        return { name: "root", children: rootFolders, files: [] } as FolderNode;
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
                          <TableRow key="no-node" className="pointer-events-none">
                            <TableCell colSpan={7}> 
                              {activeTab === "favs" 
                                ? t("TemplatesPage.table.no_favorites") || "No favorite templates"
                                : t("TemplatesPage.table.no_templates")}
                            </TableCell>
                          </TableRow>
                        );
                        return elems;
                      }

                      // Calculate select all state
                      const filesInCurrentFolder = node.files;
                      const allFilesSelected = filesInCurrentFolder.length > 0 && 
                        filesInCurrentFolder.every(f => selectedTemplates.has(f.id));
                      const someFilesSelected = filesInCurrentFolder.some(f => selectedTemplates.has(f.id));
                      const isIndeterminate = someFilesSelected && !allFilesSelected;

                      elems.push(
                        <TableRow key={`breadcrumb-${currentPath.join("/")}`} style={{ backgroundColor: "var(--muted)" }}>
                          <TableCell style={{ textAlign: "center" }}>
                            {filesInCurrentFolder.length > 0 && (
                              <div
                                className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                  allFilesSelected
                                    ? "bg-[var(--tab-highlight)] border-[var(--tab-highlight)]"
                                    : isIndeterminate
                                    ? "bg-[var(--tab-highlight)]/50 border-[var(--tab-highlight)]"
                                    : "border-[var(--muted-foreground)]"
                                }`}
                                style={{
                                  backgroundColor: allFilesSelected 
                                    ? "var(--tab-highlight)" 
                                    : isIndeterminate 
                                    ? "rgba(155, 154, 48, 0.5)"
                                    : "transparent"
                                }}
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
                              </div>
                            )}
                          </TableCell>
                          <TableCell colSpan={7} style={{ fontWeight: 500 }}>
                            {currentPath.length === 0 ? null : (
                              <span
                                role="button"
                                onClick={() => setCurrentPath(currentPath.slice(0, -1))}
                                style={{ cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                              >
                                <ChevronLeft size={16} style={{ marginRight: "0.5rem" }} />
                                {currentPath.join(" / ")}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );

                    const childKeys = Object.keys(node.children).sort((a, b) => a.localeCompare(b));
                    childKeys.forEach((ck) => {
                      const child = node.children[ck];
                      elems.push(
                        <TableRow
                          key={`child-${ck}`}
                          style={{ cursor: "pointer", fontWeight: 600, color: "var(--foreground)" }}
                          onClick={() => setCurrentPath([...currentPath, ck])}
                        >
                          <TableCell></TableCell>
                          <TableCell colSpan={7}>
                            <span style={{ paddingLeft: `16px` }}>{ck}</span>
                            <span style={{ color: "var(--muted-foreground)", marginLeft: "0.5rem" }}>
                              ({Object.keys(child.children).length} {t("TemplatesPage.table.folders")}, {child.files.length} {t("TemplatesPage.table.files")})
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    });

                    node.files.forEach((row, i) => {
                      const isFav = favoriteStatus[row.filePath] || false;
                      const isSelected = selectedTemplates.has(row.id);
                      
                      elems.push(
                        <TableRow 
                          key={`file-${i}`} 
                          className="bg-card"
                          style={{
                            borderLeft: isSelected ? "2px solid var(--tab-highlight)" : "none",
                            backgroundColor: isSelected ? "rgba(155, 154, 48, 0.05)" : "transparent"
                          }}
                        >
                          <TableCell style={{ textAlign: "center" }}>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                isSelected
                                  ? "bg-[var(--tab-highlight)] border-[var(--tab-highlight)]"
                                  : "border-[var(--muted-foreground)]"
                              }`}
                              style={{
                                backgroundColor: isSelected ? "var(--tab-highlight)" : "transparent"
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTemplateSelect(row.id);
                              }}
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
                          <TableCell style={{ textAlign: "center" }}>
                            <button
                              onClick={(e) => handleToggleFavorite(row, e)}
                              style={{
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                padding: "0.25rem",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                              title={isFav ? "Remove from favorites" : "Add to favorites"}
                            >
                              <Star
                                size={18}
                                fill={isFav ? "var(--tab-highlight)" : "none"}
                                stroke={isFav ? "var(--tab-highlight)" : "var(--muted-foreground)"}
                                style={{ transition: "all 0.2s" }}
                              />
                            </button>
                          </TableCell>
                          <TableCell style={{ paddingLeft: `16px` }}>
                            {row.fileName}
                          </TableCell>
                          <TableCell>{row.fileType}</TableCell>
                          <TableCell>{row.sizeFormatted}</TableCell>
                          <TableCell>
                            {formatLastOpenedDate(row.lastModified)}
                          </TableCell>
                          <TableCell>{row.language}</TableCell>
                          <TableCell>
                            <div style={{ 
                              display: "flex", 
                              gap: "0.5rem", 
                              justifyContent: "center",
                              alignItems: "center" 
                            }}>
                              {/* Download Button */}
                              <button
                                onClick={(e) => handleDownloadTemplate(row, e)}
                                disabled={isDownloading === row.id || isDeleting === row.id}
                                title={t("TemplatesPage.table.download")}
                                style={{
                                  background: "none",
                                  border: "none",
                                  cursor: isDownloading === row.id || isDeleting === row.id ? "not-allowed" : "pointer",
                                  padding: "0.25rem",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: isDownloading === row.id ? "var(--muted-foreground)" : "var(--foreground)",
                                  transition: "all 0.2s",
                                  opacity: isDownloading === row.id || isDeleting === row.id ? 0.5 : 1,
                                }}
                                onMouseEnter={(e) => {
                                  if (isDownloading !== row.id && isDeleting !== row.id) {
                                    e.currentTarget.style.color = "var(--tab-highlight)";
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.color = "var(--foreground)";
                                }}
                              >
                                <Download size={16} />
                              </button>

                              {/* Delete Button */}
                              <button
                                onClick={(e) => handleDeleteTemplate(row, e)}
                                disabled={isDownloading === row.id || isDeleting === row.id}
                                title={t("TemplatesPage.table.delete")}
                                style={{
                                  background: "none",
                                  border: "none",
                                  cursor: isDownloading === row.id || isDeleting === row.id ? "not-allowed" : "pointer",
                                  padding: "0.25rem",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: isDeleting === row.id ? "var(--muted-foreground)" : "var(--destructive)",
                                  transition: "all 0.2s",
                                  opacity: isDownloading === row.id || isDeleting === row.id ? 0.5 : 1,
                                }}
                                onMouseEnter={(e) => {
                                  if (isDownloading !== row.id && isDeleting !== row.id) {
                                    e.currentTarget.style.color = "var(--destructive)";
                                    e.currentTarget.style.transform = "scale(1.1)";
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.color = "var(--destructive)";
                                  e.currentTarget.style.transform = "scale(1)";
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    });

                    return elems;
                  })()}
                </TableBody>
              </Table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}