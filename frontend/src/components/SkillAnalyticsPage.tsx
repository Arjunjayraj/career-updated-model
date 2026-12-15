import React, { useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import { getAnalyticsInsightsApi } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

export function SkillAnalyticsPage() {
  const {
    profile,
    skills,
    setSkills,
    resetSkills,
    analyticsInsights,
    setAnalyticsInsights,
    logActivity,
  } = useWorkspace();

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillBenchmark, setNewSkillBenchmark] = useState(75);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateScore = (idx: number, val: number) => {
    const next = skills.map((s, i) => (i === idx ? { ...s, score: val } : s));
    setSkills(next);
  };

  const removeSkill = (idx: number) => {
    setSkills(skills.filter((_, i) => i !== idx));
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already in your skill matrix.`);
      return;
    }
    setError(null);
    setSkills([
      ...skills,
      { name: trimmed, score: 45, benchmark: newSkillBenchmark },
    ]);
    setNewSkillName('');
  };

  const handleGenerateInsights = async () => {
    setError(null);
    setLoadingInsights(true);
    try {
      const insights = await getAnalyticsInsightsApi({
        targetRole: profile.targetRole,
        skills,
      });
      setAnalyticsInsights(insights);
      logActivity(
        'analytics',
        `Skill gap audit (${insights.overallReadinessPct}% ready)`,
        `${insights.priorityGaps.length} priority gaps prioritized for ${profile.targetRole}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze skill gaps.');
    } finally {
      setLoadingInsights(false);
    }
  };

  const avgScore =
    skills.length > 0
      ? Math.round(skills.reduce((s, item) => s + item.score, 0) / skills.length)
      : 0;
  const avgBenchmark =
    skills.length > 0
      ? Math.round(skills.reduce((s, item) => s + item.benchmark, 0) / skills.length)
      : 0;
  const onTargetCount = skills.filter((s) => s.score >= s.benchmark).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureVisual
            src={FEATURE_IMAGES.analytics}
            alt="Skill Analytics radar and bar charts"
            fallbackGradient="bg-gradient-to-br from-teal-600 to-sky-600"
            fallbackIcon={BarChart3}
            className="hidden sm:block w-24 aspect-[4/3] rounded-xl border border-teal-200/80 dark:border-slate-700 shrink-0 shadow-sm"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Skill Analytics — {profile.targetRole}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Calibrate self-assessed proficiency against target role benchmarks and prioritize closing gaps.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={resetSkills}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            disabled={loadingInsights || skills.length === 0}
            onClick={handleGenerateInsights}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm shadow-teal-500/20"
          >
            {loadingInsights ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Generate AI Action Plan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/95 dark:bg-slate-900/95 border border-teal-100 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-300">
            Your Average Score
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {avgScore}%
          </div>
        </div>
        <div className="bg-white/95 dark:bg-slate-900/95 border border-orange-100 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-orange-700 dark:text-orange-300">
            Target Role Benchmark
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {avgBenchmark}%
          </div>
        </div>
        <div className="bg-white/95 dark:bg-slate-900/95 border border-emerald-100 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
            Benchmarks Met
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {onTargetCount} / {skills.length}
          </div>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Competency Radar vs. Target Benchmark
          </h3>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <RadarChart data={skills}>
                <PolarGrid stroke="rgba(13,148,136,0.22)" />
                <PolarAngleAxis dataKey="name" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar
                  name="Your Score"
                  dataKey="score"
                  stroke="#0d9488"
                  fill="#0d9488"
                  fillOpacity={0.32}
                />
                <Radar
                  name="Target Benchmark"
                  dataKey="benchmark"
                  stroke="#f97316"
                  fill="#f97316"
                  fillOpacity={0.18}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Skill Gap Comparison
          </h3>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <BarChart data={skills}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(13,148,136,0.18)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} width={28} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="score" name="Your Score" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="benchmark"
                  name="Target Benchmark"
                  fill="#f97316"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Interactive Sliders + Add Skill */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Adjust Skill Proficiencies
          </h3>
          <form onSubmit={handleAddSkill} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add skill (e.g. Kubernetes)"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              type="number"
              min={30}
              max={100}
              value={newSkillBenchmark}
              onChange={(e) => setNewSkillBenchmark(Number(e.target.value) || 75)}
              aria-label="Target benchmark percentage"
              className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {skills.map((skill, idx) => {
            const gap = skill.benchmark - skill.score;
            return (
              <div
                key={skill.name}
                className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {skill.name}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {skill.score}% / {skill.benchmark}%{' '}
                      {gap > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400">(-{gap}%)</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">(Met)</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSkill(idx)}
                      aria-label={`Remove ${skill.name}`}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={skill.score}
                  onChange={(e) => updateScore(idx, Number(e.target.value))}
                  aria-label={`${skill.name} proficiency`}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Action Plan Insights */}
      {analyticsInsights && (
        <section className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Prioritized Upskilling Plan
            </h3>
            <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
              Estimated Readiness: {analyticsInsights.overallReadinessPct}%
            </span>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {analyticsInsights.executiveSummary}
          </p>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {analyticsInsights.priorityGaps.map((g) => (
              <div key={g.skill} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {g.skill}
                  </span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Gap: {g.gap}% · Est. {g.estimatedWeeks} weeks
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{g.actionPlan}</p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              This Week&apos;s Quick Wins
            </div>
            <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
              {analyticsInsights.quickWins.map((win, idx) => (
                <li key={idx}>• {win}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
