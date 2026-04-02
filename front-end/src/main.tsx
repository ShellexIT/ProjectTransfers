import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/toast-animations.css';
import { RouterProvider } from 'react-router-dom';
import { router } from './routes';
import { AuthProvider } from './context/authContext';
import { LanguageProvider } from './context/LanguageContext';
import { UserPreferencesProvider } from './context/UserPreferencesContext';
import { ToastProvider } from './components/ui/Toaster';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import './styles/view-transitions.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
      <ConfirmProvider>
        <UserPreferencesProvider>
          <LanguageProvider>
            <AuthProvider>
              <ToastProvider>
                <RouterProvider router={router} />
              </ToastProvider>
            </AuthProvider>
          </LanguageProvider>
        </UserPreferencesProvider>
      </ConfirmProvider>
  </React.StrictMode>
);