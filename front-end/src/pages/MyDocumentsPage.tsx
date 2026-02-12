import React, { useEffect } from 'react';
import { useLoaderData } from 'react-router-dom';
import DocumentCreationWizard from '../components/MyDocuments/DocumentCreationWizard';
import Sidebar from '../components/ui/Sidebar';
import { useAuthContext, type User } from '../context/authContext';

const MyDocumentsPage: React.FC = () => {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);

  return (
    <div
      className="flex flex-row min-h-screen"
      style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)' }}
    >
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      <div
        className="flex-1 w-full min-h-screen min-w-0 overflow-x-auto"
        style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)' }}
      >
        <DocumentCreationWizard />
      </div>
    </div>
  );
};

export default MyDocumentsPage;
