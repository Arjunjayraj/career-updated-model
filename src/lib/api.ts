import type {
  AnalyticsInsights,
  CareerIntelligence,
  CareerRoadmapPlan,
  InterviewEvaluation,
  InterviewQuestion,
  ResumeAnalysisResult,
  SkillMetric,
  TailoredResume,
  UserProfile,
} from '../types/career';

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || `Request failed with status ${res.status}`;
  } catch {
    return `Request failed with status ${res.status}`;
  }
}

export async function streamCareerChat(params: {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  context: {
    name?: string;
    currentRole?: string;
    targetRole?: string;
    skills?: string;
    atsScore?: number | null;
  };
  onChunk: (chunkText: string) => void;
  onThinking?: (thinkingText: string) => void;
}): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      context: params.context,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Streaming is not supported in this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  const processFrame = (frame: string) => {
    for (const rawLine of frame.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      const parsed = JSON.parse(payload) as {
        text?: string;
        thinking?: string;
        error?: string;
        done?: boolean;
      };
      if (parsed.error) {
        throw new Error(parsed.error);
      }
      if (parsed.thinking && params.onThinking) {
        params.onThinking(parsed.thinking);
      }
      if (parsed.text) {
        params.onChunk(parsed.text);
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      processFrame(line);
    }
  }

  if (buffer.trim()) {
    processFrame(buffer);
  }
}

export async function analyzeResumeApi(params: {
  file?: File | null;
  resumeText?: string;
  targetRole?: string;
  jobDescription?: string;
}): Promise<ResumeAnalysisResult> {
  const formData = new FormData();
  if (params.file) {
    formData.append('file', params.file);
  }
  if (params.resumeText) {
    formData.append('resumeText', params.resumeText);
  }
  if (params.targetRole) {
    formData.append('targetRole', params.targetRole);
  }
  if (params.jobDescription) {
    formData.append('jobDescription', params.jobDescription);
  }

  const res = await fetch('/api/resume/analyze', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as ResumeAnalysisResult;
}

export async function tailorResumeApi(params: {
  profile: UserProfile;
  targetRole: string;
  jobDescription?: string;
  sourceResumeText?: string;
}): Promise<TailoredResume> {
  const res = await fetch('/api/resume/tailor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as TailoredResume;
}

export async function analyzeCareerApi(params: {
  targetRole: string;
  currentRole: string;
  skills: string;
  experienceYears: string;
}): Promise<CareerIntelligence> {
  const res = await fetch('/api/career/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as CareerIntelligence;
}

export async function generateRoadmapApi(params: {
  targetRole: string;
  timeframeMonths: number;
  currentSkills: string;
}): Promise<CareerRoadmapPlan> {
  const res = await fetch('/api/roadmap/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as CareerRoadmapPlan;
}

export async function generateInterviewApi(params: {
  role: string;
  difficulty: string;
  focusType: string;
  count: number;
}): Promise<{ questions: InterviewQuestion[] }> {
  const res = await fetch('/api/interview/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as { questions: InterviewQuestion[] };
}

export async function evaluateInterviewApi(params: {
  role: string;
  difficulty: string;
  question: string;
  answer: string;
}): Promise<InterviewEvaluation> {
  const res = await fetch('/api/interview/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as InterviewEvaluation;
}

export async function getAnalyticsInsightsApi(params: {
  targetRole: string;
  skills: SkillMetric[];
}): Promise<AnalyticsInsights> {
  const res = await fetch('/api/analytics/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return (await res.json()) as AnalyticsInsights;
}
