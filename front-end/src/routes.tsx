// routes.tsx
import { createBrowserRouter, Navigate } from 'react-router-dom';
import App from './App';
import { LoginPage } from './pages/Auth/LoginPage';
import { RegisterPage } from './pages/Auth/RegisterPage';
import { RequestPasswordResetPage } from './pages/Auth/RequestPasswordResetPage';
import { ResetPasswordPage } from './pages/Auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/Auth/VerifyEmailPage';
import ShellexDashboard from './pages/Dashboard';
import TemplatePage from './pages/TemplatesPage';
import MyDocumentsPage from './pages/MyDocumentsPage';
import { Form } from './pages/Form';
import UploadTemplatePage from './pages/UploadTemplatePage';
import { requireAuthLoader, requireNotAuthLoader } from './loaders/authLoader';
import ProfilePage from './pages/ProfilePage';
import HelpPage from './pages/HelpPage';
import RouteErrorBoundary from './components/ui/RouteErrorBoundary';
import { requireAdminLoader } from './loaders/adminLoader';
import AdminDashboard from './pages/Admin/AdminDashboard';
import UserManagement from './pages/Admin/UserManagement';
import DocumentAccessControl from './pages/Admin/DocumentAccessControl';
import SystemSettings from './pages/Admin/SystemSettings';

// Layout
import DashboardLayout from './components/layouts/DashboardLayout';

// Template Builder Pages
import TemplateBuilderPage from './pages/TemplateBuilder/TemplateBuilderPage';
import MyTemplatesPage from './pages/TemplateBuilder/MyTemplatesPage';
import HighFidelityImportPage from './pages/TemplateBuilder/HighFidelityImportPage';

export const router = createBrowserRouter([
  {
    element: <App />,
    errorElement: <RouteErrorBoundary />,
    children: [
      // Auth routes (no layout — no Header/Sidebar)
      {
        path: "/login",
        loader: requireNotAuthLoader,
        element: <LoginPage />,
      },
      {
        path: "/register",
        loader: requireNotAuthLoader,
        element: <RegisterPage />,
      },
      {
        path: "/verify-email",
        loader: requireNotAuthLoader,
        element: <VerifyEmailPage />,
      },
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

      // Protected routes WITH persistent DashboardLayout
      {
        element: <DashboardLayout />,
        loader: requireAuthLoader,
        children: [
          {
            index: true,
            element: <Navigate to="/dashboard" replace />,
          },

          // Protected routes
          {
            path: "dashboard",
            loader: requireAuthLoader,
            element: <ShellexDashboard />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "templates",
            loader: requireAuthLoader,
            element: <TemplatePage />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "myDocuments",
            loader: requireAuthLoader,
            element: <MyDocumentsPage />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "upload-template",
            loader: requireAuthLoader,
            element: <UploadTemplatePage />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "form",
            loader: requireAuthLoader,
            element: <Form />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "profile",
            loader: requireAuthLoader,
            element: <ProfilePage />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "help",
            loader: requireAuthLoader,
            element: <HelpPage />,
            errorElement: <RouteErrorBoundary />,
          },
          // Template Builder Routes (From your branch)
          {
            path: "/my-templates",
            loader: requireAuthLoader,
            element: <MyTemplatesPage />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "/template-import-hifi",
            loader: requireAuthLoader,
            element: <HighFidelityImportPage />,
            errorElement: <RouteErrorBoundary />,
          },
          // Admin Routes (From staging)
          {
            path: "/admin",
            loader: requireAdminLoader,
            element: <AdminDashboard />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "/admin/users",
            loader: requireAdminLoader,
            element: <UserManagement />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "/admin/documents",
            loader: requireAdminLoader,
            element: <DocumentAccessControl />,
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: "/admin/settings",
            loader: requireAdminLoader,
            element: <SystemSettings />,
            errorElement: <RouteErrorBoundary />,
          },
        ],
      },
      {
        path: "/template-builder",
        loader: requireAuthLoader,
        element: <TemplateBuilderPage />,
        errorElement: <RouteErrorBoundary />,
      },
    ],
  },
  {
    path: "*",
    element: <RouteErrorBoundary />,
  },
]);
