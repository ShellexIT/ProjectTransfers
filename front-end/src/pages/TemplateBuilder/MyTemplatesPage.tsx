// pages/TemplateBuilder/MyTemplatesPage.tsx
import { useState, useEffect, useMemo, useRef, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguageContext } from "../../context/LanguageContext";
import {
  getTemplates, deleteTemplate, duplicateTemplate, publishTemplate, unpublishTemplate, importTemplate,
} from "../../api/templateBuilderApi";
import type { TemplateData } from "../../api/templateBuilderApi";
import logger from "../../utils/logger";
import {
  Plus, Search, MoreVertical, Pencil, Copy, Trash2, Upload, FileX,
  FileText, Loader2, LayoutGrid, List,
} from "lucide-react";

type SortKey = "updated" | "name" | "status";

// ── Skeleton loader components ──────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-lg p-4 animate-pulse">
      <div className="flex items-start gap-3 mb-3">
        <div className="w-5 h-5 rounded bg-muted flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-1/2" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-5 bg-muted rounded-full w-16" />
        <div className="h-5 bg-muted rounded-full w-14" />
        <div className="ml-auto h-3 bg-muted rounded w-20" />
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border">
      <td className="px-4 py-3"><div className="flex items-center gap-3"><div className="w-4 h-4 rounded bg-muted" /><div className="space-y-1.5"><div className="h-4 bg-muted rounded w-40" /><div className="h-3 bg-muted rounded w-24" /></div></div></td>
      <td className="px-4 py-3"><div className="h-5 bg-muted rounded-full w-16" /></td>
      <td className="px-4 py-3"><div className="h-4 bg-muted rounded w-16" /></td>
      <td className="px-4 py-3"><div className="h-4 bg-muted rounded w-24" /></td>
      <td className="px-4 py-3"><div className="flex justify-end gap-1"><div className="w-7 h-7 bg-muted rounded" /><div className="w-7 h-7 bg-muted rounded" /><div className="w-7 h-7 bg-muted rounded" /></div></td>
    </tr>
  );
}

