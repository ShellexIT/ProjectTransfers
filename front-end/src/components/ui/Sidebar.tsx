// components/ui/Sidebar.tsx — UPDATED WITH TEMPLATE BUILDER LINK
//
// Changes: Added "Template Builder" navigation item with Wand2 icon
// Add the highlighted section to your existing Sidebar component.

import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import logo from "../../assets/logo-black.png";
import {
  PanelLeftClose,
  LayoutDashboard,
  CircleUser,
  PanelLeftOpen,
  FileText,
  PanelsTopLeft,
  Sun,
  Moon,
  Wand2,  // ← NEW IMPORT
  Shield,
} from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";
import { useViewTransitionNavigate } from "../../hooks/useViewTransitionNavigate";
import { useAuthContext } from "../../context/authContext";

export default function Sidebar() {
  const navigateWithTransition = useViewTransitionNavigate();
  const location = useLocation();
  
  const { isAdmin } = useAuthContext();

  // Persist sidebar state in localStorage (from staging)
  const [isOpen, setIsOpen] = useState(() => {
    const saved = localStorage.getItem("sidebarOpen");
    return saved !== null ? JSON.parse(saved) : true;
  });

  const { t } = useLanguageContext();
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");

  const toggleSidebar = () => {
    setIsOpen((prev: boolean) => {
      const newValue = !prev;
      localStorage.setItem("sidebarOpen", JSON.stringify(newValue));
      return newValue;
    });
  };

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
  };

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const linkStyling = (path: string) =>
    `flex items-center p-2 rounded-md  cursor-pointer transition-colors hover:bg-hovering ${isOpen ? "" : "justify-center"}
    ${location.pathname === path || (path === "/admin" && location.pathname.startsWith("/admin"))
      ? "bg-(--hovering) text-sidebar-primary font-medium"
      : "text-sidebar-foreground hover:text-foreground "
    }`;

  // Helper for matching multiple paths (e.g., /my-templates AND /template-builder)
  const linkStylingMulti = (paths: string[]) =>
    `flex items-center p-2 rounded-md cursor-pointer transition-colors hover:bg-hovering ${
      paths.some((p) => location.pathname.startsWith(p))
        ? "bg-muted text-sidebar-primary font-medium"
        : "text-sidebar-foreground hover:text-foreground"
    }`;

  return (
    <div
      className={`bg-sidebar border-r border-border sticky top-0 h-screen flex flex-col px-4 py-6 justify-between transition-all duration-300 ${isOpen ? "w-64" : "w-16"
        }`}
    >
      {/* Header */}
      <div className="flex flex-row h-12 items-center justify-between">
        {isOpen && (
          <div>
            <img
              src={logo}
              style={{ width: 160 }}
              onClick={() => navigateWithTransition("/")}
              className="cursor-pointer dark:invert"
              alt="Logo"
            />
            <p className="text-xs tracking-widest text-sidebar-foreground">
              {t("sidebar.title")}
            </p>
          </div>
        )}
        <div
          onClick={toggleSidebar}
          className="cursor-pointer p-1 rounded hover:bg-muted transition-colors"
        >
          {isOpen ? (
            <PanelLeftClose className="w-5 h-5 text-sidebar-foreground" />
          ) : (
            <PanelLeftOpen className="w-5 h-5 text-sidebar-foreground" />
          )}
        </div>
      </div>

      {/* Main Menu */}
      <div className="flex flex-col py-4 s gap-1 flex-1">
        <div className="h-6 flex items-center px-2 mb-2 shrink-0">
          <p className={`font-semibold  ${isOpen ? "opacity-100" : "opacity-0"} tracking-widest text-sidebar-foreground/50 text-s px-2`}>
            {t("sidebar.menu")}
          </p>
        </div>

        <div
          className={linkStyling("/dashboard")}
          onClick={() => navigateWithTransition("/dashboard")}
        >
          <LayoutDashboard className="w-5 h-5 shrink-0" />
          {isOpen && <span className="px-2">{t("sidebar.dashboard")}</span>}
        </div>

        <div
          className={linkStyling("/templates")}
          onClick={() => navigateWithTransition("/templates")}
        >
          <PanelsTopLeft className="w-5 h-5 shrink-0" />
          {isOpen && <span className="px-2">{t("sidebar.templates")}</span>}
        </div>

        <div
          className={linkStylingMulti(["/my-templates", "/template-builder"])}
          onClick={() => navigateWithTransition("/my-templates")}
        >
          <Wand2 className="w-5 h-5 shrink-0" />
          {isOpen && <span className="px-2">Template Builder</span>}
        </div>

        <div
          className={linkStyling("/myDocuments")}
          onClick={() => navigateWithTransition("/myDocuments")}
        >
          <FileText className="w-5 h-5 shrink-0" />
          {isOpen && <span className="px-2">{t("sidebar.documents")}</span>}
        </div>

        {isAdmin && (
          <div
            className={linkStyling("/admin")}
            onClick={() => navigateWithTransition("/admin")}
          >
            <Shield className="w-5 h-5 shrink-0" />
            {isOpen && <span className="px-2">Admin</span>}
          </div>
        )}
      </div>

      {/* Bottom Section */}
      <div className="flex flex-col gap-2">
        <div
          className="flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-(--hovering) transition-colors text-foreground"
          onClick={toggleTheme}
        >
          {isOpen && (
            <span className="text-sm">
              {theme === "light"
                ? `${t("sidebar.theme_toggle.light")}`
                : `${t("sidebar.theme_toggle.dark")}`}
            </span>
          )}
          {theme === "light" ? (
            <Sun className="w-5 h-5" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
        </div>

        <div
          className="flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-(--hovering) transition-colors text-foreground"
          onClick={() => navigateWithTransition("/profile")}
        >
          {isOpen && <span className="text-sm">{t("sidebar.profile")}</span>}
          <CircleUser className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}