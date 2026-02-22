// src/components/layouts/DashboardLayout.tsx
import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../ui/Sidebar';
import Header from '../ui/Header';
import ShareNotificationModal from '../ui/ShareNotificationModal';
import { getUnseenSharedDocuments, markSharesAsSeen, type UnseenShare } from '../../api/documentApi';

/**
 * Dashboard Layout Component
 *
 * This layout wraps all authenticated pages and keeps the Sidebar and Header
 * mounted persistently. Only the <Outlet /> content changes on navigation,
 * preventing unnecessary re-renders and re-fetching of user data.
 */
export default function DashboardLayout() {
  const [unseenShares, setUnseenShares] = useState<UnseenShare[]>([]);
  const [showShareNotification, setShowShareNotification] = useState(false);

  useEffect(() => {
    getUnseenSharedDocuments()
      .then((shares) => {
        if (shares.length > 0) {
          setUnseenShares(shares);
          setShowShareNotification(true);
        }
      })
      .catch(() => {
        // Silent fail — notification is non-critical, don't block the layout
      });
  }, []);

  const handleCloseNotification = () => {
    setShowShareNotification(false);
    markSharesAsSeen().catch(() => {});
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
      <ShareNotificationModal
        isOpen={showShareNotification}
        onClose={handleCloseNotification}
        shares={unseenShares}
      />
    </div>
  );
}
