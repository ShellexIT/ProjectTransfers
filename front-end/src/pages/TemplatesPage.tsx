import { useEffect, useState } from "react";
import { Settings, LogOut, Star, Plus, Search, X } from "lucide-react";
import Sidebar from "../components/ui/Sidebar";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "../components/ui/table";
import { Button } from "../components/ui/button";
import { documentApiService} from "../services/dataFetchingApi";
import {SourceDocument} from "../types/document";

// const sampleTemplates = [
//     { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
//     { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
//     { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
//     { doc: 'Agreement-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true },
//     { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
//     { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
//     { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
//     { doc: 'Agreemet-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true },
//     { doc: 'Contract-2024-001.pdf', type: 'Contract', time: '5 min ago', favorited: true },
//     { doc: 'Invoice-INV-2024-789.pdf', type: 'Invoice', time: '12 min ago', favorited: false },
//     { doc: 'Report-Q4-2024.docx', type: 'Report', time: '23 min ago', favorited: false },
//     { doc: 'Agreement-NDA-XXX.pdf', type: 'Contract', time: '1 hour ago', favorited: true }
// ];



export default function TemplatePage() {
    const columns = ['Name', 'Type', 'Size', 'Language', 'Category'];
    const [templates, setTemplates] = useState<SourceDocument[]>([]);
    const [activeTab, setActiveTab] = useState<"all" | "favs">("all");
    const [searchTerm, setSearchTerm] = useState<string>("");
    const [templateType, setTemplateType] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(true);
    

    const filteredTemplatesList = (activeTab: "all" | "favs", term: string) => {
        var list = activeTab === "all" ? templates : templates.filter(t => t.favorited);
        if (term !== "") {
            list = list.filter(doc => doc.doc.toLowerCase().includes(term.toLowerCase()));
        }

        return list;
    }

    const tabsStyling = (tabName: "all" | "favs") => `flex px-4 py-1 border-b-3 ${activeTab === tabName ? "text-(--tab-highlight) border-(--tab-highlight)" : "border-(--sidebar-section)"}`;

    const toggleFav = (index: Number) => {
        setTemplates(prev => prev.map((item, i) =>
            i === index ? { ...item, favorited: !item.favorited } : item)
        );
    }

    useEffect(() => {
        console.log(searchTerm);
        //SHOULD FILTER THE AVAILABLE TEMPLATES BASED ON THEIR NAMES
        filteredTemplatesList(activeTab, searchTerm);
    }, [searchTerm]);

    useEffect(() => {
        //SHOULD BE FILTERING THE TYPE OF TEMPLATES SHOWN
        console.log(templateType);
    }, [templateType]);

    useEffect(() => {
        async function fetchTemplates() {   
            try {
                //const temp = await templateApiService.getTemplates();
                const templateDocs = await documentApiService.getAllDocuments();
                console.log("Fetched templates:", templateDocs);
                // Here you would typically set the fetched documents to state
                setTemplates(templateDocs);
            } catch (error) {
                console.error("Error fetching documents:", error);
            }finally{
                setLoading(false);
            }
        }
        fetchTemplates();
    }, [])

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
                    <div className="flex justify-between items-center m-2 gap-3">
                        <div className="flex ">
                            <button
                                className={`${tabsStyling("all")}`}
                                onClick={() => { setActiveTab("all") }}>All</button>
                            <button
                                className={tabsStyling("favs")}
                                onClick={() => { setActiveTab("favs") }}
                            >Saved</button>
                        </div>
                        <div className="flex w-full gap-2">
                            <div className="basis-2/3 flex  border border-(--muted) p-1 rounded-(--radius)">
                                <Search/>
                                <input
                                    className="w-full bg-transparent outline-none px-2"
                                    id="template-search"
                                    value={searchTerm}
                                    onChange={(e) => {
                                        e.preventDefault();
                                        setSearchTerm(e.target.value.trimStart());
                                    }}
                                    placeholder="Search Templates ... "></input>
                                {searchTerm.length > 0 &&
                                    <X onClick={(e) => {
                                        e.preventDefault();
                                        setSearchTerm("");
                                    }} />
                                }
                                    
                            </div>
                            <select
                                onChange={(e) => setTemplateType(e.target.value)}
                                className="basis-1/3 border  border-(--muted) p-1 rounded-(--radius)">
                                <option value="">Template Type</option>
                                <option value="quotes">Quotes</option>
                                <option value="invoices">Invoice</option>
                            </select>
                        </div>

                        <Button variant={"secondary"}>
                            <div>
                                <Plus size={120} strokeWidth={3} />
                            </div>
                            <span>Add New Template</span></Button>
                    </div>
                    <p
                        className="m-2 text-(--sidebar-section) font-semibold">
                        {templates.length} template files available
                    </p>
                    <div className="m-2 shadow-(--shadow-md) overflow-hidden  rounded-(--radius)">
                        <Table className="">
                            <TableHeader className="">
                                <TableRow>
                                    {columns.map((col, index) => (
                                        <TableHead key={index}>{col}</TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {/* {filteredTemplatesList(activeTab, searchTerm).map((row: { doc: string; type: string; time: string; favorited: boolean }, i: number) => ( */}
                                {filteredTemplatesList(activeTab, searchTerm).map ((row: SourceDocument, i: number) => ( 
                                    <TableRow className="bg-card" key={i}>
                                        <TableCell>{row.fileName}</TableCell>
                                        <TableCell>{row.fileType}</TableCell>
                                        <TableCell>{row.size}</TableCell>
                                        <TableCell>{row.language}</TableCell>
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