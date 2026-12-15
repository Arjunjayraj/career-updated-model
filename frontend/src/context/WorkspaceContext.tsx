import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  ensureFirebaseInitialized,
  isFirebaseConfigured,
  loadOrCreateUserProfile,
  loadWorkspaceFromFirestore,
  refreshAuthUser,
  resetPasswordEmail,
  saveUserProfileToFirestore,
  saveWorkspaceToFirestore,
  sendVerificationEmail,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutUser,
  signUpWithEmailPassword,
} from '../lib/firebase';
import type {
  ActivityEntry,
  AnalyticsInsights,
  CareerIntelligence,
  CareerRoadmapPlan,
  ChatMessage,
  ResumeAnalysisResult,
  SkillMetric,
  TailoredResume,
  UserProfile,
  WorkspaceTab,
} from '../types/career';

export interface InterviewSessionSummary {
  id: string;
  role: string;
  difficulty: string;
  avgScore: number;
  answeredCount: number;
  totalCount: number;
  completedAt: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'CareerPilot Member',
  email: 'member@example.com',
  phone: '',
  location: '',
  currentRole: 'Software Engineer',
  targetRole: 'Cloud & Platform Engineer',
  experienceYears: '2–4 years',
  skills: 'Python, FastAPI, PostgreSQL, REST APIs, Git, Linux, Docker, AWS',
  experienceSummary:
    'Built high-throughput REST APIs, automated SQL migrations, and improved p95 latency through query indexing and caching.',
  education: 'B.S. in Computer Science',
  languages: 'English (Fluent)',
  portfolioUrl: '',
  linkedinUrl: '',
  githubUrl: '',
  photoUrl: '',
};

const DEFAULT_SKILLS: SkillMetric[] = [
  { name: 'Python & APIs', score: 84, benchmark: 80 },
  { name: 'SQL & Data Modeling', score: 78, benchmark: 75 },
  { name: 'Docker & Containers', score: 52, benchmark: 75 },
  { name: 'AWS / Cloud Infra', score: 48, benchmark: 78 },
  { name: 'CI/CD Pipelines', score: 56, benchmark: 72 },
  { name: 'System Design', score: 58, benchmark: 74 },
];

const DEFAULT_ROADMAP: CareerRoadmapPlan = {
  roleTitle: 'Cloud & Platform Engineer',
  timeframeMonths: 4,
  overview:
    'A structured 4-month transition plan bridging backend API experience into production cloud infrastructure, container orchestration, and automated delivery.',
  phases: [
    {
      phaseNumber: 1,
      title: 'Linux, Networking & Container Foundations',
      durationLabel: 'Month 1',
      focus: 'Master containerization, multi-stage builds, and core Linux networking fundamentals.',
      deliverables: [
        'Containerize a multi-service Python + PostgreSQL app with Docker Compose',
        'Reduce container image size under 120MB using multi-stage builds',
        'Configure reverse proxy routing, TLS, and health checks with Nginx',
        'Document container debugging workflows (logs, exec, resource limits)',
      ],
      resources: ['Docker Official Curriculum', 'Linux Journey Networking Track'],
      capstoneProject: 'Production-ready Dockerized API stack with automated health probes',
      completed: true,
      completedDeliverables: [0, 1, 2, 3],
    },
    {
      phaseNumber: 2,
      title: 'AWS Core Services & Infrastructure as Code',
      durationLabel: 'Month 2',
      focus: 'Provision reproducible cloud environments using Terraform and least-privilege IAM.',
      deliverables: [
        'Design a VPC with public/private subnets, NAT gateway, and security groups',
        'Deploy stateless compute on AWS ECS Fargate backed by RDS PostgreSQL',
        'Write modular Terraform configurations with remote S3 state locking',
        'Implement IAM roles, Secrets Manager, and CloudWatch alarms',
      ],
      resources: ['AWS Solutions Architect Associate Guide', 'HashiCorp Terraform Tutorials'],
      capstoneProject: 'Zero-manual-click Terraform deployment of a resilient web service on AWS',
      completed: false,
      completedDeliverables: [0, 1],
    },
    {
      phaseNumber: 3,
      title: 'CI/CD, Kubernetes & Observability',
      durationLabel: 'Month 3',
      focus: 'Automate testing, zero-downtime deployments, and metrics-driven incident triage.',
      deliverables: [
        'Build a GitHub Actions pipeline with lint, test, Trivy scan, and ECR push',
        'Deploy workloads on Kubernetes with readiness probes and HPA autoscaling',
        'Instrument Prometheus metrics and Grafana latency/error dashboards',
        'Run a simulated pod failure and document post-mortem findings',
      ],
      resources: ['Kubernetes Official Docs', 'GitHub Actions Security Hardening'],
      capstoneProject: 'End-to-end GitOps pipeline deploying a monitored service to Kubernetes',
      completed: false,
      completedDeliverables: [],
    },
    {
      phaseNumber: 4,
      title: 'System Design & Interview Readiness',
      durationLabel: 'Month 4',
      focus: 'Synthesize architecture trade-offs, sharpen resume bullets, and complete mock rounds.',
      deliverables: [
        'Complete 4 timed system design drills (rate limiter, queue worker, CDN)',
        'Tailor resume with quantified infrastructure and latency metrics',
        'Pass 3 mock interviews in CareerPilot with score >= 8/10',
        'Publish 2 architecture writeups on portfolio/GitHub',
      ],
      resources: ['System Design Primer', 'AWS Well-Architected Framework'],
      capstoneProject: 'Annotated cloud architecture portfolio and final ATS-calibrated resume',
      completed: false,
      completedDeliverables: [],
    },
  ],
};

