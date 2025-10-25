import { useState } from "react";
import { Settings, LogOut, Star } from "lucide-react";
import Sidebar from "../components/ui/Sidebar";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "../components/ui/table";


const sampleTemplates = [
    { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
    { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
    { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
    { doc: 'Agreement-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true },
    { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
    { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
    { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
    { doc: 'Agreemet-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true },
    { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
    { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
    { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
    { doc: 'Agreement-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true }
];


export default function TemplatePage() {
    const columns = ['Name', 'Type', 'Last Updated', 'Favorite'];
    const [templates, setTemplates] = useState(sampleTemplates);
    const [activeTab, setActiveTab] = useState<"all" | "favs">("all");

    const filteredTemplates = activeTab === "all" ? templates : templates.filter(t => t.favorited);
    const tabsStyling = (tabName: "all" | "favs") => `flex px-2 border-b-3 ${activeTab === tabName ? "text-(--tab-highlight) border-(--tab-highlight)" : "border-(--sidebar-section)"}`;

    const toggleFav = (index: Number) => {
        setTemplates(prev => prev.map((item, i) =>
            i === index ? { ...item, favorited: !item.favorited } : item)
        );
    }


    return (
        <div className="flex flex-row">
            <div className="flex min-h-screen">
                <Sidebar />
            </div>

            <div className="w-full min-h-screen bg-white font-sans">
                {/* Header */}
                <header className="border-b border-border bg-white">
                    <div className="w-full px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <p className="text-xl font-semibold text-foreground">Templates</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                                <Settings className="w-5 h-5 text-foreground" />
                            </button>
                            <button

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
                <main className="w-full h-screen px-6">
                    {/*Tabs, search bar and new template button container */}
                    <div className="flex m-2">
                        <div className="flex justify-between">
                            <button
                                className={`${tabsStyling("all")}`}
                                onClick={() => {setActiveTab("all") }}>All</button>
                            <button
                                className={tabsStyling("favs")}
                                    onClick={()=>{setActiveTab("favs")}}
                                >Saved</button>
                        </div>
                        <div>
                           
                        </div>
                    </div>
                    <p
                        className="m-2 text-(--sidebar-section) font-semibold">
                        {templates.length} template files available
                    </p>
                    <div className="m-2 shadow-(--shadow-md) overflow-hidden  rounded-(--radius)">
                        <Table className="">
                            <TableHeader className="">
                                    {columns.map((col, index) => (
                                        <TableHead key={index}>{col}</TableHead>
                                    ))}
                            </TableHeader>
                            <TableBody>
                                {filteredTemplates.map((row, i) => (
                                    <TableRow className="bg-card" key={i}>
                                        <TableCell>{row.doc}</TableCell>
                                        <TableCell>{row.type}</TableCell>
                                        <TableCell>{row.type}</TableCell>
                                        <TableCell><Star
                                            onClick={() => toggleFav(i)}
                                            className={`self-center cursor-pointer  ${row.favorited ? "fill-yellow-400 stroke-none" : "stroke-zinc-200"}`} />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </main>
            </div>
        </div>
    );

}