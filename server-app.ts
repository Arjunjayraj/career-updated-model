import express, { type Request, type Response } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const MODEL_NAME = 'gemini-3.5-flash-lite';
const MODEL_CANDIDATES = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const NVIDIA_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b';
const IS_SERVERLESS = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function getCleanedNvidiaApiKey(): string {
  const raw = process.env.NVIDIA_API_KEY ?? '';
  return raw.trim().replace(/^['"]|['"]$/g, '').trim();
}

function getCleanedGeminiApiKey(): string {
  const raw = process.env.GEMINI_API_KEY ?? '';
  return raw.trim().replace(/^['"]|['"]$/g, '').trim();
}

function hasNvidiaProvider(): boolean {
  return Boolean(getCleanedNvidiaApiKey());
}

function hasGeminiProvider(): boolean {
  return Boolean(getCleanedGeminiApiKey());
}

function getAiClient(): GoogleGenAI {
  const apiKey = getCleanedGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'AI provider key is not configured. Add NVIDIA_API_KEY or GEMINI_API_KEY in Netlify Environment variables (or Settings > Secrets) and redeploy.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type NvidiaChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

async function withNvidiaRetry<T>(operation: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('NVIDIA_UNAVAILABLE') ||
        msg.includes('502') ||
        msg.includes('503') ||
        msg.includes('504') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 500 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

function throwNvidiaHttpError(status: number, bodyText: string): never {
  let detail = bodyText;
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string } | string;
      detail?: string;
      message?: string;
    };
    if (typeof parsed.error === 'string') {
      detail = parsed.error;
    } else if (parsed.error?.message) {
      detail = parsed.error.message;
    } else if (parsed.detail) {
      detail = parsed.detail;
    } else if (parsed.message) {
      detail = parsed.message;
    }
  } catch {
    // keep raw text
  }

  if (status === 401 || status === 403) {
    throw new Error(`NVIDIA_API_KEY_INVALID (${status}): ${detail || 'Unauthorized'}`);
  }
  if (status === 429) {
    throw new Error(`NVIDIA_RATE_LIMIT (429): ${detail || 'Rate limit exceeded'}`);
  }
  if (status === 502 || status === 503 || status === 504) {
    throw new Error(`NVIDIA_UNAVAILABLE (${status}): ${detail || 'Service temporarily unavailable'}`);
  }
  throw new Error(`NVIDIA API error (${status}): ${detail || 'Request failed'}`);
}

async function streamNvidiaChat(params: {
  messages: NvidiaChatMessage[];
  res: Response;
}): Promise<void> {
  const apiKey = getCleanedNvidiaApiKey();
  if (!apiKey) {
    throw new Error('NVIDIA_API_KEY is not configured.');
  }

  const upstream = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(IS_SERVERLESS ? 24000 : 60000),
    body: JSON.stringify({
      model: NVIDIA_MODEL,
      messages: params.messages,
      temperature: IS_SERVERLESS ? 0.7 : 1,
      top_p: 0.95,
      max_tokens: IS_SERVERLESS ? 1536 : 16384,
      chat_template_kwargs: { enable_thinking: !IS_SERVERLESS },
      stream: true,
    }),
  });

  if (!upstream.ok) {
    const errBody = await upstream.text().catch(() => '');
    throwNvidiaHttpError(upstream.status, errBody);
  }

  if (!upstream.body) {
    throw new Error('Empty response stream from NVIDIA API.');
  }

  params.res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  params.res.setHeader('Cache-Control', 'no-cache, no-transform');
  params.res.setHeader('Connection', 'keep-alive');

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(':')) return;
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;

    let chunk: {
      choices?: Array<{
        delta?: {
          content?: string | null;
          reasoning_content?: string | null;
        };
      }>;
    };
    try {
      chunk = JSON.parse(payload);
    } catch {
      return;
    }

    const delta = chunk.choices?.[0]?.delta;
    if (!delta) return;

    if (delta.reasoning_content) {
      params.res.write(`data: ${JSON.stringify({ thinking: delta.reasoning_content })}\n\n`);
    }
    if (delta.content !== undefined && delta.content !== null && delta.content !== '') {
      params.res.write(`data: ${JSON.stringify({ text: delta.content })}\n\n`);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }

  params.res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  params.res.end();
}

