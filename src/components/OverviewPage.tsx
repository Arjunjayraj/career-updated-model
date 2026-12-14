import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  FileText,
  Map,
  MessageSquare,
  Mic,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

export function OverviewPage() {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const {
    setActiveTab,
    profile,
    resumeAnalysis,
    roadmap,
    skills,
    interviewHistory,
    activities,
  } = useWorkspace();

  const totalDeliverables = roadmap.phases.reduce(
    (sum, phase) => sum + phase.deliverables.length,
    0
  );
  const completedDeliverables = roadmap.phases.reduce(
    (sum, phase) => sum + (phase.completedDeliverables?.length || 0),
    0
  );
  const roadmapPct =
    totalDeliverables > 0
      ? Math.round((completedDeliverables / totalDeliverables) * 100)
      : 0;

  const avgSkillMatch =
    skills.length > 0
      ? Math.round(
          skills.reduce((sum, s) => sum + Math.min(100, (s.score / s.benchmark) * 100), 0) /
            skills.length
        )
      : 0;

  const latestInterview = interviewHistory[0];

  const kpis = [
    {
      label: 'Resume ATS Score',
      value: resumeAnalysis ? `${resumeAnalysis.atsScore}/100` : 'Not scanned',
      meta: resumeAnalysis
        ? `${resumeAnalysis.keywordMatchPct}% keyword match`
        : 'Upload PDF or DOCX to benchmark',
      pct: resumeAnalysis ? resumeAnalysis.atsScore : 0,
      actionLabel: resumeAnalysis ? 'View Report' : 'Scan Resume',
      onClick: () => setActiveTab('resume'),
      icon: FileText,
      iconBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
      barClass: 'bg-gradient-to-r from-teal-600 to-emerald-500',
      linkClass: 'text-teal-700 dark:text-teal-300',
    },
    {
      label: 'Skill Readiness',
      value: `${avgSkillMatch}%`,
      meta: `${skills.filter((s) => s.score >= s.benchmark).length} of ${skills.length} at target benchmark`,
      pct: avgSkillMatch,
      actionLabel: 'Inspect Gaps',
      onClick: () => setActiveTab('analytics'),
      icon: BarChart3,
      iconBg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
      barClass: 'bg-gradient-to-r from-sky-500 to-cyan-500',
      linkClass: 'text-sky-700 dark:text-sky-300',
    },
    {
      label: 'Roadmap Progress',
      value: `${roadmapPct}%`,
      meta: `${completedDeliverables} of ${totalDeliverables} deliverables done`,
      pct: roadmapPct,
      actionLabel: 'Open Roadmap',
      onClick: () => setActiveTab('roadmap'),
      icon: Map,
      iconBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
      barClass: 'bg-gradient-to-r from-emerald-500 to-teal-500',
      linkClass: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Mock Interview',
      value: latestInterview ? `${latestInterview.avgScore.toFixed(1)}/10` : 'No sessions',
      meta: latestInterview
        ? `${latestInterview.role} · ${latestInterview.difficulty}`
        : 'Run a timed practice drill',
      pct: latestInterview ? Math.round(latestInterview.avgScore * 10) : 0,
      actionLabel: 'Start Practice',
      onClick: () => setActiveTab('interview'),
      icon: Mic,
      iconBg: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
      barClass: 'bg-gradient-to-r from-orange-500 to-rose-500',
      linkClass: 'text-orange-700 dark:text-orange-300',
    },
  ];

  const workflows = [
    {
      title: 'ATS Resume Analyzer & Builder',
      desc: 'Upload PDF/DOCX or paste your resume for line-by-line bullet rewrites and generate a tailored ATS sheet.',
      icon: FileText,
      tab: 'resume' as const,
      cta: 'Open Resume Studio',
      image: FEATURE_IMAGES.resume,
      imageAlt: 'Laptop showing structured ATS resume layout on a sunlit architectural desk',
      fallbackGradient: 'bg-gradient-to-br from-teal-600 to-emerald-600',
      iconBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
      hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-700',
      ctaColor: 'text-teal-700 dark:text-teal-300',
    },
    {
      title: 'Timed Mock Interview Simulator',
      desc: 'Practice role-specific technical and behavioral questions with real-time Gemini grading and model answers.',
      icon: Mic,
      tab: 'interview' as const,
      cta: 'Launch Simulator',
      image: FEATURE_IMAGES.interview,
      imageAlt: 'Software engineer speaking into a studio microphone during a mock interview',
      fallbackGradient: 'bg-gradient-to-br from-orange-500 to-rose-600',
      iconBg: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
      hoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700',
      ctaColor: 'text-orange-700 dark:text-orange-300',
    },
    {
      title: 'Career Explorer & Market Fit',
      desc: 'Evaluate salary bands, progression ladders, certifications, and adjacent role pivots for any target title.',
      icon: Compass,
      tab: 'career' as const,
      cta: 'Explore Roles',
      image: FEATURE_IMAGES.career,
      imageAlt: 'Steel compass resting on career trajectory and leadership progression charts',
      fallbackGradient: 'bg-gradient-to-br from-sky-500 to-cyan-600',
      iconBg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
      hoverBorder: 'hover:border-sky-300 dark:hover:border-sky-700',
      ctaColor: 'text-sky-700 dark:text-sky-300',
    },
    {
      title: 'Interactive Learning Roadmap',
      desc: 'Generate a multi-month transition plan with weekly deliverables, curated docs, and portfolio capstones.',
      icon: Map,
      tab: 'roadmap' as const,
      cta: 'Manage Roadmap',
      image: FEATURE_IMAGES.roadmap,
      imageAlt: 'Grid notebook with emerald milestone markers arranged on a studio desk',
      fallbackGradient: 'bg-gradient-to-br from-emerald-600 to-teal-500',
      iconBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
      hoverBorder: 'hover:border-emerald-300 dark:hover:border-emerald-700',
      ctaColor: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      title: 'Skill Benchmark Analytics',
      desc: 'Compare self-assessed skill levels against role benchmarks and generate prioritized upskilling timelines.',
      icon: BarChart3,
      tab: 'analytics' as const,
      cta: 'Analyze Skills',
      image: FEATURE_IMAGES.analytics,
      imageAlt: 'Frameless studio monitor displaying radar and bar skill charts',
      fallbackGradient: 'bg-gradient-to-br from-teal-600 to-sky-600',
      iconBg: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300',
      hoverBorder: 'hover:border-cyan-300 dark:hover:border-cyan-700',
      ctaColor: 'text-cyan-700 dark:text-cyan-300',
    },
    {
      title: 'Streaming AI Career Coach',
      desc: 'Chat directly with an advisor grounded in your profile, current skills, target role, and latest ATS score.',
      icon: MessageSquare,
      tab: 'coach' as const,
      cta: 'Ask Career Coach',
      image: FEATURE_IMAGES.coach,
      imageAlt: 'Mentor and engineer reviewing a structured career plan together on a laptop',
      fallbackGradient: 'bg-gradient-to-br from-teal-600 to-emerald-600',
      iconBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
      hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-700',
      ctaColor: 'text-teal-700 dark:text-teal-300',
    },
  ];

  const nextPhase =
    roadmap.phases.find((p) => !p.completed) || roadmap.phases[roadmap.phases.length - 1];

  return (
    <div className="space-y-8">
      {/* Vibrant Landscape Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-700 via-emerald-700 to-sky-700 text-white rounded-2xl p-6 sm:p-8 lg:p-10 min-h-[220px] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-lg shadow-teal-900/15">
        {!heroImgFailed && (
          <img
            src={FEATURE_IMAGES.welcomeHero}
            alt="Calm oceanic teal coastal waters reflecting lush emerald mountain ridges at golden sunrise"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-teal-950/90 via-teal-950/65 to-slate-950/25"
        />

        <div className="relative z-10 space-y-2.5 max-w-2xl">
          <p className="text-xs font-medium text-teal-100">
            {profile.currentRole} · Targeting {profile.targetRole}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
            Welcome back, {profile.name.split(' ')[0]}
          </h2>
          <p className="text-sm sm:text-base text-slate-100/95 leading-relaxed">
            Your workspace unifies resume diagnostics, tailored ATS drafting, timed interview grading, and skill benchmarking in one loop.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('resume')}
            className="px-4 py-2.5 text-sm font-semibold rounded-xl bg-white text-teal-800 hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            Scan &amp; Tailor Resume
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('coach')}
            className="px-4 py-2.5 text-sm font-semibold rounded-xl border border-white/40 bg-slate-950/35 backdrop-blur-sm hover:bg-slate-950/55 text-white transition-colors whitespace-nowrap shrink-0"
          >
            Ask Career Coach
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Readiness metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </span>
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                  {kpi.value}
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${kpi.barClass}`}
                    style={{ width: `${Math.min(100, Math.max(0, kpi.pct))}%` }}
                  />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.meta}</div>
              </div>
              <button
                type="button"
                onClick={kpi.onClick}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline w-fit ${kpi.linkClass}`}
              >
                <span>{kpi.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </section>

      {/* Core Workflows Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Core Workspace Tools
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Powered by server-side Gemini intelligence
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {workflows.map((wf) => {
            const Icon = wf.icon;
            return (
              <button
                key={wf.tab}
                type="button"
                onClick={() => setActiveTab(wf.tab)}
                className={`text-left bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 ${wf.hoverBorder} rounded-2xl overflow-hidden transition-colors flex flex-col justify-between group`}
              >
                <div className="w-full">
                  <FeatureVisual
                    src={wf.image}
                    alt={wf.imageAlt}
                    fallbackGradient={wf.fallbackGradient}
                    fallbackIcon={Icon}
                    className="w-full aspect-[4/3] border-b border-slate-100 dark:border-slate-800"
                    imgClassName="group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="p-5 pb-3 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${wf.iconBg}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="font-display font-semibold text-base text-slate-900 dark:text-white">
                        {wf.title}
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {wf.desc}
                    </p>
                  </div>
                </div>
                <div className={`px-5 pb-5 pt-1 inline-flex items-center gap-1.5 text-xs font-semibold group-hover:translate-x-0.5 transition-transform ${wf.ctaColor}`}>
                  <span>{wf.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Milestone Focus & Real Activity Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-6 space-y-4">
          {nextPhase ? (
            <>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Current Focus · {nextPhase.durationLabel}: {nextPhase.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {nextPhase.focus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('roadmap')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                >
                  View full plan
                </button>
              </div>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {nextPhase.deliverables.map((item, idx) => {
                  const done = (nextPhase.completedDeliverables || []).includes(idx);
                  return (
                    <li key={idx} className="py-2.5 flex items-start gap-3 text-sm">
                      <CheckCircle2
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          done
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span
                        className={
                          done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-700 dark:text-slate-200'
                        }
                      >
                        {item}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No active roadmap phases yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('roadmap')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Generate your personalized roadmap
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Workspace Activity
            </h3>
            <span className="text-xs font-mono text-teal-600 dark:text-teal-400 tabular-nums">
              {activities.length} logged
            </span>
          </div>

          {activities.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No completed scans or sessions yet.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-500">
                Actions you complete across Resume Studio, Mock Interview, and Roadmap will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.slice(0, 5).map((act) => (
                <li key={act.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {act.title}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                      {new Date(act.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {act.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
