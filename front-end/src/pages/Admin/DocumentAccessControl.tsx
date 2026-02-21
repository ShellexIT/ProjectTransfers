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
    type DocumentWithOwner,
    type DocumentAccessItem,
    type UserWithStats,
} from "../../api/adminApi";
import { archiveDocument, unarchiveDocument } from "../../api/archiveApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useNavigate } from "react-router-dom";

// ── Delete confirmation modal ─────────────────────────────────────────────────
interface DeleteModalProps {
    doc: DocumentWithOwner;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting: boolean;
}
function DeleteModal({ doc, onConfirm, onCancel, isDeleting }: DeleteModalProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!isDeleting ? onCancel : undefined} />
            <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
                <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-gray-900">Delete Document</h3>
                        <p className="mt-1 text-sm text-gray-600">
                            Are you sure you want to permanently delete{" "}
                            <span className="font-medium text-gray-900 break-all">"{doc.name}"</span>?
                            This action cannot be undone.
                        </p>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        onClick={onCancel}
                        disabled={isDeleting}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isDeleting}
                        className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors"
                    >
                        {isDeleting ? "Deleting…" : "Delete"}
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
    const navigate = useNavigate();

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
        if (!searchQuery.trim()) {
            setFilteredDocs(documents);
        } else {
            const q = searchQuery.toLowerCase();
            setFilteredDocs(
                documents.filter((d) =>
                    d.name.toLowerCase().includes(q) ||
                    d.ownerEmail.toLowerCase().includes(q) ||
                    d.ownerUsername.toLowerCase().includes(q) ||
                    (d.ownerDisplayName?.toLowerCase().includes(q) ?? false)
                )
            );
        }
    }, [searchQuery, documents]);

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
            setPreviewError("Failed to load preview.");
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
                await unarchiveDocument(doc.id);
            } else {
                await archiveDocument(doc.id);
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
            setAccessError("Failed to load share details. Please try again.");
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
                            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-3 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Admin Dashboard
                        </button>
                        <div className="flex items-center gap-3 mb-1">
                            <FileText className="w-7 h-7 text-blue-600" />
                            <h1 className="text-2xl font-bold text-gray-900">Document Management</h1>
                        </div>
                        <p className="text-gray-600 text-sm">
                            View and manage all documents across the system
                        </p>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-blue-500">
                            <p className="text-xs text-gray-600">Total</p>
                            <p className="text-xl font-bold text-gray-900">{totalDocs}</p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-green-500">
                            <p className="text-xs text-gray-600">Active</p>
                            <p className="text-xl font-bold text-gray-900">{activeDocs}</p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-orange-500">
                            <p className="text-xs text-gray-600">Archived</p>
                            <p className="text-xl font-bold text-gray-900">{archivedDocs}</p>
                        </div>
                    </div>

                    {/* Search */}
                    <div className="bg-white rounded-lg shadow-sm p-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                                type="text"
                                placeholder="Search by document name or owner…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        {searchQuery && (
                            <p className="mt-1 text-xs text-gray-500">
                                Found {filteredDocs.length} document(s)
                            </p>
                        )}
                    </div>
                </div>

                {/* Scrollable table */}
                <div className="flex-1 overflow-hidden px-4 sm:px-6 lg:px-8 pb-6 min-h-0">
                    <div className="h-full bg-white rounded-lg shadow-md flex flex-col overflow-hidden">
                        {loading ? (
                            <div className="flex items-center justify-center flex-1">
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-3" />
                                    <p className="text-sm text-gray-500">Loading documents…</p>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-y-auto flex-1">
                                <table className="w-full table-fixed divide-y divide-gray-200">
                                    <colgroup>
                                        <col className="w-[30%]" />
                                        <col className="w-[22%]" />
                                        <col className="w-[10%]" />
                                        <col className="w-[11%]" />
                                        <col className="w-[27%]" />
                                    </colgroup>
                                    <thead className="bg-gray-50 sticky top-0 z-10">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Document</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Owner</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredDocs.map((doc) => {
                                            const isBusy = actionDocId === doc.id;
                                            return (
                                                <tr key={doc.id} className="hover:bg-gray-50">
                                                    {/* Document */}
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <FileText className="w-4 h-4 flex-shrink-0 text-gray-400" />
                                                            <span className="text-sm font-medium text-gray-900 truncate" title={doc.name}>
                                                                {doc.name}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Owner */}
                                                    <td className="px-4 py-3">
                                                        <div className="text-sm font-medium text-gray-900 truncate">
                                                            {doc.ownerDisplayName || doc.ownerUsername}
                                                        </div>
                                                        <div className="text-xs text-gray-500 truncate">{doc.ownerEmail}</div>
                                                    </td>

                                                    {/* Status */}
                                                    <td className="px-4 py-3">
                                                        {doc.isArchived ? (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-orange-100 text-orange-700">
                                                                Archived
                                                            </span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                                                                Active
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Created */}
                                                    <td className="px-4 py-3 text-sm text-gray-500">
                                                        <div>{new Date(doc.createdAt).toLocaleDateString()}</div>
                                                        <div className="text-xs text-gray-400">{new Date(doc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center justify-center gap-1">
                                                            {/* Preview */}
                                                            <button
                                                                onClick={() => handlePreview(doc)}
                                                                disabled={isBusy}
                                                                title="Preview"
                                                                className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-700 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </button>

                                                            {/* Download */}
                                                            <button
                                                                onClick={() => handleDownload(doc)}
                                                                disabled={isBusy}
                                                                title="Download"
                                                                className="p-1.5 rounded hover:bg-blue-50 text-gray-500 hover:text-blue-600 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Download className="w-4 h-4" />
                                                            </button>

                                                            {/* Archive / Restore */}
                                                            <button
                                                                onClick={() => handleArchiveToggle(doc)}
                                                                disabled={isBusy}
                                                                title={doc.isArchived ? "Restore" : "Archive"}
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
                                                                title="Share"
                                                                className="p-1.5 rounded hover:bg-blue-50 text-gray-500 hover:text-blue-500 disabled:opacity-40 transition-colors"
                                                            >
                                                                <Share2 className="w-4 h-4" />
                                                            </button>

                                                            {/* Delete */}
                                                            <button
                                                                onClick={() => setDeleteTarget(doc)}
                                                                disabled={isBusy}
                                                                title="Delete"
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
                                        <p className="mt-2 text-sm text-gray-500">
                                            {searchQuery ? "No documents match your search" : "No documents found"}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Preview Modal */}
            {previewDoc && (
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
                                    Loading preview…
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
            )}

            {/* Delete confirmation modal */}
            {deleteTarget && (
                <DeleteModal
                    doc={deleteTarget}
                    isDeleting={isDeleting}
                    onConfirm={confirmDelete}
                    onCancel={() => { if (!isDeleting) setDeleteTarget(null); }}
                />
            )}

            {/* Access Management Modal */}
            {selectedDoc && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => !processing && setSelectedDoc(null)}
                    />
                    <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
                        {/* Modal header */}
                        <div className="flex justify-between items-center px-6 pt-5 pb-4 border-b border-gray-100">
                            <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                <Share2 className="w-5 h-5 text-blue-500" />
                                Share — {selectedDoc.name}
                            </h3>
                            <button
                                onClick={() => setSelectedDoc(null)}
                                disabled={processing}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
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
                            <div className="flex items-center gap-3 bg-blue-50 rounded-lg px-3 py-2">
                                <UserIcon className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                <div className="text-sm">
                                    <span className="text-gray-500">Owner: </span>
                                    <span className="font-medium text-gray-900">
                                        {selectedDoc.ownerDisplayName || selectedDoc.ownerUsername}
                                    </span>
                                    <span className="text-gray-500 ml-1">({selectedDoc.ownerEmail})</span>
                                </div>
                            </div>

                            {/* Grant access */}
                            <div>
                                <h4 className="text-sm font-semibold text-gray-700 mb-2">Grant Access</h4>
                                <div className="flex gap-2">
                                    <select
                                        className="flex-1 min-w-0 border border-gray-300 rounded-lg text-sm py-2 px-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        value={selectedUserId || ""}
                                        onChange={(e) => setSelectedUserId(Number(e.target.value) || null)}
                                    >
                                        <option value="">Select a user…</option>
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
                                        <Plus className="w-4 h-4" /> Grant
                                    </button>
                                </div>
                            </div>

                            {/* Current access list */}
                            <div>
                                <h4 className="text-sm font-semibold text-gray-700 mb-2">
                                    Users with Access ({accessList.length})
                                </h4>
                                <div className="bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-y-auto">
                                    {loadingAccess ? (
                                        <div className="p-4 text-center text-sm text-gray-500">Loading…</div>
                                    ) : accessList.length > 0 ? (
                                        <ul className="divide-y divide-gray-200">
                                            {accessList.map((item) => (
                                                <li key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                                            <UserIcon className="h-3.5 w-3.5 text-blue-600" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-medium text-gray-900 truncate">
                                                                {item.displayName || item.username}
                                                            </p>
                                                            <p className="text-xs text-gray-500 truncate">{item.userEmail}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 flex-shrink-0">
                                                        <div className="text-xs text-gray-400 text-right hidden sm:block">
                                                            <div>By {item.grantedByUsername || "Unknown"}</div>
                                                            <div>{new Date(item.grantedAt).toLocaleDateString()}</div>
                                                        </div>
                                                        <button
                                                            onClick={() => handleRevokeAccess(item.userId)}
                                                            disabled={processing}
                                                            title="Revoke Access"
                                                            className="text-red-400 hover:text-red-600 p-1 rounded-full hover:bg-red-50 transition-colors disabled:opacity-50"
                                                        >
                                                            <XCircle className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <div className="p-6 text-center text-sm text-gray-500">
                                            No additional users have access to this document.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Modal footer */}
                        <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
                            <button
                                onClick={() => setSelectedDoc(null)}
                                disabled={processing}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
