import { useEffect, useState } from "react";
import { Users, Search, Shield, User as UserIcon, CheckCircle, XCircle, ArrowLeft, AlertTriangle, ChevronDown } from "lucide-react";
import {
    getAllUsers,
    updateUserRole,
    type UserWithStats,
} from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "../../context/authContext";

// ── Custom confirmation modal ──────────────────────────────────────────────────
interface ConfirmModalProps {
    targetUser: UserWithStats;
    newRole: "admin" | "user";
    isUpdating: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

function ConfirmRoleModal({ targetUser, newRole, isUpdating, onConfirm, onCancel }: ConfirmModalProps) {
    const promoting = newRole === "admin";
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={!isUpdating ? onCancel : undefined}
            />
            {/* Dialog */}
            <div className="relative bg-card rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 border border-border">
                <div className="flex items-start gap-4">
                    <div className={`flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center ${promoting ? "bg-purple-100" : "bg-orange-100"}`}>
                        <AlertTriangle className={`w-5 h-5 ${promoting ? "text-purple-600" : "text-orange-600"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-foreground">
                            {promoting ? "Promote to Admin" : "Demote to User"}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Are you sure you want to change{" "}
                            <span className="font-medium text-foreground">
                                {targetUser.displayName || targetUser.username}
                            </span>
                            's role to{" "}
                            <span className={`font-semibold ${promoting ? "text-purple-700" : "text-gray-700"}`}>
                                {promoting ? "Admin" : "User"}
                            </span>
                            ?{" "}
                            {promoting
                                ? "This grants full administrative access."
                                : "This will revoke administrative privileges."}
                        </p>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        onClick={onCancel}
                        disabled={isUpdating}
                        className="px-4 py-2 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isUpdating}
                        className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-60 transition-colors ${promoting
                            ? "bg-purple-600 hover:bg-purple-700"
                            : "bg-orange-500 hover:bg-orange-600"
                            }`}
                    >
                        {isUpdating ? "Updating…" : promoting ? "Promote" : "Demote"}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function UserManagement() {
    const [users, setUsers] = useState<UserWithStats[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<UserWithStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);

    // Modal state
    const [pendingUser, setPendingUser] = useState<UserWithStats | null>(null);
    const [pendingRole, setPendingRole] = useState<"admin" | "user">("user");

    const navigate = useNavigate();
    const { user: currentUser } = useAuthContext();

    useEffect(() => { fetchUsers(); }, []);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredUsers(users);
        } else {
            const q = searchQuery.toLowerCase();
            setFilteredUsers(
                users.filter(
                    (u) =>
                        u.email.toLowerCase().includes(q) ||
                        u.username.toLowerCase().includes(q) ||
                        u.displayName?.toLowerCase().includes(q)
                )
            );
        }
    }, [searchQuery, users]);

    async function fetchUsers() {
        try {
            setLoading(true);
            const data = await getAllUsers();
            setUsers(data);
            setFilteredUsers(data);
        } catch (err) {
            console.error("Failed to fetch users:", err);
            setError("Failed to load users");
        } finally {
            setLoading(false);
        }
    }

    function requestRoleChange(user: UserWithStats) {
        setPendingUser(user);
        setPendingRole(user.role === "admin" ? "user" : "admin");
    }

    async function confirmRoleChange() {
        if (!pendingUser) return;
        try {
            setUpdatingUserId(pendingUser.id);
            await updateUserRole(pendingUser.id, pendingRole);
            setUsers((prev) =>
                prev.map((u) =>
                    u.id === pendingUser.id ? { ...u, role: pendingRole } : u
                )
            );
        } catch (err) {
            console.error("Failed to update user role:", err);
        } finally {
            setUpdatingUserId(null);
            setPendingUser(null);
        }
    }

    function cancelRoleChange() {
        if (updatingUserId !== null) return; // don't dismiss while request is in flight
        setPendingUser(null);
    }

    // ── Loading / error states ─────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="flex flex-row h-screen overflow-hidden bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col h-screen overflow-hidden bg-background">
                    <Header />
                    <div className="flex items-center justify-center flex-1">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                            <p className="text-muted-foreground">Loading users...</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-row h-screen overflow-hidden bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col h-screen overflow-hidden bg-background">
                    <Header />
                    <div className="flex items-center justify-center flex-1">
                        <div className="text-center">
                            <Users className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <p className="text-red-600 text-lg">{error}</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── Main render ────────────────────────────────────────────────────────────
    return (
        <div className="flex flex-row h-screen overflow-hidden bg-background text-foreground">
            <Sidebar />

            {/* Right-hand column: header + non-scrolling chrome + scrollable table */}
            <div className="flex-1 flex flex-col h-screen overflow-hidden bg-background">
                <Header />

                {/* Non-scrolling chrome: page title, stats, search */}
                <div className="flex-shrink-0 px-4 sm:px-6 lg:px-8 pt-6 pb-4 space-y-4">
                    {/* Page Header */}
                    <div>
                        <button
                            onClick={() => navigate("/admin")}
                            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Admin Dashboard
                        </button>
                        <div className="flex items-center gap-3 mb-1">
                            <Users className="w-7 h-7 text-blue-600" />
                            <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                        </div>
                        <p className="text-muted-foreground text-sm">
                            Manage user roles and permissions across the system
                        </p>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-blue-500 border border-border">
                            <p className="text-xs text-muted-foreground">Total Users</p>
                            <p className="text-xl font-bold text-foreground">{users.length}</p>
                        </div>
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-purple-500 border border-border">
                            <p className="text-xs text-muted-foreground">Administrators</p>
                            <p className="text-xl font-bold text-foreground">
                                {users.filter((u) => u.role === "admin").length}
                            </p>
                        </div>
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-green-500 border border-border">
                            <p className="text-xs text-muted-foreground">Regular Users</p>
                            <p className="text-xl font-bold text-foreground">
                                {users.filter((u) => u.role === "user").length}
                            </p>
                        </div>
                        <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-orange-500 border border-border">
                            <p className="text-xs text-muted-foreground">Azure AD Users</p>
                            <p className="text-xl font-bold text-foreground">
                                {users.filter((u) => u.authProvider === "azure_ad").length}
                            </p>
                        </div>
                    </div>

                    {/* Search */}
                    <div className="bg-card rounded-lg shadow-sm p-3 border border-border">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                            <input
                                type="text"
                                placeholder="Search by email, username, or display name…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
                            />
                        </div>
                        {searchQuery && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                Found {filteredUsers.length} user(s)
                            </p>
                        )}
                    </div>
                </div>

                {/* Scrollable table — takes all remaining height */}
                <div className="flex-1 overflow-hidden px-4 sm:px-6 lg:px-8 pb-6 min-h-0">
                    <div className="h-full bg-card rounded-lg shadow-md flex flex-col overflow-hidden border border-border">
                        <div className="overflow-y-auto flex-1">
                            <table className="w-full table-fixed divide-y divide-border">
                                <colgroup>
                                    <col className="w-[32%]" />
                                    <col className="w-[13%]" />
                                    <col className="w-[22%]" />
                                    <col className="w-[10%]" />
                                    <col className="w-[13%]" />
                                </colgroup>
                                <thead className="bg-muted sticky top-0 z-10">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">User</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Auth</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Docs</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-card divide-y divide-border">
                                    {filteredUsers.map((user) => {
                                        const isSelf = currentUser?.id === user.id;
                                        return (
                                            <tr key={user.id} className={`${isSelf ? "opacity-50 pointer-events-none" : "hover:bg-muted"}`}>
                                                {/* User */}
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="flex-shrink-0 h-8 w-8 bg-muted rounded-full flex items-center justify-center">
                                                            <UserIcon className="h-4 w-4 text-muted-foreground" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-sm font-medium text-foreground truncate">
                                                                    {user.displayName || user.username}
                                                                </span>
                                                                {isSelf && (
                                                                    <span className="text-xs font-semibold text-muted-foreground border border-border rounded px-1 py-px">You</span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Auth */}
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={`px-2 py-0.5 inline-flex text-xs leading-5 font-semibold rounded-full ${user.authProvider === "azure_ad"
                                                                ? "bg-blue-500/10 text-blue-500"
                                                                : "bg-muted text-muted-foreground"
                                                            }`}
                                                    >
                                                        {user.authProvider === "azure_ad" ? "Azure AD" : "Local"}
                                                    </span>
                                                </td>

                                                {/* Role — clickable badge; disabled for self */}
                                                <td className="px-4 py-3">
                                                    <button
                                                        onClick={() => requestRoleChange(user)}
                                                        disabled={isSelf || updatingUserId === user.id}
                                                        title={user.role === "admin" ? "Click to demote to User" : "Click to promote to Admin"}
                                                        className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${user.role === "admin"
                                                                ? "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
                                                                : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"
                                                            }`}
                                                    >
                                                        {updatingUserId === user.id ? (
                                                            <span className="animate-pulse">Updating…</span>
                                                        ) : user.role === "admin" ? (
                                                            <>
                                                                <Shield className="w-3 h-3 flex-shrink-0" />
                                                                Admin
                                                                <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" />
                                                            </>
                                                        ) : (
                                                            <>
                                                                User
                                                                <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" />
                                                            </>
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Docs */}
                                                <td className="px-4 py-3 text-sm text-muted-foreground">
                                                    {user.documentCount || 0}
                                                </td>

                                                {/* Status */}
                                                <td className="px-4 py-3">
                                                    {user.emailVerified ? (
                                                        <span className="flex items-center gap-1 text-green-600 text-sm">
                                                            <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                                                            Verified
                                                        </span>
                                                    ) : (
                                                        <span className="flex items-center gap-1 text-orange-600 text-sm">
                                                            <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
                                                            Unverified
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {filteredUsers.length === 0 && (
                                <div className="text-center py-16">
                                    <Users className="mx-auto h-12 w-12 text-muted-foreground/40" />
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        {searchQuery ? "No users match your search" : "No users found"}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Custom confirmation modal */}
            {pendingUser && (
                <ConfirmRoleModal
                    targetUser={pendingUser}
                    newRole={pendingRole}
                    isUpdating={updatingUserId === pendingUser.id}
                    onConfirm={confirmRoleChange}
                    onCancel={cancelRoleChange}
                />
            )}
        </div>
    );
}
