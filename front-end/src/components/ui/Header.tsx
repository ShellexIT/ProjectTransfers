import { Settings, LogOut, HelpCircle, ChevronRight } from "lucide-react";
import { logoutUser } from "../../api/authApi";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import SettingsModal from "../SettingsModal";
import { useLanguageContext } from "../../context/LanguageContext";
import { useAuthContext } from "../../context/authContext";
import { useAvatar } from "../../context/avatarContext";
import LogoutConfirmModal from "./LogoutConfirmModal";
import shellexLogo from "../../assets/favicon.png";

/* ─────────────────────────────────────────────
   ShellexLogo
   Uses the real PNG asset inside a clean
   container that works in both light + dark.
───────────────────────────────────────────── */
function ShellexLogo({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      aria-label="Go to dashboard"
    >
      <div
        className="w-[34px] h-[34px] rounded-lg overflow-hidden block"
        style={{ border: "1px solid var(--border)" }}
      >
        <img
          src={shellexLogo}
          alt="Shellex"
          className="w-full h-full object-cover block select-none"
          draggable={false}
        />
      </div>
    </button>
  );
}

/* ─────────────────────────────────────────────
   IconButton
   Reusable header action button — CSS-only
   hover, no inline mouse handlers anywhere.
───────────────────────────────────────────── */
type IconButtonVariant = "default" | "destructive";

function IconButton({
  onClick,
  title,
  variant = "default",
  children,
}: {
  onClick: () => void;
  title: string;
  variant?: IconButtonVariant;
  children: React.ReactNode;
}) {
  const base =
    "relative w-[32px] h-[32px] rounded-lg flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

  const variants: Record<IconButtonVariant, string> = {
    default:
      "text-muted-foreground hover:bg-muted hover:text-foreground",
    destructive:
      "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
  };

  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`${base} ${variants[variant]}`}
    >
      {children}
    </button>
  );
}

/* ─────────────────────────────────────────────
   getInitials helper
───────────────────────────────────────────── */
function getInitials(username?: string): string {
  if (!username?.trim()) return "?";
  const parts = username.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/* ─────────────────────────────────────────────
   Header
───────────────────────────────────────────── */
export default function Header({ location }: { location?: string }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  const navigate = useNavigate();
  const { t } = useLanguageContext();
  const { user } = useAuthContext();
  const { avatarUrl, isLoading: avatarLoading } = useAvatar();

  const handleLogout = async () => {
    setLogoutLoading(true);
    setLogoutError(false);
    try {
      await logoutUser();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      setLogoutError(true);
      setLogoutLoading(false);
    }
  };

  return (
    <>
      {/* ── Header bar ───────────────────────────────── */}
      <header className="relative border-b bg-background" style={{ borderColor: "var(--border)" }}>

        {/* Brand accent line — olive gradient bleeding under the border.
            Subtle but gives the header a signature finish. */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-px pointer-events-none"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, var(--action-primary) 20%, color-mix(in oklch, var(--action-primary) 40%, transparent) 55%, transparent 100%)",
            opacity: 0.55,
          }}
        />

        <div className="w-full px-6 flex items-center justify-between" style={{ height: "56px" }}>

          {/* ── Left: Logo + Breadcrumb ─────────────────── */}
          <div className="flex items-center gap-3">
            <ShellexLogo onClick={() => navigate("/dashboard")} />

            <div className="flex flex-col justify-center gap-0">
              {/* Breadcrumb row */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => navigate("/dashboard")}
                  className="text-[15px] font-bold tracking-tight leading-none transition-opacity hover:opacity-70 focus:outline-none focus-visible:underline"
                  style={{
                    color: "var(--foreground)",
                    fontFamily: "var(--font-sans)",
                    letterSpacing: "-0.025em",
                  }}
                >
                  Shellex
                </button>

                {location && (
                  <>
                    <span
                      className="text-[13px] leading-none select-none"
                      style={{ color: "var(--border)", fontWeight: 300 }}
                    >
                      /
                    </span>
                    <span
                      className="text-[12.5px] font-medium leading-none"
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
                className="text-[10px] leading-none mt-[5px]"
                style={{
                  color: "var(--muted-foreground)",
                  fontFamily: "var(--font-sans)",
                  letterSpacing: "0.015em",
                  opacity: 0.7,
                }}
              >
                {t("Header.title")}
              </p>
            </div>
          </div>

          {/* ── Right: Actions ──────────────────────────── */}
          <div className="flex items-center gap-0.5">

            {/* Help */}
            <IconButton onClick={() => navigate("/help")} title="Help & Walkthrough">
              <HelpCircle className="w-[15px] h-[15px]" strokeWidth={1.8} />
            </IconButton>

            {/* Settings */}
            <IconButton onClick={() => setSettingsOpen(true)} title="Settings">
              <Settings className="w-[15px] h-[15px]" strokeWidth={1.8} />
            </IconButton>

            {/* Logout */}
            <IconButton
              onClick={() => setLogoutOpen(true)}
              title="Logout"
              variant="destructive"
            >
              <LogOut className="w-[15px] h-[15px]" strokeWidth={1.8} />
            </IconButton>

            {/* Divider */}
            <div
              className="w-px h-[18px] mx-[6px] flex-shrink-0"
              style={{ backgroundColor: "var(--border)" }}
              aria-hidden="true"
            />

            {/* Avatar */}
            <button
              onClick={() => navigate("/profile")}
              title={user?.username || "Profile"}
              aria-label={`Go to profile — ${user?.username ?? "user"}`}
              className="relative rounded-full flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background group"
            >
              <div
                className="w-[30px] h-[30px] rounded-full overflow-hidden flex items-center justify-content-center transition-shadow duration-150"
                style={{
                  background: "var(--action-primary)",
                  outline: "2px solid var(--background)",
                  outlineOffset: "1.5px",
                  boxShadow: "0 0 0 3.5px color-mix(in oklch, var(--action-primary) 30%, transparent)",
                }}
              >
                {avatarLoading ? (
                  <div className="w-full h-full animate-pulse" style={{ background: "var(--action-primary)" }} />
                ) : avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user?.username ?? "Profile"}
                    className="w-full h-full object-cover block"
                    draggable={false}
                  />
                ) : (
                  <span
                    className="w-full h-full flex items-center justify-center text-[10.5px] font-bold tracking-wider select-none"
                    style={{
                      color: "var(--action-primary-foreground)",
                      fontFamily: "var(--font-sans)",
                    }}
                  >
                    {getInitials(user?.username)}
                  </span>
                )}
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* ── Modals ───────────────────────────────────── */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <LogoutConfirmModal
        isOpen={logoutOpen}
        onClose={() => {
          setLogoutOpen(false);
          setLogoutError(false);
        }}
        onConfirm={handleLogout}
        loading={logoutLoading}
        error={logoutError}
        title={t("Header.logout_confirm.title")}
        message={
          logoutError
            ? t("Header.logout_confirm.error") ?? "Logout failed. Please try again."
            : t("Header.logout_confirm.message")
        }
        confirmLabel={t("Header.logout_confirm.confirm")}
        cancelLabel={t("Header.logout_confirm.cancel")}
      />
    </>
  );
}