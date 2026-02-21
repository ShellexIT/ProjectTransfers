import { useLanguageContext } from "../../context/LanguageContext";
import { X,  CheckCircle} from "lucide-react";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { shareDocument } from "../../api/documentApi";
import { GeneratedDocument } from "../../types/document";
import { getUsers } from "../../api/authApi";


type User = {
    id: number;
    displayName: string;
    email: string;
}

export function SharingDocumentModal({ isOpen, onClose, document }: { isOpen: boolean; onClose: () => void, document: GeneratedDocument }) {
    const { t } = useLanguageContext();
    const [users, setUsers] = useState<User[]>([]);

    useEffect(() => {
        if (isOpen) {
            getUsers()
                .then((fetchedUsers) => {
                    setUsers(fetchedUsers);
                    setfilteredUsers(fetchedUsers);
                })
                .catch(() => {
                    alert(t('DocumentsPage.sharing_modal.error_fetching_users'));
                });
        }
    }, [isOpen]);


    const [filteredUsers, setfilteredUsers] = useState(users)
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedUsers, setSelectedUsers] = useState<number[]>([]);
    const [status, setStatus] = useState<"initial" | 'success' | 'error'>("initial");


    const handleSharing = () => {
        if (selectedUsers.length === 0) return;
        

        shareDocument(document.id, selectedUsers)
            .then(() => {
                setStatus('success');
            }).catch(() => {
                setStatus('error');              
            });
    }

    const handleClose = () => {
        setStatus('initial');
        setSearchTerm("");
        setSelectedUsers([]);
        onClose();
    }

    useEffect(() => {
        if (searchTerm === "") {
            setfilteredUsers(users);
        } else {
            const filtered = users.filter(user =>
                user.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                user.email.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setfilteredUsers(filtered);
        }
    }, [searchTerm]);



    const renderSuccessState = (docName: string) => (
        <div className="flex flex-col items-center justify-center">
            <CheckCircle className="text-green-500 mb-4" size={48} />
            <h2 className="text-xl font-semibold mb-4">
                {t('DocumentsPage.sharing_modal.success.title')}
            </h2>
            <p className="text-center mb-4">
                {t('DocumentsPage.sharing_modal.success.message', { documentName: docName })}
            </p>
            <button
                id="close-success-modal-button"
                onClick={handleClose}
                className="bg-secondary text-white px-4 py-2 rounded hover:bg-secondary/80"
            >
                {t('DocumentsPage.sharing_modal.success.close_button')}
            </button>
        </div>
    );

    const renderErrorState = () => (
        <div className="flex flex-col items-center justify-center">
            <h2 className="text-xl font-semibold mb-4">
                {t('DocumentsPage.sharing_modal.error.title')}
            </h2>
            <p className="text-center mb-4">
                {t('DocumentsPage.sharing_modal.error.message', { documentName: document.fileName })}
            </p>
            <button
                id="close-error-modal-button"
                onClick={handleClose}
                className="bg-secondary text-white px-4 py-2 rounded hover:bg-secondary/80"
            >
                {t('DocumentsPage.sharing_modal.error.close_button')}
            </button>
        </div>
    );

    const renderInitialState = () => (
        <div>
            {/* title and exit */}
            <div
                className="flex justify-between items-start mb-4">
                <h2 className="text-xl font-semibold mb-4">
                    {t('DocumentsPage.sharing_modal.initial.title')}
                </h2>

                <button
                    id="exit-initial-modal-button"
                    onClick={handleClose}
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
                            placeholder={t("DocumentsPage.sharing_modal.initial.search_placeholder")}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full h-9 rounded-lg border border-border bg-card px-4 py-3 text-foreground text-base opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground"
                            style={{ fontFamily: 'Inter, sans-serif' }}
                        />
                    </div>
                </div>
            </div>

            <div className="my-2 flex flex-wrap gap-1" id="selected-users-container">
                {selectedUsers.length > 0 && selectedUsers.map(user => {
                    const selectedUser = users.find(u => u.id === user);
                    if (!selectedUser) return null;
                    return (
                        <div
                           id="selected-user-item"
                            key={selectedUser.id}
                            className="px-4 rounded py-2 bg-secondary/10  dark:bg-foreground/5 hover:bg-secondary/20  min-w-0 cursor-pointer gap-2 flex"
                        >
                            <span className="truncate">{selectedUser.displayName}</span>
                            <button
                                onClick={() => {
                                    setSelectedUsers(selectedUsers.filter(id => id !== selectedUser.id));
                                }}
                                className="text-foreground/30 hover:text-secondary/70"
                            >
                                &times;
                            </button>
                        </div>
                    );
                })}
            </div>

            <div 
            id="users-list-container"
            className="my-2 bg-card border border-border rounded-(--radius) max-h-60 overflow-y-auto z-10 w-full overflow-x-ellipsis">
                {filteredUsers && filteredUsers.map(user => (
                    <div
                       id='user-item-container'
                        onClick={() => {
                            if (!selectedUsers.includes(user.id)) {
                                setSelectedUsers([...selectedUsers, user.id]);
                            }

                        }}
                        key={user.id}

                        className="px-4 py-2 hover:bg-muted cursor-pointer flex flex-row justify-between items-center "
                    >
                        <div 
                        id='user-info-container'
                        className="flex min-w-0 flex-col justify-between">
                            <span className="font-medium text-foreground overflow-ellipsis truncate">{user.displayName}</span>
                            <span className="text-sm text-muted-foreground truncate">{user.email}</span>
                        </div>
                        {selectedUsers.includes(user.id) && (
                            <span className="text-sm text-green-500">
                                {t('DocumentsPage.sharing_modal.initial.selected')}
                            </span>
                        )}

                    </div>
                ))}

                {filteredUsers.length === 0 && (
                    <div className="px-4 py-2 text-muted-foreground">
                        {t('DocumentsPage.sharing_modal.initial.no_users_found')}
                    </div>
                )}

            </div>
            <div
                className="flex justify-end gap-2"
            >
                <button
                    id='cancel-sharing-button'
                    className="bg-muted text-foreground px-4 py-2 rounded hover:bg-muted/50"
                    onClick={onClose}
                >
                    {t('DocumentsPage.sharing_modal.initial.cancel_button')}
                </button>
                <button
                    disabled={selectedUsers.length === 0}
                    onClick={handleSharing}
                    className={`bg-secondary text-white px-4 py-2 rounded hover:bg-secondary/80 ${selectedUsers.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                    {t('DocumentsPage.sharing_modal.initial.share_button')}
                </button>
            </div>
        </div>
    );

    if (!isOpen) return null;


    return (
        <div className="h-full-screen bg-gray-800/50 fixed inset-0 flex items-center justify-center z-50 "
            onClick={handleClose}
        >
            <div
                className="flex-column bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
                onClick={(e) => e.stopPropagation()}
            >
                {status === 'initial' && renderInitialState()}
                {status === 'success' && renderSuccessState(document.fileName)}
                {status === 'error' && renderErrorState()}
            </div>
        </div >

    );

}