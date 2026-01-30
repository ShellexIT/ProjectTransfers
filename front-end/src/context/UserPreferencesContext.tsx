import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

const STORAGE_KEY = "user-preferences";

export interface UserPreferences {
  tabCloseWarningEnabled: boolean;
}

interface UserPreferencesContextType {
  preferences: UserPreferences;
  updatePreference: <K extends keyof UserPreferences>(
    // eslint-disable-next-line no-unused-vars
    key: K,
    // eslint-disable-next-line no-unused-vars
    value: UserPreferences[K]
  ) => void;
}

const defaultPreferences: UserPreferences = {
  tabCloseWarningEnabled: true, // Enabled by default
};

const UserPreferencesContext = createContext<UserPreferencesContextType | null>(null);

function loadPreferences(): UserPreferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...defaultPreferences, ...JSON.parse(stored) };
    }
  } catch (error) {
    console.error("Failed to load preferences:", error);
  }
  return defaultPreferences;
}

function savePreferences(preferences: UserPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch (error) {
    console.error("Failed to save preferences:", error);
  }
}

interface UserPreferencesProviderProps {
  children: ReactNode;
}

export function UserPreferencesProvider({ children }: UserPreferencesProviderProps) {
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  const updatePreference = useCallback(
    <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setPreferences((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  return (
    <UserPreferencesContext.Provider value={{ preferences, updatePreference }}>
      {children}
    </UserPreferencesContext.Provider>
  );
}

export function useUserPreferences(): UserPreferencesContextType {
  const context = useContext(UserPreferencesContext);
  if (!context) {
    throw new Error("useUserPreferences must be used within UserPreferencesProvider");
  }
  return context;
}

/**
 * Convenience hook for tab close warning preference
 */
export function useTabCloseWarningPreference() {
  const { preferences, updatePreference } = useUserPreferences();
  return {
    enabled: preferences.tabCloseWarningEnabled,
    setEnabled: (value: boolean) => updatePreference("tabCloseWarningEnabled", value),
  };
}