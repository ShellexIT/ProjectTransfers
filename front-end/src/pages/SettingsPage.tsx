import { useLoaderData } from "react-router-dom";
import { useEffect } from "react";
import Sidebar from "../components/ui/Sidebar";
import { useAuthContext, type User } from "../context/authContext";
import Header from "../components/ui/Header";


export default function SettingsPage() {
    const userData = useLoaderData() as User;
    const { setUser } = useAuthContext();

    useEffect(() => {
        if (userData) {
            setUser(userData);
        }
    }, [userData, setUser]);

    return (
         <div className="flex flex-row">
              <div className="flex min-h-screen">
                <Sidebar />
              </div>
              <div className="flex-1 min-h-screen bg-white font-sans">
        {/* Header */}
        <Header location="Settings"/>

        <main className="w-full px-6 py-8">
        
        </main>
    </div>
</div>
    );
}

