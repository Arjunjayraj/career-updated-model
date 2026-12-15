import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Loader2,
  Map,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateRoadmapApi } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

export function RoadmapPage() {
  const {
    profile,
    roadmap,
    setRoadmap,
    toggleRoadmapDeliverable,
    toggleRoadmapPhase,
    logActivity,
  } = useWorkspace();

  const [targetRole, setTargetRole] = useState(roadmap.roleTitle || profile.targetRole);
  const [timeframeMonths, setTimeframeMonths] = useState<number>(roadmap.timeframeMonths || 4);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalDeliverables = roadmap.phases.reduce(
    (sum, p) => sum + p.deliverables.length,
    0
  );
  const completedDeliverables = roadmap.phases.reduce(
    (sum, p) => sum + (p.completedDeliverables?.length || 0),
    0
  );
  const overallPct =
    totalDeliverables > 0
      ? Math.round((completedDeliverables / totalDeliverables) * 100)
      : 0;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRole.trim()) {
      setError('Enter a target role to generate a customized roadmap.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const plan = await generateRoadmapApi({
        targetRole: targetRole.trim(),
        timeframeMonths,
        currentSkills: profile.skills,
      });
      const initialized = {
        ...plan,
        phases: plan.phases.map((ph) => ({
          ...ph,
          completed: false,
          completedDeliverables: [],
        })),
      };
      setRoadmap(initialized);
      logActivity(
        'roadmap',
        `Generated ${initialized.timeframeMonths}-month roadmap`,
        `Target role: ${initialized.roleTitle}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureVisual
            src={FEATURE_IMAGES.roadmap}
            alt="Career learning roadmap planning desk"
            fallbackGradient="bg-gradient-to-br from-emerald-500 to-teal-600"
            fallbackIcon={Map}
            className="hidden sm:block w-24 aspect-[4/3] rounded-xl border border-emerald-200/80 dark:border-slate-700 shrink-0 shadow-sm"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Career Roadmap
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Generate a phase-by-phase learning plan and check off weekly deliverables as you progress.
            </p>
          </div>
        </div>
      </div>

      {/* Generator Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Role
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Cloud & Platform Engineer"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Timeframe
            </label>
            <select
              value={timeframeMonths}
              onChange={(e) => setTimeframeMonths(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value={3}>3 Months</option>
              <option value={4}>4 Months</option>
              <option value={6}>6 Months</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={generating}
              className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm shadow-emerald-500/20"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Map className="w-4 h-4" />
                  <span>Generate Plan</span>
                </>
              )}
            </button>
          </div>
        </form>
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

      {/* Active Plan Summary */}
      <section className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-md shadow-emerald-500/15">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs text-emerald-100">
            Active Roadmap · {roadmap.timeframeMonths} Months
          </div>
          <h3 className="font-display text-xl font-bold text-white">
            {roadmap.roleTitle}
          </h3>
          <p className="text-sm text-emerald-50/90">{roadmap.overview}</p>
        </div>

        <div className="min-w-[220px] space-y-2 bg-white/15 border border-white/20 rounded-xl p-4">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-emerald-50">Completion</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {overallPct}% ({completedDeliverables}/{totalDeliverables})
            </span>
          </div>
          <div className="h-2 w-full bg-white/25 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Phases List */}
      <div className="space-y-4">
        {roadmap.phases.map((phase, pIdx) => {
          const doneSet = new Set(phase.completedDeliverables || []);
          const phasePct =
            phase.deliverables.length > 0
              ? Math.round((doneSet.size / phase.deliverables.length) * 100)
              : phase.completed
              ? 100
              : 0;

          return (
            <section
              key={phase.phaseNumber}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {phase.durationLabel} · {phasePct}% complete
                  </div>
                  <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {phase.title}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{phase.focus}</p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleRoadmapPhase(pIdx)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    phase.completed
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {phase.completed ? 'Phase Complete' : 'Mark Phase Complete'}
                </button>
              </div>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {phase.deliverables.map((deliv, dIdx) => {
                  const checked = doneSet.has(dIdx);
                  return (
                    <li key={dIdx} className="py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleRoadmapDeliverable(pIdx, dIdx)}
                        className="w-full flex items-start gap-3 text-left group"
                      >
                        {checked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 mt-0.5 shrink-0" />
                        )}
                        <span
                          className={`text-sm ${
                            checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {deliv}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Capstone Project:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {phase.capstoneProject}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Recommended Resources:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {phase.resources.join(' · ')}
                  </span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
