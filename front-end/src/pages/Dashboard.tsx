import {
  FileText,
  Upload,
  Clock,
  CheckCircle,
  Settings,
} from "lucide-react";
import { useNavigate, useLoaderData } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "../components/ui/Sidebar";
import { useAuthContext, type User } from "../context/authContext";
import {
  getUserDocuments,
  getDashboardStats,
  type Document,
} from "../api/documentApi";
import Header from "../components/ui/Header";
import { useLanguageContext } from "../context/LanguageContext";

export default function ShellexDashboard() {
  const navigate = useNavigate();
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();
  const { t } = useLanguageContext();

  useEffect(() => {
    if (userData) setUser(userData);
  }, [userData, setUser]);

  const [recentDocuments, setRecentDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState({ totalDocuments: 0, completedToday: 0 });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [docs, fetchedStats] = await Promise.all([
          getUserDocuments(5),
          getDashboardStats(),
        ]);
        setRecentDocuments(docs);
        setStats(fetchedStats);
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (userData) {
      fetchData();
    }
  }, [userData]);

  const statsList = [
    {
      label: t("Dashboard.stats.processed"),
      value: isLoading ? "..." : stats.totalDocuments.toLocaleString(),
      icon: FileText,
      color: "text-chart-1",
    },
    {
      label: t("Dashboard.stats.today"),
      value: isLoading ? "..." : stats.completedToday.toLocaleString(),
      icon: CheckCircle,
      color: "text-chart-3",
    },
  ];

  return (
    <div className="flex flex-row min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-h-screen bg-background">
        {/* Header */}
        <Header />

        {/* Content */}
        <main className="w-full px-6 py-8">
          {/* Stats Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statsList.map((stat, idx) => (
              <div
                key={idx}
                className="bg-card border border-border rounded-lg p-6 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <stat.icon className={`w-8 h-8 ${stat.color}`} />
                </div>
                <div className="text-3xl font-semibold text-foreground">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Activity - Now takes up more space */}
            <div className="lg:col-span-2 bg-card border border-border rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {t("Dashboard.recent.title")}
                  </h2>
                </div>
                <button
                  onClick={() => navigate("/myDocuments")}
                  className="text-sm text-primary font-medium px-3 py-1.5 rounded-md btn-hover-base btn-hover-gray"
                >
                  {t("Dashboard.recent.view_all")}
                </button>
              </div>

              <div className="space-y-3">
                {isLoading ? (
                  <div className="flex flex-col gap-3">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-16 bg-muted/50 rounded-lg animate-pulse"
                      />
                    ))}
                  </div>
                ) : recentDocuments.length === 0 ? (
                  <div className="text-center py-12 bg-muted/30 rounded-lg border border-dashed border-border">
                    <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                    <p className="text-muted-foreground">
                      {t("Dashboard.recent.empty")}
                    </p>
                  </div>
                ) : (
                  recentDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="group flex items-center justify-between p-4 bg-background border border-border rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                          <FileText className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                            {doc.documentName}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span>{t("Dashboard.recent.document")}</span>
                            <span>•</span>
                            <span>
                              {new Date(doc.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {doc.userId === userData.id ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                            {t("Dashboard.recent.stored")}
                          </span>
                        ) :
                          (
                            <span id="shared-badge" className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                            >Shared with Me</span>
                          )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm h-fit">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                {t("Dashboard.quick_actions.title")}
              </h2>
              <div className="space-y-3">
                <button
                  onClick={() =>
                    navigate("/myDocuments", {
                      state: { startAction: "newDocument" },
                    })
                  }
                  className="w-full bg-primary text-primary-foreground rounded-lg px-4 py-3 font-medium flex items-center justify-center gap-2 btn-hover-base btn-hover-primary"
                >
                  <Upload className="w-4 h-4" />
                  {t("Dashboard.quick_actions.upload")}
                </button>

                <button
                  onClick={() =>
                    navigate("/myDocuments", {
                      state: { startAction: "newProject" },
                    })
                  }
                  className="w-full bg-card border border-border text-foreground rounded-lg px-4 py-3 font-medium flex items-center justify-center gap-2 btn-hover-base btn-hover-gray"
                >
                  <FileText className="w-4 h-4" />
                  {t("Dashboard.quick_actions.project")}
                </button>

                <button
                  onClick={() => navigate("/myDocuments")}
                  className="w-full bg-card border border-border text-foreground rounded-lg px-4 py-3 font-medium flex items-center justify-center gap-2 btn-hover-base btn-hover-gray"
                >
                  <FileText className="w-4 h-4" />
                  {t("Dashboard.quick_actions.documents")}
                </button>

                <button
                  onClick={() => navigate("/templates")}
                  className="w-full bg-card border border-border text-foreground rounded-lg px-4 py-3 font-medium flex items-center justify-center gap-2 btn-hover-base btn-hover-gray"
                >
                  <Settings className="w-4 h-4" />
                  {t("Dashboard.quick_actions.templates")}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}