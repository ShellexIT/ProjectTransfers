// pages/TemplateBuilder/MyTemplatesPage.tsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../../components/ui/Sidebar";
import {
  getTemplates,
  deleteTemplate,
  duplicateTemplate,
  publishTemplate,
  unpublishTemplate,
} from "../../api/templateBuilderApi";
import type { TemplateData } from "../../api/templateBuilderApi";
import {
  Plus,
  Search,
  MoreVertical,
  Pencil,
  Copy,
  Trash2,
  Upload,
  FileX,
  FileText,
  Loader2,
  LayoutGrid,
  List,
} from "lucide-react";

export default function MyTemplatesPage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<TemplateData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "published" | "draft">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const data = await getTemplates();
      setTemplates(data);
    } catch (error) {
      console.error("Failed to load templates:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredTemplates = templates.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "published" && t.isPublished) ||
      (filterStatus === "draft" && !t.isPublished);
    return matchesSearch && matchesStatus;
  });

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this template?")) return;
    try {
      setDeleting(id);
      await deleteTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (error) {
      console.error("Failed to delete:", error);
    } finally {
      setDeleting(null);
      setOpenMenuId(null);
    }
  };

  const handleDuplicate = async (id: number, name: string) => {
    try {
      const duplicated = await duplicateTemplate(id, `${name} (copy)`);
      setTemplates((prev) => [duplicated, ...prev]);
    } catch (error) {
      console.error("Failed to duplicate:", error);
    }
    setOpenMenuId(null);
  };

  const handleTogglePublish = async (template: TemplateData) => {
    try {
      const updated = template.isPublished
        ? await unpublishTemplate(template.id)
        : await publishTemplate(template.id);
      setTemplates((prev) => prev.map((t) => (t.id === template.id ? updated : t)));
    } catch (error) {
      console.error("Failed to toggle publish:", error);
    }
    setOpenMenuId(null);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const CATEGORY_LABELS: Record<string, string> = {
    general: "General",
    contract: "Contract",
    invoice: "Invoice",
    letter: "Letter",
    report: "Report",
    proposal: "Proposal",
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />

      <div className="flex-1 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Templates</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create and manage your document templates
            </p>
          </div>
          <button
            onClick={() => navigate("/template-builder")}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center rounded-md border border-border overflow-hidden">
            {(["all", "published", "draft"] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  filterStatus === status
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-md border border-border overflow-hidden">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 transition-colors ${viewMode === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 transition-colors ${viewMode === "list" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <FileX className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-lg font-medium text-foreground">
              {templates.length === 0 ? "No templates yet" : "No matching templates"}
            </p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              {templates.length === 0
                ? "Create your first template to get started"
                : "Try adjusting your search or filters"}
            </p>
            {templates.length === 0 && (
              <button
                onClick={() => navigate("/template-builder")}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Template
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTemplates.map((template) => (
              <div
                key={template.id}
                className="relative border border-border rounded-lg bg-card hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => navigate(`/template-builder?id=${template.id}`)}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-500 flex-shrink-0" />
                      <h3 className="text-sm font-semibold text-foreground truncate">
                        {template.name}
                      </h3>
                    </div>

                    {/* Menu */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === template.id ? null : template.id);
                        }}
                        className="p-1 rounded hover:bg-muted text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openMenuId === template.id && (
                        <div
                          className="absolute right-0 top-8 w-44 bg-card border border-border rounded-md shadow-lg z-20"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => { navigate(`/template-builder?id=${template.id}`); setOpenMenuId(null); }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => handleDuplicate(template.id, template.name)}
                            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted"
                          >
                            <Copy className="w-3.5 h-3.5" /> Duplicate
                          </button>
                          <button
                            onClick={() => handleTogglePublish(template)}
                            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-muted"
                          >
                            {template.isPublished ? (
                              <><FileX className="w-3.5 h-3.5" /> Unpublish</>
                            ) : (
                              <><Upload className="w-3.5 h-3.5" /> Publish</>
                            )}
                          </button>
                          <div className="border-t border-border" />
                          <button
                            onClick={() => handleDelete(template.id)}
                            disabled={deleting === template.id}
                            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                          >
                            {deleting === template.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {template.description && (
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                      {template.description}
                    </p>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        template.isPublished
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
                      }`}
                    >
                      {template.isPublished ? "Published" : "Draft"}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                      {CATEGORY_LABELS[template.category] || template.category}
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-auto">
                      {template.placeholders?.length || 0} fields
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2 border-t border-border text-[11px] text-muted-foreground">
                  Updated {formatDate(template.updatedAt)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* List View */
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Fields</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Updated</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {filteredTemplates.map((template) => (
                  <tr
                    key={template.id}
                    className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => navigate(`/template-builder?id=${template.id}`)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                        <span className="text-sm font-medium text-foreground">{template.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {CATEGORY_LABELS[template.category] || template.category}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {template.placeholders?.length || 0}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          template.isPublished
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
                        }`}
                      >
                        {template.isPublished ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {formatDate(template.updatedAt)}
                    </td>
                    <td className="px-2 py-3">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/template-builder?id=${template.id}`); }}
                        className="p-1 rounded hover:bg-muted text-muted-foreground"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Close menu on outside click */}
      {openMenuId !== null && (
        <div className="fixed inset-0 z-10" onClick={() => setOpenMenuId(null)} />
      )}
    </div>
  );
}