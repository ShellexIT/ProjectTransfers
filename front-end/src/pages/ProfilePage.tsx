import {ChangeEvent, FormEvent, useEffect, useState, useRef } from 'react';
import { useLoaderData } from 'react-router-dom';
import Sidebar from '../components/ui/Sidebar';
import { useAuthContext, type User } from '../context/authContext';
import { fetchAvatar, getProfile, updateProfile } from '../api/profileApi'; 
import { useLanguageContext } from '../context/LanguageContext';

type ProfileFormState = {
    phone: string;
    jobTitle: string;
    department: string;
}

export default function ProfilePage() {
    const loadUser = useLoaderData() as User;
    const { logout } = useAuthContext();
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const { t } = useLanguageContext();
    const [profileForm, setProfileForm] = useState<ProfileFormState>({
        phone: '',
        jobTitle: '',
        department: '',
    });
    const [isEditing, setIsEditing] = useState(false);
    const [initialProfile, setInitialProfile] = useState<ProfileFormState>({
        phone: '',
        jobTitle: '',
        department: '',
    });
    

    const resetProfileForm = () => setProfileForm(initialProfile);

    useEffect(() => {
        async function loadProfile() {
            const profile = await getProfile();
            if (profile) {
                const next = {
                    phone: profile.phone || '',
                    jobTitle: profile.jobTitle || '',
                    department: profile.department || '',
                };
                setProfileForm(next);
                setInitialProfile(next);

                }
                try {
                    const avatarUrl = await fetchAvatar();
                    setAvatarPreview(avatarUrl);
                } catch {
                    // No avatar available yet
                }
            }
        loadProfile();
        

    }, []);

    const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setAvatarFile(file);
    };

    const handleFieldChange = 
        (field: keyof ProfileFormState) => (event: ChangeEvent<HTMLInputElement>) => {
        setProfileForm((prev) => ({
            ...prev,
            [field]: event.target.value,
        }));
        };
        
        const handleSave = async (event: FormEvent) => {
            event.preventDefault();
            if(!isEditing) return;
            try {
                const selectedFile = avatarFile ?? fileInputRef.current?.files?.[0] ?? null;
                await updateProfile({...profileForm, avatarFile: selectedFile });

                if (selectedFile) {
                    setAvatarPreview(URL.createObjectURL(selectedFile));
                } else {
                    try {
                        const avatarUrl = await fetchAvatar();
                        setAvatarPreview(avatarUrl);
                    } catch {
                        setAvatarPreview(null);
                    }
                }
                setAvatarFile(null);
                setIsEditing(false);        
               
            } catch (err) {
                console.error('Failed to update profile:', err);
            }
            
        }
    return (
        <div className='flex min-h-screen bg-white dark:bg-background'>
            <Sidebar />
        <main className='flex-1 px-8 py-8'>
            <div className='max-w-5xl space-y-7'>
                <div>
                    <h1 className='text-3xl font-semibold text-foreground'> {t("ProfilePage.title")} </h1>
                    <p className='text-muted-foreground'> {t("ProfilePage.subtitle")} </p>
                </div>

                <section className='bg-card border border-border rounded-lg shadow-sm p-6 space-y-4'>
                    <div className='flex items-center gap-4'>
                        <div className='w-16 h-16 rounded-full bg-muted overflow-hidden flex items-center justify-center'>
                            {avatarPreview  ? (
                                <img src={avatarPreview} alt="profile preview"
                                className='w-full h-full object-cover'
                                />
                            ) : (
                                <span className='text-muted-foreground text-xs'>{t("ProfilePage.no_image")}</span>
                            )}
                        </div>
                        <div className='space-y-2'>
                            <p className='text-sm text-muted-foreground'>{t("ProfilePage.profile_image")}</p>
                            <label className='inline-flex items-center gap-2 cursor-pointer bg-secondary text-secondary-foreground px-2 py-1 rounded-md text-sm font-medium shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary'>
                                <input type="file" 
                                ref={fileInputRef}
                                accept='image/*'
                                className='hidden'
                                onChange={handleImageChange}
                                />
                                {t("ProfilePage.upload_image")}
                            </label>
                            
                        </div>
                    </div>

                </section>

                <section className='bg-card border border-border rounded-lg shadow-sm p-6 space-y-4'>
                    <div className='flex justify-between'>
                        <span className='text-sm text-muted-foreground'>{t("ProfilePage.name")}</span>
                        <span className='font-medium text-foreground'>{loadUser?.username || t("ProfilePage.not_available")}</span>
                    </div>
                    <div className='flex justify-between'>
                        <span className="text-sm text-muted-foreground">{t("ProfilePage.email")}</span>
                        <span className="font-medium text-foreground">
                            {loadUser?.email || t("ProfilePage.not_available")}
                        </span>

                    </div>
                    <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">{t("ProfilePage.email_verified")}</span>
                        <span className="font-medium text-foreground">
                            {loadUser?.emailVerified ? t("ProfilePage.yes") : t("ProfilePage.no")}
                        </span>
                    </div>
                </section>
                
                <form onSubmit={handleSave} className='bg-card border border-border rounded-lg shadow-sm p-6 space-y-4'>
                    <h2 className='text-lg font-semibold text-foreground'>{t("ProfilePage.details_title")}</h2>
                    
                    <div className='space-y-3'>
                        <label className='block'>
                            <span className='text-sm text-muted-foreground'>{t("ProfilePage.phone")}</span>
                            <input type="tel" 
                            value={profileForm.phone}
                            onChange={handleFieldChange('phone')}
                            disabled={!isEditing}
                            className='mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card'
                            placeholder='Add your phone'
                            />
                        </label>
                        <label className='block'>
                            <span className='text-sm text-muted-foreground'> {t("ProfilePage.job_title")}</span>
                            <input type="text" 
                            value={profileForm.jobTitle}
                            onChange={handleFieldChange('jobTitle')}
                            disabled={!isEditing}
                            className='mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card'
                            placeholder='Add your job title'
                            />
                        </label>
                          <label className="block">
                            <span className="text-sm text-muted-foreground">{t("ProfilePage.department")}</span>
                            <input
                            type="text"
                            value={profileForm.department}
                            onChange={handleFieldChange("department")}
                            disabled={!isEditing}
                            className="mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card"
                            placeholder="Add your department"
                            />
                        </label>  
                    </div>
                <div className='flex gap-3 pt-4 border-t border-border'>
                    {!isEditing ? (
                        <button
                        type='button'
                        onClick={() => setIsEditing(true)}
                        className='bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary'
                        >
                            {t("ProfilePage.edit_profile")}
                        </button>
                    ) : (
                        <div className='flex gap-2'>
                            <button
                            type='submit'
                            className='text-sm px-4 py-2 rounded-md bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary'
                            >
                                {t("ProfilePage.save")}
                            </button>
                            <button
                            type='button'
                            onClick={() => {
                                resetProfileForm();
                                setIsEditing(false);
                            }}
                            className='text-sm px-4 py-2 rounded-md border border-border hover:bg-muted transition-colors btn-hover-base btn-hover-gray'
                            >
                                {t("ProfilePage.cancel")}
                            </button>
                        </div>
                    )}
                    <button 
                        type='button'
                        onClick={logout}
                        className='text-sm border border-border text-foreground px-4 py-2 rounded-md font-medium hover:bg-muted transition-colors btn-hover-base btn-hover-gray'

                    >
                        {t("ProfilePage.logout")}
                    </button>
                    </div>

               
                </form>
            </div>

        </main>
        </div>
    )

}



