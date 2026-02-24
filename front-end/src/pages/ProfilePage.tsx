// src/pages/ProfilePage.tsx
import { ChangeEvent, FormEvent, useEffect, useState, useRef } from 'react';
import { useLoaderData } from 'react-router-dom';
import { useAuthContext, type User } from '../context/authContext';
import { getProfile, updateProfile } from '../api/profileApi';
import { useLanguageContext } from '../context/LanguageContext';
import { useTabCloseWarningPreference } from '../context/UserPreferencesContext';
import { useAvatar } from '../context/avatarContext';

type ProfileFormState = {
  jobTitle: string;
  department: string;
};

export default function ProfilePage() {
  const loadUser = useLoaderData() as User;
  const { logout } = useAuthContext();
  const { avatarUrl: contextAvatarUrl, refreshAvatar } = useAvatar();
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const isAvatarBusy = isUploadingAvatar || isRemovingAvatar;
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  // Load profile data once on mount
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
    }
    loadProfile();
  }, []);

  // Sync avatar preview from context
  useEffect(() => {
    setAvatarPreview(contextAvatarUrl);
  }, [contextAvatarUrl]);

  // Handle avatar upload — saves immediately, independent of profile form
  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Show local preview immediately for instant feedback
    const tempPreview = URL.createObjectURL(file);
    setAvatarPreview(tempPreview);
    setIsUploadingAvatar(true);

    try {
      // Save avatar to server right away (send current profile data along with it)
      await updateProfile({
        jobTitle: profileForm.jobTitle,
        department: profileForm.department,
        avatarFile: file,
      });

      // Refresh avatar globally so Header updates too
      await refreshAvatar();
    } catch (err) {
      console.error('Failed to upload avatar:', err);
      // Revert preview on failure
      setAvatarPreview(contextAvatarUrl);
    } finally {
      setIsUploadingAvatar(false);
      URL.revokeObjectURL(tempPreview);
      // Reset file input so the same file can be re-selected
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveAvatar = async () => {
    if(!avatarPreview) return; // No avatar to remove
    
    const previousAvatar = avatarPreview;
    setAvatarPreview(null);
    setIsRemovingAvatar(true);

    try {
      await updateProfile({
        jobTitle: profileForm.jobTitle,
        department: profileForm.department,
        removeAvatar: true,
      });
      await refreshAvatar();
    } catch (err) {
      console.error('Failed to remove avatar:', err);
      setAvatarPreview(previousAvatar);
    } finally {
      setIsRemovingAvatar(false);
      if(fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  

  const handleFieldChange =
    (field: keyof ProfileFormState) => (event: ChangeEvent<HTMLInputElement>) => {
      setProfileForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!isEditing) return;
    try {
      await updateProfile({ ...profileForm });
      setInitialProfile(profileForm);
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
  };

  return (
    <div className="flex-1 px-8 py-8">
      <div className="max-w-5xl space-y-7">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">
            {getText('ProfilePage.title', 'Profile')}
          </h1>
          <p className="text-muted-foreground">
            {getText('ProfilePage.subtitle', 'Manage your account settings')}
          </p>
        </div>

        {/* Profile Image Section — uploads immediately on file select */}
        <section className="bg-card border border-border rounded-lg shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-full bg-muted overflow-hidden flex items-center justify-center">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="profile preview"
                  className={`w-full h-full object-cover transition-opacity ${
                    isAvatarBusy ? 'opacity-50' : 'opacity-100'
                  }`}
                />
              ) : (
                <span className="text-muted-foreground text-xs">
                  {getText('ProfilePage.no_image', 'No image')}
                </span>
              )}
              {isAvatarBusy && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {getText('ProfilePage.profile_image', 'Profile image')}
              </p>
              <label
                className={`inline-flex items-center gap-2 cursor-pointer bg-secondary text-secondary-foreground px-2 py-1 rounded-md text-sm font-medium shadow-sm transition-opacity btn-hover-base btn-hover-primary ${
                  isAvatarBusy ? 'opacity-50 pointer-events-none' : 'hover:opacity-90'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageChange}
                  disabled={isAvatarBusy}
                />
                {isAvatarBusy
                  ? getText('ProfilePage.uploading', 'Uploading...')
                  : getText('ProfilePage.upload_image', 'Upload image')}
              </label>
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={isAvatarBusy || !avatarPreview}
                className={`inline-flex items-center gap-2 border border-border px-2 py-1 rounded-md text-sm font-medium transition-colors ${
                  isAvatarBusy || !avatarPreview
                    ? "opacity-50 pointer-events-none"
                    : "hover:bg-muted"
                }`}
              >
                {isRemovingAvatar
                  ? getText("ProfilePage.removing", "Removing...")
                  : getText("ProfilePage.remove_image", "Remove picture")}
              </button>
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

        {/* Profile Details Form */}
        <form
          onSubmit={handleSave}
          className="bg-card border border-border rounded-lg shadow-sm p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-foreground">
            {getText('ProfilePage.details_title', 'Profile Details')}
          </h2>

          <div className="space-y-3">
            <label className="block">
              <span className="text-sm text-muted-foreground">
                {getText('ProfilePage.job_title', 'Job Title')}
              </span>
              <input
                type="text"
                value={profileForm.jobTitle}
                onChange={handleFieldChange('jobTitle')}
                disabled={!isEditing}
                className="mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card disabled:opacity-60"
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
                disabled={!isEditing}
                className="mt-1 w-full border border-border rounded-md px-3 py-2 bg-white text-foreground dark:bg-card disabled:opacity-60"
                placeholder="Add your department"
              />
            </label>
          </div>

          <div className="flex gap-3 pt-4 border-t border-border">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium shadow-sm hover:opacity-90 transition-opacity btn-hover-base btn-hover-primary"
              >
                {getText('ProfilePage.edit_profile', 'Edit Profile')}
              </button>
            ) : (
              <div className="flex gap-2">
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
            )}
            <button
              type="button"
              onClick={logout}
              className="text-sm border border-border text-foreground px-4 py-2 rounded-md font-medium hover:bg-muted transition-colors btn-hover-base btn-hover-gray"
            >
              {getText('ProfilePage.logout', 'Logout')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}