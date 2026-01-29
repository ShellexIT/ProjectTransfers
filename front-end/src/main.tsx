import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { RouterProvider } from 'react-router-dom';
import { router } from './routes';
import { AuthProvider } from './context/authContext';
import { LanguageProvider } from './context/LanguageContext';
import { UserPreferencesProvider } from './context/UserPreferencesContext';
import './styles/view-transitions.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UserPreferencesProvider>
      <LanguageProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </LanguageProvider>
    </UserPreferencesProvider>
  </React.StrictMode>
);