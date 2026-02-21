import { FileText, Settings, LogOut, HelpCircle, Shield } from "lucide-react";
import { logoutUser } from "../../api/authApi";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import SettingsModal from "../SettingsModal";
import { useLanguageContext } from "../../context/LanguageContext";
import { useAuthContext } from "../../context/authContext";
import LogoutConfirmModal from "./LogoutConfirmModal";

export default function Header({ location }: { location?: string }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguageContext();
  const { user, isAdmin } = useAuthContext();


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
    // Logic to open settings modal
    setSettingsOpen(true);
    console.log("Open settings modal");
  };

  const handleHelpClick = () => {
    navigate("/help");
  };



  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="w-full px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <FileText onClick={handleHome} className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                Shellex
                {location && (
                  <>
                    <span className="text-muted-foreground font-normal"> / </span>
                    <span className="text-muted-foreground font-normal">{location}</span>
                  </>
                )}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("Header.title")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {isAdmin && (
              <button
                className="p-2 hover:bg-muted rounded-lg transition-colors text-blue-600"
                onClick={() => navigate("/admin")}
                title="Admin Dashboard"
              >
                <Shield className="w-5 h-5" />
              </button>
            )}
            <button
              className="p-2 hover:bg-muted rounded-lg transition-colors"
              onClick={handleHelpClick}
              title="Help & Walkthrough"
            >
              <HelpCircle className="w-5 h-5 text-foreground" />
            </button>
            <button className="p-2 hover:bg-muted rounded-lg transition-colors">
              <Settings
                className="w-5 h-5 text-foreground"
                onClick={openSettingsModal}
              />
            </button>
            <button
              onClick={() => setLogoutOpen(true)}
              className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group"
              title="Logout"
            >
              <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive" />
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
      <div><SettingsModal isOpen={settingsOpen} onClose={() => { console.log("closing msettings modal"); setSettingsOpen(false); }} /> </div>
      <LogoutConfirmModal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title={t("Header.logout_confirm.title")}
        message={t("Header.logout_confirm.message")}
        confirmLabel={t("Header.logout_confirm.confirm")}
        cancelLabel={t("Header.logout_confirm.cancel")}
      >

      </LogoutConfirmModal>

    </>
  );

}