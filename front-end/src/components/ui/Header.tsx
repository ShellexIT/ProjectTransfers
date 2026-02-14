import { Settings, LogOut, HelpCircle, ChevronRight } from "lucide-react";
import { logoutUser } from "../../api/authApi";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import SettingsModal from "../SettingsModal";
import { useLanguageContext } from "../../context/LanguageContext";
import { useAuthContext } from "../../context/authContext";
import { fetchAvatar } from "../../api/profileApi";
import LogoutConfirmModal from "./LogoutConfirmModal";

function ShellexLogo({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-2.5 focus:outline-none"
      aria-label="Go to dashboard"
    >
      <div
        className="relative w-9 h-9 rounded-lg flex items-center justify-center overflow-hidden"
        style={{
          background: "var(--primary)",
          boxShadow: "0 2px 8px oklch(0.6198 0.1098 99.6696 / 0.3)",
        }}
      >
        {/* Decorative diagonal sheen */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background:
              "linear-gradient(135deg, transparent 40%, rgba(255,255,255,0.4) 50%, transparent 60%)",
          }}
        />
        <span
          className="relative text-base font-bold tracking-tight"
          style={{
            color: "var(--primary-foreground)",
            fontFamily: "var(--font-mono)",
          }}
        >
          Sx
        </span>
      </div>
    </button>
  );
}

export default function Header({ location }: { location?: string }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const navigate = useNavigate();
  const { t } = useLanguageContext();
  const { user } = useAuthContext();

  useEffect(() => {
    let revoke: string | null = null;
    async function loadAvatar() {
      try {
        const url = await fetchAvatar();
        revoke = url;
        setAvatarUrl(url);
      } catch {
        // No avatar available – fallback to initials
      }
    }
    loadAvatar();
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleHome = () => {
    navigate("/dashboard");
  };

  const openSettingsModal = () => {
    setSettingsOpen(true);
  };

  const handleHelpClick = () => {
    navigate("/help");
  };

  const getInitials = () => {
    if (!user?.username) return "SA";
    const nameParts = user.username.trim().split(" ");
    if (nameParts.length === 1) {
      return nameParts[0].charAt(0).toUpperCase();
    } else {
      return (
        nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)
      ).toUpperCase();
    }
  };

  return (
    <>
      <header
        className="border-b bg-card"
        style={{
          borderColor: "var(--border)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="w-full px-6 py-3 flex items-center justify-between">
          {/* Left: Logo + Breadcrumb */}
          <div className="flex items-center gap-3">
            <ShellexLogo onClick={handleHome} />

            <div className="flex flex-col justify-center" style={{ minHeight: "2.25rem" }}>
              {/* Breadcrumb */}
              <div className="flex items-center gap-1">
                <span
                  className="text-lg font-semibold tracking-tight cursor-pointer hover:opacity-80 transition-opacity"
                  style={{
                    color: "var(--foreground)",
                    fontFamily: "var(--font-sans)",
                  }}
                  onClick={handleHome}
                >
                  Shellex
                </span>
                {location && (
                  <>
                    <ChevronRight
                      className="w-3.5 h-3.5 mx-0.5"
                      style={{ color: "var(--muted-foreground)" }}
                      strokeWidth={2}
                    />
                    <span
                      className="text-sm font-medium"
                      style={{
                        color: "var(--muted-foreground)",
                        fontFamily: "var(--font-sans)",
                      }}
                    >
                      {location}
                    </span>
                  </>
                )}
              </div>

              {/* Subtitle */}
              <p
                className="text-xs leading-tight mt-0.5"
                style={{
                  color: "var(--muted-foreground)",
                  fontFamily: "var(--font-sans)",
                  letterSpacing: "0.01em",
                }}
              >
                {t("Header.title")}
              </p>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-1">
            {/* Help */}
            <button
              className="relative p-2 rounded-lg transition-all duration-200"
              onClick={handleHelpClick}
              title="Help & Walkthrough"
              style={{ color: "var(--muted-foreground)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "var(--muted)";
                e.currentTarget.style.color = "var(--foreground)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "var(--muted-foreground)";
              }}
            >
              <HelpCircle className="w-[1.125rem] h-[1.125rem]" strokeWidth={1.75} />
            </button>

            {/* Settings */}
            <button
              className="relative p-2 rounded-lg transition-all duration-200"
              onClick={openSettingsModal}
              title="Settings"
              style={{ color: "var(--muted-foreground)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "var(--muted)";
                e.currentTarget.style.color = "var(--foreground)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "var(--muted-foreground)";
              }}
            >
              <Settings className="w-[1.125rem] h-[1.125rem]" strokeWidth={1.75} />
            </button>

            {/* Logout */}
            <button
              onClick={() => setLogoutOpen(true)}
              className="relative p-2 rounded-lg transition-all duration-200"
              title="Logout"
              style={{ color: "var(--muted-foreground)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor =
                  "oklch(0.5800 0.2202 24.9604 / 0.1)";
                e.currentTarget.style.color = "var(--destructive)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "var(--muted-foreground)";
              }}
            >
              <LogOut className="w-[1.125rem] h-[1.125rem]" strokeWidth={1.75} />
            </button>

            {/* Divider */}
            <div
              className="w-px h-6 mx-2"
              style={{ backgroundColor: "var(--border)" }}
            />

            {/* Avatar */}
            <button
              onClick={() => navigate("/profile")}
              className="relative rounded-full transition-all duration-200 focus:outline-none"
              style={{
                boxShadow: "0 0 0 2px var(--card), 0 0 0 3px var(--border)",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow =
                  "0 0 0 2px var(--card), 0 0 0 3px var(--primary)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow =
                  "0 0 0 2px var(--card), 0 0 0 3px var(--border)";
              }}
              title={user?.username || "Profile"}
            >
              <div
                className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center"
                style={{ background: "var(--primary)" }}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span
                    className="text-xs font-semibold"
                    style={{
                      color: "var(--primary-foreground)",
                      fontFamily: "var(--font-sans)",
                      letterSpacing: "0.03em",
                    }}
                  >
                    {getInitials()}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => navigate("/profile")}
              className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
              title="View Profile"
            >
              {(() => {
                if (!user?.username) return 'SA';
                const nameParts = user.username.trim().split(' ');
                if (nameParts.length === 1) {
                  return nameParts[0].charAt(0).toUpperCase();
                } else {
                  return (nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)).toUpperCase();
                }
              })()}
            </button>
          </div>
        </div>
      </header>

      <div>
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      </div>
      <LogoutConfirmModal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title={t("Header.logout_confirm.title")}
        message={t("Header.logout_confirm.message")}
        confirmLabel={t("Header.logout_confirm.confirm")}
        cancelLabel={t("Header.logout_confirm.cancel")}
      />
    </>
  );
}