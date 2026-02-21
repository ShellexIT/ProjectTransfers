import { useEffect, useState } from "react";
import {
    FileText,
    Search,
    Shield,
    X,
    Plus,
    User as UserIcon,
    Lock,
    ArrowLeft,
} from "lucide-react";
import {
    getAllDocuments,
    grantDocumentAccess,
    revokeDocumentAccess,
    getDocumentAccessList,
    getAllUsers,
    type DocumentWithOwner,
    type DocumentAccessItem,
    type UserWithStats,
} from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useNavigate } from "react-router-dom";

export default function DocumentAccessControl() {
    const [documents, setDocuments] = useState<DocumentWithOwner[]>([]);
    const [filteredDocs, setFilteredDocs] = useState<DocumentWithOwner[]>([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDoc, setSelectedDoc] = useState<DocumentWithOwner | null>(null);

    // Modal state
    const [accessList, setAccessList] = useState<DocumentAccessItem[]>([]);
    const [allUsers, setAllUsers] = useState<UserWithStats[]>([]);
    const [loadingAccess, setLoadingAccess] = useState(false);
    const [grantUserQuery, setGrantUserQuery] = useState("");
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        fetchDocuments();
    }, []);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredDocs(documents);
        } else {
            const query = searchQuery.toLowerCase();
            const filtered = documents.filter(
                (doc) =>
                    doc.name.toLowerCase().includes(query) ||
                    doc.ownerEmail.toLowerCase().includes(query) ||
                    doc.ownerUsername.toLowerCase().includes(query)
            );
            setFilteredDocs(filtered);
        }
    }, [searchQuery, documents]);

    async function fetchDocuments() {
        try {
            setLoading(true);
            const data = await getAllDocuments(1000, 0); // Fetch up to 1000 docs for now
            setDocuments(data.documents);
            setFilteredDocs(data.documents);
        } catch (err) {
            console.error("Failed to fetch documents:", err);
        } finally {
            setLoading(false);
        }
    }

    async function openAccessModal(doc: DocumentWithOwner) {
        setSelectedDoc(doc);
        setLoadingAccess(true);
        try {
            const [list, users] = await Promise.all([
                getDocumentAccessList(doc.id),
                getAllUsers(),
            ]);
            setAccessList(list);
            setAllUsers(users);
        } catch (err) {
            console.error("Failed to load access details:", err);
            alert("Failed to load access details");
            setSelectedDoc(null);
        } finally {
            setLoadingAccess(false);
        }
    }

    async function handleGrantAccess() {
        if (!selectedDoc || !selectedUserId) return;

        try {
            setProcessing(true);
            await grantDocumentAccess(selectedDoc.id, [selectedUserId]);

            // Refresh list
            const list = await getDocumentAccessList(selectedDoc.id);
            setAccessList(list);
            setSelectedUserId(null); // Reset selection
            setGrantUserQuery("");
        } catch (err) {
            console.error("Failed to grant access:", err);
            alert("Failed to grant access");
        } finally {
            setProcessing(false);
        }
    }

    async function handleRevokeAccess(userId: number) {
        if (!selectedDoc) return;

        if (!window.confirm("Are you sure you want to revoke access?")) return;

        try {
            setProcessing(true);
            await revokeDocumentAccess(selectedDoc.id, userId);

            // Refresh list
            const list = await getDocumentAccessList(selectedDoc.id);
            setAccessList(list);
        } catch (err) {
            console.error("Failed to revoke access:", err);
            alert("Failed to revoke access");
        } finally {
            setProcessing(false);
        }
    }

    // Filter users eligible for access (exclude owner and those who already have access)
    const eligibleUsers = allUsers.filter(user => {
        if (!selectedDoc) return false;
        // Exclude owner
        if (user.id === selectedDoc.userId) return false;
        // Exclude existing access
        if (accessList.some(item => item.userId === user.id)) return false;
        // Filter by search query
        if (grantUserQuery && !user.email.toLowerCase().includes(grantUserQuery.toLowerCase()) &&
            !user.username.toLowerCase().includes(grantUserQuery.toLowerCase())) {
            return false;
        }
        return true;
    });

    return (
        <div className="flex flex-row min-h-screen bg-background text-foreground">
            <Sidebar />
            <div className="flex-1 flex flex-col min-h-screen bg-background">
                <Header />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                    <div className="mb-8">
                        <button
                            onClick={() => navigate("/admin")}
                            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-4 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Admin Dashboard
                        </button>
                        <div className="flex items-center gap-3 mb-2">
                            <Lock className="w-8 h-8 text-blue-600" />
                            <h1 className="text-3xl font-bold text-gray-900">Document Access Control</h1>
                        </div>
                        <p className="text-gray-600">
                            View documents and manage access permissions
                        </p>
                    </div>

                    {/* Search */}
                    <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                            <input
                                type="text"
                                placeholder="Search documents by name or owner..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    {/* Documents Table */}
                    <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        {loading ? (
                            <div className="p-8 text-center text-gray-500">Loading documents...</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Document</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Owner</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredDocs.map((doc) => (
                                            <tr key={doc.id} className="hover:bg-gray-50">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <FileText className="w-5 h-5 text-gray-400 mr-3" />
                                                        <span className="font-medium text-gray-900">{doc.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="text-sm text-gray-900">{doc.ownerDisplayName || doc.ownerUsername}</div>
                                                    <div className="text-xs text-gray-500">{doc.ownerEmail}</div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    {doc.isArchived ? (
                                                        <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-600">Archived</span>
                                                    ) : (
                                                        <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">Active</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                    {new Date(doc.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                                    <button
                                                        onClick={() => openAccessModal(doc)}
                                                        className="text-blue-600 hover:text-blue-900 font-medium text-sm flex items-center justify-end gap-1 ml-auto"
                                                    >
                                                        <Shield className="w-4 h-4" />
                                                        Manage Access
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {filteredDocs.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                                    No documents found
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* Access Management Modal */}
                {selectedDoc && (
                    <div className="fixed inset-0 z-50 overflow-y-auto">
                        <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                            <div className="fixed inset-0 transition-opacity" onClick={() => setSelectedDoc(null)}>
                                <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
                            </div>

                            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>

                            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
                                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="text-lg leading-6 font-medium text-gray-900 flex items-center gap-2">
                                            <Shield className="w-5 h-5 text-blue-600" />
                                            Manage Access: {selectedDoc.name}
                                        </h3>
                                        <button onClick={() => setSelectedDoc(null)} className="text-gray-400 hover:text-gray-500">
                                            <X className="w-6 h-6" />
                                        </button>
                                    </div>

                                    <div className="mt-4">
                                        <h4 className="text-sm font-medium text-gray-700 mb-3">Grant Access</h4>
                                        <div className="flex gap-2 mb-6">
                                            <div className="relative flex-1">
                                                <select
                                                    className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                                                    value={selectedUserId || ""}
                                                    onChange={(e) => setSelectedUserId(Number(e.target.value))}
                                                >
                                                    <option value="">Select a user...</option>
                                                    {eligibleUsers.map(user => (
                                                        <option key={user.id} value={user.id}>
                                                            {user.displayName || user.username} ({user.email})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <button
                                                onClick={handleGrantAccess}
                                                disabled={!selectedUserId || processing}
                                                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                                            >
                                                <Plus className="w-4 h-4 mr-1" /> Grant
                                            </button>
                                        </div>

                                        <h4 className="text-sm font-medium text-gray-700 mb-3">Current Access ({accessList.length})</h4>
                                        <div className="bg-gray-50 rounded-md border border-gray-200 max-h-60 overflow-y-auto">
                                            {loadingAccess ? (
                                                <div className="p-4 text-center text-sm text-gray-500">Loading access data...</div>
                                            ) : accessList.length > 0 ? (
                                                <ul className="divide-y divide-gray-200">
                                                    {accessList.map((item) => (
                                                        <li key={item.id} className="px-4 py-3 flex items-center justify-between">
                                                            <div className="flex items-center">
                                                                <div className="flex-shrink-0 h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center">
                                                                    <UserIcon className="h-4 w-4 text-blue-600" />
                                                                </div>
                                                                <div className="ml-3">
                                                                    <p className="text-sm font-medium text-gray-900">{item.displayName || item.username}</p>
                                                                    <p className="text-xs text-gray-500">{item.userEmail}</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-4">
                                                                <div className="text-xs text-gray-400 text-right">
                                                                    <div>Granted by {item.grantedByUsername || 'Unknown'}</div>
                                                                    <div>{new Date(item.grantedAt).toLocaleDateString()}</div>
                                                                </div>
                                                                <button
                                                                    onClick={() => handleRevokeAccess(item.userId)}
                                                                    disabled={processing}
                                                                    className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50 transition-colors"
                                                                    title="Revoke Access"
                                                                >
                                                                    <XCircle className="w-5 h-5" />
                                                                </button>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <div className="p-8 text-center text-sm text-gray-500">
                                                    No additional users have access to this document.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                                    <button
                                        type="button"
                                        className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                                        onClick={() => setSelectedDoc(null)}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// Icon for revoke button
function XCircle({ className }: { className?: string }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );
}
