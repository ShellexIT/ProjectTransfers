import { useLoaderData } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuthContext, type User } from "../context/authContext";
import { X, Globe, Check, ChevronDown } from "lucide-react";
import { useLanguageContext, } from "../context/LanguageContext";

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

interface Language {
    code: string;
    label: string;
}

const languages: Language[] = [
    { code: 'en', label: 'English' },
    { code: 'fr', label: 'Français' },
];

export default function SettingsModal(props: SettingsModalProps) {
    const [languageSelectorOpen, setLanguageSelectorOpen] = useState<boolean>(false);
    const {language, setLanguage, t} = useLanguageContext();
    const [selectedLanguage, setSelectedLanguage] = useState(language);

    const userData = useLoaderData() as User;
    const { setUser } = useAuthContext();

    useEffect(() => {
        if (userData) {
            setUser(userData);
        }
    }, [userData, setUser]);

    useEffect(() => {
        if(props.isOpen) {
            setSelectedLanguage(language);
        }

    }, [props.isOpen, language])


    const handleSave = () => { 
        setLanguage(selectedLanguage);
        props.onClose();
    }

    if (!props.isOpen) return null;


    return (
        <div className="h-full-screen bg-gray-800/50 fixed inset-0 flex items-center justify-center z-50 "
            onClick={props.onClose}>
            <div
                className="flex-column bg-card rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 border border-border"
                onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between">
                    <h1
                        className="text-2xl font-bold text-foreground p-6"
                        style={{ fontFamily: 'Inter, sans-serif' }}>
                        {t("Header.settings.title")}
                    </h1>
                    <button
                        onClick={() => props.onClose()}
                        className="text-2xl align-right font-bold text-foreground p-6">
                        <X />
                    </button>

                </div>
                <div >
                    <label className="font-medium text-muted-foreground mb-3 block flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        {t("Header.settings.language_selector")}
                    </label>

                    <div className="relative w-full">
                        <button
                            onClick={() => setLanguageSelectorOpen(!languageSelectorOpen)}
                            className={`flex w-full items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm transition-all hover:bg-gray-50 ${
                                languageSelectorOpen ? 'ring-2 ring-blue-100 border-blue-200' : ''
                            }`}
                            >
                            <div className="flex items-center gap-3">
                                {languages.find(l => l.code === selectedLanguage)?.label || selectedLanguage}
                            </div>
                            <ChevronDown className={`text-gray-400 transition-transform duration-200 ${languageSelectorOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {languageSelectorOpen && (
                            <div>
                                <ul role="listbox">
                                    {languages.map((lang, index) => {
                                        const languageSelected = lang.code === language;
                                        return (
                                            <li
                                                key={lang.code}
                                                onClick={() => {
                                                    setSelectedLanguage(lang.code as 'en' | 'fr');
                                                    setLanguageSelectorOpen(false);
                                                    console.log(`Language changed to: ${lang.code}`);
                                                }}
                                                className={`
                                                group flex cursor-pointer items-center justify-between px-5 py-4 text-sm transition-colors hover:bg-gray-50
                                                ${index !== languages.length - 1 ? 'border-b border-gray-100' : ''}
                                              `}
                                                role="option"
                                                aria-selected={languageSelected}
                                            >
                                                <span className={`${languageSelected ? 'font-medium text-foreground-900' : 'text-gray-600'}`}>
                                                    {lang.label}
                                                </span>
                                                {languageSelected && (
                                                   
                                                    <Check className="w-3 h-3 text-primary" />
                                                  
                                                )}
                                            </li>
                                        );

                                    })}

                                </ul>
                            </div>
                        )}

                    </div>
                </div>

                <div className="mt-8 flex justify-end">
                    <button
                        onClick={handleSave}
                        className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity font-medium"
                    >
                        {t("Header.settings.save")}
                    </button>
                </div>
            </div>
        </div>
    );
}

