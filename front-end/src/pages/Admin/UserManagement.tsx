import { useEffect, useState } from "react";
import { Users, Search, Shield, User as UserIcon, CheckCircle, XCircle, ArrowLeft } from "lucide-react";
import {
    getAllUsers,
    updateUserRole,
    type UserWithStats,
} from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useNavigate } from "react-router-dom";

export default function UserManagement() {
    const [users, setUsers] = useState<UserWithStats[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<UserWithStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        fetchUsers();
    }, []);

    useEffect(() => {
        // Filter users based on search query
        if (!searchQuery.trim()) {
            setFilteredUsers(users);
        } else {
            const query = searchQuery.toLowerCase();
            const filtered = users.filter(
                (user) =>
                    user.email.toLowerCase().includes(query) ||
                    user.username.toLowerCase().includes(query) ||
                    user.displayName?.toLowerCase().includes(query)
            );
            setFilteredUsers(filtered);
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

    async function handleRoleToggle(userId: number, currentRole: string) {
        const newRole = currentRole === "admin" ? "user" : "admin";

        const confirmed = window.confirm(
            `Are you sure you want to change this user's role to ${newRole.toUpperCase()}?`
        );

        if (!confirmed) return;

        try {
            setUpdatingUserId(userId);
            await updateUserRole(userId, newRole as "admin" | "user");

            // Update local state
            setUsers((prev) =>
                prev.map((user) =>
                    user.id === userId ? { ...user, role: newRole } : user
                )
            );
        } catch (err) {
            console.error("Failed to update user role:", err);
            alert("Failed to update user role. " + (err instanceof Error ? err.message : ""));
        } finally {
            setUpdatingUserId(null);
        }
    }

    if (loading) {
        return (
            <div className="flex flex-row min-h-screen bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col min-h-screen bg-background">
                    <Header />
                    <div className="flex items-center justify-center h-[80vh]">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                            <p className="text-gray-600">Loading users...</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-row min-h-screen bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col min-h-screen bg-background">
                    <Header />
                    <div className="flex items-center justify-center h-[80vh]">
                        <div className="text-center">
                            <Users className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <p className="text-red-600 text-lg">{error}</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-row min-h-screen bg-background text-foreground">
            <Sidebar />
            <div className="flex-1 flex flex-col min-h-screen bg-background">
                <Header />
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                    {/* Page Header */}
                    <div className="mb-8">
                        <button
                            onClick={() => navigate("/admin")}
                            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-4 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Admin Dashboard
                        </button>
                        <div className="flex items-center gap-3 mb-2">
                            <Users className="w-8 h-8 text-blue-600" />
                            <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
                        </div>
                        <p className="text-gray-600">
                            Manage user roles and permissions across the system
                        </p>
                    </div>

                    {/* Stats Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white rounded-lg shadow-sm p-4 border-l-4 border-blue-500">
                            <p className="text-sm text-gray-600">Total Users</p>
                            <p className="text-2xl font-bold text-gray-900">{users.length}</p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-4 border-l-4 border-purple-500">
                            <p className="text-sm text-gray-600">Administrators</p>
                            <p className="text-2xl font-bold text-gray-900">
                                {users.filter((u) => u.role === "admin").length}
                            </p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-4 border-l-4 border-green-500">
                            <p className="text-sm text-gray-600">Regular Users</p>
                            <p className="text-2xl font-bold text-gray-900">
                                {users.filter((u) => u.role === "user").length}
                            </p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-4 border-l-4 border-orange-500">
                            <p className="text-sm text-gray-600">Azure AD Users</p>
                            <p className="text-2xl font-bold text-gray-900">
                                {users.filter((u) => u.authProvider === "azure_ad").length}
                            </p>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                            <input
                                type="text"
                                placeholder="Search by email, username, or display name..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                        {searchQuery && (
                            <p className="mt-2 text-sm text-gray-600">
                                Found {filteredUsers.length} user(s)
                            </p>
                        )}
                    </div>

                    {/* Users Table */}
                    <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            User
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Auth
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Role
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Documents
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Status
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredUsers.map((user) => (
                                        <tr key={user.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                                                        <UserIcon className="h-5 w-5 text-gray-600" />
                                                    </div>
                                                    <div className="ml-4">
                                                        <div className="text-sm font-medium text-gray-900">
                                                            {user.displayName || user.username}
                                                        </div>
                                                        <div className="text-sm text-gray-500">{user.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span
                                                    className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${user.authProvider === "azure_ad"
                                                        ? "bg-blue-100 text-blue-800"
                                                        : "bg-gray-100 text-gray-800"
                                                        }`}
                                                >
                                                    {user.authProvider === "azure_ad" ? "Azure AD" : "Local"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {user.role === "admin" ? (
                                                    <span className="flex items-center gap-1 text-purple-600 font-medium">
                                                        <Shield className="w-4 h-4" />
                                                        Admin
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-600">User</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {user.documentCount || 0}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {user.emailVerified ? (
                                                    <span className="flex items-center gap-1 text-green-600 text-sm">
                                                        <CheckCircle className="w-4 h-4" />
                                                        Verified
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-1 text-orange-600 text-sm">
                                                        <XCircle className="w-4 h-4" />
                                                        Unverified
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                <button
                                                    onClick={() => handleRoleToggle(user.id, user.role)}
                                                    disabled={updatingUserId === user.id}
                                                    className={`px-3 py-1 rounded-md font-medium transition-colors ${user.role === "admin"
                                                        ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                                                        : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                                >
                                                    {updatingUserId === user.id
                                                        ? "Updating..."
                                                        : user.role === "admin"
                                                            ? "Demote to User"
                                                            : "Promote to Admin"}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {filteredUsers.length === 0 && (
                            <div className="text-center py-12">
                                <Users className="mx-auto h-12 w-12 text-gray-400" />
                                <p className="mt-2 text-sm text-gray-600">
                                    {searchQuery ? "No users found matching your search" : "No users found"}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
