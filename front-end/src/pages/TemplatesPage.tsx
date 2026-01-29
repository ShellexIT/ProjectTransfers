import { useEffect, useState, useCallback } from "react";
import { Plus, Search, X, ChevronLeft, Star } from "lucide-react";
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

  type FolderNode = {
    name: string;
    children: Record<string, FolderNode>;
    files: SourceDocument[];
  };

  const [rootFolders, setRootFolders] = useState<Record<string, FolderNode>>({});
  const [currentPath, setCurrentPath] = useState<string[]>([]);

  // Load favorite status when templates change
  useEffect(() => {
    async function loadFavoriteStatus() {
      if (templates.length === 0) return;

      setIsLoadingFavorites(true);
      try {
        const templateList = templates.map(t => ({
          name: t.fileName,
          path: t.filePath,
        }));

        const status = await templateFavoriteApi.getFavoriteStatus(templateList);
        setFavoriteStatus(status);

        // Update templates with favorite status
        setTemplates(prevTemplates =>
          prevTemplates.map(t => ({
            ...t,
            isFavorite: status[`${t.filePath}/${t.fileName}`] || false,
          }))
        );
      } catch (error) {
        console.error("Error loading favorite status:", error);
      } finally {
        setIsLoadingFavorites(false);
      }
    }

    loadFavoriteStatus();
  }, [templates.length]); // Only re-run when template count changes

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

      const key = `${template.filePath}/${template.fileName}`;
      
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
    } catch (error) {
      console.error("Error toggling favorite:", error);
      // Optionally show error toast/notification
    }
  };

  const filteredTemplatesList = useCallback(
    (term: string) => {
      let list = templates;

      // Filter by active tab (all vs favorites)
      if (activeTab === "favs") {
        list = list.filter((tmpl: SourceDocument) => tmpl.isFavorite === true);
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
    borderBottom: `3px solid ${
      activeTab === tabName ? "var(--tab-highlight)" : "var(--sidebar-section)"
    }`,
    color: activeTab === tabName ? "var(--tab-highlight)" : "var(--foreground)",
    cursor: "pointer",
  });

  useEffect(() => {
    async function fetchTemplates() {
      try {
        const templateDocs = await templateApiService.getAllTemplates();
        console.log("Fetched templates:", templateDocs);
        setTemplates(templateDocs);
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
            <div className="flex gap-6">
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
                    <TableHead style={{ width: "35%" }}>{t("TemplatesPage.table.name")}</TableHead>
                    <TableHead style={{ width: "10%" }}>{t("TemplatesPage.table.type")}</TableHead>
                    <TableHead style={{ width: "10%" }}>{t("TemplatesPage.table.size")}</TableHead>
                    <TableHead style={{ width: "20%" }}>{t("TemplatesPage.table.last_modified")}</TableHead>
                    <TableHead style={{ width: "20%" }}>{t("TemplatesPage.table.language")}</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {Object.keys(rootFolders).length === 0 && !isLoadingFavorites && (
                    <TableRow>
                      <TableCell colSpan={6} style={{ textAlign: "center", color: "var(--sidebar-section)" }}>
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
                        <TableRow key="no-node">
                          <TableCell colSpan={6}> 
                            {activeTab === "favs" 
                              ? t("TemplatesPage.table.no_favorites") || "No favorite templates"
                              : t("TemplatesPage.table.no_templates")}
                          </TableCell>
                        </TableRow>
                      );
                      return elems;
                    }

                    elems.push(
                      <TableRow key={`breadcrumb-${currentPath.join("/")}`} style={{ backgroundColor: "var(--muted)" }}>
                        <TableCell colSpan={6} style={{ fontWeight: 500 }}>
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
                          <TableCell colSpan={5}>
                            <span style={{ paddingLeft: `16px` }}>{ck}</span>
                            <span style={{ color: "var(--muted-foreground)", marginLeft: "0.5rem" }}>
                              ({Object.keys(child.children).length} {t("TemplatesPage.table.folders")}, {child.files.length} {t("TemplatesPage.table.files")})
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    });

                    node.files.forEach((row, i) => {
                      const isFav = row.isFavorite || false;
                      
                      elems.push(
                        <TableRow key={`file-${i}`} className="bg-card">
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