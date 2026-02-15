// src/context/AvatarContext.tsx
import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { fetchAvatar } from '../api/profileApi';

interface AvatarContextType {
  avatarUrl: string | null;
  refreshAvatar: () => Promise<void>;
  isLoading: boolean;
}

const AvatarContext = createContext<AvatarContextType | null>(null);

export function AvatarProvider({ children }: { children: ReactNode }) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const avatarUrlRef = useRef<string | null>(null);

  const loadAvatar = async (bustCache = false) => {
    setIsLoading(true);
    try {
      const url = await fetchAvatar(bustCache);
      // Revoke old blob URL to prevent memory leaks
      if (avatarUrlRef.current) {
        URL.revokeObjectURL(avatarUrlRef.current);
      }
      avatarUrlRef.current = url;
      setAvatarUrl(url);
    } catch {
      // No avatar available — user will see initials
      if (avatarUrlRef.current) {
        URL.revokeObjectURL(avatarUrlRef.current);
      }
      avatarUrlRef.current = null;
      setAvatarUrl(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAvatar();

    // Cleanup on unmount — revoke blob URL to free memory
    return () => {
      if (avatarUrlRef.current) {
        URL.revokeObjectURL(avatarUrlRef.current);
      }
    };
  }, []); // Only runs once when context mounts

  const refreshAvatar = async () => {
    // Force cache bust after upload so we don't get a stale 304
    await loadAvatar(true);
  };

  return (
    <AvatarContext.Provider value={{ avatarUrl, refreshAvatar, isLoading }}>
      {children}
    </AvatarContext.Provider>
  );
}

export const useAvatar = () => {
  const context = useContext(AvatarContext);
  if (!context) {
    throw new Error('useAvatar must be used within AvatarProvider');
  }
  return context;
};