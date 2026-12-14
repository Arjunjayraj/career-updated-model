import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Lightbulb,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import { evaluateInterviewApi, generateInterviewApi } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';
import type { InterviewQuestion, InterviewTurnRecord } from '../types/career';

export function MockInterviewPage() {
  const { profile, interviewHistory, addInterviewSummary, logActivity } = useWorkspace();

  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');
  const [role, setRole] = useState(profile.targetRole);
  const [difficulty, setDifficulty] = useState<'Entry' | 'Medium' | 'Senior'>('Medium');
  const [focusType, setFocusType] = useState<'Mixed' | 'Technical' | 'Behavioral' | 'System Design'>('Mixed');
  const [questionCount, setQuestionCount] = useState<number>(5);

  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [records, setRecords] = useState<InterviewTurnRecord[]>([]);
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentQuestion = questions[currentIdx];
  const currentRecord = records[currentIdx];

  useEffect(() => {
    if (phase !== 'active' || currentRecord) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase, currentIdx, currentRecord]);

  const formatTimer = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleStart = async () => {
    if (!role.trim()) {
      setError('Enter a target role to generate interview questions.');
      return;
    }
    setError(null);
    setLoadingQuestions(true);
    try {
      const data = await generateInterviewApi({
        role: role.trim(),
        difficulty,
        focusType,
        count: questionCount,
      });
      if (!data.questions || data.questions.length === 0) {
        throw new Error('No interview questions were returned.');
      }
      setQuestions(data.questions);
      setRecords([]);
      setCurrentIdx(0);
      setAnswer('');
      setShowHint(false);
      setElapsedSec(0);
      setPhase('active');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start interview.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || !answer.trim() || evaluating) return;
    setError(null);
    setEvaluating(true);
    try {
      const evaluation = await evaluateInterviewApi({
        role: role.trim(),
        difficulty,
        question: currentQuestion.question,
        answer: answer.trim(),
      });
      const turn: InterviewTurnRecord = {
        question: currentQuestion,
        answer: answer.trim(),
        durationSec: elapsedSec,
        evaluation,
      };
      setRecords((prev) => {
        const copy = [...prev];
        copy[currentIdx] = turn;
        return copy;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate answer.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleSkip = () => {
    if (!currentQuestion) return;
    const turn: InterviewTurnRecord = {
      question: currentQuestion,
      answer: '',
      durationSec: elapsedSec,
      skipped: true,
    };
    const nextRecords = [...records];
    nextRecords[currentIdx] = turn;
    setRecords(nextRecords);
    advanceOrFinish(nextRecords);
  };

  const advanceOrFinish = (latestRecords: InterviewTurnRecord[]) => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setAnswer('');
      setShowHint(false);
      setElapsedSec(0);
      setError(null);
    } else {
      const scored = latestRecords.filter((r) => r.evaluation);
      const avg =
        scored.length > 0
          ? scored.reduce((s, r) => s + (r.evaluation?.score || 0), 0) / scored.length
          : 0;
      addInterviewSummary({
        id: `iv-${Date.now()}`,
        role: role.trim(),
        difficulty,
        avgScore: avg,
        answeredCount: scored.length,
        totalCount: questions.length,
        completedAt: new Date().toISOString(),
      });
      logActivity(
        'interview',
        `Mock interview completed (${avg.toFixed(1)}/10)`,
        `${role.trim()} · ${difficulty} · ${scored.length}/${questions.length} answered`
      );
      setPhase('summary');
    }
  };

  const scoredRecords = records.filter((r) => r.evaluation);
  const avgScore =
    scoredRecords.length > 0
      ? scoredRecords.reduce((s, r) => s + (r.evaluation?.score || 0), 0) /
        scoredRecords.length
      : 0;
  const bestScore =
    scoredRecords.length > 0
      ? Math.max(...scoredRecords.map((r) => r.evaluation?.score || 0))
      : 0;

  const chartData = records.map((r, i) => ({
    name: `Q${i + 1}`,
    score: r.evaluation?.score ?? null,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureVisual
            src={FEATURE_IMAGES.interview}
            alt="Mock Interview Studio"
            fallbackGradient="bg-gradient-to-br from-orange-500 to-rose-600"
            fallbackIcon={Mic}
            className="hidden sm:block w-24 aspect-[4/3] rounded-xl border border-orange-200/80 dark:border-slate-700 shrink-0 shadow-sm"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Mock Interview Simulator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Timed technical and behavioral practice with calibrated Gemini grading and model answers.
            </p>
          </div>
        </div>
        {phase !== 'setup' && (
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 w-fit whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Session</span>
          </button>
        )}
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

      {phase === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Configure Practice Session
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Target Role
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Cloud & Platform Engineer"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'Entry' | 'Medium' | 'Senior')}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="Entry">Entry</option>
                  <option value="Medium">Medium</option>
                  <option value="Senior">Senior</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Focus Mode
                </label>
                <select
                  value={focusType}
                  onChange={(e) =>
                    setFocusType(
                      e.target.value as 'Mixed' | 'Technical' | 'Behavioral' | 'System Design'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="Mixed">Mixed</option>
                  <option value="Technical">Technical</option>
                  <option value="Behavioral">Behavioral</option>
                  <option value="System Design">System Design</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Questions
                </label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value={3}>3 Questions</option>
                  <option value={5}>5 Questions</option>
                  <option value={8}>8 Questions</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingQuestions}
              onClick={handleStart}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-sm shadow-orange-500/20 whitespace-nowrap"
            >
              {loadingQuestions ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Interview...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Start Mock Interview</span>
                </>
              )}
            </button>
          </section>

          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Past Session History
            </h3>
            {interviewHistory.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
                Complete your first mock interview to track score progression across rounds.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {interviewHistory.slice(0, 6).map((item) => (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.role}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.difficulty} · {item.answeredCount}/{item.totalCount} answered ·{' '}
                        {new Date(item.completedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {item.avgScore.toFixed(1)}/10
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {phase === 'active' && currentQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Question {currentIdx + 1} of {questions.length} · {currentQuestion.category} ·{' '}
                  {difficulty}
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatTimer(elapsedSec)}</span>
                </div>
              </div>

              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-rose-500 transition-all duration-300"
                  style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                />
              </div>

              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                {currentQuestion.question}
              </h3>

              <div>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400 hover:underline"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{showHint ? 'Hide coaching hint' : 'Show coaching hint'}</span>
                </button>
                {showHint && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    {currentQuestion.hint}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Your Response
                </label>
                <textarea
                  rows={6}
                  disabled={Boolean(currentRecord) || evaluating}
                  value={currentRecord ? currentRecord.answer : answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Structure your answer clearly (context, concrete trade-offs, measurable outcome)..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-75"
                />
              </div>

              {!currentRecord ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={evaluating || !answer.trim()}
                    onClick={handleSubmitAnswer}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shadow-sm shadow-orange-500/20"
                  >
                    {evaluating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Evaluating Answer...</span>
                      </>
                    ) : (
                      <span>Submit Answer</span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={evaluating}
                    onClick={handleSkip}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Skip Question</span>
                  </button>
                </div>
              ) : (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => advanceOrFinish(records)}
                    className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>
                      {currentIdx + 1 < questions.length ? 'Next Question' : 'Finish & View Summary'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {currentRecord?.evaluation && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Evaluation Result
                    </div>
                    <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {currentRecord.evaluation.verdict}
                    </h4>
                  </div>
                  <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {currentRecord.evaluation.score}/10
                  </div>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {currentRecord.evaluation.feedback}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                      Strengths
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {currentRecord.evaluation.strengths.map((s, idx) => (
                        <li key={idx}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                      Areas to Sharpen
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {currentRecord.evaluation.improvements.map((imp, idx) => (
                        <li key={idx}>• {imp}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Model Reference Answer
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {currentRecord.evaluation.idealAnswer}
                  </p>
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Live Score Progression
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                    {scoredRecords.length > 0 ? bestScore : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">Best</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                    {scoredRecords.length > 0 ? avgScore.toFixed(1) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">Average</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                    {scoredRecords.length}/{questions.length}
                  </div>
                  <div className="text-[11px] text-slate-500">Graded</div>
                </div>
              </div>

              <div className="h-48 w-full min-w-0">
                <ResponsiveContainer width="100%" height={192} minWidth={0}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} width={24} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#f97316"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#f97316' }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </aside>
        </div>
      )}

      {phase === 'summary' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-orange-500 to-rose-600 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 shadow-md shadow-orange-500/15">
            <div className="space-y-1">
              <div className="text-xs text-orange-100">
                Session Complete · {role} · {difficulty}
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                Average Score:{' '}
                <span className="font-mono tabular-nums">{avgScore.toFixed(1)}/10</span>
              </h3>
              <p className="text-sm text-orange-50/90">
                Answered {scoredRecords.length} of {questions.length} questions · Best score{' '}
                <span className="font-mono tabular-nums">{bestScore}/10</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="px-4 py-2.5 rounded-xl bg-white text-orange-700 hover:bg-orange-50 text-sm font-semibold whitespace-nowrap shrink-0 shadow-sm"
            >
              Start Another Round
            </button>
          </div>

          <div className="space-y-4">
            {records.map((rec, idx) => (
              <div
                key={rec.question.id || idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Q{idx + 1}. {rec.question.question}
                  </div>
                  <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                    {rec.skipped ? 'Skipped' : `${rec.evaluation?.score ?? 0}/10`}
                  </div>
                </div>
                {!rec.skipped && rec.evaluation && (
                  <>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold">Your answer:</span> {rec.answer}
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Coaching feedback:</span>{' '}
                      {rec.evaluation.feedback}
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Ideal answer:</span>{' '}
                      {rec.evaluation.idealAnswer}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
