import { useEffect, useState } from 'react';
import { Clock, RotateCcw, Sparkles, CheckCircle2, XCircle } from 'lucide-react';
import { t } from '../i18n/translations';
import { SUBJECTS } from '../data/questions';
import { computeWeakTopics } from '../utils/logic';
import type { MistakeRecord, PlanTier, QuestionItem, SubjectKey } from '../types';

interface MockExamViewProps {
  language: string;
  plan: PlanTier;
  questions: QuestionItem[];
  mistakes: MistakeRecord[];
  onCompleteExam: (params: { subject: string; score: number; total: number; durationSec: number; wrong: MistakeRecord[] }) => void;
  onClearMistake: (questionId: string) => void;
  onAskAi: (prompt: string, subject: string) => void;
  onOpenUpgrade: () => void;
  initialMode?: 'exam' | 'mistakes';
}

export function MockExamView({
  language,
  plan,
  questions,
  mistakes,
  onCompleteExam,
  onClearMistake,
  onAskAi,
  onOpenUpgrade,
  initialMode = 'exam',
}: MockExamViewProps) {
  const [mode, setMode] = useState<'exam' | 'mistakes'>(initialMode);
  const [subject, setSubject] = useState<SubjectKey | 'All'>('All');
  const [examSize, setExamSize] = useState(10);
  const [examItems, setExamItems] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [startTime, setStartTime] = useState(0);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const startExam = () => {
    const pool = subject === 'All' ? questions : questions.filter((q) => q.subject === subject);
    const chosen = [...pool].slice(0, Math.min(examSize, pool.length));
    setExamItems(chosen);
    setAnswers({});
    setSecondsLeft(chosen.length * 60);
    setStartTime(Date.now());
    setStatus('running');
  };

  const finishExam = () => {
    if (status === 'finished') return;
    setStatus('finished');
    let score = 0;
    const wrong: MistakeRecord[] = [];
    for (const q of examItems) {
      const sel = answers[q.id];
      if (sel === q.correctIndex) {
        score += 1;
      } else {
        wrong.push({
          questionId: q.id,
          subject: q.subject,
          topic: q.topic,
          prompt: q.prompt,
          selectedOption: sel !== undefined ? q.options[sel] : 'Skipped',
          correctOption: q.options[q.correctIndex],
          explanation: q.explanation,
          timestamp: new Date().toISOString(),
        });
      }
    }
    const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    onCompleteExam({ subject, score, total: examItems.length, durationSec, wrong });
  };

  const weakTopics = computeWeakTopics(mistakes);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const scoreCount = examItems.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {mode === 'exam' ? t(language, 'mockExamTitle') : t(language, 'reviewMistakes')}
          </h1>
          <p className="mt-1 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
            {t(language, 'mockExamDesc')}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-black/5 p-1 dark:bg-white/5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'exam'}
            onClick={() => setMode('exam')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              mode === 'exam' ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]' : 'text-[#16181C]/65 dark:text-[#F2F3F5]/65'
            }`}
          >
            {t(language, 'navMockExam')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'mistakes'}
            onClick={() => setMode('mistakes')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              mode === 'mistakes' ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]' : 'text-[#16181C]/65 dark:text-[#F2F3F5]/65'
            }`}
          >
            {t(language, 'navMistakes')} ({mistakes.length})
          </button>
        </div>
      </div>

      {mode === 'exam' && status === 'idle' && (
        <div className="rounded-2xl border border-black/8 bg-white p-8 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold" htmlFor="mock-subject">Subject</label>
              <select
                id="mock-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectKey | 'All')}
                className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-4 py-3 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
              >
                <option value="All">{t(language, 'allSubjects')} (Mixed)</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold" htmlFor="mock-size">Question count</label>
              <select
                id="mock-size"
                value={examSize}
                onChange={(e) => setExamSize(Number(e.target.value))}
                className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-4 py-3 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
              >
                <option value={5}>5 questions · 5 min sprint</option>
                <option value={10}>10 questions · 10 min standard</option>
                <option value={20}>20 questions · 20 min extended</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={startExam}
            className="mt-6 rounded-xl bg-[#B9FF54] px-6 py-3 text-sm font-bold text-[#16181C] transition-transform hover:brightness-95 active:scale-[0.99]"
          >
            {t(language, 'startExam')}
          </button>
        </div>
      )}

      {mode === 'exam' && status === 'running' && (
        <div className="space-y-5">
          <div className="sticky top-20 z-20 flex items-center justify-between rounded-2xl border border-black/10 bg-[#16181C] px-5 py-3 text-[#F2F3F5]">
            <div className="flex items-center gap-2 font-mono text-sm font-semibold tabular-nums">
              <Clock className="h-4 w-4 text-[#B9FF54]" />
              <span>{t(language, 'timeLeft')}: {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs tabular-nums text-[#F2F3F5]/70">
                {Object.keys(answers).length}/{examItems.length} answered
              </span>
              <button
                type="button"
                onClick={finishExam}
                className="rounded-xl bg-[#B9FF54] px-4 py-2 text-xs font-bold text-[#16181C]"
              >
                {t(language, 'finish')}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {examItems.map((q, idx) => (
              <div key={q.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
                <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  {idx + 1} · {q.subject} · {q.topic}
                </p>
                <p className="mt-1.5 text-base font-semibold">{q.prompt}</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[q.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${
                          selected
                            ? 'border-[#16181C] bg-[#16181C] text-[#F2F3F5] dark:border-[#B9FF54] dark:bg-[#B9FF54] dark:text-[#16181C]'
                            : 'border-black/10 bg-[#F2F3F5] hover:border-black/30 dark:border-white/10 dark:bg-[#16181C]'
                        }`}
                      >
                        <span className="mr-2 font-mono text-xs opacity-65">{String.fromCharCode(65 + optIdx)}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'exam' && status === 'finished' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-black/8 bg-[#16181C] p-8 text-[#F2F3F5]">
            <p className="text-xs text-[#B9FF54]">{t(language, 'examResults')}</p>
            <p className="mt-2 font-mono text-5xl font-bold tabular-nums">
              {scoreCount} / {examItems.length}
            </p>
            <p className="mt-2 text-sm text-[#F2F3F5]/75">
              Accuracy: {Math.round((scoreCount / Math.max(1, examItems.length)) * 100)}% · Wrong answers added to Mistake Review automatically.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B9FF54] px-5 py-2.5 text-xs font-bold text-[#16181C]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t(language, 'retry')}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('mistakes')}
                className="rounded-xl border border-white/20 px-5 py-2.5 text-xs font-semibold hover:bg-white/10"
              >
                {t(language, 'reviewMistakes')}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {examItems.map((q, idx) => {
              const ok = answers[q.id] === q.correctIndex;
              return (
                <div key={q.id} className="rounded-xl border border-black/8 bg-white p-4 dark:border-white/10 dark:bg-[#1F2228]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{idx + 1} · {q.subject} · {q.topic}</p>
                      <p className="mt-0.5 text-sm font-semibold">{q.prompt}</p>
                      <p className="mt-1 text-xs text-[#16181C]/70 dark:text-[#F2F3F5]/70">{q.explanation}</p>
                    </div>
                    {ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-[#B9FF54]" /> : <XCircle className="h-5 w-5 shrink-0 text-red-500" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'mistakes' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
            <h2 className="text-base font-bold">{t(language, 'weakTopics')}</h2>
            {weakTopics.length === 0 ? (
              <p className="mt-3 text-sm text-[#16181C]/60 dark:text-[#F2F3F5]/60">No weak topics detected yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-black/8 dark:divide-white/10">
                {weakTopics.map((wt) => (
                  <li key={`${wt.subject}-${wt.topic}`} className="flex items-center justify-between py-2.5 text-sm">
                    <span>{wt.topic} · <span className="text-xs opacity-60">{wt.subject}</span></span>
                    <span className="font-mono text-xs font-bold tabular-nums">{wt.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-8 space-y-3">
            {mistakes.length === 0 ? (
              <div className="rounded-2xl border border-black/8 bg-white p-8 text-center text-sm text-[#16181C]/60 dark:border-white/10 dark:bg-[#1F2228] dark:text-[#F2F3F5]/60">
                {t(language, 'noMistakes')}
              </div>
            ) : (
              mistakes.map((m) => (
                <div key={m.questionId} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
                  <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{m.subject} · {m.topic}</p>
                  <p className="mt-1 text-sm font-semibold">{m.prompt}</p>
                  <p className="mt-2 text-xs text-red-600 dark:text-red-400">Your answer: {m.selectedOption}</p>
                  <p className="mt-0.5 text-xs text-emerald-700 dark:text-[#B9FF54]">Correct: {m.correctOption}</p>
                  <p className="mt-2 text-xs text-[#16181C]/75 dark:text-[#F2F3F5]/75">{m.explanation}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (plan === 'regular') onOpenUpgrade();
                        else onAskAi(`I got this wrong: "${m.prompt}". I answered "${m.selectedOption}", correct is "${m.correctOption}". Help me understand why.`, m.subject);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t(language, 'explainWithAI')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearMistake(m.questionId)}
                      className="rounded-lg bg-[#B9FF54] px-3 py-1.5 text-xs font-bold text-[#16181C]"
                    >
                      Mark mastered
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
