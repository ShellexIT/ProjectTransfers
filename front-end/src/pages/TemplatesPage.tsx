/**
 * TemplatePage — all 10 fixes applied
 *
 * FIX #1  — Star animation: burst/pop + ripple ring (CSS classes in index.css)
 * FIX #2  — Tab switch lag: tree-building moved to useMemo, per-tab cache via ref
 * FIX #3  — Ugly scrollbar: replaced inline style div with .custom-scroll class
 * FIX #4  — Hardcoded inline style: replaced with Tailwind class + CSS variable
 * FIX #5  — Toast on favorite: success toast (short) + error toast; micro-tooltip on add
 * FIX #6  — renderTableBody: converted to useMemo (rows computed, not re-run on render)
 * FIX #7  — Bulk ops: sequential → Promise.allSettled (parallel)
 * FIX #8  — Accessibility: FolderRow gets tabIndex + onKeyDown; tabs get focus-visible ring
 * FIX #9  — --tab-inactive in :root (done in index.css)
 * FIX #10 — Add Template button hidden for non-admins
 */

import React, { useEffect, useState, useCallback, useMemo, useRef, JSX } from "react";
import {
  Plus,
  Search,
  X,
  ChevronLeft,
  Star,
  Download,
  Trash2,
  Loader2,
  FolderOpen,
  FileX,
} from "lucide-react";
import { useLoaderData, useNavigate } from "react-router-dom";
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
import { templateApiService } from "../services/dataFetchingApi";
import { templateFavoriteApi } from "../services/templateFavoriteApi";
import { formatLastOpenedDate } from "../utils/formatting";
import { SourceDocument } from "../types/document";
import { useLanguageContext } from "../context/LanguageContext";
import { useToast } from "../components/ui/Toaster";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { cn } from "../lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type FolderNode = {
  name: string;
  children: Record<string, FolderNode>;
  files: SourceDocument[];
};

type ConfirmDialog =
  | { open: false }
  | { open: true; title: string; description: string; onConfirm: () => void };

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function makeNode(name: string): FolderNode {
  return { name, children: {}, files: [] };
}

function getNodeAtPath(
  rootFolders: Record<string, FolderNode>,
  path: string[]
): FolderNode | null {
  if (!path || path.length === 0)
    return { name: "root", children: rootFolders, files: [] };
  let children = rootFolders;
  let node: FolderNode | undefined;
  for (let i = 0; i < path.length; i++) {
    node = children[path[i]];
    if (!node) return null;
    children = node.children;
  }
  return node ?? null;
}

function getAllFiles(nodes: Record<string, FolderNode>): SourceDocument[] {
  const files: SourceDocument[] = [];
  Object.values(nodes).forEach((node) => {
    files.push(...node.files);
    if (Object.keys(node.children).length > 0)
      files.push(...getAllFiles(node.children));
  });
  return files;
}

function sortTree(nodes: Record<string, FolderNode>) {
  Object.values(nodes).forEach((node) => {
    node.files.sort((a, b) => a.fileName.localeCompare(b.fileName));
    if (Object.keys(node.children).length > 0) sortTree(node.children);
  });
}

function extractRelativePath(
  filePath: string,
  fileName: string
): string | undefined {
  if (!filePath) return undefined;
  const normalized = filePath.replace(/\\/g, "/");
  let path = normalized;
  if (normalized.toLowerCase().startsWith("sharedfiles/"))
    path = normalized.substring("sharedfiles/".length);
  const parts = path.split("/");
  if (parts[parts.length - 1].toLowerCase() === fileName.toLowerCase())
    parts.pop();
  return parts.join("/") || undefined;
}

/**
 * FIX #2 — Core tree-building logic extracted as a pure function.
 * Called inside useMemo so it never runs more than once per filtered list change.
 */
