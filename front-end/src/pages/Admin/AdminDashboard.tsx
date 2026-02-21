import { useEffect, useState } from "react";
import { Users, FileText, Shield, Activity } from "lucide-react";
import { Link } from "react-router-dom";
import { getSystemStats, type SystemStats } from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";

export default function AdminDashboard() {
    const [stats, setStats] = useState<SystemStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchStats() {
            try {
                setLoading(true);
                const data = await getSystemStats();
                setStats(data);
            } catch (err) {
                console.error("Failed to fetch system stats:", err);
                setError("Failed to load system statistics");
            } finally {
                setLoading(false);
            }
        }

        fetchStats();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-row min-h-screen bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col min-h-screen bg-background">
                    <Header />
                    <div className="flex items-center justify-center h-[80vh]">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                            <p className="text-gray-600">Loading admin dashboard...</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !stats) {
        return (
            <div className="flex flex-row min-h-screen bg-background text-foreground">
                <Sidebar />
                <div className="flex-1 flex flex-col min-h-screen bg-background">
                    <Header />
                    <div className="flex items-center justify-center h-[80vh]">
                        <div className="text-center">
                            <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <p className="text-red-600 text-lg">{error || "Failed to load dashboard"}</p>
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
                        <div className="flex items-center gap-3 mb-2">
                            <Shield className="w-8 h-8 text-blue-600" />
                            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
                        </div>
                        <p className="text-gray-600">
                            System overview and administrative controls
                        </p>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                        {/* Total Users */}
                        <StatCard
                            title="Total Users"
                            value={stats.totalUsers}
                            icon={<Users className="w-6 h-6" />}
                            color="blue"
                            subtitle={`${stats.adminUsers} admins, ${stats.regularUsers} users`}
                        />

                        {/* Total Documents */}
                        <StatCard
                            title="Total Documents"
                            value={stats.totalDocuments}
                            icon={<FileText className="w-6 h-6" />}
                            color="green"
                            subtitle={`${stats.documentsCreatedToday} created today`}
                        />

                        {/* Auth Methods */}
                        <StatCard
                            title="Local Auth Users"
                            value={stats.localAuthUsers}
                            icon={<Shield className="w-6 h-6" />}
                            color="purple"
                            subtitle={`${stats.azureAdUsers} Azure AD users`}
                        />

                        {/* Activity */}
                        <StatCard
                            title="This Week"
                            value={stats.documentsCreatedThisWeek}
                            icon={<Activity className="w-6 h-6" />}
                            color="orange"
                            subtitle={`${stats.documentsCreatedThisMonth} this month`}
                        />
                    </div>

                    {/* Quick Actions */}
                    <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Quick Actions
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <ActionCard
                                title="Manage Users"
                                description="View and manage user roles"
                                icon={<Users className="w-5 h-5" />}
                                link="/admin/users"
                                color="blue"
                            />
                            <ActionCard
                                title="Document Management"
                                description="View, download, archive, delete and manage document access"
                                icon={<FileText className="w-5 h-5" />}
                                link="/admin/documents"
                                color="green"
                            />
                            <ActionCard
                                title="System Settings"
                                description="Configure system options"
                                icon={<Shield className="w-5 h-5" />}
                                link="/admin/settings"
                                color="purple"
                                disabled
                            />
                        </div>
                    </div>

                    {/* Recent Activity Summary */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Recent Activity
                        </h2>
                        <div className="space-y-3">
                            <ActivityItem
                                label="Documents created today"
                                value={stats.documentsCreatedToday}
                            />
                            <ActivityItem
                                label="Documents created this week"
                                value={stats.documentsCreatedThisWeek}
                            />
                            <ActivityItem
                                label="Documents created this month"
                                value={stats.documentsCreatedThisMonth}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Helper Components

interface StatCardProps {
    title: string;
    value: number;
    icon: React.ReactNode;
    color: "blue" | "green" | "purple" | "orange";
    subtitle?: string;
}

function StatCard({ title, value, icon, color, subtitle }: StatCardProps) {
    const colorClasses = {
        blue: "bg-blue-50 text-blue-600",
        green: "bg-green-50 text-green-600",
        purple: "bg-purple-50 text-purple-600",
        orange: "bg-orange-50 text-orange-600",
    };

    return (
        <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-3">
                <div className={`p-3 rounded-lg ${colorClasses[color]}`}>{icon}</div>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-1">{title}</h3>
            <p className="text-3xl font-bold text-gray-900 mb-1">{value.toLocaleString()}</p>
            {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
    );
}

interface ActionCardProps {
    title: string;
    description: string;
    icon: React.ReactNode;
    link: string;
    color: "blue" | "green" | "purple";
    disabled?: boolean;
}

function ActionCard({
    title,
    description,
    icon,
    link,
    color,
    disabled,
}: ActionCardProps) {
    const colorClasses = {
        blue: "border-blue-200 hover:border-blue-400 hover:bg-blue-50",
        green: "border-green-200 hover:border-green-400 hover:bg-green-50",
        purple: "border-purple-200 hover:border-purple-400 hover:bg-purple-50",
    };

    const content = (
        <>
            <div className="flex items-center gap-3 mb-2">
                <div className="text-gray-700">{icon}</div>
                <h3 className="font-semibold text-gray-900">{title}</h3>
            </div>
            <p className="text-sm text-gray-600">{description}</p>
        </>
    );

    if (disabled) {
        return (
            <div className="border-2 border-gray-200 rounded-lg p-4 opacity-50 cursor-not-allowed">
                {content}
                <span className="text-xs text-gray-500 mt-2 block">Coming soon</span>
            </div>
        );
    }

    return (
        <Link
            to={link}
            className={`block border-2 rounded-lg p-4 transition-all duration-200 ${colorClasses[color]}`}
        >
            {content}
        </Link>
    );
}

interface ActivityItemProps {
    label: string;
    value: number;
}

function ActivityItem({ label, value }: ActivityItemProps) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
            <span className="text-gray-700">{label}</span>
            <span className="font-semibold text-gray-900">{value}</span>
        </div>
    );
}
