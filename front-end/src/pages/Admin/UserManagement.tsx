import { useEffect, useState, useRef } from "react";
import { Users, Search, Shield, User as UserIcon, CheckCircle, XCircle, ArrowLeft, AlertTriangle, ChevronDown, History } from "lucide-react";
import {
    getAllUsers,
    updateUserRole,
    getUserRoleAuditLogs,
    type UserWithStats,
    type RoleAuditLog,
} from "../../api/adminApi";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "../../context/authContext";
import { useLanguageContext } from "../../context/LanguageContext";

// ── Custom confirmation modal ──────────────────────────────────────────────────
interface ConfirmModalProps {
    targetUser: UserWithStats;
    newRole: "admin" | "user" | "superadmin";
    isUpdating: boolean;
    onConfirm: () => void;
    onCancel: () => void;
    // eslint-disable-next-line no-unused-vars
    t: (key: string) => string;
}

function ConfirmRoleModal({ targetUser, newRole, isUpdating, onConfirm, onCancel, t }: ConfirmModalProps) {
    const isPromotingToSuperadmin = newRole === "superadmin";
    const isPromotingToAdmin = targetUser.role === "user" && newRole === "admin";
    const isDemotingToAdmin = targetUser.role === "superadmin" && newRole === "admin";

    let title = "";
    let btnText = "";
    let btnLoadingText = "";
    let descText = "";
    let targetRoleText = "";
    let iconBg = "bg-orange-100";
    let iconText = "text-orange-600";
    let btnBg = "bg-orange-500 hover:bg-orange-600";

    if (isPromotingToSuperadmin) {
        title = t("Admin.users.role_modal.promote_superadmin_title");
        btnText = t("Admin.users.role_modal.promote_superadmin_btn");
        btnLoadingText = t("Admin.users.role_modal.promoting_superadmin");
        descText = t("Admin.users.role_modal.this_grants_superadmin");
        targetRoleText = t("Admin.users.table.role_superadmin");
        iconBg = "bg-purple-100";
        iconText = "text-purple-600";
        btnBg = "bg-purple-600 hover:bg-purple-700";
    } else if (isPromotingToAdmin) {
        title = t("Admin.users.role_modal.promote_title");
        btnText = t("Admin.users.role_modal.promote_btn");
        btnLoadingText = t("Admin.users.role_modal.promoting");
        descText = t("Admin.users.role_modal.this_grants");
        targetRoleText = t("Admin.users.table.role_admin");
        iconBg = "bg-purple-100";
        iconText = "text-purple-600";
        btnBg = "bg-purple-600 hover:bg-purple-700";
    } else if (isDemotingToAdmin) {
        title = t("Admin.users.role_modal.demote_admin_title");
        btnText = t("Admin.users.role_modal.demote_admin_btn");
        btnLoadingText = t("Admin.users.role_modal.demoting_admin");
        descText = t("Admin.users.role_modal.this_removes_superadmin");
        targetRoleText = t("Admin.users.table.role_admin");
    } else {
        // Demoting to User
        title = t("Admin.users.role_modal.demote_title");
        btnText = t("Admin.users.role_modal.demote_btn");
        btnLoadingText = t("Admin.users.role_modal.demoting");
        descText = t("Admin.users.role_modal.this_removes");
        targetRoleText = t("Admin.users.table.role_user");
    }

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
                    <div className={`flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center ${iconBg}`}>
                        <AlertTriangle className={`w-5 h-5 ${iconText}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-foreground">
                            {title}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {t("Admin.users.role_modal.confirm_text")}{" "}
                            <span className="font-medium text-foreground">
                                {targetUser.displayName || targetUser.username}
                            </span>
                            {" "}{t("Admin.users.role_modal.role_to")}{" "}
                            <span className={`font-semibold ${iconText}`}>
                                {targetRoleText}
                            </span>
                            ?{" "}
                            {descText}
                        </p>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        onClick={onCancel}
                        disabled={isUpdating}
                        className="px-4 py-2 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                    >
                        {t("Admin.users.role_modal.cancel")}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isUpdating}
                        className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-60 transition-colors ${btnBg}`}
                    >
                        {isUpdating ? btnLoadingText : btnText}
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
    const [pendingRole, setPendingRole] = useState<"admin" | "user" | "superadmin">("user");
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    // Dropdown state
    const [dropdownOpenForUserId, setDropdownOpenForUserId] = useState<number | null>(null);
    const dropdownRef = useRef<HTMLDivElement | null>(null);
    // Role audit log state
    const [showAuditLog, setShowAuditLog] = useState(false);
    const [auditLogs, setAuditLogs] = useState<RoleAuditLog[]>([]);
    const [auditLoading, setAuditLoading] = useState(false);

    const navigate = useNavigate();
    const { user: currentUser } = useAuthContext();
    const { t } = useLanguageContext();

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

    useEffect(() => {
        if (errorMsg) {
            const timer = setTimeout(() => setErrorMsg(null), 10000);
            return () => clearTimeout(timer);
        }
    }, [errorMsg]);

    // Close dropdown on outside click
    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDropdownOpenForUserId(null);
            }
        }
        if (dropdownOpenForUserId !== null) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [dropdownOpenForUserId]);

    async function fetchUsers() {
        try {
            setLoading(true);
            const data = await getAllUsers();
            setUsers(data);
            setFilteredUsers(data);
        } catch (err) {
            console.error("Failed to fetch users:", err);
            setError(t("Admin.users.loading"));
        } finally {
            setLoading(false);
        }
    }

    async function fetchAuditLogs() {
        if (showAuditLog) { setShowAuditLog(false); return; }
        setAuditLoading(true);
        try {
            const { logs } = await getUserRoleAuditLogs(100, 0);
            setAuditLogs(logs);
            setShowAuditLog(true);
        } catch (err) {
            console.error("Failed to fetch role audit logs:", err);
        } finally {
            setAuditLoading(false);
        }
    }

    function openRoleDropdown(user: UserWithStats) {
        if (currentUser?.role !== "superadmin") {
            setErrorMsg(t("Admin.users.no_privilege_error") || "You do not have the required privileges to change user roles.");
            return;
        }
        setDropdownOpenForUserId(prev => prev === user.id ? null : user.id);
    }

    function requestRoleChange(user: UserWithStats, targetRole: "admin" | "user" | "superadmin") {
        setDropdownOpenForUserId(null);
        if (targetRole === user.role) return; // no-op if same role
        setPendingUser(user);
        setPendingRole(targetRole);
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
            <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background text-foreground items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-muted-foreground">{t("Admin.users.loading")}</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background text-foreground items-center justify-center">
                <div className="text-center">
                    <Users className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <p className="text-red-600 text-lg">{error}</p>
                </div>
            </div>
        );
    }

    // ── Main render ────────────────────────────────────────────────────────────
    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background text-foreground">
            {/* Non-scrolling chrome: page title, stats, search */}
            <div className="flex-shrink-0 px-4 sm:px-6 lg:px-8 pt-6 pb-4 space-y-4">
                {/* Page Header */}
                <div>
                    <button
                        onClick={() => navigate("/admin")}
                        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        {t("Admin.users.back")}
                    </button>
                    <div className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-3">
                            <Users className="w-7 h-7 text-blue-600" />
                            <h1 className="text-2xl font-bold text-foreground">{t("Admin.users.title")}</h1>
                        </div>
                        <button
                            onClick={fetchAuditLogs}
                            disabled={auditLoading}
                            className={`flex items-center gap-2 px-3 py-1.5 text-sm border rounded-md transition-colors ${showAuditLog
                                    ? "bg-secondary text-secondary-foreground border-border"
                                    : "bg-transparent text-foreground border-border hover:bg-secondary/50"
                                }`}
                        >
                            {auditLoading ? (
                                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <History className="w-4 h-4" />
                            )}
                            {showAuditLog ? t("Admin.users.hide_role_history_btn") : t("Admin.users.role_history_btn")}
                        </button>
                    </div>
                    <p className="text-muted-foreground text-sm">
                        {t("Admin.users.subtitle")}
                    </p>
                </div>

                {/* Error message toast/banner for privileges */}
                {errorMsg && (
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded-md animate-in fade-in slide-in-from-top-2">
                        <div className="flex items-center">
                            <AlertTriangle className="h-5 w-5 text-red-500 mr-2" />
                            <p className="text-sm text-red-700">{errorMsg}</p>
                            <button
                                onClick={() => setErrorMsg(null)}
                                className="ml-auto text-red-400 hover:text-red-500"
                            >
                                <XCircle className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-blue-500 border border-border">
                        <p className="text-xs text-muted-foreground">{t("Admin.users.stats.total")}</p>
                        <p className="text-xl font-bold text-foreground">{users.length}</p>
                    </div>
                    <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-purple-500 border border-border">
                        <p className="text-xs text-muted-foreground">{t("Admin.users.stats.admins")}</p>
                        <p className="text-xl font-bold text-foreground">
                            {users.filter((u) => u.role === "admin").length}
                        </p>
                    </div>
                    <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-green-500 border border-border">
                        <p className="text-xs text-muted-foreground">{t("Admin.users.stats.regular")}</p>
                        <p className="text-xl font-bold text-foreground">
                            {users.filter((u) => u.role === "user").length}
                        </p>
                    </div>
                    <div className="bg-card rounded-lg shadow-sm p-3 border-l-4 border-orange-500 border border-border">
                        <p className="text-xs text-muted-foreground">{t("Admin.users.stats.azure")}</p>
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
                            placeholder={t("Admin.users.search_placeholder")}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>
                    {searchQuery && (
                        <p className="mt-1 text-xs text-muted-foreground">
                            Found {filteredUsers.length} {t("Admin.users.found_count", { count: String(filteredUsers.length) })}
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
                                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.users.table.user")}</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.users.table.auth")}</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.users.table.role")}</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.users.table.docs")}</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("Admin.users.table.status")}</th>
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
                                                                <span className="text-xs font-semibold text-muted-foreground border border-border rounded px-1 py-px">{t("Admin.users.table.you_badge")}</span>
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
                                                    {user.authProvider === "azure_ad" ? t("Admin.users.table.azure_ad") : t("Admin.users.table.local")}
                                                </span>
                                            </td>

                                            {/* Role — dropdown for superadmin, read-only badge for admin */}
                                            <td className="px-4 py-3">
                                                <div className="relative" ref={dropdownOpenForUserId === user.id ? dropdownRef : null}>
                                                    <button
                                                        onClick={() => openRoleDropdown(user)}
                                                        disabled={isSelf || updatingUserId === user.id}
                                                        title={
                                                            currentUser?.role !== "superadmin"
                                                                ? "You need superadmin privileges to change roles"
                                                                : "Click to change role"
                                                        }
                                                        className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${user.role === "superadmin"
                                                                ? "bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
                                                                : user.role === "admin"
                                                                    ? "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
                                                                    : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"
                                                            }`}
                                                    >
                                                        {updatingUserId === user.id ? (
                                                            <span className="animate-pulse">Updating…</span>
                                                        ) : user.role === "superadmin" ? (
                                                            <>
                                                                <Shield className="w-3 h-3 flex-shrink-0" />
                                                                Superadmin
                                                                <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" />
                                                            </>
                                                        ) : user.role === "admin" ? (
                                                            <>
                                                                <Shield className="w-3 h-3 flex-shrink-0" />
                                                                {t("Admin.users.table.role_admin")}
                                                                <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" />
                                                            </>
                                                        ) : (
                                                            <>
                                                                {t("Admin.users.table.role_user")}
                                                                <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-60" />
                                                            </>
                                                        )}
                                                    </button>

                                                    {/* Dropdown menu */}
                                                    {dropdownOpenForUserId === user.id && (
                                                        <div className="absolute left-0 top-full mt-1 z-50 min-w-[140px] bg-popover border border-border rounded-lg shadow-lg py-1 text-sm">
                                                            {(["user", "admin", "superadmin"] as const).map((role) => (
                                                                <button
                                                                    key={role}
                                                                    onClick={() => requestRoleChange(user, role)}
                                                                    className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-muted ${user.role === role
                                                                            ? "font-semibold text-foreground"
                                                                            : "text-muted-foreground"
                                                                        }`}
                                                                >
                                                                    {role === "superadmin" || role === "admin" ? (
                                                                        <Shield className="w-3 h-3 flex-shrink-0" />
                                                                    ) : (
                                                                        <UserIcon className="w-3 h-3 flex-shrink-0" />
                                                                    )}
                                                                    <span className="capitalize">{role}</span>
                                                                    {user.role === role && (
                                                                        <span className="ml-auto text-xs text-muted-foreground">(current)</span>
                                                                    )}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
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
                                                        {t("Admin.users.status.active")}
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-1 text-orange-600 text-sm">
                                                        <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
                                                        {t("Admin.users.status.inactive")}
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
                                    {searchQuery ? t("Admin.users.table.no_users") : t("Admin.users.table.no_users_empty")}
                                </p>
                            </div>
                        )}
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
                    t={t}
                />
            )}

            {/* Role Audit Log slide-over panel */}
            {showAuditLog && (
                <div className="fixed inset-y-0 right-0 w-full sm:w-[420px] bg-card border-l border-border shadow-2xl z-40 flex flex-col">
                    {/* Panel header */}
                    <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
                        <div className="flex items-center gap-2">
                            <History className="w-5 h-5 text-primary" />
                            <h2 className="font-semibold text-lg text-foreground">{t("Admin.users.role_history_title")}</h2>
                        </div>
                        <button
                            onClick={() => setShowAuditLog(false)}
                            className="text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <XCircle className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Log entries */}
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                        {auditLogs.length === 0 ? (
                            <div className="text-center py-16">
                                <History className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                                <p className="text-sm text-muted-foreground">{t("Admin.users.role_history_empty")}</p>
                            </div>
                        ) : (
                            auditLogs.map((log) => (
                                <div key={log.id} className="bg-background border border-border rounded-lg p-4 text-sm space-y-2">
                                    {/* Who was changed */}
                                    <div className="flex items-center gap-2 font-medium text-foreground">
                                        <UserIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                        <span className="truncate">{log.userDisplayName || log.userUsername}</span>
                                        <span className="text-muted-foreground text-xs truncate">({log.userEmail})</span>
                                    </div>
                                    {/* Old → New role */}
                                    <div className="flex items-center gap-2">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${log.oldRole === "superadmin"
                                                ? "bg-amber-500/10 text-amber-600"
                                                : log.oldRole === "admin"
                                                    ? "bg-purple-500/10 text-purple-500"
                                                    : "bg-muted text-muted-foreground"
                                            }`}>
                                            {log.oldRole}
                                        </span>
                                        <span className="text-muted-foreground text-xs">→</span>
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${log.newRole === "superadmin"
                                                ? "bg-amber-500/10 text-amber-600"
                                                : log.newRole === "admin"
                                                    ? "bg-purple-500/10 text-purple-500"
                                                    : "bg-muted text-muted-foreground"
                                            }`}>
                                            {log.newRole}
                                        </span>
                                    </div>
                                    {/* Who changed + when */}
                                    <div className="text-xs text-muted-foreground flex items-center justify-between">
                                        <span>{t("Admin.users.role_history_by")} <span className="text-foreground font-medium">{log.changedByUsername}</span></span>
                                        <span title={new Date(log.changedAt).toLocaleString()}>
                                            {new Date(log.changedAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