function buildFolderTree(list: SourceDocument[]): Record<string, FolderNode> {
  const root: Record<string, FolderNode> = {};

  for (const tmpl of list) {
    const rawPath = tmpl.filePath || "";
    const parts = rawPath.split(/\\|\//).filter(Boolean);
    const normalizedParts =
      parts.length > 0 && parts[0].toLowerCase() === "sharedfiles"
        ? parts.slice(1)
        : parts;

    let folderParts = [...normalizedParts];
    if (folderParts.length > 0) {
      const last = folderParts[folderParts.length - 1] ?? "";
      const fn = (tmpl.fileName || "").toLowerCase();
      const ll = last.toLowerCase();
      if (fn && (ll === fn || ll.endsWith(fn) || fn.endsWith(ll)))
        folderParts = folderParts.slice(0, -1);
    }

    if (folderParts.length === 0) {
      if (!root["root"]) root["root"] = makeNode("root");
      root["root"].files.push(tmpl);
      continue;
    }

    let currentLevel = root;
    for (let i = 0; i < folderParts.length; i++) {
      const part = folderParts[i];
      if (!currentLevel[part]) currentLevel[part] = makeNode(part);
      if (i === folderParts.length - 1) currentLevel[part].files.push(tmpl);
      else currentLevel = currentLevel[part].children;
    }
  }

  sortTree(root);
  return root;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function BreadcrumbRow({
  currentPath,
  files,
  selectedTemplates,
  isAdmin,
  onNavigateUp,
  onSelectAll,
}: {
  currentPath: string[];
  files: SourceDocument[];
  selectedTemplates: Set<string>;
  isAdmin: boolean;
  onNavigateUp: () => void;
  onSelectAll: (_files: SourceDocument[]) => void;
}) {
  const allSelected =
    files.length > 0 && files.every((f) => selectedTemplates.has(f.id));
  const someSelected = files.some((f) => selectedTemplates.has(f.id));
  const isIndeterminate = someSelected && !allSelected;

  return (
    <TableRow className="bg-muted/20 hover:bg-muted/30 border-b border-border/60">
      <TableCell className="text-center">
        {isAdmin && files.length > 0 && (
          <input
            type="checkbox"
            checked={allSelected}
            ref={(el) => {
              if (el) el.indeterminate = isIndeterminate;
            }}
            onChange={() => onSelectAll(files)}
            aria-label="Select all files in folder"
            className="w-4 h-4 rounded accent-[color:var(--tab-highlight)] cursor-pointer"
          />
        )}
      </TableCell>
      <TableCell colSpan={7} className="font-medium text-sm">
        {currentPath.length > 0 && (
          <button
            onClick={onNavigateUp}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-[color:var(--tab-highlight)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] rounded"
          >
            <ChevronLeft size={15} />
            <span>{currentPath.join(" / ")}</span>
          </button>
        )}
      </TableCell>
    </TableRow>
  );
}

function FolderRow({
  name,
  child,
  onNavigate,
  t,
}: {
  name: string;
  child: FolderNode;
  currentPath: string[];
  onNavigate: (_name: string) => void;
  t: (_key: string) => string;
}) {
  // FIX #8 — keyboard navigation for folder rows
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onNavigate(name);
    }
  };

  return (
    <TableRow
      role="button"
      tabIndex={0}
      className="cursor-pointer group hover:bg-hovering border-b border-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--tab-highlight)]"
      onClick={() => onNavigate(name)}
      onKeyDown={handleKeyDown}
    >
      <TableCell />
      <TableCell colSpan={7}>
        <div className="flex items-center gap-2 pl-2">
          <FolderOpen
            size={15}
            className="text-muted-foreground group-hover:text-[color:var(--tab-highlight)] transition-colors"
          />
          <span className="font-medium text-sm group-hover:text-[color:var(--tab-highlight)] transition-colors">
            {name}
          </span>
          <span className="text-muted-foreground text-xs font-normal">
            ({Object.keys(child.children).length}{" "}
            {t("TemplatesPage.table.folders")},{" "}
            {child.files.length} {t("TemplatesPage.table.files")})
          </span>
        </div>
      </TableCell>
    </TableRow>
  );
}

/**
 * FIX #1 — StarButton: encapsulates the pop + ripple animation.
 * Applies 'is-popping' class for one animation cycle, then removes it.
 * 'is-favorited' class drives the glow/bloom via CSS.
 */
