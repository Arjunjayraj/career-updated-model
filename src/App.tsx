import React from 'react';
import { Loader2 } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { Layout } from './components/Layout';
import { OverviewPage } from './components/OverviewPage';
import { CareerCoachPage } from './components/CareerCoachPage';
import { ResumeStudioPage } from './components/ResumeStudioPage';
import { MockInterviewPage } from './components/MockInterviewPage';
import { CareerExplorerPage } from './components/CareerExplorerPage';
import { RoadmapPage } from './components/RoadmapPage';
import { SkillAnalyticsPage } from './components/SkillAnalyticsPage';
import { ProfileSettingsPage } from './components/ProfileSettingsPage';

function WorkspaceContent() {
  const { activeTab } = useWorkspace();

  switch (activeTab) {
    case 'overview':
      return <OverviewPage />;
    case 'coach':
      return <CareerCoachPage />;
    case 'resume':
      return <ResumeStudioPage />;
    case 'interview':
      return <MockInterviewPage />;
    case 'career':
      return <CareerExplorerPage />;
    case 'roadmap':
      return <RoadmapPage />;
    case 'analytics':
      return <SkillAnalyticsPage />;
    case 'profile':
      return <ProfileSettingsPage />;
    default:
      return <OverviewPage />;
  }
}

function AuthGate() {
  const { firebaseConfigured, authReady, authUser, emailVerified, profileLoading } = useWorkspace();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f2fbf9] dark:bg-[#061116]">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-teal-600 dark:text-teal-400" />
          <span>Loading your CareerPilot workspace...</span>
        </div>
      </div>
    );
  }

  if (!firebaseConfigured) {
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname : 'your-site-domain';
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f2fbf9] dark:bg-[#061116] p-6">
        <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-teal-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4 shadow-lg">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-300">
            Deployment Configuration Required
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Finish setting up your environment variables
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Your CareerPilot frontend is deployed, but{' '}
            <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
              VITE_FIREBASE_API_KEY
            </code>{' '}
            is not yet available in your hosting environment.
          </p>
          <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>
              Open your hosting dashboard → <strong>Environment variables</strong>.
            </li>
            <li>
              Add{' '}
              <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
                VITE_FIREBASE_API_KEY
              </code>{' '}
              (from Firebase Console → Project{' '}
              <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
                gen-lang-client-0542674746
              </code>{' '}
              → Project settings → Web API Key) and{' '}
              <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
                GEMINI_API_KEY
              </code>{' '}
              with <strong>Builds + Functions</strong> scope enabled.
            </li>
            <li>Trigger a fresh deploy with cache cleared so your live site picks up the keys.</li>
            <li>
              Add{' '}
              <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
                {currentHost}
              </code>{' '}
              to Firebase Console → Authentication → Settings → Authorized domains.
            </li>
          </ol>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              Retry Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (authUser && emailVerified && profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f2fbf9] dark:bg-[#061116]">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-teal-600 dark:text-teal-400" />
          <span>Loading your CareerPilot workspace...</span>
        </div>
      </div>
    );
  }

  if (!authUser || !emailVerified) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <WorkspaceContent />
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <AuthGate />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
