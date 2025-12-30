import { useEffect, useState, useCallback } from "react";
import { Settings, LogOut, Plus, Search, X, ChevronLeft } from "lucide-react";
import { useLoaderData , useNavigate} from "react-router-dom";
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
import { logoutUser } from '../api/authApi';
import { templateApiService} from "../services/dataFetchingApi";
import { formatLastOpenedDate } from "../utils/formatting";
import { SourceDocument } from "../types/document";

export default function TemplatePage() {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);


  const handleLogout = async () => {
    console.log("Logging out user...");
    try {
      await logoutUser();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const [templates, setTemplates] = useState<SourceDocument[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "favs">("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [templateType, setTemplateType] = useState<string>("");

  type FolderNode = {
    name: string;
    children: Record<string, FolderNode>;
    files: SourceDocument[];
  };

  const [rootFolders, setRootFolders] = useState<Record<string, FolderNode>>({});
  const [currentPath, setCurrentPath] = useState<string[]>([]);

  const filteredTemplatesList = useCallback(
    (term: string) => {
      let list = templates;
      if (term !== "") {
        list = list.filter((tmpl: SourceDocument) =>
          tmpl.fileName.toLowerCase().includes(term.toLowerCase())
        );
      }
      if (templateType && templateType !== "") {
        list = list.filter((tmpl: SourceDocument) => {
          const ft = (tmpl.fileType || "").toLowerCase();
          return ft === templateType.toLowerCase();
        });
      }
      return list;
    },
    [templates, templateType]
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
        //const temp = await templateApiService.getTemplates();
        const templateDocs = await templateApiService.getAllTemplates();
        console.log("Fetched templates:", templateDocs);
        // Here you would typically set the fetched documents to state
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
  }, [filteredTemplatesList, activeTab, searchTerm]);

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
        <header
          style={{
            borderBottom: "1px solid var(--border)",
            backgroundColor: "var(--background)",
          }}
        >
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <p style={{ color: "var(--foreground)", fontWeight: 600, fontSize: "1.25rem" }}>
                Templates
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                style={{ color: "var(--foreground)" }}
                className="p-2 hover:bg-muted/10 rounded-lg transition-colors"
              >
                <Settings size={20} />
              </button>
              <button
                style={{ color: "var(--foreground)" }}
                className="p-2 hover:bg-destructive/10 rounded-lg transition-colors"
                title="Logout"
                onClick={handleLogout}
              >
                <LogOut size={20} />
              </button>
              <div
                style={{
                  backgroundColor: "var(--primary)",
                  color: "var(--primary-foreground)",
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium"
              >
                SA
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="w-full h-screen px-6">
          {/* Tabs, search bar, and new template button */}
          <div className="flex justify-between items-center m-2 gap-3">
            <div className="flex">
              <button style={tabsStyling("all")} onClick={() => setActiveTab("all")}>
                All
              </button>
              <button style={tabsStyling("favs")} onClick={() => setActiveTab("favs")}>
                Saved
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
                  placeholder="Search Templates ..."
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
                <option value="">Template Type</option>
                <option value="quotes">Quotes</option>
                <option value="invoices">Invoice</option>
              </select>
            </div>

            <Button  className="text-left hover:bg-muted flex items-center gap-3"
            style={{ fontFamily: 'Inter, sans-serif' }} onClick={() => navigate('/upload-template')}>
              <div>
                <Plus size={16} strokeWidth={2} />
              </div>
              <span>Add New Template</span>
            </Button>
          </div>

          <p style={{ margin: "0.5rem", color: "var(--sidebar-section)", fontWeight: 600 }}>
            {templates.length} template files available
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
                    <TableHead style={{ width: "40%" }}>Name</TableHead>
                    <TableHead style={{ width: "10%" }}>Type</TableHead>
                    <TableHead style={{ width: "10%" }}>Size</TableHead>
                    <TableHead style={{ width: "20%" }}>Last Modified</TableHead>
                    <TableHead style={{ width: "20%" }}>Language</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {Object.keys(rootFolders).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} style={{ textAlign: "center", color: "var(--sidebar-section)" }}>
                        No templates found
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
                          <TableCell colSpan={5}>No templates found</TableCell>
                        </TableRow>
                      );
                      return elems;
                    }

                    elems.push(
                      <TableRow key={`breadcrumb-${currentPath.join("/")}`} style={{ backgroundColor: "var(--muted)" }}>
                        <TableCell colSpan={5} style={{ fontWeight: 500 }}>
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
                          <TableCell colSpan={5}>
                            <span style={{ paddingLeft: `16px` }}>{ck}</span>
                            <span style={{ color: "var(--sidebar-section)", marginLeft: "0.5rem" }}>
                              ({Object.keys(child.children).length} folders, {child.files.length} files)
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    });

                    node.files.forEach((row, i) => {
                      elems.push(
                        <TableRow key={`file-${i}`} className="bg-card">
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