async function generateNvidiaJson<T>(prompt: string, context: string): Promise<T> {
  const apiKey = getCleanedNvidiaApiKey();
  if (!apiKey) {
    throw new Error('NVIDIA_API_KEY is not configured.');
  }

  const content = await withNvidiaRetry(async () => {
    const upstream = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(24000),
      body: JSON.stringify({
        model: NVIDIA_MODEL,
        messages: [
          {
            role: 'system',
            content:
              'You are a strict JSON API generator. Output ONLY one valid JSON object matching the exact requested schema. Never include markdown code fences, commentary, or trailing text.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.4,
        top_p: 0.95,
        max_tokens: 4096,
        chat_template_kwargs: { enable_thinking: false },
        stream: false,
      }),
    });

    if (!upstream.ok) {
      const errBody = await upstream.text().catch(() => '');
      throwNvidiaHttpError(upstream.status, errBody);
    }

    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    return data.choices?.[0]?.message?.content ?? undefined;
  });

  return safeParseJson<T>(content, context);
}

async function withGeminiRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

async function withModelFallback<T>(
  operation: (model: string, signal: AbortSignal) => Promise<T>,
  timeoutMs = 28000
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < MODEL_CANDIDATES.length; i++) {
    const model = MODEL_CANDIDATES[i];
    try {
      return await withGeminiRetry(async () => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          return await operation(model, ctrl.signal);
        } finally {
          clearTimeout(timer);
        }
      }, 2);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const canFallback =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('aborted') ||
        msg.includes('AbortError') ||
        msg.includes('TimeoutError') ||
        msg.includes('timed out');
      if (!canFallback || i === MODEL_CANDIDATES.length - 1) {
        throw err;
      }
      console.warn(`[CareerPilot] ${model} unavailable, timed out, or quota reached; switching to fallback model.`);
    }
  }
  throw lastErr;
}

function extractReadableErrorMessage(rawMessage: string, fallback: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    const jsonStart = rawMessage.indexOf('{');
    if (jsonStart !== -1) {
      try {
        const parsed = JSON.parse(rawMessage.slice(jsonStart)) as { error?: { message?: string } };
        if (parsed?.error?.message) {
          return parsed.error.message;
        }
      } catch {
        // ignore partial JSON
      }
    }
  }
  return rawMessage || fallback;
}

function formatApiError(
  err: unknown,
  fallbackMessage: string
): { status: number; message: string; rawMessage: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let status = 500;
  let message = extractReadableErrorMessage(rawMessage, fallbackMessage);

  if (
    rawMessage.includes('AI provider key is not configured') ||
    rawMessage.includes('GEMINI_API_KEY is not configured') ||
    rawMessage.includes('NVIDIA_API_KEY is not configured')
  ) {
    status = 400;
    message = rawMessage;
  } else if (rawMessage.includes('NVIDIA_API_KEY_INVALID')) {
    status = 400;
    message =
      'NVIDIA API key is invalid or unauthorized. In Netlify Environment variables, verify NVIDIA_API_KEY (no quotes, Functions scope enabled) and redeploy.';
  } else if (rawMessage.includes('NVIDIA_RATE_LIMIT')) {
    status = 429;
    message = 'NVIDIA API rate limit reached. Please wait a moment and try again.';
  } else if (rawMessage.includes('NVIDIA_UNAVAILABLE')) {
    status = 503;
    message = 'NVIDIA Nemotron service is temporarily busy. Please try again in a few moments.';
  } else if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.toLowerCase().includes('api key not valid')
  ) {
    status = 400;
    message =
      'Gemini API key is invalid or restricted. In Netlify Environment variables, set GEMINI_API_KEY to a Google AI Studio Gemini key (no quotes, no HTTP referrer restrictions, Functions scope enabled) and redeploy.';
  } else if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    status = 403;
    message = 'API permission denied. Please verify your AI API key configuration.';
  } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    status = 429;
    message =
      'Daily free-tier Gemini API quota exceeded. Please select a billing-enabled API key to increase your quota.';
  } else if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('404')) {
    status = 404;
  } else if (
    rawMessage.includes('TimeoutError') ||
    rawMessage.includes('aborted') ||
    rawMessage.includes('timed out')
  ) {
    status = 504;
    message = 'AI provider took too long to respond. Please try again.';
  } else if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    status = 503;
    message = 'AI service is temporarily experiencing high demand. Please try again in a few moments.';
  }

  return { status, message, rawMessage };
}

