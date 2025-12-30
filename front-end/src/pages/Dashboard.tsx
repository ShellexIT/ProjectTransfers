import {
  FileText,
  Upload,
  Clock,
  CheckCircle,
  Settings,
  LogOut,
} from "lucide-react";
import { logoutUser } from "../api/authApi";
import { useNavigate, useLoaderData } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "../components/ui/Sidebar";
import { useAuthContext, type User } from "../context/authContext";
import {
  getUserDocuments,
  getDashboardStats,
  type Document,
} from "../api/documentApi";

export default function ShellexDashboard() {
  const navigate = useNavigate();
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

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
      label: "Documents Processed",
      value: isLoading ? "..." : stats.totalDocuments.toLocaleString(),
      icon: FileText,
      color: "text-chart-1",
    },
    {
      label: "Completed Today",
      value: isLoading ? "..." : stats.completedToday.toLocaleString(),
      icon: CheckCircle,
      color: "text-chart-3",
    },
  ];

  return (
    <div className="flex flex-row">
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      <div className="flex-1 min-h-screen bg-white font-sans">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">
                  Shellex
                </h1>
                <p className="text-sm text-muted-foreground">
                  Document Automation (Placeholder Dashboard)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                <Settings className="w-5 h-5 text-foreground" />
              </button>
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group"
                title="Logout"
              >
                <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive" />
              </button>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-medium text-primary-foreground">
                SA
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="w-full px-6 py-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statsList.map((stat, idx) => (
              <div
                key={idx}
                className="bg-card border border-border rounded-lg p-6 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <stat.icon className={`w-8 h-8 ${stat.color}`} />
                </div>
                <div className="text-3xl font-semibold text-foreground mb-1">
                  {stat.value}
                </div>
                <div className="text-sm text-muted-foreground">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Activity - Now takes up more space */}
            <div className="lg:col-span-2 bg-card border border-border rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold text-foreground">
                    Recent Activity
                  </h2>
                </div>
                <button
                  onClick={() => navigate("/myDocuments")}
                  className="text-sm text-primary font-medium hover:bg-primary/5 px-3 py-1.5 rounded-md transition-colors"
                >
                  View All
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
                      No recent documents found
                    </p>
                  </div>
                ) : (
                  recentDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="group flex items-center justify-between p-4 bg-background border border-border rounded-lg hover:border-primary/50 hover:shadow-md transition-all duration-200 cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                            {doc.documentName}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span>PDF Document</span>
                            <span>•</span>
                            <span>
                              {new Date(doc.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Stored
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm h-fit">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Quick Actions
              </h2>
              <div className="space-y-3">
                <button
                  onClick={() =>
                    navigate("/myDocuments", {
                      state: { startAction: "newDocument" },
                    })
                  }
                  className="w-full bg-primary text-primary-foreground rounded-lg px-4 py-3 font-medium hover:opacity-90 transition-opacity shadow-sm flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  New Document
                </button>

                <button
                  onClick={() =>
                    navigate("/myDocuments", {
                      state: { startAction: "newProject" },
                    })
                  }
                  className="w-full bg-white border border-border text-foreground rounded-lg px-4 py-3 font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  New Project
                </button>

                <button
                  onClick={() => navigate("/myDocuments")}
                  className="w-full bg-white border border-border text-foreground rounded-lg px-4 py-3 font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  View Documents
                </button>

                <button
                  onClick={() => navigate("/templates")}
                  className="w-full bg-white border border-border text-foreground rounded-lg px-4 py-3 font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                >
                  <Settings className="w-4 h-4" />
                  View Templates
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
