import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Download,
  Loader2,
  LogOut,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { USER_AVATAR_FALLBACK } from './FeatureVisual';

const FALLBACK_AVATAR = USER_AVATAR_FALLBACK;

async function resizeImageToAvatarDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable in this browser.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileSettingsPage() {
  const {
    authUser,
    profile,
    updateProfile,
    customAvatar,
    setCustomAvatar,
    signOut,
    theme,
    toggleTheme,
    exportWorkspaceJson,
    resetWorkspace,
  } = useWorkspace();

  const [form, setForm] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const avatarSrc = customAvatar || (form.photoUrl?.trim() ? form.photoUrl.trim() : FALLBACK_AVATAR);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!form.name.trim()) {
      setSaveError('Full name is required.');
      return;
    }
    const cleanEmail = form.email.trim();
    if (cleanEmail.length < 3 || !cleanEmail.includes('@')) {
      setSaveError('Please enter a valid contact email address.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Could not save profile changes. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    resetWorkspace();
    setConfirmReset(false);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSaveError(null);
    setAvatarStatus(null);

    if (!file.type.startsWith('image/')) {
      setSaveError('Please select a PNG, JPG, WebP, or GIF image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSaveError('Please select an image smaller than 10 MB.');
      return;
    }

    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file, 256);
      setAvatarFailed(false);
      setCustomAvatar(dataUrl);
      setAvatarStatus('Profile picture updated on this browser.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleRemoveAvatar = async () => {
    setSaveError(null);
    setAvatarStatus(null);
    setCustomAvatar('');
    setAvatarFailed(false);
    const nextForm = { ...form, photoUrl: '' };
    setForm(nextForm);
    if (profile.photoUrl) {
      try {
        await updateProfile(nextForm);
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Could not remove saved photo URL.');
      }
    }
  };

  const initials = form.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Profile &amp; Workspace Settings
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your editable profile syncs privately to your account and personalizes AI Career Coach advice, Tailored Resume drafting, and Career Explorer benchmarks.
        </p>
      </div>

      {/* Candidate Identity Card */}
      <form
        onSubmit={handleSave}
        className="bg-white/95 dark:bg-slate-900/95 border border-teal-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
      >
        <div className="bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 p-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
            <div className="relative group shrink-0">
              {!avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={form.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-16 h-16 rounded-full object-cover border-2 border-white/80 shadow-sm"
                />
              ) : (
                <span className="w-16 h-16 rounded-full bg-white/20 border-2 border-white/60 text-white text-lg font-bold flex items-center justify-center">
                  {initials || 'CP'}
                </span>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload profile picture"
                title="Change profile picture"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white text-teal-700 hover:bg-teal-50 shadow-md border border-teal-100 flex items-center justify-center transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <div className="font-display text-lg font-bold text-white">
                {form.name || 'CareerPilot Member'}
              </div>
              <div className="text-xs text-teal-100">
                {form.currentRole || 'Role not set'} · Targeting {form.targetRole || 'Target not set'}
              </div>
              {authUser?.email && (
                <div className="text-[11px] font-mono text-sky-100/90 mt-0.5">
                  Signed in as {authUser.email}
                </div>
              )}
              {avatarStatus && (
                <div className="text-[11px] text-emerald-100 mt-1">{avatarStatus}</div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-white/30 bg-white/15 hover:bg-white/25 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo</span>
            </button>

            {authUser?.photoURL && (customAvatar || form.photoUrl !== authUser.photoURL) && (
              <button
                type="button"
                onClick={() => {
                  setCustomAvatar('');
                  setAvatarStatus(null);
                  setAvatarFailed(false);
                  setForm({ ...form, photoUrl: authUser.photoURL || '' });
                }}
                className="px-3 py-1.5 rounded-lg border border-white/30 bg-white/15 hover:bg-white/25 text-xs font-medium text-white transition-colors"
              >
                Use Google Photo
              </button>
            )}

            {(customAvatar || form.photoUrl?.trim()) && (
              <button
                type="button"
                onClick={() => void handleRemoveAvatar()}
                className="px-3 py-1.5 rounded-lg border border-white/30 bg-white/10 hover:bg-rose-500/30 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-6">

        {saveError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{saveError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Contact Email
            </label>
            <input
              type="email"
              required
              maxLength={254}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Phone Number
            </label>
            <input
              type="text"
              maxLength={40}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+1 (555) 000-0000"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Location
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="City, Country"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Current Role
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.currentRole}
              onChange={(e) => setForm({ ...form, currentRole: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Role
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.targetRole}
              onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Experience Level
            </label>
            <input
              type="text"
              maxLength={60}
              value={form.experienceYears}
              onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Languages
            </label>
            <input
              type="text"
              maxLength={200}
              value={form.languages}
              onChange={(e) => setForm({ ...form, languages: e.target.value })}
              placeholder="English (Fluent)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Core Skills (comma separated)
          </label>
          <input
            type="text"
            maxLength={1000}
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Experience Highlights
          </label>
          <textarea
            rows={3}
            maxLength={3000}
            value={form.experienceSummary}
            onChange={(e) => setForm({ ...form, experienceSummary: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Education
            </label>
            <input
              type="text"
              maxLength={300}
              value={form.education}
              onChange={(e) => setForm({ ...form, education: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Avatar Photo URL (Optional — synced to cloud)
            </label>
            <input
              type="url"
              maxLength={500}
              value={form.photoUrl || ''}
              onChange={(e) => {
                setCustomAvatar('');
                setAvatarStatus(null);
                setAvatarFailed(false);
                setForm({ ...form, photoUrl: e.target.value });
              }}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              LinkedIn URL
            </label>
            <input
              type="text"
              maxLength={300}
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Portfolio / Website URL
            </label>
            <input
              type="text"
              maxLength={300}
              value={form.portfolioUrl}
              onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              GitHub URL
            </label>
            <input
              type="text"
              maxLength={300}
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              placeholder="https://github.com/..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-sm shadow-teal-500/20 whitespace-nowrap"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <span>Save Profile</span>
            )}
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              <span>Saved to your cloud profile</span>
            </span>
          )}
        </div>
        </div>
      </form>

      {/* Appearance, Account & Data Portability */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Account &amp; Workspace Preferences
        </h3>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Color Appearance
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Daylight Slate and Dark Slate workspace themes.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Use Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Use Dark Mode</span>
                </>
              )}
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Export Workspace Data
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Download your profile, resume report, roadmap, and interview history as JSON.
              </div>
            </div>
            <button
              type="button"
              onClick={exportWorkspaceJson}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Reset Local Session Cache
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Clear cached analyses, chat thread, and custom roadmaps back to starter defaults.
              </div>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium whitespace-nowrap"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Account Session
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Sign out of {authUser?.email || 'your account'} on this device.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
