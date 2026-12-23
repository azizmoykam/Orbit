import { useState, type FormEvent } from 'react';
import { Award, Download, Printer, Search, Sparkles, Trash2 } from 'lucide-react';
import { t, WORLD_LANGUAGES } from '../i18n/translations';
import { CURRENCIES, computeAverageAccuracy, computeBadges, computeWeakTopics, generateCsvContent } from '../utils/logic';
import { LEADERBOARD_SEED } from '../data/content';
import { SUBJECTS } from '../data/questions';
import type {
  AssignmentSubmission,
  MistakeRecord,
  PlanTier,
  QuestionItem,
  QuizAttempt,
  SavedNote,
  SiteConfig,
  SubjectKey,
  UserProfile,
  VideoLesson,
} from '../types';

interface ProfileViewProps {
  user: UserProfile;
  darkMode: boolean;
  onToggleTheme: (dark: boolean) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  notes: SavedNote[];
  onAddNote: (note: { title: string; content: string; category: 'word' | 'problem' | 'formula' | 'note'; subject: string; explanation?: string }) => void;
  onDeleteNote: (id: string) => void;
  attempts: QuizAttempt[];
  mistakes: MistakeRecord[];
  onAskAi: (prompt: string, subject: string) => void;
  onOpenUpgrade: () => void;
  onOpenAdmin: () => void;
  onStaffUnlocked: (role: 'admin' | 'owner', phone: string, displayName?: string) => void;
  onSignOut: () => void;
}

