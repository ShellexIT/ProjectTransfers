import { useState, useEffect } from "react";
import { Save, AlertCircle, History, RotateCcw, Lock } from "lucide-react";
import { getSystemSettings, updateSystemSettings, getSystemSettingsAuditLogs, SystemSetting, SystemSettingAuditLog } from "../../api/adminApi";
import { useLanguageContext } from "../../context/LanguageContext";
import { useAuthContext } from "../../context/authContext";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// Converts a DB key like MAINTENANCE_MODE to "Maintenance Mode"
const formatSettingKey = (key: string): string => {
    const labels: Record<string, string> = {
        MAINTENANCE_MODE: "Maintenance Mode",
        MAX_UPLOAD_SIZE_MB: "Max Template Upload Size (MB)",
        MAX_DOCUMENTS_PER_USER: "Max Documents per User",
    };
    if (labels[key]) return labels[key];
    // Auto-format any unknown keys
    return key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
};

export default function SystemSettings() {
    const { t } = useLanguageContext();
    const { user: currentUser } = useAuthContext();
    const isSuperAdmin = currentUser?.role === "superadmin";
    const navigate = useNavigate();
    const [settings, setSettings] = useState<SystemSetting[]>([]);
    const [formValues, setFormValues] = useState<Record<string, any>>({});
    const [originalValues, setOriginalValues] = useState<Record<string, any>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Audit logs state
    const [showAuditLogs, setShowAuditLogs] = useState(false);
    const [auditLogs, setAuditLogs] = useState<SystemSettingAuditLog[]>([]);
    const [isLoadingLogs, setIsLoadingLogs] = useState(false);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await getSystemSettings();

            // Reorder settings according to the requested specific order
            const sortOrder: Record<string, number> = {
                MAINTENANCE_MODE: 1,
                MAX_DOCUMENTS_PER_USER: 2,
                MAX_UPLOAD_SIZE_MB: 3,
            };
            data.sort((a, b) => {
                const orderA = sortOrder[a.setting_key] || 99;
                const orderB = sortOrder[b.setting_key] || 99;
                return orderA - orderB;
            });

            setSettings(data);

            const initialValues: Record<string, any> = {};
            data.forEach(s => {
                // Normalise JSONB values: Postgres may return numbers, booleans, or strings.
                // We convert everything to a plain JS primitive for the form.
                const v = s.setting_value;
                initialValues[s.setting_key] = (v === null || v === undefined) ? "" : v;
            });

            setFormValues(initialValues);
            setOriginalValues(initialValues);
        } catch (err) {
            console.error("Failed to load settings:", err);
            setError(t("Admin.settings.loadError") || "Failed to load system settings.");
        } finally {
            setIsLoading(false);
        }
    };

    const fetchAuditLogs = async () => {
        if (showAuditLogs) {
            setShowAuditLogs(false);
            return;
        }

        setIsLoadingLogs(true);
        try {
            const { logs } = await getSystemSettingsAuditLogs(50, 0);
            setAuditLogs(logs);
            setShowAuditLogs(true);
        } catch (err) {
            console.error("Failed to load audit logs:", err);
            setError(t("Admin.settings.auditLoadError") || "Failed to load audit logs.");
        } finally {
            setIsLoadingLogs(false);
        }
    };

    const handleInputChange = (key: string, value: any) => {
        setFormValues(prev => ({ ...prev, [key]: value }));
        // Clear success message when user starts typing again
        if (successMessage) setSuccessMessage(null);
    };

    const hasChanges = Object.keys(formValues).some(
        key => JSON.stringify(formValues[key]) !== JSON.stringify(originalValues[key])
    );

    const handleSave = async () => {
        if (!hasChanges) return;

        setIsSaving(true);
        setError(null);
        setSuccessMessage(null);

        try {
            // Only send the changed properties
            const changes: Record<string, any> = {};
            Object.keys(formValues).forEach(key => {
                if (JSON.stringify(formValues[key]) !== JSON.stringify(originalValues[key])) {
                    changes[key] = formValues[key];
                }
            });

            await updateSystemSettings(changes);

            setSuccessMessage(t("Admin.settings.saveSuccess") || "Settings saved successfully.");
            setOriginalValues({ ...formValues });

            // Refresh settings list to get updated_at timestamps
            await fetchSettings();
            if (showAuditLogs) {
                // If logs are open, refresh them too
                const { logs } = await getSystemSettingsAuditLogs(50, 0);
                setAuditLogs(logs);
            }
        } catch (err) {
            console.error("Failed to save settings:", err);
            setError(t("Admin.settings.saveError") || "Failed to save settings. Please try again.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleReset = () => {
        setFormValues({ ...originalValues });
        setSuccessMessage(null);
        setError(null);
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-[calc(100vh-4rem)]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    // Helper to format string dates safely
    const formatDate = (dateString?: string) => {
        if (!dateString) return "Never";
        try {
            return new Date(dateString).toLocaleString();
        } catch {
            return "Invalid Date";
        }
    };

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] bg-background text-foreground overflow-auto">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                {/* Header */}
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <button
                            onClick={() => navigate("/admin")}
                            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Dashboard
                        </button>
                        <h1 className="text-3xl font-bold text-foreground">
                            {t("Admin.settings.title") || "System Settings"}
                        </h1>
                        <p className="text-muted-foreground mt-2">
                            {t("Admin.settings.subtitle") || "Manage global configuration and security policies for the application."}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={fetchAuditLogs}
                            disabled={isLoadingLogs}
                            className={`flex items-center gap-2 px-4 py-2 border rounded-md transition-colors ${showAuditLogs
                                ? "bg-secondary text-secondary-foreground border-border hover:bg-secondary/80"
                                : "bg-transparent text-foreground border-border hover:bg-secondary/50"
                                }`}
                        >
                            {isLoadingLogs ? (
                                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <History size={16} />
                            )}
                            {showAuditLogs ? (t("Admin.settings.hideAudit") || "Hide Audit Log") : (t("Admin.settings.viewAudit") || "View Audit Log")}
                        </button>
                    </div>
                </div>

                {/* Superadmin-only privilege banner */}
                {!isSuperAdmin && (
                    <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-md flex items-start gap-3">
                        <Lock className="w-5 h-5 mt-0.5 flex-shrink-0 text-amber-600" />
                        <div>
                            <h3 className="font-semibold text-amber-700 dark:text-amber-400">Superadmin Privileges Required</h3>
                            <p className="text-sm mt-1 text-amber-700/80 dark:text-amber-300/80">
                                You can view these settings, but modifying them is restricted to superadmins.
                                Contact a superadmin if you need to make changes.
                            </p>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="mb-6 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-md flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                        <div>
                            <h3 className="font-semibold">{t("Admin.settings.errorTitle") || "Error"}</h3>
                            <p className="text-sm mt-1">{error}</p>
                        </div>
                    </div>
                )}

                {successMessage && (
                    <div className="mb-6 p-4 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 rounded-md">
                        <p className="font-medium text-sm">{successMessage}</p>
                    </div>
                )}

                <div className={`grid grid-cols-1 lg:grid-cols-3 gap-8 ${
                    !isSuperAdmin ? "opacity-60 pointer-events-none select-none" : ""
                }`}>

                    {/* Settings Form List */}
                    <div className={`space-y-6 ${showAuditLogs ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                        {settings.length === 0 ? (
                            <div className="text-center p-12 bg-card border border-border rounded-lg text-muted-foreground">
                                {t("Admin.settings.noSettings") || "No settings found."}
                            </div>
                        ) : (
                            settings.map((setting) => (
                                <div key={setting.setting_key} className="bg-card border border-border rounded-lg p-6 shadow-sm">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                                            {formatSettingKey(setting.setting_key)}
                                        </h3>
                                        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                                            {setting.description}
                                        </p>
                                    </div>

                                    <div className="mt-4">
                                        {setting.setting_key === 'DEFAULT_USER_ROLE' ? (
                                            <select
                                                value={String(formValues[setting.setting_key] || "user")}
                                                onChange={(e) => handleInputChange(setting.setting_key, e.target.value)}
                                                className="w-full lg:w-1/2 px-3 py-2 bg-background border border-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                                            >
                                                <option value="user">{t("Admin.users.table.role_user") || "User"}</option>
                                                <option value="admin">{t("Admin.users.table.role_admin") || "Admin"}</option>
                                            </select>
                                        ) : typeof formValues[setting.setting_key] === "boolean" || formValues[setting.setting_key] === "true" || formValues[setting.setting_key] === "false" ? (
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={formValues[setting.setting_key] === true || formValues[setting.setting_key] === "true"}
                                                    onChange={(e) => handleInputChange(setting.setting_key, e.target.checked ? "true" : "false")}
                                                />
                                                <div className="w-11 h-6 bg-secondary peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                                                <span className="ml-3 text-sm font-medium text-foreground">
                                                    {(formValues[setting.setting_key] === true || formValues[setting.setting_key] === "true") ? (t("Admin.settings.enabled") || 'Enabled') : (t("Admin.settings.disabled") || 'Disabled')}
                                                </span>
                                            </label>
                                        ) : (
                                            /* Text / Number Type Render */
                                            (() => {
                                                const rawVal = formValues[setting.setting_key];
                                                const strVal = rawVal === null || rawVal === undefined ? "" : String(rawVal);
                                                return (
                                                    <input
                                                        type={!isNaN(Number(strVal)) && strVal.trim() !== "" ? "number" : "text"}
                                                        value={strVal}
                                                        onChange={(e) => handleInputChange(setting.setting_key, e.target.value)}
                                                        className="w-full lg:w-1/2 px-3 py-2 bg-background border border-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                                                    />
                                                );
                                            })()
                                        )}
                                    </div>

                                    <div className="mt-4 flex flex-col justify-end items-end border-t border-border pt-3">
                                        <span className="text-xs text-muted-foreground">
                                            {t("Admin.settings.lastUpdated") || "Last updated"}: {formatDate(setting.updated_at)}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}

                        {/* Sticky Action Bar */}
                        <div className="sticky bottom-4 w-full bg-card/80 backdrop-blur-md border border-border rounded-lg p-4 shadow-lg flex justify-between items-center z-10">
                            <div className="text-sm">
                                {hasChanges ? (
                                    <span className="text-amber-500 font-medium">Unsaved changes</span>
                                ) : (
                                    <span className="text-muted-foreground">All changes saved</span>
                                )}
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    disabled={!hasChanges || isSaving}
                                    className="flex items-center gap-2 px-4 py-2 border border-border text-foreground rounded-md hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <RotateCcw size={16} />
                                    {t("Admin.settings.reset") || "Reset"}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={!hasChanges || isSaving}
                                    className="flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                                >
                                    {isSaving ? (
                                        <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                        <Save size={16} />
                                    )}
                                    {t("Admin.settings.save") || "Save Changes"}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Audit Logs Sidebar */}
                    {showAuditLogs && (
                        <div className="lg:col-span-1 bg-card border border-border rounded-lg p-5 shadow-sm h-fit sticky top-6">
                            <h3 className="font-semibold text-lg text-foreground mb-4 flex items-center gap-2">
                                <History size={18} className="text-primary" />
                                Recent Activity
                            </h3>

                            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                                {auditLogs.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic text-center py-8">
                                        No recent changes found.
                                    </p>
                                ) : (
                                    auditLogs.map(log => (
                                        <div key={log.id} className="text-sm border-l-2 border-primary/40 pl-3 py-1">
                                            <div className="font-medium text-foreground">{log.setting_key}</div>
                                            <div className="text-xs text-muted-foreground mt-1 flex justify-between">
                                                <span>{log.changed_by_username || log.changed_by_email || 'System'}</span>
                                                <span title={formatDate(log.changed_at)}>
                                                    {new Date(log.changed_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <div className="mt-2 bg-secondary/50 rounded p-2 text-xs font-mono break-all line-clamp-2" title={JSON.stringify(log.new_value)}>
                                                {JSON.stringify(log.new_value)}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
