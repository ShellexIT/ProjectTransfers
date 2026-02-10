import { ChangeEvent, FormEvent, useEffect, useState, useRef } from 'react';
import { useLoaderData } from 'react-router-dom';
import Sidebar from '../components/ui/Sidebar';
import { useAuthContext, type User } from '../context/authContext';
import { fetchAvatar, getProfile, updateProfile } from '../api/profileApi';
import { useLanguageContext } from '../context/LanguageContext';
import { useTabCloseWarningPreference } from '../context/UserPreferencesContext';

type ProfileFormState = {
  jobTitle: string;
  department: string;
};

export default function ProfilePage() {
  const loadUser = useLoaderData() as User;
  const { logout } = useAuthContext();
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const { t } = useLanguageContext();
  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    jobTitle: '',
    department: '',
  });
  const [isEditing, setIsEditing] = useState(false);
  const [initialProfile, setInitialProfile] = useState<ProfileFormState>({
    jobTitle: '',
    department: '',
  });

  // Tab close warning preference
  const { enabled: tabCloseWarningEnabled, setEnabled: setTabCloseWarningEnabled } =
    useTabCloseWarningPreference();

  const resetProfileForm = () => setProfileForm(initialProfile);

  // Helper for translations with fallback
  const getText = (key: string, fallback: string): string => {
    const translated = t(key);
    return translated === key ? fallback : translated;
  };

  useEffect(() => {
    async function loadProfile() {
      const profile = await getProfile();
      if (profile) {
        const next = {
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
        // No avatar available
      }
    }
    loadProfile();
  }, []);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    setAvatarFile(file);
  };

  const handleFieldChange =
    (field: keyof ProfileFormState) => (event: ChangeEvent<HTMLInputElement>) => {
      setProfileForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEditing) return;
    try {
      const selectedFile = avatarFile ?? fileInputRef.current?.files?.[0] ?? null;
      await updateProfile({ ...profileForm, avatarFile: selectedFile });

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
  };

  return (
    <div className="flex min-h-screen bg-white dark:bg-background">
      <Sidebar />
      <main className="flex-1 px-8 py-8">
        <div className="max-w-5xl space-y-7">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-semibold text-foreground">
                {getText('ProfilePage.title', 'Profile')}
              </h1>
              <p className="text-muted-foreground">
                {getText('ProfilePage.subtitle', 'Manage your account settings')}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="text-sm border border-border text-foreground px-4 py-2 rounded-md font-medium hover:bg-muted transition-colors btn-hover-base btn-hover-gray"
            >
              {getText('ProfilePage.logout', 'Logout')}
            </button>
          </div>

          {/* Profile Image Section */}
          <section className="bg-card border border-border rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-muted overflow-hidden flex items-center justify-center">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-muted-foreground text-xs">
                    {getText('ProfilePage.no_image', 'No image')}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {getText('ProfilePage.profile_image', 'Profile image')}
                </p>
                <label className="inline-flex items-center gap-2 cursor-pointer bg-secondary text-secondary-foreground px-2 py-1 rounded-md text-sm font-medium shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageChange}
                  />
                  {getText('ProfilePage.upload_image', 'Upload image')}
                </label>
              </div>
            </div>
          </section>

          {/* User Info Section */}
          <section className="bg-card border border-border rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                {getText('ProfilePage.name', 'Name')}
              </span>
              <span className="font-medium text-foreground">
                {loadUser?.username || getText('ProfilePage.not_available', 'N/A')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                {getText('ProfilePage.email', 'Email')}
              </span>
              <span className="font-medium text-foreground">
                {loadUser?.email || getText('ProfilePage.not_available', 'N/A')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                {getText('ProfilePage.email_verified', 'Email verified')}
              </span>
              <span className="font-medium text-foreground">
                {loadUser?.emailVerified
                  ? getText('ProfilePage.yes', 'Yes')
                  : getText('ProfilePage.no', 'No')}
              </span>
            </div>
          </section>

          {/* Preferences Section */}
          <section className="bg-card border border-border rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              {getText('ProfilePage.preferences_title', 'Preferences')}
            </h2>

            {/* Tab Close Warning Toggle */}
            <div className="flex items-center justify-between py-3 px-4 rounded-md bg-muted/50">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  {getText('ProfilePage.tab_close_warning', 'Tab close warning')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {getText(
                    'ProfilePage.tab_close_warning_description',
                    'Show confirmation when closing browser tab'
                  )}
                </p>
              </div>
              {/* Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={tabCloseWarningEnabled}
                onClick={() => setTabCloseWarningEnabled(!tabCloseWarningEnabled)}
                className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                style={{
                  backgroundColor: tabCloseWarningEnabled
                    ? 'var(--primary)'
                    : 'var(--muted)',
                }}
              >
                <span
                  className="inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform"
                  style={{
                    transform: tabCloseWarningEnabled
                      ? 'translateX(1.375rem)'
                      : 'translateX(0.25rem)',
                  }}
                />
              </button>
            </div>
          </section>

          {/* Profile Details Section */}
          <section className="bg-card border border-border rounded-lg shadow-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-foreground">
              {getText('ProfilePage.details_title', 'Profile Details')}
            </h2>
            
            {!isEditing ? (
              <>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">
                    {getText('ProfilePage.job_title', 'Job Title')}
                  </span>
                  <span className="font-medium text-foreground">
                    {profileForm.jobTitle || getText('ProfilePage.not_available', 'N/A')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">
                    {getText('ProfilePage.department', 'Department')}
                  </span>
                  <span className="font-medium text-foreground">
                    {profileForm.department || getText('ProfilePage.not_available', 'N/A')}
                  </span>
                </div>
              </>
            ) : (
              <form onSubmit={handleSave} className="space-y-3">
                <label className="block">
                  <span className="text-sm text-muted-foreground">
                    {getText('ProfilePage.job_title', 'Job Title')}
                  </span>
                  <input
                    type="text"
                    value={profileForm.jobTitle}
                    onChange={handleFieldChange('jobTitle')}
                    className="mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card"
                    placeholder="Add your job title"
                  />
                </label>
                <label className="block">
                  <span className="text-sm text-muted-foreground">
                    {getText('ProfilePage.department', 'Department')}
                  </span>
                  <input
                    type="text"
                    value={profileForm.department}
                    onChange={handleFieldChange('department')}
                    className="mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card"
                    placeholder="Add your department"
                  />
                </label>
                
                <div className="flex gap-2 pt-4">
                  <button
                    type="submit"
                    className="text-sm px-4 py-2 rounded-md bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary"
                  >
                    {getText('ProfilePage.save', 'Save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetProfileForm();
                      setIsEditing(false);
                    }}
                    className="text-sm px-4 py-2 rounded-md border border-border hover:bg-muted transition-colors btn-hover-base btn-hover-gray"
                  >
                    {getText('ProfilePage.cancel', 'Cancel')}
                  </button>
                </div>
              </form>
            )}

            {!isEditing && (
              <div className="flex justify-end pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary"
                >
                  {getText('ProfilePage.edit_profile', 'Edit Profile')}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}