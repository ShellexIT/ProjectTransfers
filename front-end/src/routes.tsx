// src/routes.tsx
import { createBrowserRouter, Navigate } from 'react-router-dom';
import App from './App';
// import { RegisterPage } from './pages/Auth/RegisterPage';
import { LoginPage } from './pages/Auth/LoginPage';
import { RequestPasswordResetPage } from './pages/Auth/RequestPasswordResetPage';
import { ResetPasswordPage } from './pages/Auth/ResetPasswordPage';
// import { VerifyEmailPage } from './pages/Auth/VerifyEmailPage';
import ShellexDashboard from './pages/Dashboard';
import TemplatePage from './pages/TemplatesPage';
import MyDocumentsPage from './pages/MyDocumentsPage';
import { Form } from './pages/Form';
import UploadTemplatePage from './pages/UploadTemplatePage';
import { requireAuthLoader, requireNotAuthLoader } from './loaders/authLoader';
import ProfilePage from './pages/ProfilePage';

export const router = createBrowserRouter([
  {
    element: <App />,
    children: [

      // Default route → redirect to /dashboard
      {
        index: true,
        loader: requireAuthLoader,
        element: <Navigate to="/dashboard" replace />,
      },

      // Dashboard route (Azure redirect can safely land here)
      {
        path: "/dashboard",
        loader: requireAuthLoader,
        element: <ShellexDashboard />,
      },

      {
        path: "/templates",
        loader: requireAuthLoader,
        element: <TemplatePage />,
      },
      {
        path: "/myDocuments",
        loader: requireAuthLoader,
        element: <MyDocumentsPage />,
      },
      {
        path: "/upload-template",
        loader: requireAuthLoader,
        element: <UploadTemplatePage />,
      },

      {
        path: "/form",
        loader: requireAuthLoader,
        element: <Form />,
      },
      {
        path: "/profile",
        loader: requireAuthLoader,
        element: <ProfilePage />,
      },

      // ---------- Auth Pages ----------
      {
        path: "/login",
        loader: requireNotAuthLoader,
        element: <LoginPage />,
      },
      // {
      //   path: "/register",
      //   loader: requireNotAuthLoader,
      //   element: <RegisterPage />,
      // },
      {
        path: "/forgot-password",
        loader: requireNotAuthLoader,
        element: <RequestPasswordResetPage />,
      },
      {
        path: "/reset-password",
        loader: requireNotAuthLoader,
        element: <ResetPasswordPage />,
      },
      // {
      //   path: "/verify-email",
      //   loader: requireNotAuthLoader,
      //   element: <VerifyEmailPage />,
      // },
    ],
  },

  {
    path: "*",
    element: <h2 style={{ padding: "2rem" }}>404 - Page Not Found</h2>,
  },
]);
