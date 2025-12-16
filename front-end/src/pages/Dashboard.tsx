import { FileText, Upload, Clock, CheckCircle, Users, Settings, LogOut } from 'lucide-react';
import { logoutUser } from '../api/authApi';
import { useNavigate, useLoaderData } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from '../components/ui/Sidebar';
import { useAuthContext, type User } from '../context/authContext';
import { getUserDocuments, type Document } from '../api/documentApi';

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
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const stats = [
    { label: 'Documents Processed', value: '1,234', icon: FileText, color: 'text-chart-1' },
    { label: 'Pending Review', value: '23', icon: Clock, color: 'text-chart-4' },
    { label: 'Completed Today', value: '156', icon: CheckCircle, color: 'text-chart-3' },
    { label: 'Active Users', value: '48', icon: Users, color: 'text-chart-2' }
  ];

  const [recentDocuments, setRecentDocuments] = useState<Document[]>([]);
  const [isLoadingActivity, setIsLoadingActivity] = useState(true);

  useEffect(() => {
    const fetchDocs = async () => {
      try {
        const docs = await getUserDocuments(5);
        setRecentDocuments(docs);
      } catch (error) {
        console.error('Failed to fetch recent activity:', error);
      } finally {
        setIsLoadingActivity(false);
      }
    };

    if (userData) {
      fetchDocs();
    }
  }, [userData]);

  return (
    <div className="flex flex-row">
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      <div className="min-h-screen bg-white font-sans">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Shellex</h1>
                <p className="text-sm text-muted-foreground">Document Automation (Placeholder Dashboard)</p>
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
            {stats.map((stat, idx) => (
              <div key={idx} className="bg-card border border-border rounded-lg p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <stat.icon className={`w-8 h-8 ${stat.color}`} />
                </div>
                <div className="text-3xl font-semibold text-foreground mb-1">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload Section */}
            <div className="lg:col-span-2 bg-card border border-border rounded-lg p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4">Quick Upload</h2>
              <div className="border-2 border-dashed border-border rounded-lg p-12 text-center hover:border-primary transition-colors cursor-pointer">
                <Upload className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-foreground font-medium mb-2">Drop documents here or click to browse</p>
                <p className="text-sm text-muted-foreground">Supports PDF, DOCX, and TXT files up to 50MB</p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-card border border-border rounded-lg p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <button className="w-full bg-primary text-primary-foreground rounded-lg px-4 py-3 font-medium hover:opacity-90 transition-opacity disabled:opacity-50" disabled>
                  New Document
                </button>
                <button className="w-full bg-secondary text-secondary-foreground rounded-lg px-4 py-3 font-medium hover:opacity-90 transition-opacity disabled:opacity-50" disabled>
                  View Reports
                </button>
                <button className="w-full border border-border text-foreground rounded-lg px-4 py-3 font-medium hover:bg-muted transition-colors disabled:opacity-50" disabled>
                  Manage Templates
                </button>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="mt-6 bg-card border border-border rounded-lg p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">Recent Activity</h2>
              <button className="text-sm text-primary font-medium hover:underline">View All</button>
            </div>
            <div className="space-y-4">
              {isLoadingActivity ? (
                <p className="text-sm text-muted-foreground">Loading activity...</p>
              ) : recentDocuments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recent activity found.</p>
              ) : (
                recentDocuments.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-foreground">{doc.documentName}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(doc.createdAt).toLocaleDateString()} {new Date(doc.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium px-3 py-1 rounded-full bg-chart-3/10 text-chart-3">
                      Stored
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}