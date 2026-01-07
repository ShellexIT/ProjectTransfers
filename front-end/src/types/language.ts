export type Language = 'en' | 'fr';

export interface LanguageContextType {
    language: Language;
    setLanguage: (language: Language) => void;
    t: (key: string, options?: Record<string, string>) => string;
    tArray: (key: string) => string[];
}