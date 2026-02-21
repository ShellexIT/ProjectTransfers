import { useEffect, useRef, useState } from "react";
import {
    FileText, Search, Share2, X, Plus, User as UserIcon,
    ArrowLeft, Download, Trash2, Archive, RotateCcw, AlertTriangle, Eye,
} from "lucide-react";
import {
    getAllDocuments,
    grantDocumentAccess,
    revokeDocumentAccess,
    getDocumentAccessList,
    getAllUsers,
    adminDeleteDocument,
    adminDownloadDocument,
    adminArchiveDocument,
    adminUnarchiveDocument,
    type DocumentWithOwner,
    type DocumentAccessItem,
    type UserWithStats,
} from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useNavigate } from "react-router-dom";
import { useLanguageContext } from "../../context/LanguageContext";

// ── Delete confirmation modal ─────────────────────────────────────────────────
interface DeleteModalProps {
    doc: DocumentWithOwner;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting: boolean;
    t: (key: string) => string;
}
function DeleteModal({ doc, onConfirm, onCancel, isDeleting, t }: DeleteModalProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!isDeleting ? onCancel : undefined} />
            <div className="relative bg-card rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 border border-border">
                <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-foreground">{t("Admin.documents.delete_modal.title")}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {t("Admin.documents.delete_modal.message")}{" "}
                            <span className="font-medium text-foreground break-all">"{doc.name}"</span>?
                            {t("Admin.documents.delete_modal.cannot_undo")}
                        </p>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        onClick={onCancel}
                        disabled={isDeleting}
                        className="px-4 py-2 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                    >
                        {t("Admin.documents.delete_modal.cancel")}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isDeleting}
                        className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors"
                    >
                        {isDeleting ? t("Admin.documents.actions.archiving") : t("Admin.documents.delete_modal.delete")}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── XCircle from inline svg (not in lucide-react v0.x) ────────────────────────
