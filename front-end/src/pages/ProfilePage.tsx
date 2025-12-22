import {useEffect } from 'react';
import { useLoaderData } from 'react-router-dom';
import Sidebar from '../components/ui/Sidebar';
import { useAuthContext, type User } from '../context/authContext';

export default function ProfilePage() {
    const loadUser = useLoaderData() as User;
    const { user, setUser, logout } = useAuthContext();

    useEffect(() => {
        if (loadUser && !user) setUser(loadUser);
    }, [loadUser, setUser, user]);

    return (
        <div className='flex min-h-screen bg-white'>
            <Sidebar />
        <main className='flex-1 px-6 py-8'>
            <div className='max-w-3xl space-y-6'>
                <div>
                    <h1 className='text-3xl font-semibold text-foreground'> Profile </h1>
                    <p className='text-muted-foreground'> View your account details</p>
                </div>

                <section className='bg-card border border-border rounded-lg shadow-sm p-6 space-y-4'>
                    <div className='flex justify-between'>
                        <span className='text-sm text-muted-foreground'>Name</span>
                        <span className='font-medium text-foreground'>{loadUser?.username || "Not available"}</span>
                    </div>
                    <div className='flex justify-between'>
                        <span className="text-sm text-muted-foreground">Email</span>
                        <span className="font-medium text-foreground">
                            {loadUser?.email || "Not available"}
                        </span>

                    </div>
                    <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Email Verified</span>
                        <span className="font-medium text-foreground">
                            {loadUser?.emailVerified ? "Yes" : "No"}
                        </span>
                    </div>
                </section>
                <div className='flex gap-3'>
                    <button 
                        type='button'
                        className='bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium shadow-sm hover:opacity-90 transition-opacity'
                        disabled
                    >
                        Edit Profile
                    </button>
                    <button 
                        type='button'
                        onClick={logout}
                        className='border border-border text-foreground px-4 py-2 rounded-md font-medium hover:bg-muted transition-colors'

                    >
                        Logout
                    </button>

                </div>
            </div>

        </main>
        </div>
    )

}