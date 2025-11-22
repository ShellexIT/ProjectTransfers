import { useEffect, useState } from "react";
import { Settings, LogOut, Plus, Search, X } from "lucide-react";
import Sidebar from "../components/ui/Sidebar";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "../components/ui/table";
import { Button } from "../components/ui/button";
import { templateApiService, } from "../services/dataFetchingApi";
import { formatLastOpenedDate } from "../utils/formatting";
import { logoutUser } from "../api/authApi";
import { useNavigate } from "react-router-dom";
import { SourceDocument } from "../types/document";

export default function TemplatePage() {
    const navigate = useNavigate();
    const [templates, setTemplates] = useState<SourceDocument[]>([]);
    const [availableCount, setAvailableCount] = useState<number>(0);
    const [activeTab, setActiveTab] = useState<"all" | "favs">("all");
    const [searchTerm, setSearchTerm] = useState<string>("");
    const [templateType, setTemplateType] = useState<string>("");
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [paginatedTemplates, setPaginatedTemplates] = useState<SourceDocument[]>([]);
    const itemsPerPage = 10;

    const filteredTemplatesList = (term: string)=> {
        var list = templates;
        if (term !== "") {
            list = list.filter((template) =>
                template.fileName.toLowerCase().includes(term.toLowerCase())
            );
        }
        return list;
    }

    const totalPages = Math.ceil(filteredTemplatesList(searchTerm).length / itemsPerPage);
    const handleNextPage = () => {
        if (currentPage < totalPages) setCurrentPage(currentPage + 1);
    };

    const handlePreviousPage = () => {
        if (currentPage > 1) setCurrentPage(currentPage - 1);
    };
    const tabsStyling = (tabName: "all" | "favs") => `flex px-4 py-1 border-b-3 ${activeTab === tabName ? "text-(--tab-highlight) border-(--tab-highlight)" : "border-(--sidebar-section)"}`;

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate("/login");          
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };
    useEffect(() => {
        console.log(searchTerm);
        console.log(templateType);
        //SHOULD FILTER THE AVAILABLE TEMPLATES BASED ON THEIR NAMES
        filteredTemplatesList(activeTab);
    }, [searchTerm, templateType]);

    

    useEffect(() => {
        async function fetchTemplates() {
            try {
                //const temp = await templateApiService.getTemplates();
                const templateDocs = await templateApiService.getAllTemplates();;
                console.log("Fetched templates:", templateDocs);
                // Here you would typically set the fetched documents to state
                setTemplates(templateDocs);
            } catch (error) {
                console.error("Error fetching documents:", error);
            }
        }
        fetchTemplates();
    }, [])

    useEffect(() => {
        const filtered = filteredTemplatesList(searchTerm);
        setAvailableCount(filtered.length);
        setPaginatedTemplates( filtered.slice(
            (currentPage - 1) * itemsPerPage,
            currentPage * itemsPerPage
        ));

        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
       
    }, [templates, activeTab, searchTerm, currentPage]);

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
                                onClick={handleLogout}
                                className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group"
                                title="Logout"
                            >
                                <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive"
                                 />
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
                                <Search />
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

                        <Button variant={"secondary"} disabled>
                            <div>
                                <Plus size={120} strokeWidth={3} />
                            </div>
                            <span>Add New Template</span></Button>
                    </div>
                    <p
                        className="m-2 text-(--sidebar-section) font-semibold">
                        {availableCount} Templates Found
                    </p>
                    <div className="m-2 shadow-(--shadow-md) overflow-hidden  rounded-(--radius)">
                        <Table className="">
                            <TableHeader className="">
                                <TableRow>
                                    <TableHead className="w-[40%]">Name</TableHead>
                                    <TableHead className="w-[10%]">Type</TableHead>
                                    <TableHead className="w-[10%]">Size</TableHead>
                                    <TableHead className="w-[20%]">Last Modified</TableHead>
                                    <TableHead className="w-[20%]">Language</TableHead>

                                </TableRow>
                            </TableHeader>
                            
                            <TableBody>
                                {paginatedTemplates.map((row: SourceDocument, i: number) => (
                                    <TableRow className="bg-card" key={i}>
                                        <TableCell>{row.fileName}</TableCell>
                                        <TableCell>{row.fileType}</TableCell>
                                        <TableCell>{row.sizeFormatted}</TableCell>
                                        <TableCell>{formatLastOpenedDate(row.lastModified)}</TableCell>
                                        <TableCell>{row.language}</TableCell>
                                    </TableRow>))}
                            </TableBody> 
                        </Table>

                    </div>
                    <div className="flex justify-between items-center mt-4">
                        <button
                            onClick={handlePreviousPage}
                            disabled={currentPage === 1}
                            className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <p>
                            Page {currentPage} of {totalPages}
                        </p>
                        <button
                            onClick={handleNextPage}
                            disabled={currentPage === totalPages}
                            className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </main>
            </div>
        </div>
    );

}