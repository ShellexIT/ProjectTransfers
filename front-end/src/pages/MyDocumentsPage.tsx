import React, { useEffect } from 'react';
import { useLoaderData } from 'react-router-dom';
import DocumentCreationWizard from '../components/MyDocuments/DocumentCreationWizard';
import { useAuthContext, type User } from '../context/authContext';

const MyDocumentsPage: React.FC = () => {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();

  useEffect(() => {
    if (userData) setUser(userData);
  }, [userData, setUser]);

  // Single wrapper — bg/color come from global CSS variables via Tailwind.
  // Removed the empty sidebar placeholder div and duplicate inline styles.
  return (
    <div className="w-full min-h-screen bg-background text-foreground">
      <DocumentCreationWizard />
    </div>
  );
};

export default MyDocumentsPage;