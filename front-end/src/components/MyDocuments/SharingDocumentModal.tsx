import { useLanguageContext } from "../../context/LanguageContext";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";

const mockSharedUsers = [
    { id: 1, name: "Alice Johnson", email: "alice_johnson@shellex.com" },
    { id: 2, name: "Bob Smith", email: "bob@shellex.com" },
    { id: 3, name: "Charlie Brown", email: "charlie@shellex.com" },
    { id: 4, name: "Diana Prince", email: "diana@shellex.com" }
]

export function SharingDocumentModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const { t } = useLanguageContext();
    const [sharedUsers, setSharedUsers] = useState(mockSharedUsers);
    const [searchTerm, setSearchTerm] = useState("");

    useEffect(() => {
        if (searchTerm === "") {
            setSharedUsers(mockSharedUsers);
        } else {
            const filtered = mockSharedUsers.filter(user =>
                user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                user.email.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setSharedUsers(filtered);
        }
    }, [searchTerm]);

    if (!isOpen) return null;


    return (
        <div className="h-full-screen bg-gray-800/50 fixed inset-0 flex items-center justify-center z-50 "
            onClick={onClose}
        >
            <div
                className="flex-column bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className="flex justify-between items-start mb-4">
                    <h2 className="text-xl font-semibold mb-4">
                        {t('DocumentsPage.sharing_modal.title')}
                    </h2>

                    <button
                        onClick={onClose}
                        className="text-2xl align-right font-bold text-foreground">
                        <X />
                    </button>
                </div>

                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <div className="w-full sm:flex-1 max-w-lg sm:mr-6">
                            <input
                                type="text"
                                placeholder={t("DocumentsPage.sharing_modal.search_placeholder")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full h-9 rounded-lg border border-border bg-card px-4 py-3 text-foreground text-base opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground"
                                style={{ fontFamily: 'Inter, sans-serif' }}
                            />

                        </div>
                    </div>
                </div>

                <div className="my-2 bg-card border border-border rounded-(--radius) max-h-60 overflow-y-auto z-10">
                    {sharedUsers.map(user => (
                        <div
                            key={user.id}
                            className="px-4 py-2 hover:bg-accent cursor-pointer flex flex-col"
                        >
                            <span className="font-medium text-foreground">{user.name}</span>
                            <span className="text-sm text-muted-foreground">{user.email}</span>
                        </div>
                    ))}
                    {sharedUsers.length === 0 && (
                        <div className="px-4 py-2 text-muted-foreground">
                            {t('DocumentsPage.sharing_modal.no_users_found')}
                        </div>
                    )}

                </div>
                <div
                    className="flex justify-end gap-2"
                >
                    <button
                        className="bg-muted text-foreground px-4 py-2 rounded hover:bg-muted/50"
                        onClick={onClose}
                    >
                        {t('DocumentsPage.sharing_modal.cancel_button')}
                    </button>
                    <button
                        className="bg-secondary text-white px-4 py-2 rounded hover:bg-secondary/80"
                    >
                        {t('DocumentsPage.sharing_modal.share_button')}
                    </button>
                </div>
            </div>
        </div>
    );
}