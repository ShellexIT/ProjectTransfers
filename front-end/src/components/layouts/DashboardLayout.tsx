// src/components/layouts/DashboardLayout.tsx
import { Outlet } from 'react-router-dom';
import Sidebar from '../ui/Sidebar';
import Header from '../ui/Header';

/**
 * Dashboard Layout Component
 *
 * This layout wraps all authenticated pages and keeps the Sidebar and Header
 * mounted persistently. Only the <Outlet /> content changes on navigation,
 * preventing unnecessary re-renders and re-fetching of user data.
 */
export default function DashboardLayout() {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}