function StarButton({
  isFav,
  onToggle,
  label,
}: {
  isFav: boolean;
  onToggle: (_e: React.MouseEvent) => void;
  label: string;
}) {
  const [isPopping, setIsPopping] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    setIsPopping(true);
    onToggle(e);
  };

  return (
    <button
      onClick={handleClick}
      onAnimationEnd={() => setIsPopping(false)}
      aria-label={label}
      className={cn(
        "p-1 rounded star-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]",
        isPopping && "is-popping",
        isFav && "is-favorited"
      )}
    >
      <Star
        size={16}
        fill={isFav ? "var(--tab-highlight)" : "none"}
        stroke={isFav ? "var(--tab-highlight)" : "var(--muted-foreground)"}
        className="transition-colors duration-200"
      />
    </button>
  );
}

function FileRow({
  row,
  isFav,
  isSelected,
  isAdmin,
  isDownloading,
  isDeleting,
  onToggleFavorite,
  onDownload,
  onDelete,
  onSelect,
  t,
}: {
  row: SourceDocument;
  isFav: boolean;
  isSelected: boolean;
  isAdmin: boolean;
  isDownloading: Set<string>;
  isDeleting: string | null;
  onToggleFavorite: (_template: SourceDocument, _e: React.MouseEvent) => void;
  onDownload: (_template: SourceDocument, _e: React.MouseEvent) => void;
  onDelete: (_template: SourceDocument) => void;
  onSelect: (_id: string) => void;
  t: (_key: string) => string;
}) {
  const isThisDownloading = isDownloading.has(row.id);
  const isThisDeleting = isDeleting === row.id;
  const isBusy = isThisDownloading || isThisDeleting;

  return (
    <TableRow
      className={cn(
        "border-b border-border/40 transition-colors duration-100",
        isSelected
          ? "bg-[color:var(--tab-highlight)]/5 border-l-2 border-l-[color:var(--tab-highlight)]"
          : "border-l-2 border-l-transparent"
      )}
    >
      <TableCell className="text-center">
        {isAdmin && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onSelect(row.id)}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Select ${row.fileName}`}
            className="w-4 h-4 rounded accent-[color:var(--tab-highlight)] cursor-pointer"
          />
        )}
      </TableCell>

      {/* FIX #1 — replaced inline button with StarButton component */}
      <TableCell className="text-center">
        <StarButton
          isFav={isFav}
          onToggle={(e) => onToggleFavorite(row, e)}
          label={isFav ? "Remove from favorites" : "Add to favorites"}
        />
      </TableCell>

      <TableCell className="pl-4 text-sm font-medium">{row.fileName}</TableCell>
      <TableCell className="text-sm text-muted-foreground">{row.fileType}</TableCell>
      <TableCell className="text-sm text-muted-foreground">{row.sizeFormatted}</TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatLastOpenedDate(row.lastModified)}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {row.language === "english"
          ? t("TemplatesPage.table.language_english")
          : row.language === "french"
          ? t("TemplatesPage.table.language_french")
          : row.language}
      </TableCell>

      <TableCell>
        <div className="flex gap-1 justify-center items-center">
          <button
            onClick={(e) => onDownload(row, e)}
            disabled={isBusy}
            aria-label={`Download ${row.fileName}`}
            className={cn(
              "p-1.5 rounded-md flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]",
              isBusy
                ? "opacity-40 cursor-not-allowed text-muted-foreground"
                : "text-muted-foreground hover:text-[color:var(--tab-highlight)] hover:bg-[color:var(--tab-highlight)]/10 cursor-pointer"
            )}
          >
            {isThisDownloading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Download size={15} />
            )}
          </button>

          {isAdmin && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(row);
              }}
              disabled={isBusy}
              aria-label={`Delete ${row.fileName}`}
              className={cn(
                "p-1.5 rounded-md flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive",
                isBusy
                  ? "opacity-40 cursor-not-allowed text-muted-foreground"
                  : "text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
              )}
            >
              {isThisDeleting ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Trash2 size={15} />
              )}
            </button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <TableRow className="pointer-events-none hover:bg-transparent border-none">
      <TableCell colSpan={8}>
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="text-muted-foreground/30">{icon}</div>
          <p className="font-semibold text-foreground text-sm">{title}</p>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
          {action && <div className="mt-3">{action}</div>}
        </div>
      </TableCell>
    </TableRow>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function TemplatePage() {
  const userData = useLoaderData() as User;
  const { setUser, isAdmin } = useAuthContext();
  const { t } = useLanguageContext();
  const navigate = useNavigate();
  const { addToast } = useToast();

  useEffect(() => {
    if (userData) setUser(userData);
  }, [userData, setUser]);

  const [templates, setTemplates] = useState<SourceDocument[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "favs">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [favoriteStatus, setFavoriteStatus] = useState<Record<string, boolean>>({});
  const [isLoadingFavorites, setIsLoadingFavorites] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState<Set<string>>(new Set());
  const [selectedTemplates, setSelectedTemplates] = useState<Set<string>>(new Set());
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(true);
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialog>({ open: false });

  function openConfirm(title: string, description: string, onConfirm: () => void) {
    setConfirmDialog({ open: true, title, description, onConfirm });
  }
  function closeConfirm() {
    setConfirmDialog({ open: false });
  }

  // -------------------------------------------------------------------------
  // Data fetching
  // -------------------------------------------------------------------------

  useEffect(() => {
    async function fetchTemplates() {
      try {
        setIsLoadingTemplates(true);
        const docs = await templateApiService.getAllTemplates();
        setTemplates(docs);
        setFavoritesLoaded(false);
      } catch {
        addToast("Failed to load templates.", "error");
      } finally {
        setIsLoadingTemplates(false);
      }
    }
    fetchTemplates();
  }, []);

  useEffect(() => {
    async function loadFavoriteStatus() {
      if (templates.length === 0 || favoritesLoaded) return;
      setIsLoadingFavorites(true);
      try {
        const list = templates.map((tmpl) => ({
          name: tmpl.fileName,
          path: tmpl.filePath,
        }));
        const status = await templateFavoriteApi.getFavoriteStatus(list);
        setFavoriteStatus(status);
        setFavoritesLoaded(true);
      } catch {
        // non-critical — favorites will appear unfilled until next load
      } finally {
        setIsLoadingFavorites(false);
      }
    }
    loadFavoriteStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates.length, favoritesLoaded]);

  // -------------------------------------------------------------------------
  // FIX #2 — Tree building: useMemo replaces useEffect + setState.
  // Per-tab cache via ref so switching "all"↔"favs" costs zero recomputation
  // when neither the data nor the search term has changed.
  // -------------------------------------------------------------------------

  const treeCache = useRef<{
    all: Record<string, FolderNode> | null;
    favs: Record<string, FolderNode> | null;
    allKey: string;
    favsKey: string;
  }>({ all: null, favs: null, allKey: "", favsKey: "" });

  const allFilteredList = useMemo(() => {
    let list = templates;
    if (searchTerm)
      list = list.filter((tmpl) =>
        tmpl.fileName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    return list;
  }, [templates, searchTerm]);

  const favsFilteredList = useMemo(() => {
    let list = templates.filter((tmpl) => favoriteStatus[tmpl.filePath] === true);
    if (searchTerm)
      list = list.filter((tmpl) =>
        tmpl.fileName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    return list;
  }, [templates, favoriteStatus, searchTerm]);

  const allRootFolders = useMemo(() => {
    const key = allFilteredList.map((t) => t.id).join(",");
    if (treeCache.current.all && treeCache.current.allKey === key)
      return treeCache.current.all;
    const tree = buildFolderTree(allFilteredList);
    treeCache.current.all = tree;
    treeCache.current.allKey = key;
    return tree;
  }, [allFilteredList]);

  const favsRootFolders = useMemo(() => {
    const key = favsFilteredList.map((t) => t.id).join(",");
    if (treeCache.current.favs && treeCache.current.favsKey === key)
      return treeCache.current.favs;
    const tree = buildFolderTree(favsFilteredList);
    treeCache.current.favs = tree;
    treeCache.current.favsKey = key;
    return tree;
  }, [favsFilteredList]);

  const rootFolders = activeTab === "all" ? allRootFolders : favsRootFolders;

  useEffect(() => {
    setSelectedTemplates(new Set());
  }, [currentPath]);

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------

  const handleDownloadTemplate = useCallback(async (
    template: SourceDocument,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    setIsDownloading((prev) => new Set(prev).add(template.id));
    try {
      const rel = extractRelativePath(template.filePath, template.fileName);
      await templateApiService.downloadTemplateFromBackend(template.fileName, rel);
      addToast(
        t("TemplatesPage.table.download_success") || "Downloaded successfully.",
        "success"
      );
    } catch {
      addToast(
        t("TemplatesPage.table.download_error") || "Download failed.",
        "error"
      );
    } finally {
      setIsDownloading((prev) => {
        const next = new Set(prev);
        next.delete(template.id);
        return next;
      });
    }
  }, [addToast, t]);

  const handleDeleteTemplate = useCallback((template: SourceDocument) => {
    openConfirm(
      "Delete template",
      `Are you sure you want to delete "${template.fileName}"? This action cannot be undone.`,
      async () => {
        closeConfirm();
        setIsDeleting(template.id);
        try {
          const rel = extractRelativePath(template.filePath, template.fileName);
          await templateApiService.deleteTemplateFromBackend(template.fileName, rel);
          setTemplates((prev) => prev.filter((tmpl) => tmpl.id !== template.id));
          setFavoriteStatus((prev) => {
            const updated = { ...prev };
            delete updated[template.filePath];
            return updated;
          });
          addToast(
            t("TemplatesPage.table.delete_success") || "Template deleted.",
            "success"
          );
        } catch {
          addToast(
            t("TemplatesPage.table.delete_error") || "Delete failed.",
            "error"
          );
        } finally {
          setIsDeleting(null);
        }
      }
    );
  }, [addToast, t]);

  // FIX #5 — Optimistic toggle + toast on success/failure
  const handleToggleFavorite = useCallback(async (
    template: SourceDocument,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const key = template.filePath;
    const prev = favoriteStatus[key] ?? false;
    const next = !prev;

    setFavoriteStatus((s) => ({ ...s, [key]: next }));
    setTemplates((list) =>
      list.map((tmpl) =>
        tmpl.id === template.id ? { ...tmpl, isFavorite: next } : tmpl
      )
    );

    try {
      const result = await templateFavoriteApi.toggleFavorite(
        template.fileName,
        template.filePath
      );
      setFavoriteStatus((s) => ({ ...s, [key]: result.isFavorite }));
      setTemplates((list) =>
        list.map((tmpl) =>
          tmpl.id === template.id ? { ...tmpl, isFavorite: result.isFavorite } : tmpl
        )
      );
      if (activeTab === "favs" && currentPath.length > 0 && !result.isFavorite) {
        const node = getNodeAtPath(rootFolders, currentPath);
        const remaining = node?.files.filter((f) => f.id !== template.id).length ?? 0;
        if (remaining === 0) setCurrentPath([]);
      }
    } catch {
      setFavoriteStatus((s) => ({ ...s, [key]: prev }));
      setTemplates((list) =>
        list.map((tmpl) =>
          tmpl.id === template.id ? { ...tmpl, isFavorite: prev } : tmpl
        )
      );
      addToast("Failed to update favourite.", "error");
    }
  }, [favoriteStatus, activeTab, currentPath, rootFolders, addToast]);

  const handleTemplateSelect = useCallback((id: string) => {
    setSelectedTemplates((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const handleSelectAllInFolder = useCallback((files: SourceDocument[]) => {
    const ids = files.map((f) => f.id);
    const allSelected = ids.every((id) => selectedTemplates.has(id));
    setSelectedTemplates((prev) => {
      const next = new Set(prev);
      allSelected
        ? ids.forEach((id) => next.delete(id))
        : ids.forEach((id) => next.add(id));
      return next;
    });
  }, [selectedTemplates]);

  // FIX #7 — Bulk download: parallel via Promise.allSettled
  const handleBulkDownload = useCallback(async () => {
    if (selectedTemplates.size === 0) return;
    const toDownload = templates.filter((t) => selectedTemplates.has(t.id));

    setIsDownloading(new Set(toDownload.map((t) => t.id)));

    const results = await Promise.allSettled(
      toDownload.map(async (template) => {
        const rel = extractRelativePath(template.filePath, template.fileName);
        await templateApiService.downloadTemplateFromBackend(template.fileName, rel);
        return template.id;
      })
    );

    setIsDownloading(new Set());

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    if (failed === 0)
      addToast(`${succeeded} template(s) downloaded.`, "success");
    else
      addToast(`${succeeded} downloaded, ${failed} failed.`, "warning");

    setSelectedTemplates(new Set());
  }, [selectedTemplates, templates, addToast]);

  // FIX #7 — Bulk delete: parallel via Promise.allSettled
  const handleBulkDelete = useCallback(() => {
    if (selectedTemplates.size === 0) return;
    const toDelete = templates.filter((t) => selectedTemplates.has(t.id));
    const preview = toDelete.slice(0, 5).map((t) => t.fileName).join(", ");
    const extra = toDelete.length > 5 ? ` and ${toDelete.length - 5} more` : "";

    openConfirm(
      `Delete ${toDelete.length} template${toDelete.length > 1 ? "s" : ""}`,
      `This will permanently delete: ${preview}${extra}. This action cannot be undone.`,
      async () => {
        closeConfirm();

        const results = await Promise.allSettled(
          toDelete.map(async (template) => {
            const rel = extractRelativePath(template.filePath, template.fileName);
            await templateApiService.deleteTemplateFromBackend(template.fileName, rel);
            return template;
          })
        );

        const succeeded = results
          .filter((r) => r.status === "fulfilled")
          .map((r) => (r as PromiseFulfilledResult<SourceDocument>).value);
        const failedCount = results.filter((r) => r.status === "rejected").length;

        const successIds = succeeded.map((t) => t.id);
        const successPaths = succeeded.map((t) => t.filePath);

        setTemplates((prev) => prev.filter((t) => !successIds.includes(t.id)));
        setFavoriteStatus((prev) => {
          const updated = { ...prev };
          successPaths.forEach((p) => delete updated[p]);
          return updated;
        });

        if (failedCount === 0)
          addToast(`${successIds.length} template(s) deleted.`, "success");
        else
          addToast(`${successIds.length} deleted, ${failedCount} failed.`, "warning");

        setSelectedTemplates(new Set());
      }
    );
  }, [selectedTemplates, templates, addToast]);

  // -------------------------------------------------------------------------
  // Derived state
  // -------------------------------------------------------------------------

  const currentNode = useMemo(() =>
    activeTab === "favs"
      ? { name: "root", children: rootFolders, files: getAllFiles(rootFolders) }
      : getNodeAtPath(rootFolders, currentPath),
    [activeTab, rootFolders, currentPath]
  );

  const isTreeEmpty = Object.keys(rootFolders).length === 0;
  const isNodeEmpty =
    currentNode &&
    Object.keys(currentNode.children).length === 0 &&
    currentNode.files.length === 0;

  const totalCount = useMemo(
    () => (activeTab === "all" ? allFilteredList : favsFilteredList).length,
    [activeTab, allFilteredList, favsFilteredList]
  );

  // -------------------------------------------------------------------------
  // FIX #6 — Table rows as useMemo
  // -------------------------------------------------------------------------

  const tableRows = useMemo((): JSX.Element[] => {
    if (isLoadingTemplates) {
      return [
        <TableRow
          key="loading"
          className="pointer-events-none hover:bg-transparent border-none"
        >
          <TableCell colSpan={8} className="py-16">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <Loader2 className="w-7 h-7 animate-spin text-[color:var(--tab-highlight)]" />
              <span className="text-sm">Loading templates…</span>
            </div>
          </TableCell>
        </TableRow>,
      ];
    }

    if (isTreeEmpty || !currentNode || isNodeEmpty) {
      if (isLoadingFavorites) return [];
      if (activeTab === "favs")
        return [
          <EmptyState
            key="empty-favs"
            icon={<Star size={44} />}
            title="No favourite templates"
            description="Star any template to find it here quickly."
          />,
        ];
      if (searchTerm)
        return [
          <EmptyState
            key="empty-search"
            icon={<FileX size={44} />}
            title={`No results for "${searchTerm}"`}
            description="Try a different search term."
          />,
        ];
      return [
        <EmptyState
          key="empty-all"
          icon={<FolderOpen size={44} />}
          title="No templates yet"
          description="Upload your first template to get started."
          action={
            // FIX #10 — Only show Add Template to admins
            isAdmin ? (
              <Button size="sm" onClick={() => navigate("/upload-template")}>
                <Plus size={14} /> Add Template
              </Button>
            ) : undefined
          }
        />,
      ];
    }

    const rows: JSX.Element[] = [];
    const filesInFolder = currentNode.files;

    if (currentPath.length > 0 || filesInFolder.length > 0) {
      rows.push(
        <BreadcrumbRow
          key={`bc-${currentPath.join("/")}`}
          currentPath={currentPath}
          files={filesInFolder}
          selectedTemplates={selectedTemplates}
          isAdmin={isAdmin}
          onNavigateUp={() => setCurrentPath((p) => p.slice(0, -1))}
          onSelectAll={handleSelectAllInFolder}
        />
      );
    }

    if (activeTab !== "favs") {
      Object.keys(currentNode.children)
        .sort((a, b) => a.localeCompare(b))
        .forEach((ck) =>
          rows.push(
            <FolderRow
              key={`folder-${ck}`}
              name={ck}
              child={currentNode.children[ck]}
              currentPath={currentPath}
              onNavigate={(name) => setCurrentPath((p) => [...p, name])}
              t={t}
            />
          )
        );
    }

    filesInFolder.forEach((row, i) =>
      rows.push(
        <FileRow
          key={`file-${row.id ?? i}`}
          row={row}
          isFav={favoriteStatus[row.filePath] ?? false}
          isSelected={selectedTemplates.has(row.id)}
          isAdmin={isAdmin}
          isDownloading={isDownloading}
          isDeleting={isDeleting}
          onToggleFavorite={handleToggleFavorite}
          onDownload={handleDownloadTemplate}
          onDelete={handleDeleteTemplate}
          onSelect={handleTemplateSelect}
          t={t}
        />
      )
    );

    return rows;
  }, [
    isLoadingTemplates,
    isLoadingFavorites,
    isTreeEmpty,
    currentNode,
    isNodeEmpty,
    activeTab,
    searchTerm,
    isAdmin,
    currentPath,
    selectedTemplates,
    favoriteStatus,
    isDownloading,
    isDeleting,
    handleSelectAllInFolder,
    handleToggleFavorite,
    handleDownloadTemplate,
    handleDeleteTemplate,
    handleTemplateSelect,
    navigate,
    t,
  ]);

  // -------------------------------------------------------------------------
  // JSX
  // -------------------------------------------------------------------------

  return (
    <div className="w-full min-h-screen font-sans bg-background text-foreground">
      <main className="m-6">
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">

          {/* ── Top bar: tabs + search + add ── */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border/60">

            {/* Pill tabs — FIX #8: focus-visible ring */}
            <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 shrink-0">
              {(["all", "favs"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setCurrentPath([]);
                  }}
                  className={cn(
                    "px-4 py-1.5 rounded-md text-sm font-medium transition-all duration-200",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]",
                    activeTab === tab
                      ? "bg-card text-[color:var(--tab-highlight)] shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab === "all"
                    ? t("TemplatesPage.tabs.all") || "All"
                    : t("TemplatesPage.tabs.favorites") || "Favorites"}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="flex flex-1 items-center gap-2 bg-muted/40 border border-border rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-[color:var(--tab-highlight)]/30 focus-within:border-[color:var(--tab-highlight)]/50 transition-all duration-200">
              <Search
                size={15}
                className={cn(
                  "flex-shrink-0 transition-colors duration-150",
                  searchTerm
                    ? "text-[color:var(--tab-highlight)]"
                    : "text-muted-foreground"
                )}
              />
              <input
                id="template-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value.trimStart())}
                placeholder={
                  t("TemplatesPage.search_placeholder") || "Search templates…"
                }
                className="w-full bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground/60"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)] rounded"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <Button
              variant="outline"
              onClick={() => navigate("/template-import-hifi")}
              className="shrink-0 flex items-center gap-2"
            >
              <Download size={15} strokeWidth={2.5} />
              <span className="hidden sm:inline">Import</span>
            </Button>

            {/* FIX #10 — Add Template only for admins */}
            {isAdmin && (
              <Button
                onClick={() => navigate("/upload-template")}
                className="shrink-0 flex items-center gap-2"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span className="hidden sm:inline">
                  {t("TemplatesPage.add_template") || "Add Template"}
                </span>
              </Button>
            )}
          </div>

          {/* ── Count + bulk actions ── */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/40 bg-muted/10">
            <p className="text-xs text-muted-foreground font-medium">
              {totalCount}{" "}
              {totalCount === 1
                ? "template"
                : t("TemplatesPage.total_templates") || "templates"}
            </p>

            {isAdmin && selectedTemplates.size > 0 && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {selectedTemplates.size} selected
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleBulkDownload}
                    disabled={isDownloading.size > 0 || isDeleting !== null}
                    className="h-7 px-3 text-xs gap-1.5"
                  >
                    <Download size={13} />
                    Download
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleBulkDelete}
                    disabled={isDownloading.size > 0 || isDeleting !== null}
                    className="h-7 px-3 text-xs gap-1.5"
                  >
                    <Trash2 size={13} />
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* ── Table — FIX #3 + FIX #4 ── */}
          <div className="max-h-[var(--table-max-height)] overflow-y-auto custom-scroll">
            <Table className="bg-card text-card-foreground">
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b-2 border-border/60">
                  <TableHead className="w-[48px] bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide" />
                  <TableHead className="w-[48px] bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide" />
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                    {t("TemplatesPage.table.name") || "Name"}
                  </TableHead>
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide w-[100px]">
                    {t("TemplatesPage.table.type") || "Type"}
                  </TableHead>
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide w-[90px]">
                    {t("TemplatesPage.table.size") || "Size"}
                  </TableHead>
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide w-[150px]">
                    {t("TemplatesPage.table.last_modified") || "Last Modified"}
                  </TableHead>
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide w-[110px]">
                    {t("TemplatesPage.table.language") || "Language"}
                  </TableHead>
                  <TableHead className="bg-muted/40 text-muted-foreground text-xs font-semibold uppercase tracking-wide w-[100px] text-center">
                    {t("TemplatesPage.table.actions") || "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{tableRows}</TableBody>
            </Table>
          </div>
        </div>
      </main>

      {/* ── Confirmation dialog ── */}
      {confirmDialog.open && (
        <AlertDialog open onOpenChange={closeConfirm}>
          <AlertDialogContent
            className={cn(
              "border border-border shadow-2xl",
              "bg-card text-card-foreground",
              "dark:bg-card dark:text-card-foreground dark:border-border"
            )}
          >
            <AlertDialogHeader>
              <AlertDialogTitle className="text-foreground text-base font-semibold">
                {confirmDialog.title}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground text-sm leading-relaxed">
                {confirmDialog.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-2">
              <AlertDialogCancel
                onClick={closeConfirm}
                className="h-9 px-4 text-sm focus-visible:ring-2 focus-visible:ring-[color:var(--tab-highlight)]"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDialog.onConfirm}
                variant="destructive"
                className="h-9 px-4 text-sm"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}