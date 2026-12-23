import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Globe, Lock, Send, Save } from 'lucide-react';
import { t } from '../i18n/translations';
import { VoicePlayer } from './VoicePlayer';
import type { ChatMessage, PlanTier } from '../types';

interface AiWorkspaceViewProps {
  mode: 'tutor' | 'mentor';
  plan: PlanTier;
  language: string;
  prefillPrompt?: string;
  prefillSubject?: string;
  onConsumePrefill?: () => void;
  onSaveNote: (note: { title: string; content: string; category: 'note' | 'problem'; subject: string; explanation?: string }) => void;
  onOpenUpgrade: () => void;
}

export function AiWorkspaceView({
  mode,
  plan,
  language,
  prefillPrompt,
  prefillSubject,
  onConsumePrefill,
  onSaveNote,
  onOpenUpgrade,
}: AiWorkspaceViewProps) {
  const locked = mode === 'tutor' ? plan === 'regular' : plan !== 'ultra';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        mode === 'mentor'
          ? 'Welcome to your Ultra Personal Mentor workspace. Share any concept, essay draft, or exam problem — we will break down intuition, walk through steps calmly, and verify your mastery with one quick check.'
          : 'Welcome to ORBit AI Tutor powered by Gemini. Ask about any math equation, physics law, grammar rule, or past exam question you want explained clearly.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [subject, setSubject] = useState(prefillSubject || 'Mathematics');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [newsQuery, setNewsQuery] = useState('');
  const [newsResult, setNewsResult] = useState<{ text: string; sources: Array<{ url: string; title?: string }> } | null>(null);
  const [newsBusy, setNewsBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      if (prefillSubject) setSubject(prefillSubject);
      onConsumePrefill?.();
    }
  }, [prefillPrompt, prefillSubject, onConsumePrefill]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  if (locked) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-black/10 bg-white p-10 text-center dark:border-white/10 dark:bg-[#1F2228]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16181C] text-[#B9FF54]">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-5 text-2xl font-bold">
          {mode === 'mentor' ? t(language, 'mentorLockedTitle') : t(language, 'aiLockedTitle')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#16181C]/65 dark:text-[#F2F3F5]/65">
          {mode === 'mentor' ? t(language, 'mentorLockedDesc') : t(language, 'aiLockedDesc')}
        </p>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="mt-6 rounded-xl bg-[#B9FF54] px-6 py-3 text-sm font-bold text-[#16181C] transition-transform hover:brightness-95"
        >
          {t(language, 'upgrade')} → {mode === 'mentor' ? 'Ultra' : 'Pro / Ultra'}
        </button>
      </div>
    );
  }

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    const text = input.trim();
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError('');
    setBusy(true);

    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          plan,
          mode,
          language,
          subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reach AI assistant.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.text, timestamp: new Date().toISOString() },
      ]);
    } catch {
      setError('Network error reaching AI assistant.');
    } finally {
      setBusy(false);
    }
  };

  const searchLiveNews = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsQuery.trim() || newsBusy) return;
    setNewsBusy(true);
    setError('');
    try {
      const res = await fetch('/api/ai/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: newsQuery, language, plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Live search failed.');
        return;
      }
      setNewsResult({ text: data.text, sources: data.sources || [] });
    } catch {
      setError('Network error searching live news.');
    } finally {
      setNewsBusy(false);
    }
  };

  return (
    <div className={`grid gap-6 ${mode === 'mentor' ? 'lg:grid-cols-12' : 'lg:grid-cols-12'}`}>
      {/* Calm Claude-inspired Chat Workspace */}
      <section className="lg:col-span-8 flex h-[640px] flex-col rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-[#1F2228]">
        <div className="flex items-center justify-between border-b border-black/8 px-6 py-4 dark:border-white/10">
          <div>
            <h1 className="text-lg font-bold">
              {mode === 'mentor' ? 'Personal Mentor (Ultra)' : 'ORBit AI Tutor (Pro)'}
            </h1>
            <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
              {mode === 'mentor' ? 'Deep structured Socratic guidance · Voice enabled' : 'Gemini-powered exam explanations'}
            </p>
          </div>
          <select
            aria-label="Subject context"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl border border-black/10 bg-[#F2F3F5] px-3 py-1.5 text-xs font-semibold outline-none dark:border-white/10 dark:bg-[#16181C]"
          >
            {['Mathematics', 'Physics', 'English', 'History', 'Biology', 'Literature'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#16181C] text-[#F2F3F5] dark:bg-[#B9FF54] dark:text-[#16181C]'
                    : 'bg-[#F2F3F5] text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]'
                }`}
              >
                {m.text}
              </div>
              {m.role === 'assistant' && m.id !== 'welcome' && (
                <div className="mt-2 flex items-center gap-2">
                  <VoicePlayer title={t(language, 'listen')} text={m.text} lang={language} compact />
                  <button
                    type="button"
                    onClick={() =>
                      onSaveNote({
                        title: `AI Note · ${subject}`,
                        content: m.text.slice(0, 140),
                        category: 'note',
                        subject,
                        explanation: m.text,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{t(language, 'saveNote')}</span>
                  </button>
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="text-xs font-medium text-[#16181C]/55 dark:text-[#F2F3F5]/55">
              Thinking through the explanation...
            </div>
          )}
        </div>

        {error && (
          <p className="mx-6 mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={sendMessage} className="flex gap-2 border-t border-black/8 p-4 dark:border-white/10">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(language, 'askPlaceholder')}
            className="flex-1 rounded-xl border border-black/10 bg-[#F2F3F5] px-4 py-3 text-sm outline-none focus:border-[#16181C] dark:border-white/10 dark:bg-[#16181C]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t(language, 'submit')}
            className="inline-flex items-center justify-center rounded-xl bg-[#B9FF54] px-5 py-3 text-[#16181C] transition-transform hover:brightness-95 active:scale-95 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>

      {/* Google Search Live Admissions Grounding Panel */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            <h2 className="text-sm font-bold">{t(language, 'liveNewsTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-[#16181C]/60 dark:text-[#F2F3F5]/60">
            Powered by live Google Search citations for current exam dates, scholarships, and policy updates.
          </p>

          <form onSubmit={searchLiveNews} className="mt-4 space-y-2.5">
            <input
              type="text"
              value={newsQuery}
              onChange={(e) => setNewsQuery(e.target.value)}
              placeholder={t(language, 'liveNewsPlaceholder')}
              className="w-full rounded-xl border border-black/10 bg-[#F2F3F5] px-3.5 py-2.5 text-xs outline-none dark:border-white/10 dark:bg-[#16181C]"
            />
            <button
              type="submit"
              disabled={newsBusy}
              className="w-full rounded-xl bg-[#16181C] px-4 py-2.5 text-xs font-bold text-[#F2F3F5] disabled:opacity-50 dark:bg-[#F2F3F5] dark:text-[#16181C]"
            >
              {newsBusy ? 'Searching...' : t(language, 'searchNews')}
            </button>
          </form>

          {newsResult && (
            <div className="mt-4 space-y-3 border-t border-black/8 pt-4 dark:border-white/10">
              <p className="text-xs leading-relaxed text-[#16181C]/85 dark:text-[#F2F3F5]/85 whitespace-pre-wrap">
                {newsResult.text}
              </p>
              {newsResult.sources.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold opacity-60">{t(language, 'sources')}</p>
                  {newsResult.sources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 truncate text-xs underline hover:text-[#16181C] dark:text-[#B9FF54]"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{s.title || s.url}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
          <p className="text-xs font-bold">Quick prompts</p>
          <div className="mt-3 space-y-2">
            {[
              'Explain Vieta’s formulas with 2 quick examples',
              'Difference between Second and Third Conditionals',
              'Why does kinetic energy quadruple when speed doubles?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setInput(q)}
                className="w-full rounded-xl bg-[#F2F3F5] px-3 py-2 text-left text-xs font-medium hover:bg-[#B9FF54] hover:text-[#16181C] dark:bg-[#16181C] transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
