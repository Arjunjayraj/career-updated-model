import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Compass,
  FileText,
  Home,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { WorkspaceTab } from '../types/career';
import { USER_AVATAR_FALLBACK } from './FeatureVisual';

interface NavItem {
  id: WorkspaceTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', description: 'Workspace dashboard & readiness', icon: Home },
  { id: 'coach', label: 'Career Coach', description: 'Streaming AI advisor', icon: MessageSquare },
  { id: 'resume', label: 'Resume Studio', description: 'ATS analyzer & tailored builder', icon: FileText },
  { id: 'interview', label: 'Mock Interview', description: 'Timed drills & AI scoring', icon: Mic },
  { id: 'career', label: 'Career Explorer', description: 'Role match, pay & ladders', icon: Compass },
  { id: 'roadmap', label: 'Roadmap', description: 'Multi-month milestone tracker', icon: Map },
  { id: 'analytics', label: 'Skill Analytics', description: 'Benchmarks & gap diagnostics', icon: BarChart3 },
  { id: 'profile', label: 'Profile & Settings', description: 'Editable profile & account', icon: Settings },
];

const FALLBACK_AVATAR = USER_AVATAR_FALLBACK;

export function Layout({ children }: { children: React.ReactNode }) {
  const { activeTab, setActiveTab, theme, toggleTheme, profile, customAvatar, skills, signOut } =
    useWorkspace();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];
  const avatarSrc = customAvatar || (profile.photoUrl?.trim() ? profile.photoUrl.trim() : FALLBACK_AVATAR);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const items: Array<{ label: string; meta: string; tab: WorkspaceTab }> = [];

    for (const nav of NAV_ITEMS) {
      if (nav.label.toLowerCase().includes(q) || nav.description.toLowerCase().includes(q)) {
        items.push({ label: nav.label, meta: nav.description, tab: nav.id });
      }
    }
    for (const s of skills) {
      if (s.name.toLowerCase().includes(q)) {
        items.push({
          label: s.name,
          meta: `Skill score ${s.score}% · Target ${s.benchmark}%`,
          tab: 'analytics',
        });
      }
    }
    return items.slice(0, 6);
  }, [searchQuery, skills]);

  const handleSelectNav = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const handlePrimaryAction = () => {
    if (activeTab === 'resume') {
      setActiveTab('interview');
    } else {
      setActiveTab('resume');
    }
  };

  const initials = profile.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-teal-100/90 dark:border-slate-800/90 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md z-30">
        <div className="h-16 px-5 flex items-center border-b border-teal-100/90 dark:border-slate-800/90">
          <button
            type="button"
            onClick={() => handleSelectNav('overview')}
            className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
          >
            CareerPilot
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  active
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm shadow-teal-500/20'
                    : 'text-slate-600 hover:text-teal-700 hover:bg-teal-50/75 dark:text-slate-400 dark:hover:text-teal-300 dark:hover:bg-teal-950/40'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-teal-100/90 dark:border-slate-800/90 space-y-3">
          <div className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-teal-50/90 to-emerald-50/80 dark:from-teal-950/50 dark:to-emerald-950/30 border border-teal-100 dark:border-teal-900/50">
            <div className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
              Active Target Role
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
              {profile.targetRole}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => handleSelectNav('profile')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded"
            >
              {!avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border-2 border-teal-200 dark:border-teal-800 shrink-0"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials || 'CP'}
                </span>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {profile.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {profile.currentRole}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-teal-600 dark:text-amber-300 hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                title="Sign out"
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-teal-100 dark:border-slate-800 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-teal-100 dark:border-slate-800">
              <span className="font-display text-lg font-bold bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent">
                CareerPilot
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white'
                        : 'text-slate-600 hover:bg-teal-50/75 dark:text-slate-400 dark:hover:bg-teal-950/40'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-2"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-rose-700 dark:text-rose-400 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-teal-100/90 dark:border-slate-800/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-teal-600/85 dark:text-teal-400/85 font-medium hidden sm:inline whitespace-nowrap">
                CareerPilot
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="relative hidden md:block flex-1 max-w-sm">
            <Search className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
              placeholder="Jump to module or skill..."
              aria-label="Jump to module or skill"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-teal-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchFocused && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-40">
                {searchResults.map((res, idx) => (
                  <button
                    key={`${res.tab}-${idx}`}
                    type="button"
                    onMouseDown={() => {
                      setActiveTab(res.tab);
                      setSearchQuery('');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-teal-50/70 dark:hover:bg-teal-950/40 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {res.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{res.meta}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white shadow-sm shadow-teal-500/20 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              {activeTab === 'resume' ? 'Mock Interview' : 'Analyze Resume'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
