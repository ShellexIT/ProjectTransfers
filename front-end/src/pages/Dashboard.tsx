import {
  FileText,
  Upload,
  Clock,
  CheckCircle,
  Settings,
  Trash2,
} from "lucide-react";
import { useNavigate, useLoaderData } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { useAuthContext, type User } from "../context/authContext";
import {
  getUserDocuments,
  getDashboardStats,
  type Document,
} from "../api/documentApi";
import { draftApiService, type Draft } from "../services/draftService";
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
  const [recentDrafts, setRecentDrafts] = useState<Draft[]>([]);
  const [stats, setStats] = useState({ totalDocuments: 0, completedToday: 0 });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [docs, fetchedStats, drafts] = await Promise.all([
          getUserDocuments(5),
          getDashboardStats(),
          draftApiService.getDrafts(),
        ]);
        setRecentDocuments(docs);
        setStats(fetchedStats);
        // Sort drafts by lastModified descending and take top 10
        const sortedDrafts = drafts
          .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
          .slice(0, 10);
        setRecentDrafts(sortedDrafts);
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

  const handleDeleteDraft = async (e: React.MouseEvent, draftId: number) => {
    e.stopPropagation();

    if (window.confirm("Are you sure you want to delete this draft? This action cannot be undone.")) {
      try {
        await draftApiService.deleteDraft(draftId);
        setRecentDrafts(prev => prev.filter(d => d.id !== draftId));
      } catch (error) {
        console.error("Failed to delete draft:", error);
        alert("Failed to delete draft. Please try again.");
      }
    }
  };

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
    
      {/* Main Area */}
      <div className="flex-1 flex flex-col min-h-screen bg-background">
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
            {/* Recent Drafts Section */}
            <div className="lg:col-span-2 space-y-6">
              {recentDrafts.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-amber-500/10 rounded-lg">
                        <Clock className="w-5 h-5 text-amber-500" />
                      </div>
                      <h2 className="text-lg font-semibold text-foreground">
                        {t("Dashboard.drafts.title") || "Continue where you left off"}
                      </h2>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {recentDrafts.map((draft) => {
                      const isBatch = draft.formData?.type === 'consolidated' || draft.formData?.type === 'batch-separate';

                      let title = "Unnamed Draft";
                      if (isBatch) {
                        const fileNames = draft.formData.templates
                          ?.map((t: any) => t.formData?.fileName || t.name)
                          .filter(Boolean);

                        if (fileNames && fileNames.length > 0) {
                          if (fileNames.length === 1) title = fileNames[0];
                          else if (fileNames.length === 2) title = `${fileNames[0]}, ${fileNames[1]}`;
                          else title = `${fileNames[0]} and ${fileNames.length - 1} more`;
                        } else {
                          title = `${draft.formData.templates?.length || 0} Templates`;
                        }
                      } else {
                        title = draft.formData?.selectedDocumentFormData?.fileName || draft.formData?.templateName || "Unnamed Draft";
                      }

                      return (
                        <div
                          key={draft.id}
                          className="group relative flex flex-col p-4 bg-card border dark:border-2  border-border rounded-lg hover:border-primary/50 transition-all cursor-pointer"
                          onClick={() => navigate("/myDocuments", {
                            state: {
                              startAction: "resumeDraft",
                              draft: draft
                            }
                          })}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors">
                                <FileText className="w-4 h-4 text-amber-500" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p
                                  className="font-medium text-foreground group-hover:text-primary transition-colors truncate"
                                  title={title}
                                >
                                  {title}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {new Date(draft.lastModified).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[10px] uppercase tracking-wider font-bold text-amber-600 bg-amber-600/10 px-2 py-0.5 rounded">
                              {isBatch ? "Batch Draft" : "Draft"}
                            </span>

                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                                Resume →
                              </span>
                              <button
                                onClick={(e) => handleDeleteDraft(e, draft.id)}
                                className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                                title="Delete draft"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recent Activity */}
              <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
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
                          className="h-16 bg-card/50 rounded-lg animate-pulse"
                        />
                      ))}
                    </div>
                  ) : recentDocuments.length === 0 ? (
                    <div className="text-center py-12 bg-muted/30 rounded-lg border dark:border-2 border-dashed border-border">
                      <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                      <p className="text-muted-foreground">
                        {t("Dashboard.recent.empty")}
                      </p>
                    </div>
                  ) : (
                    recentDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="group flex items-center justify-between p-4 bg-card gap-4 border dark:border-2 border-border rounded-lg"
                      >
                        <div className="flex items-center min-w-0 gap-4 flex-1">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <FileText className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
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
                        <div className="flex items-center gap-3 shrink-0">
                          {doc.userId === userData.id ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                              {t("Dashboard.recent.stored")}
                            </span>
                          ) :
                            (
                              <span id="shared-badge" className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 whitespace-nowrap shrink-0"
                              >Shared with Me</span>
                            )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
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
        </main >
      </div >
    </div >
  );
}