function XCircle({ className }: { className?: string }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function DocumentAccessControl() {
    const [documents, setDocuments] = useState<DocumentWithOwner[]>([]);
    const [filteredDocs, setFilteredDocs] = useState<DocumentWithOwner[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<"all" | "active" | "archived">("all");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const navigate = useNavigate();
    const { t } = useLanguageContext();


    // Action states
    const [actionDocId, setActionDocId] = useState<number | null>(null); // which doc is mid-action

    // Delete modal
    const [deleteTarget, setDeleteTarget] = useState<DocumentWithOwner | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Access modal
    const [selectedDoc, setSelectedDoc] = useState<DocumentWithOwner | null>(null);
    const [accessList, setAccessList] = useState<DocumentAccessItem[]>([]);
    const [allUsers, setAllUsers] = useState<UserWithStats[]>([]);
    const [loadingAccess, setLoadingAccess] = useState(false);
    const [accessError, setAccessError] = useState<string | null>(null);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [processing, setProcessing] = useState(false);
    const [grantUserQuery, setGrantUserQuery] = useState("");

    // Preview modal
    const [previewDoc, setPreviewDoc] = useState<DocumentWithOwner | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => { fetchDocuments(); }, []);

    useEffect(() => {
        let result = documents;

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter((d) =>
                d.name.toLowerCase().includes(q) ||
                d.ownerEmail.toLowerCase().includes(q) ||
                d.ownerUsername.toLowerCase().includes(q) ||
                (d.ownerDisplayName?.toLowerCase().includes(q) ?? false)
            );
        }

        if (filterStatus === "active") {
            result = result.filter(d => !d.isArchived);
        } else if (filterStatus === "archived") {
            result = result.filter(d => d.isArchived);
        }

        if (dateFrom) {
            // "YYYY-MM-DD" parsed with local timezone to prevent T-1 bug
            const [y, m, d] = dateFrom.split("-").map(Number);
            const from = new Date(y, m - 1, d, 0, 0, 0, 0);
            result = result.filter(doc => new Date(doc.createdAt) >= from);
        }

        if (dateTo) {
            const [y, m, d] = dateTo.split("-").map(Number);
            const to = new Date(y, m - 1, d, 23, 59, 59, 999);
            result = result.filter(doc => new Date(doc.createdAt) <= to);
        }

        setFilteredDocs(result);
    }, [searchQuery, filterStatus, dateFrom, dateTo, documents]);

    async function fetchDocuments() {
        try {
            setLoading(true);
            const data = await getAllDocuments(1000, 0);
            setDocuments(data.documents);
            setFilteredDocs(data.documents);
        } catch (err) {
            console.error("Failed to fetch documents:", err);
        } finally {
            setLoading(false);
        }
    }

    // ── Preview ─────────────────────────────────────────────────────────────────
    async function handlePreview(doc: DocumentWithOwner) {
        setPreviewDoc(doc);
        setPreviewLoading(true);
        setPreviewError(null);
        try {
            const { api } = await import("../../api/authApi");
            const response = await api.get(`/api/admin/documents/${doc.id}/download`, {
                responseType: "blob",
            });
            const blob = new Blob([response.data], {
                type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            });
            // Wait a tick so the modal's container ref is mounted
            await new Promise((r) => setTimeout(r, 50));
            if (previewContainerRef.current) {
                previewContainerRef.current.innerHTML = "";
                const { renderAsync } = await import("docx-preview");
                await renderAsync(blob, previewContainerRef.current, undefined, {
                    className: "docx-preview",
                    inWrapper: false,
                });
            }
        } catch (err) {
            console.error("Preview failed:", err);
            setPreviewError(t("Admin.documents.preview_modal.error"));
        } finally {
            setPreviewLoading(false);
        }
    }

    // ── Download ────────────────────────────────────────────────────────────────
    async function handleDownload(doc: DocumentWithOwner) {
        setActionDocId(doc.id);
        try {
            await adminDownloadDocument(doc.id, doc.name);
        } catch (err) {
            console.error("Download failed:", err);
        } finally {
            setActionDocId(null);
        }
    }

    // ── Archive / Restore ───────────────────────────────────────────────────────
    async function handleArchiveToggle(doc: DocumentWithOwner) {
        setActionDocId(doc.id);
        try {
            if (doc.isArchived) {
                await adminUnarchiveDocument(doc.id);
            } else {
                await adminArchiveDocument(doc.id);
            }
            setDocuments((prev) =>
                prev.map((d) => d.id === doc.id ? { ...d, isArchived: !d.isArchived } : d)
            );
        } catch (err) {
            console.error("Archive toggle failed:", err);
        } finally {
            setActionDocId(null);
        }
    }

    // ── Delete ──────────────────────────────────────────────────────────────────
    async function confirmDelete() {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            await adminDeleteDocument(deleteTarget.id);
            setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
            setDeleteTarget(null);
        } catch (err) {
            console.error("Delete failed:", err);
        } finally {
            setIsDeleting(false);
        }
    }

    // ── Access modal ────────────────────────────────────────────────────────────
    async function openAccessModal(doc: DocumentWithOwner) {
        setSelectedDoc(doc);
        setLoadingAccess(true);
        setAccessError(null);
        try {
            const [list, users] = await Promise.all([
                getDocumentAccessList(doc.id),
                getAllUsers(),
            ]);
            setAccessList(list);
            setAllUsers(users);
        } catch (err) {
            console.error("Failed to load access details:", err);
            setAccessError(t("Admin.documents.share_modal.error"));
        } finally {
            setLoadingAccess(false);
        }
    }

    async function handleGrantAccess() {
        if (!selectedDoc || !selectedUserId) return;
        setProcessing(true);
        try {
            await grantDocumentAccess(selectedDoc.id, [selectedUserId]);
            const list = await getDocumentAccessList(selectedDoc.id);
            setAccessList(list);
            setSelectedUserId(null);
            setGrantUserQuery("");
        } catch (err) {
            console.error("Grant access failed:", err);
        } finally {
            setProcessing(false);
        }
    }

    async function handleRevokeAccess(userId: number) {
        if (!selectedDoc) return;
        setProcessing(true);
        try {
            await revokeDocumentAccess(selectedDoc.id, userId);
            const list = await getDocumentAccessList(selectedDoc.id);
            setAccessList(list);
        } catch (err) {
            console.error("Revoke access failed:", err);
        } finally {
            setProcessing(false);
        }
    }

    const eligibleUsers = allUsers.filter((u) => {
        if (!selectedDoc) return false;
        if (u.id === selectedDoc.userId) return false;
        if (accessList.some((a) => a.userId === u.id)) return false;
        if (grantUserQuery &&
            !u.email.toLowerCase().includes(grantUserQuery.toLowerCase()) &&
            !u.username.toLowerCase().includes(grantUserQuery.toLowerCase())) return false;
        return true;
    });

    // Stats
    const totalDocs = documents.length;
    const activeDocs = documents.filter((d) => !d.isArchived).length;
    const archivedDocs = documents.filter((d) => d.isArchived).length;

    // ── Render ──────────────────────────────────────────────────────────────────
    return (
        <div className="flex flex-row h-screen overflow-hidden bg-background text-foreground">
            <Sidebar />

            <div className="flex-1 flex flex-col h-screen overflow-hidden bg-background">
                <Header />

                {/* Non-scrolling chrome */}
                <div className="flex-shrink-0 px-4 sm:px-6 lg:px-8 pt-6 pb-4 space-y-4">
                    {/* Page header */}
                    <div>
                        <button
                            onClick={() => navigate("/admin")}
                            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            {t("Admin.documents.back")}
                        </button>
                        <div className="flex items-center gap-3 mb-1">
                            <FileText className="w-7 h-7 text-blue-600" />
                            <h1 className="text-2xl font-bold text-foreground">{t("Admin.documents.title")}</h1>
                        </div>
                        <p className="text-muted-foreground text-sm">
                            {t("Admin.documents.subtitle")}
                        </p>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-blue-500 border border-border">
                            <p className="text-xs text-muted-foreground">{t("Admin.documents.stats.total")}</p>
                            <p className="text-xl font-bold text-foreground">{totalDocs}</p>
                        </div>
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-green-500 border border-border">
                            <p className="text-xs text-muted-foreground">{t("Admin.documents.stats.active")}</p>
                            <p className="text-xl font-bold text-foreground">{activeDocs}</p>
                        </div>
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-orange-500 border border-border">
                            <p className="text-xs text-muted-foreground">{t("Admin.documents.stats.archived")}</p>
                            <p className="text-xl font-bold text-foreground">{archivedDocs}</p>
                        </div>
                    </div>

                    {/* Search and Filters */}
                    <div className="bg-card rounded-lg shadow-sm p-3 border border-border space-y-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                            <input
                                type="text"
                                placeholder={t("Admin.documents.search_placeholder")}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            {/* Status Filter */}
                            <div className="flex items-center gap-2">
                                <label className="text-sm font-medium text-muted-foreground">
                                    {t("Admin.documents.filters.status")}
                                </label>
                                <select
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value as any)}
                                    className="text-sm border border-border rounded-md px-2 py-1.5 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-transparent cursor-pointer"
                                >
                                    <option value="all">{t("Admin.documents.filters.status_all")}</option>
                                    <option value="active">{t("Admin.documents.filters.status_active")}</option>
                                    <option value="archived">{t("Admin.documents.filters.status_archived")}</option>
                                </select>
                            </div>

                            {/* Date Filter */}
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-muted-foreground">{t("Admin.documents.filters.date_start")}</span>
                                <input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="text-sm border border-border rounded-md px-2 py-1 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-transparent [&::-webkit-calendar-picker-indicator]:dark:invert"
                                />
                                <span className="text-sm font-medium text-muted-foreground ml-2">{t("Admin.documents.filters.date_end")}</span>
                                <input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="text-sm border border-border rounded-md px-2 py-1 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-transparent [&::-webkit-calendar-picker-indicator]:dark:invert"
                                />
                            </div>

                            {/* Clear Filters */}
                            {(filterStatus !== "all" || dateFrom || dateTo || searchQuery) && (
                                <button
                                    onClick={() => {
                                        setSearchQuery("");
                                        setFilterStatus("all");
                                        setDateFrom("");
                                        setDateTo("");
                                    }}
                                    className="text-sm text-blue-500 hover:text-blue-600 font-medium transition-colors ml-auto"
                                >
                                    {t("Admin.documents.filters.clear")}
                                </button>
                            )}
                        </div>
                        {searchQuery && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                Found {filteredDocs.length} {t("Admin.documents.found_count", { count: String(filteredDocs.length) })}
                            </p>
                        )}
                    </div>
                </div>

                {/* Scrollable table */}
                <div className="flex-1 overflow-hidden px-4 sm:px-6 lg:px-8 pb-6 min-h-0">
                    <div className="h-full bg-card rounded-lg shadow-md flex flex-col overflow-hidden border border-border">
                        {loading ? (
                            <div className="flex items-center justify-center flex-1">
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-3" />
                                    <p className="text-sm text-muted-foreground">{t("Admin.documents.loading")}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-y-auto flex-1">
                                <table className="w-full table-fixed divide-y divide-border">
                                    <colgroup>
                                        <col className="w-[30%]" />
                                        <col className="w-[22%]" />
                                        <col className="w-[10%]" />
                                        <col className="w-[11%]" />
                                        <col className="w-[27%]" />
                                    </colgroup>
                                    <thead className="bg-muted sticky top-0 z-10">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.documents.table.document")}</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.documents.table.owner")}</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.documents.table.status")}</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.documents.table.created")}</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.documents.table.actions")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-card divide-y divide-border">
                                        {filteredDocs.map((doc) => {
                                            const isBusy = actionDocId === doc.id;
                                            return (
                                                <tr key={doc.id} className="hover:bg-muted">
                                                    {/* Document */}
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <FileText className="w-4 h-4 flex-shrink-0 text-muted-foreground" />
                                                            <span className="text-sm font-medium text-foreground truncate" title={doc.name}>
                                                                {doc.name}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Owner */}
                                                    <td className="px-4 py-3">
                                                        <div className="text-sm font-medium text-foreground truncate">
                                                            {doc.ownerDisplayName || doc.ownerUsername}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground truncate">{doc.ownerEmail}</div>
                                                    </td>

                                                    {/* Status */}
                                                    <td className="px-4 py-3">
                                                        {doc.isArchived ? (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-orange-500/10 text-orange-500">
                                                                {t("Admin.documents.table.archived")}
                                                            </span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-green-500/10 text-green-500">
                                                                {t("Admin.documents.table.active")}
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Created */}
                                                    <td className="px-4 py-3 text-sm text-muted-foreground">
                                                        <div>{new Date(doc.createdAt).toLocaleDateString()}</div>
                                                        <div className="text-xs text-muted-foreground/60">{new Date(doc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center justify-center gap-1">
                                                            {/* Preview */}
                                                            <button
                                                                onClick={() => handlePreview(doc)}
                                                                disabled={isBusy}
                                                                title={t("Admin.documents.actions.preview")}
                                                                className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-700 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </button>

                                                            {/* Download */}
                                                            <button
                                                                onClick={() => handleDownload(doc)}
                                                                disabled={isBusy}
                                                                title={t("Admin.documents.actions.download")}
                                                                className="p-1.5 rounded hover:bg-blue-50 text-gray-500 hover:text-blue-600 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Download className="w-4 h-4" />
                                                            </button>

                                                            {/* Archive / Restore */}
                                                            <button
                                                                onClick={() => handleArchiveToggle(doc)}
                                                                disabled={isBusy}
                                                                title={doc.isArchived ? t("Admin.documents.actions.restore") : t("Admin.documents.actions.archive")}
                                                                className={`p-1.5 rounded disabled:opacity-40 transition-colors ${doc.isArchived
                                                                    ? "hover:bg-green-50 text-gray-500 hover:text-green-600"
                                                                    : "hover:bg-orange-50 text-gray-500 hover:text-orange-600"
                                                                    }`}
                                                            >
                                                                {doc.isArchived
                                                                    ? <RotateCcw className="w-4 h-4" />
                                                                    : <Archive className="w-4 h-4" />
                                                                }
                                                            </button>

                                                            {/* Share */}
                                                            <button
                                                                onClick={() => openAccessModal(doc)}
                                                                disabled={isBusy}
                                                                title={t("Admin.documents.actions.share")}
                                                                className="p-1.5 rounded hover:bg-blue-50 text-gray-500 hover:text-blue-500 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Share2 className="w-4 h-4" />
                                                            </button>

                                                            {/* Delete */}
                                                            <button
                                                                onClick={() => setDeleteTarget(doc)}
                                                                disabled={isBusy}
                                                                title={t("Admin.documents.actions.delete")}
                                                                className="p-1.5 rounded hover:bg-red-50 text-gray-500 hover:text-red-600 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                {filteredDocs.length === 0 && (
                                    <div className="text-center py-16">
                                        <FileText className="mx-auto h-12 w-12 text-gray-300" />
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            {searchQuery ? t("Admin.documents.table.no_documents") : t("Admin.documents.table.no_documents_empty")}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Preview Modal */}
            {
                previewDoc && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                        <div
                            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                            onClick={() => { if (!previewLoading) setPreviewDoc(null); }}
                        />
                        <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col">
                            {/* Header */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2 truncate">
                                    <Eye className="w-5 h-5 text-gray-500 flex-shrink-0" />
                                    {previewDoc.name}
                                </h3>
                                <button
                                    onClick={() => setPreviewDoc(null)}
                                    className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            {/* Body */}
                            <div className="overflow-y-auto flex-1 p-6">
                                {previewLoading && (
                                    <div className="flex items-center justify-center py-16 text-gray-500">
                                        <span className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mr-3" />
                                        {t("Admin.documents.preview_modal.loading")}
                                    </div>
                                )}
                                {!previewLoading && previewError && (
                                    <div className="text-sm text-red-600 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4" /> {previewError}
                                    </div>
                                )}
                                <div ref={previewContainerRef} className="docx-preview-container" />
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Delete confirmation modal */}
            {
                deleteTarget && (
                    <DeleteModal
                        doc={deleteTarget}
                        isDeleting={isDeleting}
                        onConfirm={confirmDelete}
                        onCancel={() => { if (!isDeleting) setDeleteTarget(null); }}
                        t={t}
                    />
                )
            }

            {/* Access Management Modal */}
            {
                selectedDoc && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                        <div
                            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                            onClick={() => !processing && setSelectedDoc(null)}
                        />
                        <div className="relative bg-card rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col border border-border">
                            {/* Modal header */}
                            <div className="flex justify-between items-center px-6 pt-5 pb-4 border-b border-border">
                                <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                                    <Share2 className="w-5 h-5 text-blue-500" />
                                    {t("Admin.documents.share_modal.title")} — {selectedDoc.name}
                                </h3>
                                <button
                                    onClick={() => setSelectedDoc(null)}
                                    disabled={processing}
                                    className="text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Modal body */}
                            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-5">
                                {/* Access error */}
                                {accessError && (
                                    <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
                                        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                                        {accessError}
                                    </div>
                                )}

                                {/* Owner info */}
                                <div className="flex items-center gap-3 bg-primary/5 rounded-lg px-3 py-2">
                                    <UserIcon className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                    <div className="text-sm">
                                        <span className="text-muted-foreground">{t("Admin.documents.share_modal.owner_label")}{" "}</span>
                                        <span className="font-medium text-foreground">
                                            {selectedDoc.ownerDisplayName || selectedDoc.ownerUsername}
                                        </span>
                                        <span className="text-muted-foreground ml-1">({selectedDoc.ownerEmail})</span>
                                    </div>
                                </div>

                                {/* Grant access */}
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground mb-2">{t("Admin.documents.share_modal.grant_title")}</h4>
                                    <div className="flex gap-2">
                                        <select
                                            className="flex-1 min-w-0 border border-border rounded-lg text-sm py-2 px-3 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
                                            value={selectedUserId || ""}
                                            onChange={(e) => setSelectedUserId(Number(e.target.value) || null)}
                                        >
                                            <option value="">{t("Admin.documents.share_modal.select_user_placeholder")}</option>
                                            {eligibleUsers.map((u) => (
                                                <option key={u.id} value={u.id}>
                                                    {u.displayName || u.username} ({u.email})
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            onClick={handleGrantAccess}
                                            disabled={!selectedUserId || processing}
                                            className="flex-shrink-0 inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                                        >
                                            <Plus className="w-4 h-4" /> {processing ? t("Admin.documents.share_modal.granting") : t("Admin.documents.share_modal.grant_btn")}
                                        </button>
                                    </div>
                                </div>

                                {/* Current access list */}
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground mb-2">
                                        {t("Admin.documents.share_modal.access_list_title", { count: String(accessList.length) })}
                                    </h4>
                                    <div className="bg-muted rounded-lg border border-border max-h-48 overflow-y-auto">
                                        {loadingAccess ? (
                                            <div className="p-4 text-center text-sm text-muted-foreground">{t("Admin.documents.share_modal.loading")}</div>
                                        ) : accessList.length > 0 ? (
                                            <ul className="divide-y divide-border">
                                                {accessList.map((item) => (
                                                    <li key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="flex-shrink-0 h-7 w-7 bg-primary/10 rounded-full flex items-center justify-center">
                                                                <UserIcon className="h-3.5 w-3.5 text-primary" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-medium text-foreground truncate">
                                                                    {item.displayName || item.username}
                                                                </p>
                                                                <p className="text-xs text-muted-foreground truncate">{item.userEmail}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3 flex-shrink-0">
                                                            <div className="text-xs text-muted-foreground text-right hidden sm:block">
                                                                <div>{t("Admin.documents.share_modal.granted_by", { name: item.grantedByUsername || "?" })}</div>
                                                                <div>{new Date(item.grantedAt).toLocaleDateString()}</div>
                                                            </div>
                                                            <button
                                                                onClick={() => handleRevokeAccess(item.userId)}
                                                                disabled={processing}
                                                                title={t("Admin.documents.share_modal.revoke")}
                                                                className="text-destructive/60 hover:text-destructive p-1 rounded-full hover:bg-destructive/10 transition-colors disabled:opacity-50"
                                                            >
                                                                <XCircle className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <div className="p-6 text-center text-sm text-muted-foreground">
                                                {t("Admin.documents.share_modal.no_access")}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Modal footer */}
                            <div className="px-6 py-3 border-t border-border flex justify-end">
                                <button
                                    onClick={() => setSelectedDoc(null)}
                                    disabled={processing}
                                    className="px-4 py-2 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                                >
                                    {t("Admin.documents.share_modal.close")}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
