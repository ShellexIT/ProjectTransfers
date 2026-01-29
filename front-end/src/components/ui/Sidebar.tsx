import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import logo from "../../assets/logo-black.png";
import {
    PanelLeftClose,
    LayoutDashboard,
    CircleUser,
    PanelLeftOpen,
    FileText,
    PanelsTopLeft,
    Sun,
    Moon
} from "lucide-react";
import { useLanguageContext } from "../../context/LanguageContext";

export default function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();
    const [isOpen, setIsOpen] = useState(() => {
        const saved = localStorage.getItem("sidebarOpen");
        return saved !== null ? JSON.parse(saved) : true;
    });
    const { t } = useLanguageContext();


    // Dark mode state
    const [theme, setTheme] = useState(
        localStorage.getItem("theme") || "light"
    );

    const toggleSidebar = () => {
        setIsOpen((prev: boolean) => !prev);
    };

    const toggleTheme = () => {
        const newTheme = theme === "light" ? "dark" : "light";
        setTheme(newTheme);
        localStorage.setItem("theme", newTheme);
    };

    // Apply theme to HTML <html> element
    useEffect(() => {
        if (theme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
    }, [theme]);

    useEffect(() => {
        localStorage.setItem("sidebarOpen", JSON.stringify(isOpen));
    }, [isOpen]);

    const linkStyling = (path: string) =>
        `flex items-center p-2 rounded-md cursor-pointer transition-colors hover:bg-muted ${
            location.pathname === path 
            ? "bg-muted text-foreground font-medium"
            : "text-muted-foreground hover:text-foreground"
        }`;

    return (
        <div
            className={`bg-card border-r border-border sticky top-0 h-screen flex flex-col px-4 py-6 justify-between transition-all duration-300 ${
                isOpen ? "w-64" : "w-16"
                }`}
        >
            {/* Header */}
            <div className="flex flex-row items-center justify-between">
                {isOpen && (
                    <div>
                        <img
                            src={logo}
                            style={{ width: 160 }}
                            onClick={() => navigate("/")}
                            className="cursor-pointer dark:invert"
                            alt="Logo"
                        />
                        <p className="text-xs tracking-widest text-muted-foreground">
                            {t("sidebar.title")}
                        </p>
                    </div>
                )}
                <div
                    onClick={toggleSidebar}
                    className="cursor-pointer p-1 rounded hover:bg-muted transition-colors"
                >
                    {isOpen ? (
                        <PanelLeftClose className="w-5 h-5 text-foreground" />
                    ) : (
                        <PanelLeftOpen className="w-5 h-5 text-foreground" />
                    )}
                </div>
            </div>

            {/* Main Menu */}
            <div className="flex flex-col py-4 gap-1 flex-1">
                {isOpen && (
                    <p className="font-semibold tracking-widest text-muted-foreground text-xs mb-2 px-2">
                        {t("sidebar.menu")}
                    </p>
                )}

                <div
                    className={linkStyling("/dashboard")}
                    onClick={() => navigate("/dashboard")}
                >
                    <LayoutDashboard className="w-5 h-5" />
                    {isOpen && <span className="px-2">{t("sidebar.dashboard")}</span>}
                </div>

                <div
                    className={linkStyling("/templates")}
                    onClick={() => navigate("/templates")}
                >
                    <PanelsTopLeft className="w-5 h-5" />
                    {isOpen && <span className="px-2">{t("sidebar.templates")}</span>}
                </div>

                <div
                    className={linkStyling("/myDocuments")}
                    onClick={() => navigate("/myDocuments")}
                >
                    <FileText className="w-5 h-5" />
                    {isOpen && <span className="px-2">{t("sidebar.documents")}</span>}
                </div>

                {/* Upload Template moved to Templates page button */}
            </div>

            {/* Bottom Section */}
            <div className="flex flex-col gap-2">
                {/* THEME TOGGLE */}
                <div
                    className="flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-muted transition-colors text-foreground"
                    onClick={toggleTheme}
                >
                    {isOpen && (
                        <span className="text-sm">{theme === "light" ? `${t("sidebar.theme_toggle.light")}` : `${t("sidebar.theme_toggle.dark")}`}</span>
                    )}
                    {theme === "light" ? (
                        <Sun className="w-5 h-5" />
                    ) : (
                        <Moon className="w-5 h-5" />
                    )}
                </div>

                {/* PROFILE */}
                <div className="flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-muted transition-colors text-foreground"
                    onClick={() => navigate("/profile")}
                >
                    {isOpen && <span className="text-sm">{t("sidebar.profile")}</span>}
                    <CircleUser className="w-5 h-5"  />
                </div>
            </div>
        </div>
    );
}