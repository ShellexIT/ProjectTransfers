import {
  FileText,
  Upload,
  Clock,
  CheckCircle,
  Users,
  Settings,
  LogOut,
} from "lucide-react";
import { logoutUser } from "../api/authApi";
import { useNavigate, useLoaderData } from "react-router-dom";
import { useEffect } from "react";
import Sidebar from "../components/ui/Sidebar";
import { useAuthContext, type User } from "../context/authContext";

export default function ShellexDashboard() {
  const navigate = useNavigate();
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();

  useEffect(() => {
    if (userData) setUser(userData);
  }, [userData, setUser]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const stats = [
    { label: "Documents Processed", value: "1,234", icon: FileText, color: "text-chart-1" },
    { label: "Pending Review", value: "23", icon: Clock, color: "text-chart-4" },
    { label: "Completed Today", value: "156", icon: CheckCircle, color: "text-chart-3" },
    { label: "Active Users", value: "48", icon: Users, color: "text-chart-2" },
  ];

  const recentActivity = [
    { doc: "Contract-2024-001.pdf", status: "Completed", time: "5 min ago" },
    { doc: "Invoice-INV-2024-789.pdf", status: "Processing", time: "12 min ago" },
    { doc: "Report-Q4-2024.docx", status: "Completed", time: "23 min ago" },
    { doc: "Agreement-NDA-2024.pdf", status: "Pending", time: "1 hour ago" },
  ];

  return (
    <div className="flex flex-row min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-h-screen bg-background">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Shellex</h1>
                <p className="text-sm text-muted-foreground">
                  Document Automation Dashboard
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

        {/* Content */}
        <main className="w-full px-6 py-8">
          {/* Stats Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {stats.map((stat, idx) => (
              <div
                key={idx}
                className="bg-card border border-border rounded-lg p-6 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <stat.icon className={`w-8 h-8 ${stat.color}`} />
                </div>
                <div className="text-3xl font-semibold">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </section>

          {/* Upload + Actions */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Quick Upload */}
            <div className="lg:col-span-2 bg-card border border-border rounded-lg p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Quick Upload</h2>

              <div className="border-2 border-dashed border-border rounded-lg p-12 text-center hover:border-primary transition-colors cursor-pointer">
                <Upload className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="font-medium mb-2">Drop documents here or click to browse</p>
                <p className="text-sm text-muted-foreground">
                  Supports PDF, DOCX, and TXT files up to 50MB
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-card border border-border rounded-lg p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>

              <div className="space-y-3">
                <button
                  className="w-full bg-primary text-primary-foreground rounded-lg px-4 py-3 font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  disabled
                >
                  New Document
                </button>

                <button
                  className="w-full bg-secondary text-secondary-foreground rounded-lg px-4 py-3 font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  disabled
                >
                  View Reports
                </button>

                <button
                  className="w-full border border-border text-foreground rounded-lg px-4 py-3 font-medium hover:bg-muted transition-colors disabled:opacity-50"
                  disabled
                >
                  Manage Templates
                </button>
              </div>
            </div>
          </section>

          {/* Recent Activity */}
          <section className="mt-6 bg-card border border-border rounded-lg p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Activity</h2>
              <button className="text-sm text-primary font-medium hover:underline">
                View All
              </button>
            </div>

            <div className="space-y-4">
              {recentActivity.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-3 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{item.doc}</p>
                      <p className="text-xs text-muted-foreground">{item.time}</p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-medium px-3 py-1 rounded-full ${
                      item.status === "Completed"
                        ? "bg-chart-3/10 text-chart-3"
                        : item.status === "Processing"
                        ? "bg-chart-4/10 text-chart-4"
                        : "bg-chart-2/10 text-chart-2"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
