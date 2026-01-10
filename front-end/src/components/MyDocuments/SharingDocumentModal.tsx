import { useLanguageContext } from "../../context/LanguageContext";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { shareDocument } from "../../api/documentApi";
import { GeneratedDocument } from "../../types/document";
import { getUsers } from "../../api/authApi";
import { get } from "http";

const mockSharedUsers = [
    { id: 1, name: "Alice Johnson", email: "alice_johnson@shellex.com" },
    { id: 2, name: "Bob Smith", email: "bob@shellex.com" },
    { id: 3, name: "Charlie Brown", email: "charlie@shellex.com" },
    { id: 4, name: "Diana Prince", email: "diana@shellex.com" }
]

type User = {
    id: number;
    displayName: string;
    email: string;
}

const mockDocument: GeneratedDocument = {
    id: "1",
    fileName: "Sample Document",
    fileType: "pdf",
    documentType: "report",
    projectId: "proj_123",
    projectName: "Sample Project",
    createdAt: new Date(),
    sizeFormatted: "2 MB",
    blob: new Blob(),
    type: 'document',
    parentId: undefined,
    children: undefined
};

export function SharingDocumentModal({ isOpen, onClose, document }: { isOpen: boolean; onClose: () => void, document: GeneratedDocument }) {
    const { t } = useLanguageContext();
    const [users, setUsers] = useState<User[]>([]);

    useEffect(() => {
        if (isOpen) {
            getUsers()
                .then((fetchedUsers) => {
                    setUsers(fetchedUsers);
                })
                .catch(() => {
                    alert(t('DocumentsPage.sharing_modal.error_fetching_users'));
                });
        }
    }, [isOpen]);


    const [sharedUsers, setSharedUsers] = useState(mockSharedUsers);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedUsers, setSelectedUsers] = useState<number[]>([]);

    const handleSharing = () => {
        // console.log("Sharing document", document.id, "with users", selectedUsers);
        

        if (selectedUsers.length === 0) {
            alert(t('DocumentsPage.sharing_modal.error_message'));
            return;
        } else {
            // call share document API
            // for demo purpose, we use documentId = 1
            shareDocument(1, selectedUsers)
                .then(() => {
                    alert(t('DocumentsPage.sharing_modal.success_message'));
                    onClose();
                })
                .catch(() => {
                    alert(t('DocumentsPage.sharing_modal.error_message'));
                });
        }
    }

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

    // when user is selected show them at the top of the list
    useEffect(() => {
        const selected = mockSharedUsers.filter(user => selectedUsers.includes(user.id));
        const unselected = mockSharedUsers.filter(user => !selectedUsers.includes(user.id));
        setSharedUsers([...selected, ...unselected]);
    }, [selectedUsers]);

    if (!isOpen) return null;


    return (
        <div className="h-full-screen bg-gray-800/50 fixed inset-0 flex items-center justify-center z-50 "
            onClick={onClose}
        >
            <div
                className="flex-column bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
                onClick={(e) => e.stopPropagation()}
            >
                {/* title and exit */}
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

                {/* search bar */}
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

                <div className="my-2 flex flex-wrap gap-1" >
                    {selectedUsers.length > 0 && selectedUsers.map(userId => {
                        const user = mockSharedUsers.find(u => u.id === userId);
                        if (!user) return null;
                        return (
                            <div
                                key={user.id}
                                className="px-4 py-2 bg-secondary/10 hover:bg-secondary/20 cursor-pointer flex"
                            >
                                <span>{user.name}</span>
                                <X
                                    style={{ color: "gray" }}
                                    onClick={() => {
                                        setSelectedUsers(selectedUsers.filter(id => id !== user.id));
                                    }}
                                />
                            </div>
                        );

                    })}
                </div>

                <div className="my-2 bg-card border border-border rounded-(--radius) max-h-60 overflow-y-auto z-10">
                    {users && users.map(user => (
                        <div
                            onClick={() => {
                                if (selectedUsers.includes(user.id)) {
                                    setSelectedUsers(selectedUsers.filter(id => id !== user.id));
                                } else {
                                    setSelectedUsers([...selectedUsers, user.id]);
                                }
                            }}
                            key={user.id}
                            className="px-4 py-2 hover:bg-muted cursor-pointer flex flex-row justify-between items-center"
                        >
                            <div className="flex flex-col justify-between">
                                <span className="font-medium text-foreground">{user.displayName}</span>
                                <span className="text-sm text-muted-foreground">{user.email}</span>
                            </div>
                            {selectedUsers.includes(user.id) && (
                                <span className="text-sm text-green-500">
                                    {t('DocumentsPage.sharing_modal.selected')}
                                </span>
                            )}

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
                        disabled={selectedUsers.length === 0}
                        onClick={handleSharing}
                        className={`bg-secondary text-white px-4 py-2 rounded hover:bg-secondary/80 ${selectedUsers.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {t('DocumentsPage.sharing_modal.share_button')}
                    </button>
                </div>
            </div>
        </div>
    );
}