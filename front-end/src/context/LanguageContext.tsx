import {createContext, ReactNode, useContext, useEffect, useState} from "react";
import { LanguageContextType, Language } from "../types/language";
import en from "../translations/en.json";
import fr from "../translations/fr.json";

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<LanguageContextType['language']>(() =>{
        const savedLanguage = localStorage.getItem('app-language') as LanguageContextType['language'];
        return savedLanguage || 'en';
    });

    useEffect(() => {
        const savedLanguage = localStorage.getItem('app-language') as LanguageContextType['language'];
        if (savedLanguage) {
            setLanguage(savedLanguage);
        }
    }, []);

    const setLanguage = (lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('app-language', lang);
    };

    useEffect(() => {
        localStorage.setItem('app-language', language);
    }, [language]);
    
    const getNestedValue = (obj: any, keyPath: string): any => {
        return keyPath.split('.').reduce((acc, key) => acc && acc[key], obj);
    };

    const translations: { [key: string]: { [key: string]: string } } = {
        en: en as any,
        fr: fr as any,
    };

    const t = (key: string, options?: Record<string, string>): string => {
        let value = getNestedValue(translations[language], key);

        if (options) {
            Object.entries(options).forEach(([placeholder, replacementValue]) => {
               value = value.replace(new RegExp(`{{${placeholder}}}`, 'g'), String(replacementValue));
            });
        }
        return value || key;
    }
    
    const tArray = (key: string): string[] => {
        const value = getNestedValue(translations[language], key);
        if (Array.isArray(value)) {
            return value;
        }
        return [key];
    };
        
    return (
        <LanguageContext.Provider value={{ language, setLanguage, t, tArray }}>
            {children}
        </LanguageContext.Provider>
    );

}

export function useLanguageContext(): LanguageContextType {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error("useLanguageContext must be used within a LanguageProvider");
    }
    return context;
}