export default function MyTemplatesPage() {
  const navigate = useNavigate();
  const { t } = useLanguageContext();
  const [templates, setTemplates] = useState<TemplateData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "published" | "draft">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<SortKey>("updated");
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [importMode, setImportMode] = useState<"editable" | "locked">("editable");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".docx")) {
      alert(t("MyTemplates.errors.only_docx"));
      return;
    }

    if (importMode === "locked") {
      navigate("/template-import-hifi", { state: { importFile: file } });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setLoading(true);
      const data = await importTemplate(file);
      // Pass imported data to the template builder
      navigate("/template-builder", { state: { importedData: data } });
    } catch (err: any) {
      logger.error("Failed to import template", err instanceof Error ? err : new Error(String(err)));
      alert(err.response?.data?.detail || t("MyTemplates.errors.import_failed"));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setLoading(false);
    }
  };

  useEffect(() => { loadTemplates(); }, []);

  const loadTemplates = async () => {
    try { setLoading(true); setTemplates(await getTemplates()); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  };

  const filteredTemplates = useMemo(() => {
    let result = templates.filter((tpl) => {
      const matchesSearch = tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (tpl.description || "").toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = filterStatus === "all" ||
        (filterStatus === "published" && tpl.isPublished) ||
        (filterStatus === "draft" && !tpl.isPublished);
      return matchesSearch && matchesStatus;
    });
    result.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "status") return Number(b.isPublished) - Number(a.isPublished);
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return result;
  }, [templates, searchQuery, filterStatus, sortBy]);

  const handleDelete = async (id: number) => {
    if (!confirm(t("MyTemplates.confirm.delete"))) return;
    try { setDeleting(id); await deleteTemplate(id); setTemplates((prev) => prev.filter((t) => t.id !== id)); }
    catch { /* ignore */ }
    finally { setDeleting(null); setOpenMenuId(null); }
  };

  const handleDuplicate = async (id: number, name: string) => {
    try { const dup = await duplicateTemplate(id, `${name} (copy)`); setTemplates((prev) => [dup, ...prev]); setOpenMenuId(null); }
    catch { /* ignore */ }
  };

  const handleTogglePublish = async (t: TemplateData) => {
    try {
      const updated = t.isPublished ? await unpublishTemplate(t.id) : await publishTemplate(t.id);
      setTemplates((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
      setOpenMenuId(null);
    } catch { /* ignore */ }
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="flex min-h-screen bg-background">

      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <div className="px-6 py-5 border-b border-border bg-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-xl font-bold text-foreground">{t("MyTemplates.title")}</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {templates.length !== 1 ? t("MyTemplates.stats.count_plural", { count: String(templates.length) }) : t("MyTemplates.stats.count", { count: String(templates.length) })} · {t("MyTemplates.stats.published", { count: String(templates.filter((tpl) => tpl.isPublished).length) })}
              </p>
            </div>
            <div className="flex gap-3">
              <input type="file" ref={fileInputRef} className="hidden" accept=".docx" onChange={handleFileImport} />
              <button
                onClick={() => {
                  setImportMode("editable");
                  fileInputRef.current?.click();
                }}
                disabled={loading}
                 className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-input dark:border-2 bg-background dark:bg-card text-foreground hover:bg-accent hover:text-accent-foreground transition-colors">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {t("MyTemplates.actions.import_editable")}
              </button>
              <button
                onClick={() => {
                  setImportMode("locked");
                  fileInputRef.current?.click();
                }}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-input dark:border-2 bg-background dark:bg-card text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                title={t("MyTemplates.warnings.editable_may_lose")}
              >
                <FileText className="w-4 h-4" /> {t("MyTemplates.actions.import_locked")}
              </button>
              <button onClick={() => navigate("/template-builder")}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors">
                <Plus className="w-4 h-4" /> {t("MyTemplates.actions.new_template")}
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input type="text" placeholder={t("MyTemplates.search_placeholder")} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
              {(["all", "published", "draft"] as const).map((s) => (
                <button key={s} onClick={() => setFilterStatus(s)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors capitalize ${
                    filterStatus === s ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}>
                  {t(`MyTemplates.filters.${s}`)}
                </button>
              ))}
            </div>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-2 py-2 text-xs rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
              <option value="updated">{t("MyTemplates.sort.updated")}</option>
              <option value="name">{t("MyTemplates.sort.name")}</option>
              <option value="status">{t("MyTemplates.sort.status")}</option>
            </select>
            <div className="flex items-center gap-1 border border-border rounded-md p-0.5">
              <button onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded transition-colors ${viewMode === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode("list")}
                className={`p-1.5 rounded transition-colors ${viewMode === "list" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* ── Loading Skeletons ── */}
          {loading && (
            viewMode === "grid" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : (
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.name")}</th>
                      <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.status")}</th>
                      <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.category")}</th>
                      <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.updated")}</th>
                      <th className="text-right text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* ── Empty State ── */}
          {!loading && filteredTemplates.length === 0 && (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <FileText className="w-12 h-12 text-muted-foreground/40 mb-3" />
              <h3 className="text-base font-semibold text-foreground mb-1">{templates.length === 0 ? t("MyTemplates.empty.no_templates_title") : t("MyTemplates.empty.no_results_title")}</h3>
              <p className="text-sm text-muted-foreground mb-4">{templates.length === 0 ? t("MyTemplates.empty.no_templates_subtitle") : t("MyTemplates.empty.no_results_subtitle")}</p>
              {templates.length === 0 && (
                <button onClick={() => navigate("/template-builder")}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/90 transition-colors">
                  <Plus className="w-4 h-4" /> {t("MyTemplates.actions.create_template")}
                </button>
              )}
            </div>
          )}

          {/* ── Grid View ── */}
          {!loading && filteredTemplates.length > 0 && viewMode === "grid" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((tpl) => (
                <div key={tpl.id} className="bg-card border border-border rounded-lg hover:shadow-md transition-shadow group">
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <FileText className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <h3 className="font-semibold text-foreground text-sm truncate">{tpl.name}</h3>
                          {tpl.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{tpl.description}</p>}
                        </div>
                      </div>
                      <div className="relative">
                        <button onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === tpl.id ? null : tpl.id); }}
                          className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openMenuId === tpl.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setOpenMenuId(null)} />
                            <div className="absolute right-0 top-full mt-1 w-44 bg-card rounded-lg shadow-xl border border-border z-20 py-1">
                              <button onClick={() => { navigate(`/template-builder?id=${tpl.id}`); setOpenMenuId(null); }}
                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"><Pencil className="w-4 h-4" /> {t("MyTemplates.actions.edit")}</button>
                              <button onClick={() => handleDuplicate(tpl.id, tpl.name)}
                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"><Copy className="w-4 h-4" /> {t("MyTemplates.actions.duplicate")}</button>
                              <button onClick={() => handleTogglePublish(tpl)}
                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors">
                                {tpl.isPublished ? <><FileX className="w-4 h-4" /> {t("MyTemplates.actions.unpublish")}</> : <><Upload className="w-4 h-4" /> {t("MyTemplates.actions.publish")}</>}
                              </button>
                              <div className="h-px bg-border my-1" />
                              <button onClick={() => handleDelete(tpl.id)} disabled={deleting === tpl.id}
                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors">
                                {deleting === tpl.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} {t("MyTemplates.actions.delete")}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                        tpl.isPublished ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      }`}>
                        {tpl.isPublished ? t("MyTemplates.status.published") : t("MyTemplates.status.draft")}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-muted text-muted-foreground capitalize">{tpl.category}</span>
                      <span className="text-[10px] text-muted-foreground ml-auto">{formatDate(tpl.updatedAt)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── List View ── */}
          {!loading && filteredTemplates.length > 0 && viewMode === "list" && (
            <div className="bg-card border border-border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.name")}</th>
                    <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.status")}</th>
                    <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.category")}</th>
                    <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.updated")}</th>
                    <th className="text-right text-xs font-medium text-muted-foreground px-4 py-3">{t("MyTemplates.table.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTemplates.map((tpl) => (
                    <tr key={tpl.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <FileText className="w-4 h-4 text-primary flex-shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-foreground">{tpl.name}</p>
                            {tpl.description && <p className="text-xs text-muted-foreground mt-0.5">{tpl.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                          tpl.isPublished ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                        }`}>
                          {tpl.isPublished ? t("MyTemplates.status.published") : t("MyTemplates.status.draft")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground capitalize">{tpl.category}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(tpl.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => navigate(`/template-builder?id=${tpl.id}`)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title={t("MyTemplates.tooltips.edit")}>
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDuplicate(tpl.id, tpl.name)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title={t("MyTemplates.tooltips.duplicate")}>
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(tpl.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title={t("MyTemplates.tooltips.delete")}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}