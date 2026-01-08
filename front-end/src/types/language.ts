export type Language = 'en' | 'fr';

export interface LanguageContextType {
    language: Language;
    // eslint-disable-next-line no-unused-vars
    setLanguage: (language: Language) => void;
    // eslint-disable-next-line no-unused-vars
    t: (key: string, options?: Record<string, string>) => string;
    // eslint-disable-next-line no-unused-vars
    tArray: (key: string) => string[];
}