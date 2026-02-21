import { useEffect, useState } from "react";
import { Users, FileText, Shield, Activity } from "lucide-react";
import { Link } from "react-router-dom";
import { getSystemStats, type SystemStats } from "../../api/adminApi";
import Header from "../../components/ui/Header";
import Sidebar from "../../components/ui/Sidebar";
import { useLanguageContext } from "../../context/LanguageContext";

export default function AdminDashboard() {
    const [stats, setStats] = useState<SystemStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { t } = useLanguageContext();

    useEffect(() => {
        async function fetchStats() {
            try {
                setLoading(true);
                const data = await getSystemStats();
                setStats(data);
            } catch (err) {
                console.error("Failed to fetch system stats:", err);
                setError(t("Admin.dashboard.load_error"));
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
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                            <p className="text-muted-foreground">{t("Admin.dashboard.loading")}</p>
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
                            <Shield className="w-16 h-16 text-destructive mx-auto mb-4" />
                            <p className="text-destructive text-lg">{error || t("Admin.dashboard.load_error")}</p>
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
                            <Shield className="w-8 h-8 text-primary" />
                            <h1 className="text-3xl font-bold text-foreground">{t("Admin.dashboard.title")}</h1>
                        </div>
                        <p className="text-muted-foreground">
                            {t("Admin.dashboard.subtitle")}
                        </p>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                        <StatCard
                            title={t("Admin.dashboard.stats.total_users")}
                            value={stats.totalUsers}
                            icon={<Users className="w-6 h-6" />}
                            color="blue"
                            subtitle={t("Admin.dashboard.stats.total_users_sub", {
                                admins: String(stats.adminUsers),
                                users: String(stats.regularUsers),
                            })}
                        />
                        <StatCard
                            title={t("Admin.dashboard.stats.total_documents")}
                            value={stats.totalDocuments}
                            icon={<FileText className="w-6 h-6" />}
                            color="green"
                            subtitle={t("Admin.dashboard.stats.total_documents_sub", {
                                count: String(stats.documentsCreatedToday),
                            })}
                        />
                        <StatCard
                            title={t("Admin.dashboard.stats.local_auth")}
                            value={stats.localAuthUsers}
                            icon={<Shield className="w-6 h-6" />}
                            color="purple"
                            subtitle={t("Admin.dashboard.stats.local_auth_sub", {
                                count: String(stats.azureAdUsers),
                            })}
                        />
                        <StatCard
                            title={t("Admin.dashboard.stats.this_week")}
                            value={stats.documentsCreatedThisWeek}
                            icon={<Activity className="w-6 h-6" />}
                            color="orange"
                            subtitle={t("Admin.dashboard.stats.this_week_sub", {
                                count: String(stats.documentsCreatedThisMonth),
                            })}
                        />
                    </div>

                    {/* Quick Actions */}
                    <div className="bg-card rounded-lg shadow-md p-6 mb-8 border border-border">
                        <h2 className="text-xl font-semibold text-foreground mb-4">
                            {t("Admin.dashboard.quick_actions.title")}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <ActionCard
                                title={t("Admin.dashboard.quick_actions.users")}
                                description={t("Admin.dashboard.quick_actions.users_desc")}
                                icon={<Users className="w-5 h-5" />}
                                link="/admin/users"
                                color="blue"
                            />
                            <ActionCard
                                title={t("Admin.dashboard.quick_actions.documents")}
                                description={t("Admin.dashboard.quick_actions.documents_desc")}
                                icon={<FileText className="w-5 h-5" />}
                                link="/admin/documents"
                                color="green"
                            />
                            <ActionCard
                                title={t("Admin.dashboard.quick_actions.settings")}
                                description={t("Admin.dashboard.quick_actions.settings_desc")}
                                icon={<Shield className="w-5 h-5" />}
                                link="/admin/settings"
                                color="purple"
                                disabled
                                comingSoon={t("Admin.dashboard.quick_actions.coming_soon")}
                            />
                        </div>
                    </div>

                    {/* Recent Activity Summary */}
                    <div className="bg-card rounded-lg shadow-md p-6 border border-border">
                        <h2 className="text-xl font-semibold text-foreground mb-4">
                            {t("Admin.dashboard.activity.title")}
                        </h2>
                        <div className="space-y-3">
                            <ActivityItem label={t("Admin.dashboard.activity.today")} value={stats.documentsCreatedToday} />
                            <ActivityItem label={t("Admin.dashboard.activity.this_week")} value={stats.documentsCreatedThisWeek} />
                            <ActivityItem label={t("Admin.dashboard.activity.this_month")} value={stats.documentsCreatedThisMonth} />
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
        blue: "bg-blue-500/10 text-blue-500",
        green: "bg-green-500/10 text-green-500",
        purple: "bg-purple-500/10 text-purple-500",
        orange: "bg-orange-500/10 text-orange-500",
    };

    return (
        <div className="bg-card rounded-lg shadow-md p-6 border border-border">
            <div className="flex items-center justify-between mb-3">
                <div className={`p-3 rounded-lg ${colorClasses[color]}`}>{icon}</div>
            </div>
            <h3 className="text-sm font-medium text-muted-foreground mb-1">{title}</h3>
            <p className="text-3xl font-bold text-foreground mb-1">{value.toLocaleString()}</p>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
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
    comingSoon?: string;
}

function ActionCard({ title, description, icon, link, color, disabled, comingSoon }: ActionCardProps) {
    const colorClasses = {
        blue: "border-blue-500/30 hover:border-blue-500/60 hover:bg-blue-500/5",
        green: "border-green-500/30 hover:border-green-500/60 hover:bg-green-500/5",
        purple: "border-purple-500/30 hover:border-purple-500/60 hover:bg-purple-500/5",
    };

    const content = (
        <>
            <div className="flex items-center gap-3 mb-2">
                <div className="text-muted-foreground">{icon}</div>
                <h3 className="font-semibold text-foreground">{title}</h3>
            </div>
            <p className="text-sm text-muted-foreground">{description}</p>
        </>
    );

    if (disabled) {
        return (
            <div className="border-2 border-border rounded-lg p-4 opacity-50 cursor-not-allowed">
                {content}
                {comingSoon && <span className="text-xs text-muted-foreground mt-2 block">{comingSoon}</span>}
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
        <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-semibold text-foreground">{value}</span>
        </div>
    );
}
