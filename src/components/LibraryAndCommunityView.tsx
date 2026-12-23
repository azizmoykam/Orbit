import { useState, type FormEvent } from 'react';
import { Copy, RotateCw, Search, Trophy } from 'lucide-react';
import { t } from '../i18n/translations';
import {
  AUDIO_LESSONS,
  BLOG_POSTS,
  FLASHCARDS,
  FORMULAS,
  LEADERBOARD_SEED,
  LITERARY_TERMS,
  REVIEWS,
  TEACHERS,
} from '../data/content';
import { VoicePlayer } from './VoicePlayer';
import type { AssignmentSubmission, SubjectKey } from '../types';

interface LibraryViewProps {
  language: string;
  onSaveNote: (note: { title: string; content: string; category: 'formula' | 'word'; subject: string }) => void;
}

export function LibraryView({ language, onSaveNote }: LibraryViewProps) {
  const [tab, setTab] = useState<'formulas' | 'glossary' | 'flashcards' | 'audio'>('formulas');
  const [query, setQuery] = useState('');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(''), 1500);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t(language, 'navLibrary')}</h1>
          <p className="mt-1 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
            Formulas, literary terms, active recall flashcards, and English audio lessons.
          </p>
        </div>
        <div className="inline-flex flex-wrap rounded-xl bg-black/5 p-1 dark:bg-white/5" role="tablist">
          {[
            { id: 'formulas', label: t(language, 'formulasTitle') },
            { id: 'glossary', label: t(language, 'glossaryTitle') },
            { id: 'flashcards', label: t(language, 'flashcardsTitle') },
            { id: 'audio', label: t(language, 'audioTitle') },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                tab === item.id ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]' : 'text-[#16181C]/65 dark:text-[#F2F3F5]/65'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {(tab === 'formulas' || tab === 'glossary') && (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 opacity-45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${t(language, 'search')}...`}
            className="w-full rounded-xl border border-black/10 bg-white py-2 pl-9 pr-3 text-xs outline-none dark:border-white/10 dark:bg-[#1F2228]"
          />
        </div>
      )}

      {tab === 'formulas' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FORMULAS.filter((f) => !query || f.title.toLowerCase().includes(query.toLowerCase()) || f.subject.toLowerCase().includes(query.toLowerCase())).map((f) => (
            <div key={f.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
              <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{f.subject}</p>
              <h3 className="mt-1 text-base font-bold">{f.title}</h3>
              <p className="mt-3 rounded-xl bg-[#F2F3F5] p-3 font-mono text-sm dark:bg-[#16181C] dark:text-[#B9FF54]">{f.expr}</p>
              <p className="mt-2.5 text-xs text-[#16181C]/65 dark:text-[#F2F3F5]/65">{f.note}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(f.id, f.expr)}
                  className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copiedId === f.id ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSaveNote({ title: f.title, content: f.expr, category: 'formula', subject: f.subject })}
                  className="rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15"
                >
                  {t(language, 'saveNote')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'glossary' && (
        <div className="divide-y divide-black/8 rounded-2xl border border-black/8 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#1F2228]">
          {LITERARY_TERMS.filter((lt) => !query || lt.term.toLowerCase().includes(query.toLowerCase())).map((lt) => (
            <div key={lt.id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-base font-bold">{lt.term}</h3>
                <p className="mt-1 text-sm text-[#16181C]/80 dark:text-[#F2F3F5]/80">{lt.definition}</p>
                <p className="mt-1 text-xs italic text-[#16181C]/55 dark:text-[#F2F3F5]/55">“{lt.example}”</p>
              </div>
              <button
                type="button"
                onClick={() => onSaveNote({ title: lt.term, content: lt.definition, category: 'word', subject: 'Literature' })}
                className="shrink-0 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-[#B9FF54] hover:text-[#16181C] dark:border-white/15"
              >
                {t(language, 'saveNote')}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'flashcards' && (
        <div className="mx-auto max-w-lg space-y-4">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[240px] w-full flex-col items-center justify-center rounded-2xl border border-black/10 bg-[#16181C] p-8 text-center text-[#F2F3F5] transition-transform active:scale-[0.99]"
          >
            <p className="text-xs text-[#B9FF54]">
              {FLASHCARDS[cardIdx].subject} · {flipped ? 'Definition' : 'Tap to flip'}
            </p>
            <p className="mt-4 text-2xl font-bold leading-snug">
              {flipped ? FLASHCARDS[cardIdx].back : FLASHCARDS[cardIdx].front}
            </p>
          </button>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i - 1 + FLASHCARDS.length) % FLASHCARDS.length);
              }}
              className="rounded-xl border border-black/15 px-4 py-2 text-xs font-semibold dark:border-white/15"
            >
              {t(language, 'previous')}
            </button>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums opacity-65">
              <RotateCw className="h-3.5 w-3.5" />
              {cardIdx + 1} / {FLASHCARDS.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i + 1) % FLASHCARDS.length);
              }}
              className="rounded-xl bg-[#B9FF54] px-4 py-2 text-xs font-bold text-[#16181C]"
            >
              {t(language, 'next')}
            </button>
          </div>
        </div>
      )}

      {tab === 'audio' && (
        <div className="space-y-4">
          {AUDIO_LESSONS.map((aud) => (
            <div key={aud.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{aud.level} · {aud.duration}</p>
                  <h3 className="text-base font-bold">{aud.title}</h3>
                </div>
              </div>
              <VoicePlayer title={aud.title} text={aud.transcript} lang="en" />
              <p className="text-sm leading-relaxed text-[#16181C]/75 dark:text-[#F2F3F5]/75">{aud.transcript}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface CommunityViewProps {
  language: string;
  userXp: number;
  userStreak: number;
  userName: string;
  assignments: AssignmentSubmission[];
  onSubmitAssignment: (data: { subject: SubjectKey; promptTitle: string; answerText: string }) => void;
}

export function CommunityView({ language, userXp, userStreak, userName, assignments, onSubmitAssignment }: CommunityViewProps) {
  const [hwSubject, setHwSubject] = useState<SubjectKey>('English');
  const [hwTitle, setHwTitle] = useState('');
  const [hwText, setHwText] = useState('');
  const [openBlogId, setOpenBlogId] = useState<string | null>(null);

  const board = [...LEADERBOARD_SEED, { name: userName || 'You', city: 'Your profile', xp: userXp, streak: userStreak }].sort(
    (a, b) => b.xp - a.xp
  );

  const handleHomework = (e: FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim() || !hwText.trim()) return;
    onSubmitAssignment({ subject: hwSubject, promptTitle: hwTitle.trim(), answerText: hwText.trim() });
    setHwTitle('');
    setHwText('');
  };

  return (
    <div className="space-y-12">
      {/* Teachers */}
      <section>
        <h1 className="text-3xl font-bold tracking-tight">{t(language, 'teachersTitle')}</h1>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {TEACHERS.map((teacher) => (
            <article key={teacher.id} className="overflow-hidden rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-[#1F2228]">
              <div className="aspect-square w-full overflow-hidden bg-black/5">
                <img
                  src={teacher.avatar}
                  alt={teacher.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  {teacher.subject} · Rating {teacher.rating}/5
                </p>
                <h3 className="mt-1 text-lg font-bold">{teacher.name}</h3>
                <p className="mt-1 text-xs font-medium text-[#16181C]/65 dark:text-[#F2F3F5]/65">{teacher.experience}</p>
                <p className="mt-2.5 text-sm text-[#16181C]/75 dark:text-[#F2F3F5]/75">{teacher.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Reviews + Leaderboard */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-2xl font-bold">{t(language, 'reviewsTitle')}</h2>
          {REVIEWS.map((r) => (
            <blockquote key={r.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
              <p className="text-sm leading-relaxed text-[#16181C]/85 dark:text-[#F2F3F5]/85">“{r.quote}”</p>
              <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#16181C]/60 dark:text-[#F2F3F5]/60">
                <span><strong>{r.name}</strong> · {r.university}</span>
                <span className="font-mono font-bold tabular-nums text-[#16181C] dark:text-[#B9FF54]">{r.score}</span>
              </footer>
            </blockquote>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4" />
            <h2 className="text-lg font-bold">{t(language, 'leaderboardTitle')}</h2>
          </div>
          <ol className="mt-4 divide-y divide-black/8 dark:divide-white/10">
            {board.slice(0, 6).map((row, idx) => (
              <li key={`${row.name}-${idx}`} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="mr-2 font-mono text-xs opacity-55">#{idx + 1}</span>
                  <span className="font-semibold">{row.name}</span>
                  <span className="ml-2 text-xs opacity-55">{row.city}</span>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums">{row.xp} XP</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Teacher Homework Submission */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
          <h2 className="text-xl font-bold">{t(language, 'homeworkTitle')}</h2>
          <p className="mt-1 text-xs text-[#16181C]/60 dark:text-[#F2F3F5]/60">
            Send an essay or problem solution directly to your teacher queue for grading.
          </p>
          <form onSubmit={handleHomework} className="mt-4 space-y-3">
            <select
              aria-label="Homework subject"
              value={hwSubject}
              onChange={(e) => setHwSubject(e.target.value as SubjectKey)}
              className="w-full rounded-xl border border-black/10 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/10 dark:bg-[#16181C]"
            >
              {['Mathematics', 'Physics', 'English', 'History', 'Biology', 'Literature'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="Assignment title"
              className="w-full rounded-xl border border-black/10 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/10 dark:bg-[#16181C]"
            />
            <textarea
              required
              rows={3}
              value={hwText}
              onChange={(e) => setHwText(e.target.value)}
              placeholder="Write your solution or essay draft..."
              className="w-full rounded-xl border border-black/10 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/10 dark:bg-[#16181C]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#B9FF54] px-5 py-2.5 text-xs font-bold text-[#16181C]"
            >
              {t(language, 'submit')}
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-lg font-bold">Your submissions ({assignments.length})</h3>
          {assignments.length === 0 ? (
            <p className="rounded-2xl border border-black/8 bg-white p-6 text-sm text-[#16181C]/60 dark:border-white/10 dark:bg-[#1F2228] dark:text-[#F2F3F5]/60">
              No homework submitted yet.
            </p>
          ) : (
            assignments.map((a) => (
              <div key={a.id} className="rounded-2xl border border-black/8 bg-white p-4 dark:border-white/10 dark:bg-[#1F2228]">
                <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  {a.subject} · {a.status === 'reviewed' ? `Reviewed (${a.grade}/100)` : 'Pending teacher review'}
                </p>
                <p className="mt-1 text-sm font-bold">{a.promptTitle}</p>
                {a.feedback && <p className="mt-1.5 text-xs text-emerald-700 dark:text-[#B9FF54]">Teacher: {a.feedback}</p>}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Admissions Blog */}
      <section>
        <h2 className="text-2xl font-bold">{t(language, 'blogTitle')}</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {BLOG_POSTS.map((post) => (
            <article key={post.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
              <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{post.date} · {post.readTime}</p>
              <h3 className="mt-2 text-base font-bold leading-snug">{post.title}</h3>
              <p className="mt-2 text-sm text-[#16181C]/70 dark:text-[#F2F3F5]/70">
                {openBlogId === post.id ? post.body : post.excerpt}
              </p>
              <button
                type="button"
                onClick={() => setOpenBlogId(openBlogId === post.id ? null : post.id)}
                className="mt-3 text-xs font-bold underline"
              >
                {openBlogId === post.id ? 'Show less' : 'Read article'}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
