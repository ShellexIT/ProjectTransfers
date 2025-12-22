import { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/logo-black.png";
import { PanelLeftClose, LayoutDashboard, CircleUser, PanelLeftOpen, FileText, PanelsTopLeft, Upload } from "lucide-react";


export default function Sidebar() {
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(true);

    const toggleSidebar = () => {
        setIsOpen((prev) => !prev);
    };

    const linkStyling = (path: string) =>
        `flex items-center p-1 rounded-md cursor-pointer hover:bg-gray-100 ${location.pathname === path ? "bg-gray-300 text-black" : ""
        }`;


    return (
        <div className={` bg-background sticky top-0 h-screen flex flex-col px-4 py-6 justify-between ${isOpen ? "w-64" : "w-16"}`}>
            <div className=" flex flex-row color-black items-center justify-between">
                {isOpen && <div>
                    <img src={logo} style={{ width: 160 }}  onClick={()=> navigate("/")}/>
                    <p className="text-xs tracking-widest">Document Automation</p>
                </div>}
                <div className="" onClick={toggleSidebar}>
                    {isOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
                </div>
            </div>
            <div className=" flex flex-col py-4 h-100">
                {isOpen && <p className="font-semibold tracking-widest text-zinc-400">MAIN MENU</p>}
                <div className={`${linkStyling("/")}`} onClick={()=> navigate("/")}>
                    <LayoutDashboard />
                    {isOpen && <span className="px-2">Dashboard</span>}
                </div>

                <div className={`${linkStyling("/templates")}`} onClick={()=> navigate("/templates")}>
                    <PanelsTopLeft />
                    {isOpen && <span className="px-2">Templates</span>}
                </div>

                <div className={`${linkStyling("/myDocuments")}`} onClick={()=> navigate("/myDocuments")}>
                    <FileText />
                    {isOpen && <span className="px-2">My Documents</span>}
                </div>

                <div className={`${linkStyling("/upload-template")}`} onClick={()=> navigate("/upload-template")}>
                    <Upload />
                    {isOpen && <span className="px-2">Upload Template</span>}
                </div>
            </div>
            <div className={`flex items-center justify-between p-1 rounded-md cursor-pointer hover:bg-gray-100 ${location.pathname === "/profile" ? "bg-gray-300 text-black" : ""}`}
            onClick={() => navigate("/profile")}
            >
                {isOpen ? <p>Profile</p> : null}
                <CircleUser />
            </div>
        </div>
    );
}