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

  const [rootFolders, setRootFolders] = useState<Record<string, FolderNode>>(
    {}
  );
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

  const tabsStyling = (tabName: "all" | "favs") =>
    `flex px-4 py-1 border-b-3 ${
      activeTab === tabName
        ? "text-(--tab-highlight) border-(--tab-highlight)"
        : "border-(--sidebar-section)"
    }`;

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

  // Build a nested folder tree from template paths. If the first segment is `sharedFiles`, skip it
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

      // If the first part is sharedFiles, drop it
      const normalizedParts =
        parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
          ? parts.slice(1)
          : parts;

      // Remove trailing segment when it appears to be the filename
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

      // If there are no folder parts, place under 'root'
      if (folderParts.length === 0) {
        if (!root["root"]) root["root"] = makeNode("root");
        root["root"].files.push(t);
        continue;
      }

      // Walk/create nodes for folderParts
      let currentLevel = root;
      for (let i = 0; i < folderParts.length; i++) {
        const part = folderParts[i];
        if (!currentLevel[part]) currentLevel[part] = makeNode(part);

        if (i === folderParts.length - 1) {
          // File belongs to this folder
          currentLevel[part].files.push(t);
        } else {
          const node = currentLevel[part];
          currentLevel = node.children;
        }
      }
    }

    // Optionally sort files and folder keys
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
    <div className="flex flex-row">
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      <div className="w-full min-h-screen bg-white font-sans">
        {/* Header */}
        <header className="border-b border-border bg-white">
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <p className="text-xl font-semibold text-foreground">Templates</p>
            </div>
            <div className="flex items-center gap-4">
              <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                <Settings className="w-5 h-5 text-foreground" />
              </button>
              <button
                className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group"
                title="Logout"
                onClick={handleLogout}
              >
                <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive" />
              </button>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-medium text-primary-foreground">
                SA
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="w-full h-screen px-6">
          {/*Tabs, search bar and new template button container */}
          <div className="flex justify-between items-center m-2 gap-3">
            <div className="flex ">
              <button
                className={`${tabsStyling("all")}`}
                onClick={() => {
                  setActiveTab("all");
                }}
              >
                All
              </button>
              <button
                className={tabsStyling("favs")}
                onClick={() => {
                  setActiveTab("favs");
                }}
              >
                Saved
              </button>
            </div>
            <div className="flex w-full gap-2">
              <div className="basis-2/3 flex  border border-(--muted) p-1 rounded-(--radius)">
                <Search />
                <input
                  className="w-full bg-transparent outline-none px-2"
                  id="template-search"
                  value={searchTerm}
                  onChange={(e) => {
                    e.preventDefault();
                    setSearchTerm(e.target.value.trimStart());
                  }}
                  placeholder="Search Templates ... "
                ></input>
                {searchTerm.length > 0 && (
                  <X
                    onClick={(e) => {
                      e.preventDefault();
                      setSearchTerm("");
                    }}
                  />
                )}
              </div>
              <select
                onChange={(e) => setTemplateType(e.target.value)}
                className="basis-1/3 border  border-(--muted) p-1 rounded-(--radius)"
              >
                <option value="">Template Type</option>
                <option value="quotes">Quotes</option>
                <option value="invoices">Invoice</option>
              </select>
            </div>

            <Button variant={"secondary"} disabled>
              <div>
                <Plus size={120} strokeWidth={3} />
              </div>
              <span>Add New Template</span>
            </Button>
          </div>
          <p className="m-2 text-(--sidebar-section) font-semibold">
            {templates.length} template files available
          </p>
          <div className="m-2 shadow-(--shadow-md) overflow-hidden  rounded-(--radius)">
            <div className="max-h-[75vh] overflow-y-auto">
              <Table className="">
                <TableHeader className="">
                  <TableRow>
                    <TableHead className="w-[40%]">Name</TableHead>
                    <TableHead className="w-[10%]">Type</TableHead>
                    <TableHead className="w-[10%]">Size</TableHead>
                    <TableHead className="w-[20%]">Last Modified</TableHead>
                    <TableHead className="w-[20%]">Language</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {Object.keys(rootFolders).length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-(--sidebar-section)"
                      >
                        No templates found
                      </TableCell>
                    </TableRow>
                  )}

                  {/** Navigable folder view */}
                  {(() => {
                    const elems: any[] = [];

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

                    // always render navigable view (no showAll)

                    // Navigable view: show current folder's immediate children and files
                    const node = getNodeAtPath(currentPath);
                    if (!node) {
                      elems.push(
                        <TableRow key="no-node">
                          <TableCell colSpan={5}>No templates found</TableCell>
                        </TableRow>
                      );
                      return elems;
                    }

                    // Breadcrumb/header with Up and Show all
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
                    const childKeys = Object.keys(node.children).sort((a, b) =>
                      a.localeCompare(b)
                    );
                    childKeys.forEach((ck) => {
                      const child = node.children[ck];
                      elems.push(
                        <TableRow
                          key={`child-${ck}`}
                          className="cursor-pointer"
                          onClick={() => setCurrentPath([...currentPath, ck])}
                        >
                          <TableCell colSpan={5} className="font-semibold">
                            <span style={{ paddingLeft: `16px` }}>{ck}</span>
                            <span className="text-(--sidebar-section) ml-2">
                              ({Object.keys(child.children).length} folders,{" "}
                              {child.files.length} files)
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    });

                    // Files in this folder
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