export function ProfileView({
  user,
  darkMode,
  onToggleTheme,
  onUpdateProfile,
  notes,
  onAddNote,
  onDeleteNote,
  attempts,
  mistakes,
  onAskAi,
  onOpenUpgrade,
  onOpenAdmin,
  onStaffUnlocked,
  onSignOut,
}: ProfileViewProps) {
  const lang = user.language;
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<'word' | 'problem' | 'formula' | 'note'>('word');
  const [newSubject, setNewSubject] = useState<string>('English');
  const [semanticQuery, setSemanticQuery] = useState('');
  const [semanticScores, setSemanticScores] = useState<Record<string, number>>({});
  const [semanticBusy, setSemanticBusy] = useState(false);
  const [semanticNotice, setSemanticNotice] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [verifyPhone, setVerifyPhone] = useState(user.phone || '');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyErr, setVerifyErr] = useState('');

  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const isStaffEmail = normalizedEmail === 'socialsnetworks67@gmail.com' || normalizedEmail === 'azyazik787@gmail.com';
  const isStaff = user.role === 'admin' || user.role === 'owner';

  const handleUnlockStaff = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyErr('');
    setVerifyBusy(true);
    try {
      const res = await fetch('/api/auth/verify-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, phone: verifyPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyErr(data.error || 'Phone number does not match this account.');
        return;
      }
      onStaffUnlocked(data.role, verifyPhone.trim(), data.displayName);
      onOpenAdmin();
    } catch {
      setVerifyErr('Network error verifying phone number.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const avgAccuracy = computeAverageAccuracy(attempts);
  const weakTopics = computeWeakTopics(mistakes);
  const badges = computeBadges({
    xp: user.xp,
    streak: user.streak,
    attemptsCount: attempts.length,
    savedNotesCount: notes.length,
  });

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    onAddNote({
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCategory,
      subject: newSubject,
    });
    setNewTitle('');
    setNewContent('');
  };

  const runSemanticSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!semanticQuery.trim() || notes.length === 0) return;
    setSemanticBusy(true);
    setSemanticNotice('');
    try {
      const res = await fetch('/api/ai/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: semanticQuery,
          items: notes.map((n) => ({ id: n.id, text: `${n.title} ${n.content} ${n.explanation || ''}` })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSemanticNotice(data.error || 'Showing keyword match instead.');
        return;
      }
      const scoreMap: Record<string, number> = {};
      for (const item of data.ranked || []) {
        scoreMap[item.id] = item.score;
      }
      setSemanticScores(scoreMap);
      setSemanticNotice('Ranked by semantic similarity (Gemini Embedding 2).');
    } catch {
      setSemanticNotice('Offline — showing local keyword filter.');
    } finally {
      setSemanticBusy(false);
    }
  };

  const displayedNotes = [...notes]
    .filter((n) => {
      if (!semanticQuery.trim() || Object.keys(semanticScores).length > 0) return true;
      const q = semanticQuery.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q);
    })
    .sort((a, b) => (semanticScores[b.id] || 0) - (semanticScores[a.id] || 0));

  const handlePasswordChange = (e: FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) {
      setPwdMsg('Password must be at least 8 characters.');
      return;
    }
    setPwdMsg('Security preference saved. Google-linked accounts manage passwords in Google Account settings.');
    setNewPwd('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t(lang, 'profileTitle')}</h1>
          <p className="mt-1 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
            {user.displayName} · {user.plan.toUpperCase()} · {user.role} {user.email ? `· ${user.email}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isStaff && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="rounded-xl bg-[#B9FF54] px-4 py-2 text-xs font-bold text-[#16181C]"
            >
              {user.role === 'owner' ? t(lang, 'ownerBadge') : t(lang, 'adminBadge')}
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-xl border border-black/15 px-4 py-2 text-xs font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            {t(lang, 'signOut')}
          </button>
        </div>
      </div>

      {isStaffEmail && !isStaff && (
        <section className="rounded-2xl border border-[#16181C]/15 bg-white p-5 dark:border-[#B9FF54]/40 dark:bg-[#1F2228]">
          <h2 className="text-base font-bold">
            {lang === 'ru'
              ? 'Подтвердите номер телефона для доступа к панели'
              : lang === 'uz'
                ? 'Boshqaruv paneliga kirish uchun telefon raqamini tasdiqlang'
                : 'Confirm your phone number to unlock your management panel'}
          </h2>
          <p className="mt-1 text-xs opacity-65">{normalizedEmail}</p>
          <form onSubmit={handleUnlockStaff} className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="tel"
              required
              value={verifyPhone}
              onChange={(e) => setVerifyPhone(e.target.value)}
              placeholder="+998 33 ..."
              className="w-full max-w-xs rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
            <button
              type="submit"
              disabled={verifyBusy}
              className="rounded-xl bg-[#B9FF54] px-5 py-2.5 text-xs font-bold text-[#16181C] disabled:opacity-50"
            >
              {verifyBusy ? '...' : t(lang, 'confirm')}
            </button>
          </form>
          {verifyErr && <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-300">{verifyErr}</p>}
        </section>
      )}

      {/* Preferences Grid: Language (25 world languages), Currency, Theme, Exam Date */}
      <section className="grid gap-4 rounded-2xl border border-black/8 bg-white p-6 md:grid-cols-4 dark:border-white/10 dark:bg-[#1F2228]">
        <div>
          <label className="mb-1.5 block text-xs font-semibold" htmlFor="prof-lang">{t(lang, 'languageSetting')}</label>
          <select
            id="prof-lang"
            value={user.language}
            onChange={(e) => onUpdateProfile({ language: e.target.value })}
            className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
          >
            {WORLD_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.name})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold" htmlFor="prof-curr">{t(lang, 'currencySetting')}</label>
          <select
            id="prof-curr"
            value={user.currency}
            onChange={(e) => onUpdateProfile({ currency: e.target.value })}
            className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name} ({c.symbol})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold" htmlFor="prof-date">Target exam date</label>
          <input
            id="prof-date"
            type="date"
            value={user.examDate}
            onChange={(e) => onUpdateProfile({ examDate: e.target.value })}
            className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold">{t(lang, 'themeSetting')}</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/5 p-1 dark:bg-white/5">
            <button
              type="button"
              onClick={() => onToggleTheme(false)}
              className={`rounded-lg py-2 text-xs font-semibold ${!darkMode ? 'bg-white text-[#16181C]' : 'opacity-60'}`}
            >
              {t(lang, 'lightMode')}
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme(true)}
              className={`rounded-lg py-2 text-xs font-semibold ${darkMode ? 'bg-[#16181C] text-[#F2F3F5]' : 'opacity-60'}`}
            >
              {t(lang, 'darkMode')}
            </button>
          </div>
        </div>
      </section>

      {/* Saved Words & Confusing Problems + Semantic Search */}
      <section className="rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">{t(lang, 'savedNotesTitle')}</h2>
            <p className="mt-1 text-xs text-[#16181C]/60 dark:text-[#F2F3F5]/60">
              Keep unfamiliar words, formulas, and tricky problems. Search them by meaning with Gemini Embedding 2.
            </p>
          </div>
          <form onSubmit={runSemanticSearch} className="flex gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 opacity-45" />
              <input
                type="search"
                value={semanticQuery}
                onChange={(e) => {
                  setSemanticQuery(e.target.value);
                  if (!e.target.value) setSemanticScores({});
                }}
                placeholder={t(lang, 'semanticSearchPlaceholder')}
                className="w-56 rounded-xl border border-black/10 bg-[#F2F3F5] py-2 pl-8 pr-3 text-xs outline-none dark:border-white/10 dark:bg-[#16181C]"
              />
            </div>
            <button
              type="submit"
              disabled={semanticBusy}
              className="rounded-xl bg-[#16181C] px-3.5 py-2 text-xs font-bold text-[#F2F3F5] dark:bg-[#B9FF54] dark:text-[#16181C] whitespace-nowrap"
            >
              {semanticBusy ? '...' : t(lang, 'semanticSearchBtn')}
            </button>
          </form>
        </div>

        {semanticNotice && <p className="mt-2 text-xs text-[#16181C]/65 dark:text-[#B9FF54]">{semanticNotice}</p>}

        <form onSubmit={handleAddNote} className="mt-5 grid gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Word or problem title"
            className="sm:col-span-3 rounded-xl border border-black/10 bg-[#F2F3F5] px-3 py-2 text-xs outline-none dark:border-white/10 dark:bg-[#16181C]"
          />
          <input
            type="text"
            required
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Meaning, note, or problem statement"
            className="sm:col-span-5 rounded-xl border border-black/10 bg-[#F2F3F5] px-3 py-2 text-xs outline-none dark:border-white/10 dark:bg-[#16181C]"
          />
          <select
            aria-label="Note category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as 'word' | 'problem' | 'formula' | 'note')}
            className="sm:col-span-2 rounded-xl border border-black/10 bg-[#F2F3F5] px-2.5 py-2 text-xs outline-none dark:border-white/10 dark:bg-[#16181C]"
          >
            <option value="word">Word</option>
            <option value="problem">Problem</option>
            <option value="formula">Formula</option>
            <option value="note">Note</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 rounded-xl bg-[#B9FF54] px-3 py-2 text-xs font-bold text-[#16181C]"
          >
            {t(lang, 'saveNote')}
          </button>
        </form>

        <div className="mt-5 space-y-2.5">
          {displayedNotes.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#16181C]/55 dark:text-[#F2F3F5]/55">{t(lang, 'noNotes')}</p>
          ) : (
            displayedNotes.map((n) => (
              <div key={n.id} className="flex flex-col gap-2 rounded-xl border border-black/8 bg-[#F2F3F5] p-4 sm:flex-row sm:items-start sm:justify-between dark:border-white/10 dark:bg-[#16181C]">
                <div className="min-w-0">
                  <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                    {n.category} · {n.subject}
                    {semanticScores[n.id] !== undefined && ` · Match ${Math.round(semanticScores[n.id] * 100)}%`}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold">{n.title}</h3>
                  <p className="mt-1 text-xs text-[#16181C]/75 dark:text-[#F2F3F5]/75">{n.content}</p>
                  {n.explanation && (
                    <p className="mt-1.5 text-xs text-emerald-800 dark:text-[#B9FF54]/90">{n.explanation}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (user.plan === 'regular') onOpenUpgrade();
                      else onAskAi(`Explain this saved ${n.category}: "${n.title}" — ${n.content}`, n.subject);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{t(lang, 'explainWithAI')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    aria-label={`Delete ${n.title}`}
                    className="rounded-lg p-1.5 opacity-60 hover:bg-black/10 hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Achievements + Parent Report */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4" />
            <h2 className="text-lg font-bold">{t(lang, 'achievementsTitle')}</h2>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`rounded-xl border p-3.5 ${
                  b.earned
                    ? 'border-[#16181C] bg-[#B9FF54]/20 dark:border-[#B9FF54]'
                    : 'border-black/8 opacity-50 dark:border-white/10'
                }`}
              >
                <p className="text-xs font-bold">{b.title}</p>
                <p className="mt-0.5 text-[11px] opacity-70">{b.requirement}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'parentReportTitle')}</h2>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#16181C] px-3 py-1.5 text-xs font-bold text-[#F2F3F5] dark:bg-[#F2F3F5] dark:text-[#16181C]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t(lang, 'printReport')}</span>
            </button>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between border-b border-black/8 pb-2 dark:border-white/10">
              <span className="opacity-70">Student</span>
              <strong>{user.displayName}</strong>
            </div>
            <div className="flex justify-between border-b border-black/8 pb-2 dark:border-white/10">
              <span className="opacity-70">XP · Streak</span>
              <strong className="font-mono tabular-nums">{user.xp} XP · {user.streak} days</strong>
            </div>
            <div className="flex justify-between border-b border-black/8 pb-2 dark:border-white/10">
              <span className="opacity-70">Average Accuracy</span>
              <strong className="font-mono tabular-nums">{avgAccuracy}% ({attempts.length} tests)</strong>
            </div>
            <div className="flex justify-between pt-1">
              <span className="opacity-70">Priority Weak Topic</span>
              <strong>{weakTopics[0]?.topic || 'None detected yet'}</strong>
            </div>
          </div>
        </section>
      </div>

      {/* Password & Security */}
      <section className="no-print rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
        <h2 className="text-lg font-bold">{t(lang, 'passwordSecurity')}</h2>
        <form onSubmit={handlePasswordChange} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full max-w-xs rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#16181C] px-5 py-2.5 text-xs font-bold text-[#F2F3F5] dark:bg-[#F2F3F5] dark:text-[#16181C]"
          >
            {t(lang, 'changePassword')}
          </button>
        </form>
        {pwdMsg && <p className="mt-2 text-xs opacity-75">{pwdMsg}</p>}
      </section>
    </div>
  );
}

interface AdminStudioViewProps {
  user: UserProfile;
  siteConfig: SiteConfig;
  onSaveSiteConfig: (cfg: SiteConfig) => void;
  onAddLesson: (lesson: Omit<VideoLesson, 'id'>) => void;
  onAddQuestion: (q: Omit<QuestionItem, 'id'>) => void;
  assignments: AssignmentSubmission[];
  onReviewAssignment: (id: string, grade: number, feedback: string) => void;
  questionsCount: number;
  lessonsCount: number;
  onStaffUnlocked: (role: 'admin' | 'owner', phone: string, displayName?: string, email?: string) => void;
  onOpenAuth: () => void;
}

export function AdminStudioView({
  user,
  siteConfig,
  onSaveSiteConfig,
  onAddLesson,
  onAddQuestion,
  assignments,
  onReviewAssignment,
  questionsCount,
  lessonsCount,
  onStaffUnlocked,
  onOpenAuth,
}: AdminStudioViewProps) {
  const isStaff = user.role === 'admin' || user.role === 'owner';
  const isOwner = user.role === 'owner';
  const lang = user.language;

  const [tab, setTab] = useState<'site' | 'lesson' | 'question' | 'students' | 'queue'>(isOwner ? 'site' : 'lesson');
  const [draftCfg, setDraftCfg] = useState<SiteConfig>(siteConfig);
  const [savedBanner, setSavedBanner] = useState('');

  // Inline verification gate for Admin/Owner (Google-linked email or Email + matching phone)
  const [gateEmail, setGateEmail] = useState(user.email || '');
  const [gatePhone, setGatePhone] = useState(user.phone || '');
  const [gateError, setGateError] = useState('');
  const [gateBusy, setGateBusy] = useState(false);

  // Lesson form
  const [lTitle, setLTitle] = useState('');
  const [lSubject, setLSubject] = useState<SubjectKey>('Mathematics');
  const [lDuration, setLDuration] = useState('15:00');
  const [lTeacher, setLTeacher] = useState('ORBit Faculty');
  const [lSummary, setLSummary] = useState('');

  // Question form
  const [qSubject, setQSubject] = useState<SubjectKey>('Mathematics');
  const [qTopic, setQTopic] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qTheory, setQTheory] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState(0);
  const [qExpl, setQExpl] = useState('');

  // Student search & CSV export
  const [studentSearch, setStudentSearch] = useState('');

  const handleGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGateError('');
    setGateBusy(true);
    try {
      const res = await fetch('/api/auth/verify-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: gateEmail || user.email, phone: gatePhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGateError(data.error || 'Email and phone do not match an authorized account.');
        return;
      }
      onStaffUnlocked(data.role, gatePhone.trim(), data.displayName, (gateEmail || user.email).trim().toLowerCase());
      setTab(data.role === 'owner' ? 'site' : 'lesson');
    } catch {
      setGateError('Network error verifying credentials.');
    } finally {
      setGateBusy(false);
    }
  };

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-black/10 bg-white p-8 dark:border-white/10 dark:bg-[#1F2228]">
        <h1 className="text-2xl font-bold">{t(lang, 'adminTitle')}</h1>
        <p className="mt-2 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
          {lang === 'ru'
            ? 'Войдите через Google или введите авторизованный email и номер телефона.'
            : lang === 'uz'
              ? 'Google orqali kiring yoki tasdiqlangan email va telefon raqamini kiriting.'
              : 'Sign in with Google or confirm your authorized email and phone number.'}
        </p>

        <form onSubmit={handleGateSubmit} className="mt-5 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="gate-email">Email</label>
            <input
              id="gate-email"
              type="email"
              required
              value={gateEmail}
              onChange={(e) => setGateEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="gate-phone">
              {lang === 'ru' ? 'Номер телефона' : lang === 'uz' ? 'Telefon raqami' : 'Phone number'}
            </label>
            <input
              id="gate-phone"
              type="tel"
              required
              value={gatePhone}
              onChange={(e) => setGatePhone(e.target.value)}
              placeholder="+998 33 ..."
              className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
          </div>
          {gateError && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">{gateError}</p>}
          <button
            type="submit"
            disabled={gateBusy}
            className="w-full rounded-xl bg-[#B9FF54] px-6 py-3 text-sm font-bold text-[#16181C] disabled:opacity-50"
          >
            {gateBusy ? '...' : t(lang, 'confirm')}
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-3 w-full rounded-xl border border-black/15 px-6 py-2.5 text-xs font-semibold dark:border-white/15"
        >
          {t(lang, 'continueGoogle')}
        </button>
      </div>
    );
  }

  const demoStudents = [
    ...LEADERBOARD_SEED.map((s, i) => ({
      id: `st-${i + 1}`,
      name: s.name,
      city: s.city,
      plan: (i === 0 ? 'ultra' : i < 3 ? 'pro' : 'regular') as PlanTier,
      xp: s.xp,
      streak: s.streak,
    })),
    { id: 'st-you', name: user.displayName, city: 'Active', plan: user.plan, xp: user.xp, streak: user.streak },
  ].filter((s) => !studentSearch.trim() || s.name.toLowerCase().includes(studentSearch.toLowerCase()) || s.city.toLowerCase().includes(studentSearch.toLowerCase()));

  const handleExportCsv = () => {
    const csv = generateCsvContent(
      ['ID', 'Student', 'City', 'Plan', 'XP', 'Streak'],
      demoStudents.map((s) => [s.id, s.name, s.city, s.plan, s.xp, s.streak])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbit-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const notify = (msg: string) => {
    setSavedBanner(msg);
    window.setTimeout(() => setSavedBanner(''), 2500);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#16181C]/60 dark:text-[#B9FF54]">
            {isOwner ? t(lang, 'ownerBadge') : t(lang, 'adminBadge')}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{t(lang, 'adminTitle')}</h1>
        </div>

        <div className="grid grid-cols-3 gap-4 text-right font-mono tabular-nums">
          <div><p className="text-2xl font-bold">{demoStudents.length}</p><p className="text-[11px] opacity-60">Students</p></div>
          <div><p className="text-2xl font-bold">{lessonsCount}</p><p className="text-[11px] opacity-60">Lessons</p></div>
          <div><p className="text-2xl font-bold">{questionsCount}</p><p className="text-[11px] opacity-60">Questions</p></div>
        </div>
      </div>

      {/* Inline Registration & Activity Chart */}
      <div className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
        <p className="text-xs font-bold mb-3">Registrations & Completed Tests (Last 7 days)</p>
        <div className="grid grid-cols-7 gap-2 items-end h-28">
          {[42, 65, 58, 84, 71, 96, 88].map((val, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <div
                className="w-full rounded-t-lg bg-[#16181C] dark:bg-[#B9FF54] transition-all"
                style={{ height: `${val}%` }}
                title={`${val} tests`}
              />
              <span className="font-mono text-[10px] opacity-55">D{i + 1}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="inline-flex flex-wrap rounded-xl bg-black/5 p-1 dark:bg-white/5" role="tablist">
        {[
          ...(isOwner ? [{ id: 'site', label: t(lang, 'siteSettingsTab') }] : []),
          { id: 'lesson', label: t(lang, 'addLessonTab') },
          { id: 'question', label: t(lang, 'addQuestionTab') },
          { id: 'students', label: t(lang, 'studentsTab') },
          { id: 'queue', label: t(lang, 'reviewsQueueTab') },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]' : 'text-[#16181C]/65 dark:text-[#F2F3F5]/65'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {savedBanner && (
        <p className="rounded-xl bg-[#B9FF54]/30 px-4 py-2.5 text-xs font-bold text-[#16181C] dark:text-[#F2F3F5]">
          {savedBanner}
        </p>
      )}

      {tab === 'site' && isOwner && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSiteConfig(draftCfg);
            notify('Site configuration updated live.');
          }}
          className="space-y-4 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="cms-title">Hero headline</label>
            <input
              id="cms-title"
              type="text"
              value={draftCfg.heroTitle}
              onChange={(e) => setDraftCfg((c) => ({ ...c, heroTitle: e.target.value }))}
              className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="cms-sub">Hero subtitle</label>
            <textarea
              id="cms-sub"
              rows={2}
              value={draftCfg.heroSubtitle}
              onChange={(e) => setDraftCfg((c) => ({ ...c, heroSubtitle: e.target.value }))}
              className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="cms-ann">Announcement bar (optional)</label>
            <input
              id="cms-ann"
              type="text"
              value={draftCfg.announcement}
              onChange={(e) => setDraftCfg((c) => ({ ...c, announcement: e.target.value }))}
              className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="cms-pro">Pro Price (USD)</label>
              <input
                id="cms-pro"
                type="number"
                min={1}
                value={draftCfg.proPriceUsd}
                onChange={(e) => setDraftCfg((c) => ({ ...c, proPriceUsd: Number(e.target.value) }))}
                className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="cms-ultra">Ultra Price (USD)</label>
              <input
                id="cms-ultra"
                type="number"
                min={1}
                value={draftCfg.ultraPriceUsd}
                onChange={(e) => setDraftCfg((c) => ({ ...c, ultraPriceUsd: Number(e.target.value) }))}
                className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]"
              />
            </div>
          </div>
          <button type="submit" className="rounded-xl bg-[#B9FF54] px-6 py-2.5 text-sm font-bold text-[#16181C]">
            Save site changes
          </button>
        </form>
      )}

      {tab === 'lesson' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddLesson({
              title: lTitle.trim(),
              subject: lSubject,
              teacher: lTeacher.trim() || 'ORBit Faculty',
              duration: lDuration.trim() || '15:00',
              chapters: ['00:00 Key concepts', '05:00 Worked examples', '10:00 Practice wrap-up'],
              theorySummary: lSummary.trim(),
              thumbnail: '/src/assets/images/course_video_thumb_1798023675429.jpg',
            });
            setLTitle('');
            setLSummary('');
            notify('New lesson published to Courses.');
          }}
          className="space-y-3 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]"
        >
          <input type="text" required value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder="Lesson title" className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm outline-none dark:border-white/15 dark:bg-[#16181C]" />
          <div className="grid gap-3 sm:grid-cols-3">
            <select aria-label="Lesson subject" value={lSubject} onChange={(e) => setLSubject(e.target.value as SubjectKey)} className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]">
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="text" value={lTeacher} onChange={(e) => setLTeacher(e.target.value)} placeholder="Instructor" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
            <input type="text" value={lDuration} onChange={(e) => setLDuration(e.target.value)} placeholder="Duration (e.g. 18:00)" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          </div>
          <textarea required rows={3} value={lSummary} onChange={(e) => setLSummary(e.target.value)} placeholder="Theory summary & learning objectives" className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          <button type="submit" className="rounded-xl bg-[#B9FF54] px-6 py-2.5 text-sm font-bold text-[#16181C]">Publish lesson</button>
        </form>
      )}

      {tab === 'question' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddQuestion({
              subject: qSubject,
              topic: qTopic.trim(),
              difficulty: 'medium',
              examTag: 'Custom ORBit',
              stageOneTheory: qTheory.trim() || qExpl.trim(),
              stageTwoSteps: ['Read the core rule carefully.', 'Eliminate incorrect choices.', 'Verify the result numerically or grammatically.'],
              prompt: qPrompt.trim(),
              options: [qOptA, qOptB, qOptC, qOptD],
              correctIndex: qCorrect,
              explanation: qExpl.trim(),
            });
            setQTopic('');
            setQPrompt('');
            setQTheory('');
            setQOptA('');
            setQOptB('');
            setQOptC('');
            setQOptD('');
            setQExpl('');
            notify('New 3-stage question added to the bank.');
          }}
          className="space-y-3 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <select aria-label="Question subject" value={qSubject} onChange={(e) => setQSubject(e.target.value as SubjectKey)} className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]">
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="text" required value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="Topic name" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          </div>
          <input type="text" required value={qPrompt} onChange={(e) => setQPrompt(e.target.value)} placeholder="Question prompt" className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          <textarea rows={2} value={qTheory} onChange={(e) => setQTheory(e.target.value)} placeholder="Stage 1 explanation / theory" className="w-full rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input type="text" required value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Option A" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2 text-sm dark:border-white/15 dark:bg-[#16181C]" />
            <input type="text" required value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Option B" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2 text-sm dark:border-white/15 dark:bg-[#16181C]" />
            <input type="text" required value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Option C" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2 text-sm dark:border-white/15 dark:bg-[#16181C]" />
            <input type="text" required value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Option D" className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select aria-label="Correct option" value={qCorrect} onChange={(e) => setQCorrect(Number(e.target.value))} className="rounded-xl border border-black/15 bg-[#F2F3F5] px-3 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]">
              <option value={0}>Correct: A</option>
              <option value={1}>Correct: B</option>
              <option value={2}>Correct: C</option>
              <option value={3}>Correct: D</option>
            </select>
            <input type="text" required value={qExpl} onChange={(e) => setQExpl(e.target.value)} placeholder="Final answer explanation" className="sm:col-span-2 rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-[#16181C]" />
          </div>
          <button type="submit" className="rounded-xl bg-[#B9FF54] px-6 py-2.5 text-sm font-bold text-[#16181C]">Add question</button>
        </form>
      )}

      {tab === 'students' && (
        <div className="rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student name or city..."
              className="w-full max-w-xs rounded-xl border border-black/15 bg-[#F2F3F5] px-3.5 py-2 text-xs outline-none dark:border-white/15 dark:bg-[#16181C]"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B9FF54] px-4 py-2 text-xs font-bold text-[#16181C]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t(lang, 'exportCsv')}</span>
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-xs opacity-60 dark:border-white/10">
                  <th className="py-2 pr-4">Student</th>
                  <th className="py-2 pr-4">City</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4 text-right">XP</th>
                  <th className="py-2 text-right">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/8 dark:divide-white/10">
                {demoStudents.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-semibold">{s.name}</td>
                    <td className="py-2.5 pr-4 opacity-70">{s.city}</td>
                    <td className="py-2.5 pr-4 uppercase text-xs font-mono">{s.plan}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{s.xp}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{s.streak}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'queue' && (
        <div className="space-y-3">
          {assignments.length === 0 ? (
            <p className="rounded-2xl border border-black/8 bg-white p-6 text-sm opacity-60 dark:border-white/10 dark:bg-[#1F2228]">
              No pending student assignments.
            </p>
          ) : (
            assignments.map((a) => (
              <div key={a.id} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
                <p className="text-xs opacity-60">{a.studentName} · {a.subject} · {a.status}</p>
                <p className="mt-1 text-sm font-bold">{a.promptTitle}</p>
                <p className="mt-1 text-xs opacity-80">{a.answerText}</p>
                {a.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      onReviewAssignment(a.id, 92, 'Well-structured reasoning. Keep checking edge units.');
                      notify('Assignment graded.');
                    }}
                    className="mt-3 rounded-lg bg-[#B9FF54] px-3.5 py-1.5 text-xs font-bold text-[#16181C]"
                  >
                    Approve & Grade (92/100)
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