const DEFAULT_CHAT: ChatMessage[] = [
  {
    id: 'welcome-1',
    role: 'assistant',
    content:
      'Welcome to **CareerPilot AI**. I have your profile and skill benchmarks loaded. Ask me to review a target job description, build an interview prep drill, or map out your next promotion.',
    createdAt: new Date().toISOString(),
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface WorkspaceContextValue {
  firebaseConfigured: boolean;
  authReady: boolean;
  authUser: User | null;
  emailVerified: boolean;
  profileLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  signOut: () => Promise<void>;
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  profile: UserProfile;
  updateProfile: (next: UserProfile) => Promise<void>;
  customAvatar: string;
  setCustomAvatar: (dataUrl: string) => void;
  resumeAnalysis: ResumeAnalysisResult | null;
  setResumeAnalysis: (res: ResumeAnalysisResult | null) => void;
  tailoredResume: TailoredResume | null;
  setTailoredResume: (res: TailoredResume | null) => void;
  careerIntel: CareerIntelligence | null;
  setCareerIntel: (intel: CareerIntelligence | null) => void;
  roadmap: CareerRoadmapPlan;
  setRoadmap: (plan: CareerRoadmapPlan) => void;
  toggleRoadmapDeliverable: (phaseIndex: number, deliverableIndex: number) => void;
  toggleRoadmapPhase: (phaseIndex: number) => void;
  skills: SkillMetric[];
  setSkills: (next: SkillMetric[]) => void;
  resetSkills: () => void;
  analyticsInsights: AnalyticsInsights | null;
  setAnalyticsInsights: (insights: AnalyticsInsights | null) => void;
  interviewHistory: InterviewSessionSummary[];
  addInterviewSummary: (entry: InterviewSessionSummary) => void;
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  activities: ActivityEntry[];
  logActivity: (
    category: ActivityEntry['category'],
    title: string,
    detail: string
  ) => void;
  exportWorkspaceJson: () => void;
  resetWorkspace: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [firebaseConfigured, setFirebaseConfigured] = useState(isFirebaseConfigured);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('cp_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [profile, setProfile] = useState<UserProfile>(() =>
    loadJson('cp_profile_v2', DEFAULT_PROFILE)
  );
  const [resumeAnalysis, setResumeAnalysisState] = useState<ResumeAnalysisResult | null>(() =>
    loadJson('cp_resume_analysis_v2', null)
  );
  const [tailoredResume, setTailoredResumeState] = useState<TailoredResume | null>(() =>
    loadJson('cp_tailored_resume_v2', null)
  );
  const [careerIntel, setCareerIntelState] = useState<CareerIntelligence | null>(() =>
    loadJson('cp_career_intel_v2', null)
  );
  const [roadmap, setRoadmapState] = useState<CareerRoadmapPlan>(() =>
    loadJson('cp_roadmap_v2', DEFAULT_ROADMAP)
  );
  const [skills, setSkillsState] = useState<SkillMetric[]>(() =>
    loadJson('cp_skills_v2', DEFAULT_SKILLS)
  );
  const [analyticsInsights, setAnalyticsInsightsState] = useState<AnalyticsInsights | null>(() =>
    loadJson('cp_analytics_insights_v2', null)
  );
  const [interviewHistory, setInterviewHistory] = useState<InterviewSessionSummary[]>(() =>
    loadJson('cp_interview_history_v2', [])
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadJson('cp_chat_v2', DEFAULT_CHAT)
  );
  const [activities, setActivities] = useState<ActivityEntry[]>(() =>
    loadJson('cp_activities_v2', [])
  );
  const [customAvatar, setCustomAvatarState] = useState<string>(() => {
    try {
      return localStorage.getItem('cp_custom_avatar_guest') || '';
    } catch {
      return '';
    }
  });

  const hydratedUidRef = useRef<string | null>(null);

  const hydrateUserWorkspace = async (user: User) => {
    setProfileLoading(true);
    try {
      const [loadedProfile, loadedWorkspace] = await Promise.all([
        loadOrCreateUserProfile(user, DEFAULT_PROFILE),
        loadWorkspaceFromFirestore(user.uid),
      ]);

      setProfile(loadedProfile);

      if (loadedWorkspace) {
        if (loadedWorkspace.skills.length > 0) {
          setSkillsState(loadedWorkspace.skills);
        }
        if (loadedWorkspace.roadmapPhases.length > 0) {
          setRoadmapState({
            roleTitle: loadedWorkspace.roadmapRole || loadedProfile.targetRole,
            timeframeMonths: loadedWorkspace.roadmapMonths || loadedWorkspace.roadmapPhases.length,
            overview: loadedWorkspace.roadmapOverview || DEFAULT_ROADMAP.overview,
            phases: loadedWorkspace.roadmapPhases,
          });
        }
        if (loadedWorkspace.interviewHistory.length > 0) {
          setInterviewHistory(loadedWorkspace.interviewHistory);
        }
      }
      hydratedUidRef.current = user.uid;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const isOffline =
        msg.includes('client is offline') ||
        msg.includes('unavailable') ||
        msg.includes('network');
      if (isOffline) {
        console.warn('Cloud Firestore temporarily unreachable; using cached workspace locally.');
      } else {
        console.error('Failed to hydrate workspace from Firestore:', error);
      }

      // Keep local workspace usable with authenticated user details without overwriting cloud state
      setProfile((prev) => ({
        ...prev,
        name:
          prev.name && prev.name !== DEFAULT_PROFILE.name
            ? prev.name
            : user.displayName || prev.name,
        email:
          prev.email && prev.email !== DEFAULT_PROFILE.email
            ? prev.email
            : user.email || prev.email,
        photoUrl: prev.photoUrl || user.photoURL || '',
      }));
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    async function initAuth() {
      const ready = await ensureFirebaseInitialized();
      if (cancelled) return;

      setFirebaseConfigured(ready);
      if (!ready || !auth) {
        setAuthReady(true);
        setProfileLoading(false);
        return;
      }

      unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (cancelled) return;
        setAuthUser(user);
        setEmailVerified(Boolean(user?.emailVerified));
        setAuthReady(true);

        if (!user || !user.emailVerified) {
          hydratedUidRef.current = null;
          setProfileLoading(false);
          return;
        }

        await hydrateUserWorkspace(user);
      });
    }

    void initAuth();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const key = authUser?.uid ? `cp_custom_avatar_${authUser.uid}` : 'cp_custom_avatar_guest';
    try {
      setCustomAvatarState(localStorage.getItem(key) || '');
    } catch {
      setCustomAvatarState('');
    }
  }, [authUser?.uid]);

  useEffect(() => {
    const handleOnline = () => {
      const user = auth?.currentUser;
      if (user && user.emailVerified && hydratedUidRef.current !== user.uid) {
        void hydrateUserWorkspace(user);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  useEffect(() => {
    const uid = authUser?.uid;
    if (!authReady || !uid || !emailVerified || hydratedUidRef.current !== uid) return;

    const timer = setTimeout(() => {
      void saveWorkspaceToFirestore(uid, {
        skills,
        roadmapRole: roadmap.roleTitle,
        roadmapMonths: roadmap.timeframeMonths,
        roadmapOverview: roadmap.overview,
        roadmapPhases: roadmap.phases,
        interviewHistory,
      }).catch((err) => {
        console.warn('Workspace cloud sync skipped:', err);
      });
    }, 1500);

    return () => clearTimeout(timer);
  }, [authReady, authUser?.uid, emailVerified, skills, roadmap, interviewHistory]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('cp_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('cp_profile_v2', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem('cp_resume_analysis_v2', JSON.stringify(resumeAnalysis));
  }, [resumeAnalysis]);

  useEffect(() => {
    localStorage.setItem('cp_tailored_resume_v2', JSON.stringify(tailoredResume));
  }, [tailoredResume]);

  useEffect(() => {
    localStorage.setItem('cp_career_intel_v2', JSON.stringify(careerIntel));
  }, [careerIntel]);

  useEffect(() => {
    localStorage.setItem('cp_roadmap_v2', JSON.stringify(roadmap));
  }, [roadmap]);

  useEffect(() => {
    localStorage.setItem('cp_skills_v2', JSON.stringify(skills));
  }, [skills]);

  useEffect(() => {
    localStorage.setItem('cp_analytics_insights_v2', JSON.stringify(analyticsInsights));
  }, [analyticsInsights]);

  useEffect(() => {
    localStorage.setItem('cp_interview_history_v2', JSON.stringify(interviewHistory));
  }, [interviewHistory]);

  useEffect(() => {
    localStorage.setItem('cp_chat_v2', JSON.stringify(chatMessages.slice(-40)));
  }, [chatMessages]);

  useEffect(() => {
    localStorage.setItem('cp_activities_v2', JSON.stringify(activities.slice(0, 20)));
  }, [activities]);

  const signInWithGoogle = async () => {
    await signInWithGooglePopup();
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailPassword(email, password);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    await signUpWithEmailPassword(name, email, password);
  };

  const sendPasswordReset = async (email: string) => {
    await resetPasswordEmail(email);
  };

  const resendVerificationEmail = async () => {
    if (!auth?.currentUser) {
      throw new Error('No signed-in user found.');
    }
    await sendVerificationEmail(auth.currentUser);
  };

  const refreshEmailVerification = async () => {
    const user = auth?.currentUser;
    if (!user) return false;
    const verified = await refreshAuthUser(user);
    setEmailVerified(verified);
    if (verified) {
      setAuthUser(auth?.currentUser ?? user);
      await hydrateUserWorkspace(user);
    }
    return verified;
  };

  const signOut = async () => {
    hydratedUidRef.current = null;
    setEmailVerified(false);
    await signOutUser();
    setActiveTab('overview');
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const logActivity = (
    category: ActivityEntry['category'],
    title: string,
    detail: string
  ) => {
    const entry: ActivityEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      title,
      detail,
      timestamp: new Date().toISOString(),
    };
    setActivities((prev) => [entry, ...prev].slice(0, 20));
  };

  const updateProfile = async (next: UserProfile) => {
    if (authUser) {
      const saved = await saveUserProfileToFirestore(authUser.uid, next);
      setProfile(saved);
      logActivity('career', 'Updated profile details', `${saved.name} · ${saved.targetRole}`);
    } else {
      setProfile(next);
    }
  };

  const setCustomAvatar = (dataUrl: string) => {
    const key = authUser?.uid ? `cp_custom_avatar_${authUser.uid}` : 'cp_custom_avatar_guest';
    try {
      if (dataUrl) {
        localStorage.setItem(key, dataUrl);
      } else {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage quota failures
    }
    setCustomAvatarState(dataUrl);
  };

  const setResumeAnalysis = (res: ResumeAnalysisResult | null) => {
    setResumeAnalysisState(res);
  };

  const setTailoredResume = (res: TailoredResume | null) => {
    setTailoredResumeState(res);
  };

  const setCareerIntel = (intel: CareerIntelligence | null) => {
    setCareerIntelState(intel);
  };

  const setRoadmap = (plan: CareerRoadmapPlan) => {
    setRoadmapState(plan);
  };

  const toggleRoadmapDeliverable = (phaseIndex: number, deliverableIndex: number) => {
    setRoadmapState((prev) => {
      const phases = prev.phases.map((phase, idx) => {
        if (idx !== phaseIndex) return phase;
        const current = new Set(phase.completedDeliverables || []);
        if (current.has(deliverableIndex)) {
          current.delete(deliverableIndex);
        } else {
          current.add(deliverableIndex);
        }
        const completedDeliverables = Array.from(current).sort((a, b) => a - b);
        const allDone =
          phase.deliverables.length > 0 &&
          completedDeliverables.length === phase.deliverables.length;
        return {
          ...phase,
          completedDeliverables,
          completed: allDone,
        };
      });
      return { ...prev, phases };
    });
  };

  const toggleRoadmapPhase = (phaseIndex: number) => {
    setRoadmapState((prev) => {
      const phases = prev.phases.map((phase, idx) => {
        if (idx !== phaseIndex) return phase;
        const nextDone = !phase.completed;
        return {
          ...phase,
          completed: nextDone,
          completedDeliverables: nextDone
            ? phase.deliverables.map((_, i) => i)
            : [],
        };
      });
      return { ...prev, phases };
    });
  };

  const setSkills = (next: SkillMetric[]) => setSkillsState(next);

  const resetSkills = () => setSkillsState(DEFAULT_SKILLS);

  const setAnalyticsInsights = (insights: AnalyticsInsights | null) =>
    setAnalyticsInsightsState(insights);

  const addInterviewSummary = (entry: InterviewSessionSummary) => {
    setInterviewHistory((prev) => [entry, ...prev].slice(0, 15));
  };

  const exportWorkspaceJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      resumeAnalysis,
      tailoredResume,
      careerIntel,
      roadmap,
      skills,
      interviewHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerpilot-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetWorkspace = () => {
    localStorage.removeItem('cp_resume_analysis_v2');
    localStorage.removeItem('cp_tailored_resume_v2');
    localStorage.removeItem('cp_career_intel_v2');
    localStorage.removeItem('cp_roadmap_v2');
    localStorage.removeItem('cp_skills_v2');
    localStorage.removeItem('cp_analytics_insights_v2');
    localStorage.removeItem('cp_interview_history_v2');
    localStorage.removeItem('cp_chat_v2');
    localStorage.removeItem('cp_activities_v2');
    setResumeAnalysisState(null);
    setTailoredResumeState(null);
    setCareerIntelState(null);
    setRoadmapState(DEFAULT_ROADMAP);
    setSkillsState(DEFAULT_SKILLS);
    setAnalyticsInsightsState(null);
    setInterviewHistory([]);
    setChatMessages(DEFAULT_CHAT);
    setActivities([]);
  };

  return (
    <WorkspaceContext.Provider
      value={{
        firebaseConfigured,
        authReady,
        authUser,
        emailVerified,
        profileLoading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshEmailVerification,
        signOut,
        activeTab,
        setActiveTab,
        theme,
        toggleTheme,
        profile,
        updateProfile,
        customAvatar,
        setCustomAvatar,
        resumeAnalysis,
        setResumeAnalysis,
        tailoredResume,
        setTailoredResume,
        careerIntel,
        setCareerIntel,
        roadmap,
        setRoadmap,
        toggleRoadmapDeliverable,
        toggleRoadmapPhase,
        skills,
        setSkills,
        resetSkills,
        analyticsInsights,
        setAnalyticsInsights,
        interviewHistory,
        addInterviewSummary,
        chatMessages,
        setChatMessages,
        activities,
        logActivity,
        exportWorkspaceJson,
        resetWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
