import React, { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { AlertCircle, ArrowUp, Brain, ChevronDown, Loader2, MessageSquare, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { streamCareerChat } from '../lib/api';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

export function CareerCoachPage() {
  const { profile, resumeAnalysis, chatMessages, setChatMessages } = useWorkspace();
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [chatMessages, streaming]);

  const suggestedPrompts = [
    `Build a 90-day transition plan for ${profile.targetRole}`,
    `Review what skills I should highlight for ${profile.targetRole}`,
    `Give me 3 high-impact resume bullet templates for my background`,
    `What system design topics matter most for ${profile.targetRole} interviews?`,
  ];

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || streaming) return;

    setError(null);
    if (!textOverride) setInput('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user' as const,
      content,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantPlaceholder = {
      id: assistantId,
      role: 'assistant' as const,
      content: '',
      createdAt: new Date().toISOString(),
    };

    const historyPayload = chatMessages
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setChatMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setStreaming(true);

    try {
      await streamCareerChat({
        message: content,
        history: historyPayload,
        context: {
          name: profile.name,
          currentRole: profile.currentRole,
          targetRole: profile.targetRole,
          skills: profile.skills,
          atsScore: resumeAnalysis?.atsScore ?? null,
        },
        onThinking: (thinkingText) => {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, thinking: (m.thinking || '') + thinkingText }
                : m
            )
          );
        },
        onChunk: (chunkText) => {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + chunkText } : m
            )
          );
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to receive coach response.';
      setError(msg);
      setChatMessages((prev) =>
        prev.filter(
          (m) => m.id !== assistantId || m.content.length > 0 || (m.thinking?.length ?? 0) > 0
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const resetChat = () => {
    setChatMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: `Session cleared. Let's focus on your **${profile.targetRole}** goals — what would you like to work on next?`,
        createdAt: new Date().toISOString(),
      },
    ]);
    setError(null);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[520px] bg-white/95 dark:bg-slate-900/95 border border-teal-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-teal-100/90 dark:border-slate-800 bg-gradient-to-r from-teal-50/85 via-sky-50/60 to-transparent dark:from-teal-950/40 dark:via-sky-950/30 dark:to-transparent flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <FeatureVisual
            src={FEATURE_IMAGES.coach}
            alt="AI Career Coach"
            fallbackGradient="bg-gradient-to-br from-teal-600 to-sky-600"
            fallbackIcon={MessageSquare}
            className="hidden sm:block w-14 aspect-[4/3] rounded-lg border border-teal-200/70 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
              AI Career Coach
            </h2>
            <p className="text-xs text-teal-700 dark:text-teal-300 truncate">
              Grounded in {profile.currentRole} → {profile.targetRole}
              {resumeAnalysis ? ` · ATS ${resumeAnalysis.atsScore}/100` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetChat}
          disabled={streaming}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Thread</span>
        </button>
      </div>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-5">
        {chatMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-sm shadow-teal-500/20'
                  : 'bg-slate-50/90 dark:bg-slate-950/90 border border-teal-100/80 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {msg.role === 'user' ? (
                <p className="whitespace-pre-wrap">{msg.content}</p>
              ) : (
                <div className="space-y-2.5">
                  {msg.thinking && (
                    <details className="group rounded-xl border border-teal-200/70 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                      <summary className="cursor-pointer list-none flex items-center justify-between gap-2 font-medium text-teal-700 dark:text-teal-300 select-none">
                        <span className="inline-flex items-center gap-1.5">
                          <Brain className="w-3.5 h-3.5" />
                          <span>Reasoning</span>
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="mt-2 pt-2 border-t border-teal-100 dark:border-slate-800 whitespace-pre-wrap leading-relaxed text-[11px] text-slate-500 dark:text-slate-400">
                        {msg.thinking}
                      </p>
                    </details>
                  )}

                  {msg.content ? (
                    <div className="space-y-2 [&>h1]:font-display [&>h1]:text-base [&>h1]:font-bold [&>h2]:font-display [&>h2]:text-sm [&>h2]:font-bold [&>h3]:font-semibold [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&>p]:leading-relaxed [&_strong]:font-semibold [&_code]:font-mono [&_code]:text-xs [&_code]:bg-slate-200/70 dark:[&_code]:bg-slate-800 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{msg.thinking ? 'Drafting response...' : 'Thinking...'}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Quick Prompts & Input */}
      <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {suggestedPrompts.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={streaming}
              onClick={() => sendMessage(prompt)}
              className="px-3 py-1.5 rounded-lg border border-teal-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 hover:border-teal-500 hover:bg-teal-50/60 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about resume improvements, role transitions, interview answers, or salary framing..."
            disabled={streaming}
            className="flex-1 rounded-xl border border-teal-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            aria-label="Send message"
            className="w-10 h-10 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-all shadow-sm shadow-teal-500/20"
          >
            {streaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowUp className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
