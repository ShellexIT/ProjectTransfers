import React, { createContext, useContext, useState, useCallback } from 'react';
import { logoutUser } from '../api/authApi';
import { clearAuthCache } from '../loaders/authLoader';

export interface User {
  id: number;
  email: string;
  username: string;
  emailVerified: boolean;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
}

interface AuthContextProps {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  loading: boolean;
  logout: () => Promise<void>;
  refetchUser: () => void;
}

const AuthContext = createContext<AuthContextProps>({
  user: null,
  setUser: () => {},
  loading: false,
  logout: async () => {},
  refetchUser: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading] = useState(false); // Loading is handled by loaders, not context

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (error: unknown) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      clearAuthCache();
      // Redirect to login after logout
      window.location.href = '/login';
    }
  }, []);

  const refetchUser = useCallback(() => {
    // Clear cache and reload to trigger loaders
    clearAuthCache();
    window.location.reload();
  }, []);

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        setUser, 
        loading, 
        logout,
        refetchUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  return useContext(AuthContext);
}