function handleApiError(res: Response, err: unknown, fallbackMessage: string) {
  const { status, message, rawMessage } = formatApiError(err, fallbackMessage);

  if (status === 429 || status === 503) {
    console.warn(`[CareerPilot API] ${status}: ${message}`);
  } else {
    console.error(`[CareerPilot API Error] ${status}:`, rawMessage);
  }
  if (!res.headersSent) {
    res.status(status).json({ error: message });
  }
}

function safeParseJson<T>(raw: string | undefined, context: string): T {
  if (!raw) {
    throw new Error(`Empty response received while generating ${context}.`);
  }
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const cleaned = withoutThink.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      try {
        return JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as T;
      } catch {
        // fall through to structured error
      }
    }
    throw new Error(`Invalid structured output while generating ${context}. Please try again.`);
  }
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    const useNvidia = hasNvidiaProvider();
    res.json({
      ok: true,
      provider: useNvidia ? 'nvidia' : 'gemini',
      model: useNvidia ? NVIDIA_MODEL : MODEL_NAME,
      configured: useNvidia || hasGeminiProvider(),
    });
  });

  /* ---------------- STREAMING AI CAREER COACH ---------------- */
  router.post('/chat', async (req: Request, res: Response) => {
    try {
      const { message, history = [], context = {} } = req.body as {
        message?: string;
        history?: { role: 'user' | 'assistant'; content: string }[];
        context?: {
          name?: string;
          currentRole?: string;
          targetRole?: string;
          skills?: string;
          atsScore?: number | null;
        };
      };

      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }

      const systemInstruction = `You are CareerPilot AI, a senior career strategist, technical recruiter, and executive interview coach.

Candidate Context:
- Name: ${context.name || 'Candidate'}
- Current Role: ${context.currentRole || 'Not specified'}
- Target Role: ${context.targetRole || 'Not specified'}
- Core Skills: ${context.skills || 'Not specified'}
- Latest Resume ATS Score: ${context.atsScore !== null && context.atsScore !== undefined ? `${context.atsScore}/100` : 'Not yet analyzed'}

Guidelines:
- Give sharp, practical, actionable guidance tailored specifically to the candidate's target role and background.
- Format cleanly with Markdown headings, concise bullet points, numbered steps, or compact comparison tables where helpful.
- Avoid generic fluff and filler. Prioritize concrete next steps, measurable resume bullet rewrites, realistic timelines, and specific project or certification recommendations.`;

      const validHistory = history
        .filter((turn) => typeof turn.content === 'string' && turn.content.trim().length > 0)
        .slice(-10);

      if (hasNvidiaProvider()) {
        const messages: NvidiaChatMessage[] = [
          { role: 'system', content: systemInstruction },
          ...validHistory.map((turn) => ({
            role: (turn.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
            content: turn.content,
          })),
          { role: 'user', content: message.trim() },
        ];
        await streamNvidiaChat({ messages, res });
        return;
      }

      const ai = getAiClient();
      const contents = [
        ...validHistory.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        { role: 'user', parts: [{ text: message.trim() }] },
      ];

      const stream = await withModelFallback((model, signal) =>
        ai.models.generateContentStream({
          model,
          contents,
          config: {
            systemInstruction,
            abortSignal: signal,
          },
        })
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      for await (const chunk of stream) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          res.write(`data: ${JSON.stringify({ text: c.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      if (res.headersSent) {
        const { message } = formatApiError(err, 'Failed to stream career coach response.');
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
        return;
      }
      handleApiError(res, err, 'Failed to stream career coach response.');
    }
  });

  /* ---------------- REAL RESUME ANALYZER (PDF / DOCX / TXT / PASTE) ---------------- */
  router.post('/resume/analyze', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const file = req.file;
      const resumeTextInput =
        typeof req.body?.resumeText === 'string' ? req.body.resumeText.trim() : '';
      const targetRole =
        typeof req.body?.targetRole === 'string' ? req.body.targetRole.trim() : '';
      const jobDescription =
        typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.trim() : '';

      if (!file && !resumeTextInput) {
        res.status(400).json({ error: 'Upload a PDF, DOCX, or TXT resume, or paste resume text.' });
        return;
      }

      const promptHeader = `You are a principal technical recruiter and Applicant Tracking System (ATS) evaluation specialist.
Analyze the provided resume rigorously and honestly against modern ATS standards${
        targetRole ? ` for the target role "${targetRole}"` : ''
      }${jobDescription ? ` and the provided Job Description` : ''}.

Scoring rules:
- atsScore (0-100): realistic overall ATS compatibility and competitiveness.
- keywordMatchPct (0-100): alignment with role keywords and core stack.
- impactScore (0-100): strength of quantified metrics, ownership, and outcomes.
- formattingScore (0-100): clarity, structure, section hierarchy, and scanability.
- bulletRewrites: select 3 weak or generic bullets (or experience lines) from the resume and provide specific, quantified, action-verb rewrites with brief rationale. Do not fabricate employers, only show concrete metric placeholders like [X%] if unknown.
- Keep all lists crisp, concrete, and non-repetitive.${
        jobDescription ? `\n\nTarget Job Description:\n${jobDescription}` : ''
      }`;

      let isPdfUpload = false;
      let extractedText = resumeTextInput;

      if (file) {
        const lowerName = file.originalname.toLowerCase();
        if (lowerName.endsWith('.pdf') || file.mimetype === 'application/pdf') {
          isPdfUpload = true;
        } else if (
          lowerName.endsWith('.docx') ||
          file.mimetype ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          const extracted = await mammoth.extractRawText({ buffer: file.buffer });
          extractedText = extracted.value.trim();
          if (!extractedText) {
            res.status(400).json({ error: 'Could not extract readable text from this DOCX file.' });
            return;
          }
        } else {
          extractedText = file.buffer.toString('utf-8').trim();
          if (!extractedText) {
            res.status(400).json({ error: 'The uploaded file appears to be empty.' });
            return;
          }
        }
      }

      if (isPdfUpload && !hasGeminiProvider()) {
        res.status(400).json({
          error:
            'Binary PDF scanning requires GEMINI_API_KEY, or you can upload a .docx / .txt file or paste your resume text to analyze with NVIDIA Nemotron.',
        });
        return;
      }

      if (hasNvidiaProvider() && !isPdfUpload) {
        const nvidiaPrompt = `${promptHeader}

Resume Content:
${extractedText}

Return ONLY a valid JSON object with these exact fields:
{
  "atsScore": number (0-100 integer),
  "keywordMatchPct": number (0-100 integer),
  "impactScore": number (0-100 integer),
  "formattingScore": number (0-100 integer),
  "detectedRole": string,
  "summary": string,
  "strengths": string[],
  "weaknesses": string[],
  "missingTechnicalSkills": string[],
  "missingSoftSkills": string[],
  "formattingIssues": string[],
  "bulletRewrites": [{ "original": string, "improved": string, "rationale": string }],
  "improvedSummary": string,
  "recommendedRoles": string[],
  "finalVerdict": string
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'resume analysis');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [{ text: promptHeader }];

      if (isPdfUpload && file) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: file.buffer.toString('base64'),
          },
        });
      } else {
        parts.push({ text: `Resume Content:\n${extractedText}` });
      }

      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                atsScore: { type: Type.INTEGER },
                keywordMatchPct: { type: Type.INTEGER },
                impactScore: { type: Type.INTEGER },
                formattingScore: { type: Type.INTEGER },
                detectedRole: { type: Type.STRING },
                summary: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingTechnicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingSoftSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                formattingIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
                bulletRewrites: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      original: { type: Type.STRING },
                      improved: { type: Type.STRING },
                      rationale: { type: Type.STRING },
                    },
                    required: ['original', 'improved', 'rationale'],
                  },
                },
                improvedSummary: { type: Type.STRING },
                recommendedRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
                finalVerdict: { type: Type.STRING },
              },
              required: [
                'atsScore',
                'keywordMatchPct',
                'impactScore',
                'formattingScore',
                'detectedRole',
                'summary',
                'strengths',
                'weaknesses',
                'missingTechnicalSkills',
                'missingSoftSkills',
                'formattingIssues',
                'bulletRewrites',
                'improvedSummary',
                'recommendedRoles',
                'finalVerdict',
              ],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'resume analysis');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to analyze resume.');
    }
  });

  /* ---------------- ATS TAILORED RESUME BUILDER ---------------- */
  router.post('/resume/tailor', async (req: Request, res: Response) => {
    try {
      const { profile, targetRole, jobDescription, sourceResumeText } = req.body as {
        profile?: Record<string, string>;
        targetRole?: string;
        jobDescription?: string;
        sourceResumeText?: string;
      };

      const prompt = `Build a clean, ATS-optimized, single-column tailored resume JSON using the candidate's real background.
Target Role: ${targetRole || profile?.targetRole || 'Software Engineer'}
${jobDescription ? `Target Job Description:\n${jobDescription}\n` : ''}
Candidate Profile:
${JSON.stringify(profile || {}, null, 2)}
${sourceResumeText ? `\nAdditional Resume Source Text:\n${sourceResumeText}` : ''}

Instructions:
- Preserve truthful candidate details (name, email, phone, education, links) from profile or source text.
- Rewrite the professional summary and experience bullets to highlight impact, strong action verbs, and relevant keywords for "${targetRole || profile?.targetRole || 'the target role'}".
- Organize technical and domain skills into 2-4 crisp skillGroups.
- Keep bullets concise, scannable, and metric-oriented.`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "fullName": string,
  "headline": string,
  "email": string,
  "phone": string,
  "location": string,
  "linkedin": string,
  "portfolio": string,
  "summary": string,
  "skillGroups": [{ "category": string, "items": string[] }],
  "experience": [{ "role": string, "company": string, "period": string, "bullets": string[] }],
  "projects": [{ "name": string, "stack": string, "impact": string }],
  "education": [{ "degree": string, "institution": string, "period": string }],
  "certifications": string[]
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'tailored resume');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                fullName: { type: Type.STRING },
                headline: { type: Type.STRING },
                email: { type: Type.STRING },
                phone: { type: Type.STRING },
                location: { type: Type.STRING },
                linkedin: { type: Type.STRING },
                portfolio: { type: Type.STRING },
                summary: { type: Type.STRING },
                skillGroups: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      items: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['category', 'items'],
                  },
                },
                experience: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      role: { type: Type.STRING },
                      company: { type: Type.STRING },
                      period: { type: Type.STRING },
                      bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['role', 'company', 'period', 'bullets'],
                  },
                },
                projects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      stack: { type: Type.STRING },
                      impact: { type: Type.STRING },
                    },
                    required: ['name', 'stack', 'impact'],
                  },
                },
                education: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      degree: { type: Type.STRING },
                      institution: { type: Type.STRING },
                      period: { type: Type.STRING },
                    },
                    required: ['degree', 'institution', 'period'],
                  },
                },
                certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'fullName',
                'headline',
                'email',
                'phone',
                'location',
                'linkedin',
                'portfolio',
                'summary',
                'skillGroups',
                'experience',
                'projects',
                'education',
                'certifications',
              ],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'tailored resume');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to generate tailored resume.');
    }
  });

  /* ---------------- CAREER EXPLORER & MARKET INTELLIGENCE ---------------- */
  router.post('/career/analyze', async (req: Request, res: Response) => {
    try {
      const { targetRole, currentRole, skills, experienceYears } = req.body as {
        targetRole?: string;
        currentRole?: string;
        skills?: string;
        experienceYears?: string;
      };

      if (!targetRole || !targetRole.trim()) {
        res.status(400).json({ error: 'Please specify a target role.' });
        return;
      }

      const prompt = `Provide realistic, current career intelligence and transition planning for a candidate targeting "${targetRole.trim()}".
Candidate current role: ${currentRole || 'Software Developer'}
Candidate experience: ${experienceYears || '1-3 years'}
Candidate skills: ${skills || 'Python, SQL, REST APIs'}

Requirements:
- matchPct (0-100): honest overlap between candidate's skills and target role.
- ladder: 4 progressive career stages from Entry/Transition to Staff/Principal.
- salaryRange: realistic global/USD or dual-market compensation band with units and context (e.g. "$115k – $165k USD / ₹18 – 32 LPA").
- marketDemand: concise trend summary (e.g. "High demand (+22% YoY)").
- openPositionsEstimate: realistic market footprint description.
- topCertifications: 3–4 recognized industry certifications.
- recommendedPivots: 3 adjacent high-fit roles with concise tags and rationale.
- highDemandSkills: 6 concrete skills needed for ${targetRole.trim()} with importance ('Critical' | 'High' | 'Supporting') and a practical 2-sentence learningGuide.`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "targetRole": string,
  "matchPct": number (0-100 integer),
  "summary": string,
  "ladder": [{ "stage": string, "title": string, "yearsRange": string, "focus": string }],
  "salaryRange": string,
  "marketDemand": string,
  "openPositionsEstimate": string,
  "topCertifications": string[],
  "recommendedPivots": [{ "title": string, "tags": string, "matchPct": number, "reason": string }],
  "highDemandSkills": [{ "name": string, "category": string, "importance": "Critical" | "High" | "Supporting", "learningGuide": string }]
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'career intelligence');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                targetRole: { type: Type.STRING },
                matchPct: { type: Type.INTEGER },
                summary: { type: Type.STRING },
                ladder: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stage: { type: Type.STRING },
                      title: { type: Type.STRING },
                      yearsRange: { type: Type.STRING },
                      focus: { type: Type.STRING },
                    },
                    required: ['stage', 'title', 'yearsRange', 'focus'],
                  },
                },
                salaryRange: { type: Type.STRING },
                marketDemand: { type: Type.STRING },
                openPositionsEstimate: { type: Type.STRING },
                topCertifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedPivots: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      tags: { type: Type.STRING },
                      matchPct: { type: Type.INTEGER },
                      reason: { type: Type.STRING },
                    },
                    required: ['title', 'tags', 'matchPct', 'reason'],
                  },
                },
                highDemandSkills: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      category: { type: Type.STRING },
                      importance: { type: Type.STRING },
                      learningGuide: { type: Type.STRING },
                    },
                    required: ['name', 'category', 'importance', 'learningGuide'],
                  },
                },
              },
              required: [
                'targetRole',
                'matchPct',
                'summary',
                'ladder',
                'salaryRange',
                'marketDemand',
                'openPositionsEstimate',
                'topCertifications',
                'recommendedPivots',
                'highDemandSkills',
              ],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'career intelligence');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to analyze target career.');
    }
  });

  /* ---------------- DYNAMIC ROADMAP GENERATOR ---------------- */
  router.post('/roadmap/generate', async (req: Request, res: Response) => {
    try {
      const { targetRole, timeframeMonths = 4, currentSkills = '' } = req.body as {
        targetRole?: string;
        timeframeMonths?: number;
        currentSkills?: string;
      };

      if (!targetRole || !targetRole.trim()) {
        res.status(400).json({ error: 'Please specify a target role for the roadmap.' });
        return;
      }

      const months = Math.min(Math.max(Number(timeframeMonths) || 4, 2), 6);
      const prompt = `Create a structured ${months}-month career roadmap to transition into "${targetRole.trim()}".
Candidate's current skills: ${currentSkills || 'General software fundamentals'}.

Generate exactly ${months} sequential phases (one per month). Each phase must include:
- phaseNumber (1 to ${months})
- title (concise milestone title)
- durationLabel (e.g. "Month 1")
- focus (1–2 sentence objective)
- deliverables (4 concrete, checkable weekly deliverables)
- resources (2–3 specific official docs, courses, or books)
- capstoneProject (1 practical hands-on portfolio project)`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "roleTitle": string,
  "timeframeMonths": number (integer),
  "overview": string,
  "phases": [{
    "phaseNumber": number (integer),
    "title": string,
    "durationLabel": string,
    "focus": string,
    "deliverables": string[],
    "resources": string[],
    "capstoneProject": string
  }]
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'career roadmap');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                roleTitle: { type: Type.STRING },
                timeframeMonths: { type: Type.INTEGER },
                overview: { type: Type.STRING },
                phases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phaseNumber: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      durationLabel: { type: Type.STRING },
                      focus: { type: Type.STRING },
                      deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                      resources: { type: Type.ARRAY, items: { type: Type.STRING } },
                      capstoneProject: { type: Type.STRING },
                    },
                    required: [
                      'phaseNumber',
                      'title',
                      'durationLabel',
                      'focus',
                      'deliverables',
                      'resources',
                      'capstoneProject',
                    ],
                  },
                },
              },
              required: ['roleTitle', 'timeframeMonths', 'overview', 'phases'],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'career roadmap');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to generate career roadmap.');
    }
  });

  /* ---------------- MOCK INTERVIEW GENERATOR & EVALUATOR ---------------- */
  router.post('/interview/generate', async (req: Request, res: Response) => {
    try {
      const {
        role,
        difficulty = 'Medium',
        focusType = 'Mixed',
        count = 5,
      } = req.body as {
        role?: string;
        difficulty?: string;
        focusType?: string;
        count?: number;
      };

      if (!role || !role.trim()) {
        res.status(400).json({ error: 'Please specify a target role.' });
        return;
      }

      const qCount = Math.min(Math.max(Number(count) || 5, 3), 10);
      const prompt = `Generate exactly ${qCount} realistic ${difficulty}-level interview questions for a "${role.trim()}" candidate.
Interview focus: ${focusType}.
Each question should test practical depth, architectural reasoning, or behavioral problem-solving.
Provide a concise category label and a 1-sentence interview hint for each question.`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "questions": [{ "id": string, "question": string, "category": string, "hint": string }]
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'interview questions');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      category: { type: Type.STRING },
                      hint: { type: Type.STRING },
                    },
                    required: ['id', 'question', 'category', 'hint'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'interview questions');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to generate interview questions.');
    }
  });

  router.post('/interview/evaluate', async (req: Request, res: Response) => {
    try {
      const { role, difficulty, question, answer } = req.body as {
        role?: string;
        difficulty?: string;
        question?: string;
        answer?: string;
      };

      if (!question || !answer || !answer.trim()) {
        res.status(400).json({ error: 'Please provide an answer to evaluate.' });
        return;
      }

      const prompt = `You are a calibrated, fair senior interviewer evaluating a candidate for "${role || 'Software Engineer'}" (${difficulty || 'Medium'} difficulty).

Question:
${question}

Candidate Answer:
${answer.trim()}

Evaluate strictly on technical accuracy, clarity, trade-off awareness, and concrete examples.
- score: integer 0 to 10.
- verdict: short label such as "Strong Hire Signal", "Solid Answer", "Needs Depth", or "Incomplete".
- strengths: 1–3 specific strengths in the candidate's response.
- improvements: 1–3 specific gaps or missing concepts.
- feedback: 2–3 sentences of direct coaching.
- idealAnswer: a concise, high-bar model answer (3–5 sentences).`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "score": number (0-10 integer),
  "verdict": string,
  "strengths": string[],
  "improvements": string[],
  "feedback": string,
  "idealAnswer": string
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'interview evaluation');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                verdict: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
                feedback: { type: Type.STRING },
                idealAnswer: { type: Type.STRING },
              },
              required: ['score', 'verdict', 'strengths', 'improvements', 'feedback', 'idealAnswer'],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'interview evaluation');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to evaluate interview answer.');
    }
  });

  /* ---------------- SKILL GAP ANALYTICS INSIGHTS ---------------- */
  router.post('/analytics/insights', async (req: Request, res: Response) => {
    try {
      const { targetRole, skills } = req.body as {
        targetRole?: string;
        skills?: { name: string; score: number; benchmark: number }[];
      };

      if (!skills || !skills.length) {
        res.status(400).json({ error: 'No skills provided for analysis.' });
        return;
      }

      const prompt = `Analyze this candidate's self-assessed skills versus target role benchmarks for "${targetRole || 'Cloud Engineer'}":
${JSON.stringify(skills, null, 2)}

Compute overallReadinessPct (0-100), write a crisp executiveSummary (2-3 sentences), identify the top priorityGaps (skills where score < benchmark, or areas needing polish) with concrete actionPlan and realistic estimatedWeeks, and provide 3 quickWins for this week.`;

      if (hasNvidiaProvider()) {
        const nvidiaPrompt = `${prompt}

Return ONLY a valid JSON object with these exact fields:
{
  "overallReadinessPct": number (0-100 integer),
  "executiveSummary": string,
  "priorityGaps": [{ "skill": string, "gap": number, "actionPlan": string, "estimatedWeeks": number }],
  "quickWins": string[]
}`;
        const parsed = await generateNvidiaJson(nvidiaPrompt, 'skill gap insights');
        res.json(parsed);
        return;
      }

      const ai = getAiClient();
      const response = await withModelFallback((model, signal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallReadinessPct: { type: Type.INTEGER },
                executiveSummary: { type: Type.STRING },
                priorityGaps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skill: { type: Type.STRING },
                      gap: { type: Type.INTEGER },
                      actionPlan: { type: Type.STRING },
                      estimatedWeeks: { type: Type.INTEGER },
                    },
                    required: ['skill', 'gap', 'actionPlan', 'estimatedWeeks'],
                  },
                },
                quickWins: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['overallReadinessPct', 'executiveSummary', 'priorityGaps', 'quickWins'],
            },
          },
        })
      );

      const parsed = safeParseJson(response.text, 'skill gap insights');
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Failed to generate skill gap insights.');
    }
  });

  app.use(['/api', '/.netlify/functions/api'], router);

  return app;
}
