import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Plus,
  Printer,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { analyzeResumeApi, tailorResumeApi } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

const SAMPLE_RESUME = `ARJUN NAIR
San Francisco, CA | arjun.nair@example.com | +1 (415) 555-0184 | github.com/arjundev

SUMMARY
Backend Software Engineer with 3 years of experience building REST APIs and relational data pipelines in Python and PostgreSQL.

EXPERIENCE
Software Engineer — FinLedger Systems (2023 – Present)
- Developed Python FastAPI microservices for transaction ingestion and webhook processing.
- Worked on PostgreSQL database queries and improved endpoint speed.
- Collaborated with frontend engineers and participated in sprint reviews.
- Maintained Git repositories and wrote unit tests using pytest.

Junior Developer — CloudNova Labs (2022 – 2023)
- Built internal admin tools using Python, Flask, and SQL.
- Assisted with staging deployments on Linux VMs and wrote basic shell scripts.

EDUCATION
B.S. in Computer Science, State University (2022)

SKILLS
Python, FastAPI, Flask, PostgreSQL, SQL, Git, Linux, REST APIs`;

function getScoreStatus(score: number): { label: string; colorClass: string } {
  if (score >= 80) {
    return {
      label: 'Strong',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (score >= 65) {
    return {
      label: 'Competitive',
      colorClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  return {
    label: 'Needs Work',
    colorClass: 'text-rose-700 dark:text-rose-400',
  };
}

export function ResumeStudioPage() {
  const {
    profile,
    resumeAnalysis,
    setResumeAnalysis,
    tailoredResume,
    setTailoredResume,
    skills,
    setSkills,
    logActivity,
  } = useWorkspace();

  const [mode, setMode] = useState<'analyzer' | 'builder'>('analyzer');
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [targetRole, setTargetRole] = useState(profile.targetRole);
  const [jobDescription, setJobDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedSkills, setAddedSkills] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in iframe fallback
    }
  };

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    const valid = /\.(pdf|docx|txt|md)$/i.test(file.name);
    if (!valid) {
      setError('Unsupported format. Please upload a PDF, DOCX, TXT, or MD file.');
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    setError(null);
    if (inputMode === 'upload' && !selectedFile) {
      setError('Select a resume file (PDF, DOCX, or TXT) or switch to Paste Resume Text.');
      return;
    }
    if (inputMode === 'paste' && !resumeText.trim()) {
      setError('Paste your resume content before running the ATS analysis.');
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeResumeApi({
        file: inputMode === 'upload' ? selectedFile : null,
        resumeText: inputMode === 'paste' ? resumeText : undefined,
        targetRole: targetRole.trim() || profile.targetRole,
        jobDescription: jobDescription.trim() || undefined,
      });
      const enriched = {
        ...result,
        analyzedAt: new Date().toISOString(),
        fileName: inputMode === 'upload' ? selectedFile?.name : 'Pasted Resume',
      };
      setResumeAnalysis(enriched);
      logActivity(
        'resume',
        `Resume analyzed (${enriched.atsScore}/100 ATS)`,
        `${enriched.fileName} evaluated for ${targetRole.trim() || profile.targetRole}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze resume.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateTailored = async () => {
    setError(null);
    setBuilding(true);
    try {
      const generated = await tailorResumeApi({
        profile,
        targetRole: targetRole.trim() || profile.targetRole,
        jobDescription: jobDescription.trim() || undefined,
        sourceResumeText: resumeText.trim() || undefined,
      });
      setTailoredResume(generated);
      logActivity(
        'resume',
        'Generated tailored ATS resume',
        `Drafted for ${targetRole.trim() || profile.targetRole}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate tailored resume.');
    } finally {
      setBuilding(false);
    }
  };

  const handleAddMissingSkillToAnalytics = (skillName: string) => {
    const exists = skills.some((s) => s.name.toLowerCase() === skillName.toLowerCase());
    if (!exists) {
      setSkills([...skills, { name: skillName, score: 35, benchmark: 75 }]);
    }
    setAddedSkills((prev) => ({ ...prev, [skillName]: true }));
  };

  const handleDownloadAnalysisMarkdown = () => {
    if (!resumeAnalysis) return;
    const md = [
      `# CareerPilot AI — ATS Resume Analysis`,
      `Target Role: ${targetRole || profile.targetRole}`,
      `Overall ATS Score: ${resumeAnalysis.atsScore}/100`,
      `Keyword Match: ${resumeAnalysis.keywordMatchPct}% | Impact Score: ${resumeAnalysis.impactScore}% | Formatting: ${resumeAnalysis.formattingScore}%`,
      ``,
      `## Executive Summary`,
      resumeAnalysis.summary,
      ``,
      `## Strengths`,
      ...resumeAnalysis.strengths.map((s) => `- ${s}`),
      ``,
      `## Weaknesses`,
      ...resumeAnalysis.weaknesses.map((w) => `- ${w}`),
      ``,
      `## Missing Technical Skills`,
      ...resumeAnalysis.missingTechnicalSkills.map((s) => `- ${s}`),
      ``,
      `## Bullet Rewrites`,
      ...resumeAnalysis.bulletRewrites.map(
        (b) => `- **Before:** ${b.original}\n  **After:** ${b.improved}\n  *Why:* ${b.rationale}`
      ),
      ``,
      `## Improved Professional Summary`,
      resumeAnalysis.improvedSummary,
      ``,
      `## Final Verdict`,
      resumeAnalysis.finalVerdict,
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerpilot-resume-analysis.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTailoredMarkdown = () => {
    if (!tailoredResume) return;
    const lines = [
      `# ${tailoredResume.fullName}`,
      `${tailoredResume.headline}`,
      `${[tailoredResume.email, tailoredResume.phone, tailoredResume.location, tailoredResume.linkedin, tailoredResume.portfolio].filter(Boolean).join(' | ')}`,
      ``,
      `## Summary`,
      tailoredResume.summary,
      ``,
      `## Technical Skills`,
      ...tailoredResume.skillGroups.map((g) => `- **${g.category}:** ${g.items.join(', ')}`),
      ``,
      `## Experience`,
      ...tailoredResume.experience.flatMap((exp) => [
        `### ${exp.role} — ${exp.company} (${exp.period})`,
        ...exp.bullets.map((b) => `- ${b}`),
        ``,
      ]),
      `## Projects`,
      ...tailoredResume.projects.map((p) => `- **${p.name}** (${p.stack}): ${p.impact}`),
      ``,
      `## Education`,
      ...tailoredResume.education.map((e) => `- **${e.degree}** — ${e.institution} (${e.period})`),
    ];
    if (tailoredResume.certifications.length > 0) {
      lines.push('', '## Certifications', ...tailoredResume.certifications.map((c) => `- ${c}`));
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tailoredResume.fullName.toLowerCase().replace(/\s+/g, '-')}-ats-resume.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureVisual
            src={FEATURE_IMAGES.resume}
            alt="Resume Studio workspace"
            fallbackGradient="bg-gradient-to-br from-teal-600 to-emerald-600"
            fallbackIcon={FileText}
            className="hidden sm:block w-24 aspect-[4/3] rounded-xl border border-teal-200/80 dark:border-slate-700 shrink-0 shadow-sm"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Resume Studio
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Real PDF/DOCX ATS auditing, bullet rewrites, and print-ready tailored resume drafting.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-teal-100/70 dark:bg-slate-800 border border-teal-200/60 dark:border-slate-700 w-fit shrink-0">
          <button
            type="button"
            onClick={() => setMode('analyzer')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              mode === 'analyzer'
                ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-white'
            }`}
          >
            ATS Analyzer
          </button>
          <button
            type="button"
            onClick={() => setMode('builder')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              mode === 'builder'
                ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-white'
            }`}
          >
            Tailored Builder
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

      {mode === 'analyzer' ? (
        <div className="space-y-6">
          {/* Input Panel */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'upload'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('paste')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'paste'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Paste Resume Text
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setInputMode('paste');
                  setResumeText(SAMPLE_RESUME);
                  setError(null);
                }}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline w-fit"
              >
                Load sample resume text
              </button>
            </div>

            {inputMode === 'upload' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFileSelect(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30'
                    : 'border-teal-200 dark:border-slate-700 bg-teal-50/30 dark:bg-teal-950/10 hover:border-teal-500'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0])}
                />
                <Upload className="w-7 h-7 mx-auto text-teal-600 dark:text-teal-400 mb-3" />
                {selectedFile ? (
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      Drop your resume here or click to browse
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Supports PDF, DOCX, TXT, and Markdown up to 10 MB
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Resume Plain Text
                </label>
                <textarea
                  rows={8}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume sections (Summary, Experience, Projects, Skills, Education)..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Role
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Cloud & Platform Engineer"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Job Description (Optional — improves keyword match)
                </label>
                <input
                  type="text"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste key requirements or job posting text..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyze}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-sm shadow-teal-500/20 whitespace-nowrap"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing with Gemini...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Run ATS Analysis</span>
                  </>
                )}
              </button>

              {resumeAnalysis && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadAnalysisMarkdown}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Report (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('builder');
                      if (!tailoredResume) handleGenerateTailored();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    Build Tailored Resume
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Analysis Results */}
          {resumeAnalysis && (
            <div className="space-y-6">
              {/* 4 Score Columns */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Overall ATS Score',
                    val: resumeAnalysis.atsScore,
                    bar: 'from-teal-600 to-emerald-500',
                  },
                  {
                    label: 'Keyword Alignment',
                    val: resumeAnalysis.keywordMatchPct,
                    bar: 'from-sky-500 to-cyan-500',
                  },
                  {
                    label: 'Quantified Impact',
                    val: resumeAnalysis.impactScore,
                    bar: 'from-emerald-500 to-teal-500',
                  },
                  {
                    label: 'Structure & Formatting',
                    val: resumeAnalysis.formattingScore,
                    bar: 'from-orange-500 to-rose-500',
                  },
                ].map((metric) => {
                  const status = getScoreStatus(metric.val);
                  return (
                    <div
                      key={metric.label}
                      className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 space-y-2.5"
                    >
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {metric.label}
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                          {metric.val}/100
                        </span>
                        <span className={`text-xs font-semibold ${status.colorClass}`}>
                          {status.label}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${metric.bar}`}
                          style={{ width: `${Math.min(100, Math.max(0, metric.val))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Executive Summary & Verdict */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Evaluation Summary
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Detected Role: {resumeAnalysis.detectedRole}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {resumeAnalysis.summary}
                </p>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Recruiter Verdict
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {resumeAnalysis.finalVerdict}
                  </p>
                </div>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
                  <h4 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    Key Strengths
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {resumeAnalysis.strengths.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-emerald-600 dark:text-emerald-400 mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
                  <h4 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-400">
                    Gaps &amp; Weaknesses
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {resumeAnalysis.weaknesses.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-600 dark:text-amber-400 mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Missing Skills (Interactive Sync to Analytics) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div>
                  <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Missing Technical Keywords
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Click any missing skill to add it directly to your Skill Analytics tracker.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {resumeAnalysis.missingTechnicalSkills.map((skill) => {
                    const alreadyTracked =
                      addedSkills[skill] ||
                      skills.some((s) => s.name.toLowerCase() === skill.toLowerCase());
                    return (
                      <button
                        key={skill}
                        type="button"
                        disabled={alreadyTracked}
                        onClick={() => handleAddMissingSkillToAnalytics(skill)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                          alreadyTracked
                            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                            : 'border-slate-200 dark:border-slate-700 hover:border-teal-600 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {alreadyTracked ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{skill} (Tracked)</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{skill}</span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {resumeAnalysis.formattingIssues.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      Formatting &amp; ATS Parsing Notes
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {resumeAnalysis.formattingIssues.map((issue, idx) => (
                        <li key={idx}>• {issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Line-by-line Bullet Rewrites */}
              {resumeAnalysis.bulletRewrites.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    High-Impact Bullet Rewrites
                  </h4>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {resumeAnalysis.bulletRewrites.map((rw, idx) => (
                      <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">Original:</span> {rw.original}
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              Improved:{' '}
                            </span>
                            {rw.improved}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(rw.improved, `rw-${idx}`)}
                            aria-label="Copy rewritten bullet"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 inline-flex items-center gap-1"
                          >
                            {copiedKey === `rw-${idx}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Why it works: {rw.rationale}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Improved Summary */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Recommended Professional Summary
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleCopy(resumeAnalysis.improvedSummary, 'summary')}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    {copiedKey === 'summary' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Summary</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {resumeAnalysis.improvedSummary}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Recommended roles: {resumeAnalysis.recommendedRoles.join(' · ')}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* TAILORED RESUME BUILDER */
        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Role
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Cloud & Platform Engineer"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Job Description (Optional)
                </label>
                <input
                  type="text"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste role requirements to tailor keywords..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={building}
                onClick={handleGenerateTailored}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-sm shadow-teal-500/20 whitespace-nowrap"
              >
                {building ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Drafting ATS Resume...</span>
                  </>
                ) : (
                  <span>Generate Tailored Resume</span>
                )}
              </button>

              {tailoredResume && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadTailoredMarkdown}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {tailoredResume ? (
            <article
              id="ats-print-sheet"
              className="bg-white text-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-10 max-w-4xl mx-auto space-y-6 shadow-sm"
            >
              <header className="border-b border-slate-300 pb-4 text-center space-y-1">
                <h3 className="font-display text-2xl font-bold tracking-tight uppercase text-slate-900">
                  {tailoredResume.fullName}
                </h3>
                <div className="text-sm font-medium text-slate-700">
                  {tailoredResume.headline}
                </div>
                <div className="text-xs text-slate-600">
                  {[
                    tailoredResume.location,
                    tailoredResume.phone,
                    tailoredResume.email,
                    tailoredResume.linkedin,
                    tailoredResume.portfolio,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </header>

              <section className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                  Professional Summary
                </h4>
                <p className="text-sm text-slate-800 leading-relaxed">{tailoredResume.summary}</p>
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                  Technical Skills
                </h4>
                <div className="space-y-1 text-sm text-slate-800">
                  {tailoredResume.skillGroups.map((grp, i) => (
                    <div key={i}>
                      <span className="font-semibold">{grp.category}:</span>{' '}
                      <span>{grp.items.join(', ')}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                  Experience
                </h4>
                {tailoredResume.experience.map((exp, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-slate-900">
                        {exp.role} — {exp.company}
                      </span>
                      <span className="text-xs font-mono text-slate-600">{exp.period}</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-800">
                      {exp.bullets.map((b, j) => (
                        <li key={j}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>

              {tailoredResume.projects.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Selected Projects
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-800">
                    {tailoredResume.projects.map((p, i) => (
                      <li key={i}>
                        <span className="font-semibold">{p.name}</span> ({p.stack}) — {p.impact}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                  Education
                </h4>
                {tailoredResume.education.map((edu, i) => (
                  <div key={i} className="flex flex-wrap justify-between gap-2 text-sm text-slate-800">
                    <span>
                      <span className="font-semibold">{edu.degree}</span> — {edu.institution}
                    </span>
                    <span className="text-xs font-mono text-slate-600">{edu.period}</span>
                  </div>
                ))}
              </section>

              {tailoredResume.certifications.length > 0 && (
                <section className="space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Certifications
                  </h4>
                  <p className="text-sm text-slate-800">
                    {tailoredResume.certifications.join(' · ')}
                  </p>
                </section>
              )}
            </article>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No tailored resume generated yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Click Generate Tailored Resume to synthesize your profile details and target role into a clean, single-column ATS sheet ready for print or PDF export.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
