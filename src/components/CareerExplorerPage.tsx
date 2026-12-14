import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Compass,
  Loader2,
  Plus,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { analyzeCareerApi } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

export function CareerExplorerPage() {
  const {
    profile,
    updateProfile,
    careerIntel,
    setCareerIntel,
    skills,
    setSkills,
    setActiveTab,
    logActivity,
  } = useWorkspace();

  const [roleInput, setRoleInput] = useState(careerIntel?.targetRole || profile.targetRole);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSkillIdx, setSelectedSkillIdx] = useState(0);
  const [trackedNames, setTrackedNames] = useState<Record<string, boolean>>({});

  const handleAnalyze = async (roleOverride?: string) => {
    const target = (roleOverride ?? roleInput).trim();
    if (!target) {
      setError('Enter a target role to inspect market demand and progression.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await analyzeCareerApi({
        targetRole: target,
        currentRole: profile.currentRole,
        skills: profile.skills,
        experienceYears: profile.experienceYears,
      });
      setCareerIntel(data);
      setSelectedSkillIdx(0);
      void updateProfile({ ...profile, targetRole: data.targetRole }).catch((syncErr) => {
        console.warn('Target role cloud sync skipped:', syncErr);
      });
      logActivity(
        'career',
        `Explored ${data.targetRole}`,
        `${data.matchPct}% baseline skill match · ${data.salaryRange}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze target career.');
    } finally {
      setLoading(false);
    }
  };

  const handleTrackSkill = (skillName: string) => {
    const exists = skills.some((s) => s.name.toLowerCase() === skillName.toLowerCase());
    if (!exists) {
      setSkills([...skills, { name: skillName, score: 40, benchmark: 75 }]);
    }
    setTrackedNames((prev) => ({ ...prev, [skillName]: true }));
  };

  const selectedSkill = careerIntel?.highDemandSkills[selectedSkillIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureVisual
            src={FEATURE_IMAGES.career}
            alt="Career Explorer compass and progression charts"
            fallbackGradient="bg-gradient-to-br from-sky-500 to-cyan-600"
            fallbackIcon={Compass}
            className="hidden sm:block w-24 aspect-[4/3] rounded-xl border border-sky-200/80 dark:border-slate-700 shrink-0 shadow-sm"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Career Explorer &amp; Market Intelligence
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Analyze progression ladders, compensation bands, role pivots, and required skills for any role.
            </p>
          </div>
        </div>
      </div>

      {/* Search Form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAnalyze();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={roleInput}
            onChange={(e) => setRoleInput(e.target.value)}
            placeholder="Enter target role (e.g. Staff Backend Engineer, MLOps Engineer, Product Manager)..."
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-sm shadow-sky-500/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing Role...</span>
              </>
            ) : (
              <>
                <Compass className="w-4 h-4" />
                <span>Analyze Career</span>
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Quick presets:</span>
          {['Cloud & Platform Engineer', 'AI / ML Engineer', 'Staff Full-Stack Engineer', 'Data Architect'].map(
            (preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setRoleInput(preset);
                  handleAnalyze(preset);
                }}
                className="text-sky-700 dark:text-sky-400 hover:underline font-semibold"
              >
                {preset}
              </button>
            )
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {careerIntel ? (
        <div className="space-y-6">
          {/* Role Headline & Match */}
          <section className="bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-md shadow-sky-500/15">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-medium text-sky-50">
                Target Role Intelligence · Estimated Fit:{' '}
                <span className="font-mono font-bold text-white tabular-nums">
                  {careerIntel.matchPct}%
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                {careerIntel.targetRole}
              </h3>
              <p className="text-sm text-sky-50/90 leading-relaxed">
                {careerIntel.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className="px-4 py-2.5 rounded-xl bg-white text-sky-700 hover:bg-sky-50 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>Build Roadmap</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          {/* 4 Market Stat Columns */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Compensation Range</div>
              <div className="mt-2 font-mono text-base font-semibold text-slate-900 dark:text-white">
                {careerIntel.salaryRange}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Market Demand</div>
              <div className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                {careerIntel.marketDemand}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Market Footprint</div>
              <div className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                {careerIntel.openPositionsEstimate}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Top Certifications</div>
              <div className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                {careerIntel.topCertifications.join(' · ')}
              </div>
            </div>
          </section>

          {/* Progression Ladder */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Progression Ladder
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {careerIntel.ladder.map((step, i) => (
                <div
                  key={i}
                  className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1.5"
                >
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {step.stage} · {step.yearsRange}
                  </div>
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {step.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {step.focus}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* High-Demand Skills + Adjacent Role Pivots */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                High-Demand Skill Blueprint
              </h4>
              <div className="flex flex-wrap gap-2">
                {careerIntel.highDemandSkills.map((sk, idx) => (
                  <button
                    key={sk.name}
                    type="button"
                    onClick={() => setSelectedSkillIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      selectedSkillIdx === idx
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                    }`}
                  >
                    {sk.name}
                  </button>
                ))}
              </div>

              {selectedSkill && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {selectedSkill.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedSkill.category} · Priority: {selectedSkill.importance}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        trackedNames[selectedSkill.name] ||
                        skills.some(
                          (s) => s.name.toLowerCase() === selectedSkill.name.toLowerCase()
                        )
                      }
                      onClick={() => handleTrackSkill(selectedSkill.name)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {trackedNames[selectedSkill.name] ||
                      skills.some(
                        (s) => s.name.toLowerCase() === selectedSkill.name.toLowerCase()
                      ) ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Tracked in Analytics</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Track Skill</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedSkill.learningGuide}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Adjacent Career Pivots
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {careerIntel.recommendedPivots.map((pivot) => (
                  <div key={pivot.title} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRoleInput(pivot.title);
                          handleAnalyze(pivot.title);
                        }}
                        className="text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline text-left"
                      >
                        {pivot.title}
                      </button>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {pivot.matchPct}% match
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{pivot.tags}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{pivot.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="bg-white/95 dark:bg-slate-900/95 border border-sky-100 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <FeatureVisual
            src={FEATURE_IMAGES.career}
            alt="Career Explorer compass and progression charts"
            fallbackGradient="bg-gradient-to-br from-sky-500 to-cyan-600"
            fallbackIcon={Compass}
            className="w-44 aspect-[4/3] rounded-xl mx-auto border border-sky-200/80 dark:border-slate-700 shadow-sm"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Explore any career trajectory
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Enter a target title above or select a preset to benchmark your skill fit, progression ladder, compensation range, and high-demand skills.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
