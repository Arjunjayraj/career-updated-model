export type WorkspaceTab =
  | 'overview'
  | 'coach'
  | 'resume'
  | 'interview'
  | 'career'
  | 'roadmap'
  | 'analytics'
  | 'profile';

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  location: string;
  currentRole: string;
  targetRole: string;
  experienceYears: string;
  skills: string;
  experienceSummary: string;
  education: string;
  languages: string;
  portfolioUrl: string;
  linkedinUrl: string;
  githubUrl: string;
  photoUrl?: string;
}

export interface ActivityEntry {
  id: string;
  category: 'resume' | 'interview' | 'roadmap' | 'career' | 'analytics';
  title: string;
  detail: string;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  createdAt: string;
}

export interface BulletRewrite {
  original: string;
  improved: string;
  rationale: string;
}

export interface ResumeAnalysisResult {
  atsScore: number;
  keywordMatchPct: number;
  impactScore: number;
  formattingScore: number;
  detectedRole: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingTechnicalSkills: string[];
  missingSoftSkills: string[];
  formattingIssues: string[];
  bulletRewrites: BulletRewrite[];
  improvedSummary: string;
  recommendedRoles: string[];
  finalVerdict: string;
  analyzedAt?: string;
  fileName?: string;
}

export interface TailoredResume {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  skillGroups: {
    category: string;
    items: string[];
  }[];
  experience: {
    role: string;
    company: string;
    period: string;
    bullets: string[];
  }[];
  projects: {
    name: string;
    stack: string;
    impact: string;
  }[];
  education: {
    degree: string;
    institution: string;
    period: string;
  }[];
  certifications: string[];
}

export interface CareerLadderStage {
  stage: string;
  title: string;
  yearsRange: string;
  focus: string;
}

export interface CareerPivot {
  title: string;
  tags: string;
  matchPct: number;
  reason: string;
}

export interface HighDemandSkill {
  name: string;
  category: string;
  importance: 'Critical' | 'High' | 'Supporting';
  learningGuide: string;
}

export interface CareerIntelligence {
  targetRole: string;
  matchPct: number;
  summary: string;
  ladder: CareerLadderStage[];
  salaryRange: string;
  marketDemand: string;
  openPositionsEstimate: string;
  topCertifications: string[];
  recommendedPivots: CareerPivot[];
  highDemandSkills: HighDemandSkill[];
}

export interface RoadmapPhase {
  phaseNumber: number;
  title: string;
  durationLabel: string;
  focus: string;
  deliverables: string[];
  resources: string[];
  capstoneProject: string;
  completed?: boolean;
  completedDeliverables?: number[];
}

export interface CareerRoadmapPlan {
  roleTitle: string;
  timeframeMonths: number;
  overview: string;
  phases: RoadmapPhase[];
}

export interface InterviewQuestion {
  id: string;
  question: string;
  category: string;
  hint: string;
}

export interface InterviewEvaluation {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  feedback: string;
  idealAnswer: string;
}

export interface InterviewTurnRecord {
  question: InterviewQuestion;
  answer: string;
  durationSec: number;
  skipped?: boolean;
  evaluation?: InterviewEvaluation;
}

export interface SkillMetric {
  name: string;
  score: number;
  benchmark: number;
}

export interface AnalyticsInsights {
  overallReadinessPct: number;
  executiveSummary: string;
  priorityGaps: {
    skill: string;
    gap: number;
    actionPlan: string;
    estimatedWeeks: number;
  }[];
  quickWins: string[];
}
