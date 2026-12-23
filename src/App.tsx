import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, setDoc } from 'firebase/firestore';
import { ArrowRight, Check, Menu, Moon, Sun, X } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './lib/firebase';
import { isRtlLanguage, t } from './i18n/translations';
import { QUESTION_BANK, SUBJECTS } from './data/questions';
import { ASSETS, INITIAL_VIDEO_LESSONS, LIVE_CLASSES } from './data/content';
import {
  buildStudyPlan,
  calculateStreakUpdate,
  computeAverageAccuracy,
  computeWeakTopics,
  detectCurrencyFromTimezone,
  formatPrice,
  getDailyQuestionIndex,
} from './utils/logic';
import { OrbitLogo } from './components/OrbitLogo';
import { IntroSplash } from './components/IntroSplash';
import { AuthModal } from './components/AuthModal';
import { CheckoutModal } from './components/CheckoutModal';
import { CoursesView } from './components/CoursesView';
import { MockExamView } from './components/MockExamView';
import { AiWorkspaceView } from './components/AiWorkspaceView';
import { CommunityView, LibraryView } from './components/LibraryAndCommunityView';
import { AdminStudioView, ProfileView } from './components/ProfileAndAdminView';
import { TelegramMiniAppView } from './components/TelegramMiniAppView';
import type {
  AppView,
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
} from './types';

const OWNER_EMAIL = 'azyazik787@gmail.com';
const ADMIN_EMAIL = 'socialsnetworks67@gmail.com';

const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroTitle: 'Master university entrance exams in three structured stages.',
  heroSubtitle: 'Understand the theory, solve step by step together, and verify mastery with timed practice tests backed by AI guidance.',
  announcement: '',
  proPriceUsd: 9,
  ultraPriceUsd: 24,
};

function makeDefaultUser(currency: string): UserProfile {
  return {
    uid: 'guest',
    displayName: 'Guest Student',
    email: '',
    phone: '',
    telegramUsername: '',
    role: 'student',
    plan: 'regular',
    xp: 120,
    streak: 3,
    lastActiveDate: new Date().toISOString().slice(0, 10),
    language: 'en', // Strictly English on entry as requested!
    currency,
    examDate: '2027-07-01',
    isGuest: true,
    authProvider: 'guest',
  };
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const skipIntroParam = params?.get('autostart') === '1';
  const tgParam = params?.get('tg') === '1';

  const [showIntro, setShowIntro] = useState(!skipIntroParam);
  const [view, setView] = useState<AppView>(tgParam ? 'telegram' : 'dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => readLocal('orbit_theme_dark', false));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<Exclude<PlanTier, 'regular'> | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // User & Data state (local fallback hydrated instantly, synced to Firestore when signed in via Firebase)
  const [user, setUser] = useState<UserProfile>(() =>
    readLocal('orbit_user', makeDefaultUser(detectCurrencyFromTimezone()))
  );
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => readLocal('orbit_site_config', DEFAULT_SITE_CONFIG));
  const [questions, setQuestions] = useState<QuestionItem[]>(() => readLocal('orbit_questions', QUESTION_BANK));
  const [videoLessons, setVideoLessons] = useState<VideoLesson[]>(() => readLocal('orbit_lessons', INITIAL_VIDEO_LESSONS));
  const [notes, setNotes] = useState<SavedNote[]>(() => readLocal('orbit_notes', []));
  const [attempts, setAttempts] = useState<QuizAttempt[]>(() => readLocal('orbit_attempts', []));
  const [mistakes, setMistakes] = useState<MistakeRecord[]>(() => readLocal('orbit_mistakes', []));
  const [favorites, setFavorites] = useState<string[]>(() => readLocal('orbit_favorites', []));
  const [assignments, setAssignments] = useState<AssignmentSubmission[]>(() => readLocal('orbit_assignments', []));
  const [rsvps, setRsvps] = useState<string[]>(() => readLocal('orbit_rsvps', []));
  const [dailyAnswered, setDailyAnswered] = useState<number | null>(null);
  const [aiPrefill, setAiPrefill] = useState<{ prompt: string; subject: string } | null>(null);
  const [coursesInitialSubject, setCoursesInitialSubject] = useState<SubjectKey | 'All'>('All');

  const lang = user.language || 'en';

  // Apply dark class & RTL direction
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('orbit_theme_dark', JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Persist local snapshots cleanly
  useEffect(() => {
    localStorage.setItem('orbit_user', JSON.stringify(user));
  }, [user]);
  useEffect(() => {
    localStorage.setItem('orbit_notes', JSON.stringify(notes));
  }, [notes]);
  useEffect(() => {
    localStorage.setItem('orbit_attempts', JSON.stringify(attempts));
  }, [attempts]);
  useEffect(() => {
    localStorage.setItem('orbit_mistakes', JSON.stringify(mistakes));
  }, [mistakes]);
  useEffect(() => {
    localStorage.setItem('orbit_favorites', JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => {
    localStorage.setItem('orbit_assignments', JSON.stringify(assignments));
  }, [assignments]);
  useEffect(() => {
    localStorage.setItem('orbit_site_config', JSON.stringify(siteConfig));
  }, [siteConfig]);

  // Geo-currency lookup on first load
  useEffect(() => {
    fetch('/api/geo')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { currency?: string } | null) => {
        if (data?.currency && user.isGuest) {
          setUser((prev) => (prev.currency ? prev : { ...prev, currency: data.currency! }));
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firebase connection ping & auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setAuthReady(true);
      if (!fbUser) return;

      const userRef = doc(db, 'users', fbUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as Partial<UserProfile>;
          // Only preserve admin/owner role if the matching phone number was already verified and stored
          const verifiedEmail = (fbUser.email || '').toLowerCase();
          const savedDigits = String(data.phone || '').replace(/\D/g, '');
          const verifiedRole: UserProfile['role'] =
            fbUser.emailVerified && verifiedEmail === OWNER_EMAIL && savedDigits === '998331300913'
              ? 'owner'
              : fbUser.emailVerified && verifiedEmail === ADMIN_EMAIL && savedDigits === '998337060342'
                ? 'admin'
                : 'student';
          setUser({
            uid: fbUser.uid,
            displayName: data.displayName || fbUser.displayName || 'Student',
            email: fbUser.email || '',
            phone: data.phone || '',
            telegramUsername: data.telegramUsername || '',
            role: verifiedRole,
            plan: data.plan || 'regular',
            xp: typeof data.xp === 'number' ? data.xp : 0,
            streak: typeof data.streak === 'number' ? data.streak : 1,
            lastActiveDate: data.lastActiveDate || new Date().toISOString().slice(0, 10),
            language: data.language || 'en',
            currency: data.currency || detectCurrencyFromTimezone(),
            examDate: data.examDate || '2027-07-01',
            isGuest: false,
            authProvider: 'google',
          });
        } else {
          // Google sign-in requires confirming phone number before unlocking Admin/Owner panel
          const fresh: UserProfile = {
            ...makeDefaultUser(detectCurrencyFromTimezone()),
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
            email: fbUser.email || '',
            role: 'student',
            isGuest: false,
            authProvider: 'google',
          };
          setUser(fresh);
          await setDoc(userRef, {
            uid: fresh.uid,
            displayName: fresh.displayName,
            email: fresh.email,
            phone: fresh.phone,
            telegramUsername: fresh.telegramUsername,
            role: fresh.role,
            plan: fresh.plan,
            xp: fresh.xp,
            streak: fresh.streak,
            lastActiveDate: fresh.lastActiveDate,
            language: fresh.language,
            currency: fresh.currency,
            examDate: fresh.examDate,
            updatedAt: new Date().toISOString(),
          });
        }

        // Load user's saved notes from Firestore
        const notesSnap = await getDocs(collection(db, 'users', fbUser.uid, 'notes'));
        if (!notesSnap.empty) {
          setNotes(notesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedNote, 'id'>) })));
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
        } catch {
          // Keep local session usable even if rules reject temporarily
        }
      }
    });
    return () => unsub();
  }, []);

  // Load public CMS siteConfig & lessons once
  useEffect(() => {
    if (!authReady) return;
    getDoc(doc(db, 'siteConfig', 'main'))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<SiteConfig>;
          setSiteConfig((prev) => ({ ...prev, ...d }));
        }
      })
      .catch(() => undefined);

    getDocs(collection(db, 'lessons'))
      .then((snap) => {
        if (!snap.empty) {
          const custom = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoLesson, 'id'>) }));
          setVideoLessons([...custom, ...INITIAL_VIDEO_LESSONS]);
        }
      })
      .catch(() => undefined);
  }, [authReady]);

  const updateUserProfile = useCallback(async (patch: Partial<UserProfile>) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      if (!next.isGuest && auth.currentUser?.uid === next.uid) {
        setDoc(
          doc(db, 'users', next.uid),
          {
            uid: next.uid,
            displayName: next.displayName,
            email: next.email,
            phone: next.phone,
            telegramUsername: next.telegramUsername,
            role: next.role,
            plan: next.plan,
            xp: next.xp,
            streak: next.streak,
            lastActiveDate: next.lastActiveDate,
            language: next.language,
            currency: next.currency,
            examDate: next.examDate,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => undefined);
      }
      return next;
    });
  }, []);

  const handleGoogleLogin = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleVerifiedSession = (info: { displayName: string; email: string; phone: string; telegramUsername: string; role: UserProfile['role']; authProvider: 'telegram' | 'email' }) => {
    setUser((prev) => ({
      ...prev,
      uid: `sess-${Date.now()}`,
      displayName: info.displayName,
      email: info.email,
      phone: info.phone,
      telegramUsername: info.telegramUsername,
      role: info.role,
      authProvider: info.authProvider,
      isGuest: false,
    }));
    if (info.role === 'owner' || info.role === 'admin') {
      setView('admin');
    }
  };

  const handleSignOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore if not firebase signed-in
    }
    setUser(makeDefaultUser(detectCurrencyFromTimezone()));
    setView('dashboard');
  };

  const earnXp = useCallback((amount: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setUser((prev) => ({
      ...prev,
      xp: prev.xp + amount,
      streak: calculateStreakUpdate(prev.lastActiveDate, prev.streak, today),
      lastActiveDate: today,
    }));
  }, []);

  const handleSaveNote = async (item: { title: string; content: string; category: 'word' | 'problem' | 'formula' | 'note'; subject: string; explanation?: string }) => {
    const newId = `n-${Date.now()}`;
    const note: SavedNote = {
      id: newId,
      ownerId: user.uid,
      title: item.title.slice(0, 200),
      content: item.content.slice(0, 2000),
      category: item.category,
      subject: item.subject.slice(0, 64),
      explanation: item.explanation?.slice(0, 4000),
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [note, ...prev]);
    if (!user.isGuest && auth.currentUser?.uid === user.uid) {
      setDoc(doc(db, 'users', user.uid, 'notes', newId), {
        ownerId: note.ownerId,
        title: note.title,
        content: note.content,
        category: note.category,
        subject: note.subject,
        ...(note.explanation ? { explanation: note.explanation } : {}),
        createdAt: note.createdAt,
      }).catch(() => undefined);
    }
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (!user.isGuest && auth.currentUser?.uid === user.uid) {
      deleteDoc(doc(db, 'users', user.uid, 'notes', id)).catch(() => undefined);
    }
  };

  const handleRecordAnswer = (q: QuestionItem, selectedIndex: number) => {
    const correct = selectedIndex === q.correctIndex;
    earnXp(correct ? 15 : 5);
    setAttempts((prev) => [
      { id: `att-${Date.now()}`, subject: q.subject, mode: 'stage_quiz', score: correct ? 1 : 0, total: 1, durationSec: 20, createdAt: new Date().toISOString() },
      ...prev.slice(0, 49),
    ]);
    if (!correct) {
      setMistakes((prev) => [
        {
          questionId: q.id,
          subject: q.subject,
          topic: q.topic,
          prompt: q.prompt,
          selectedOption: q.options[selectedIndex],
          correctOption: q.options[q.correctIndex],
          explanation: q.explanation,
          timestamp: new Date().toISOString(),
        },
        ...prev.filter((m) => m.questionId !== q.id),
      ]);
    }
  };

  const handleAskAi = (prompt: string, subject: string) => {
    setAiPrefill({ prompt, subject });
    setView(user.plan === 'ultra' ? 'mentor' : 'ai_tutor');
  };

  const dailyQuestion = useMemo(
    () => questions[getDailyQuestionIndex(questions.length)],
    [questions]
  );

  const avgAccuracy = useMemo(() => computeAverageAccuracy(attempts), [attempts]);
  const weakTopics = useMemo(() => computeWeakTopics(mistakes), [mistakes]);
  const studyPlan = useMemo(
    () => buildStudyPlan(user.examDate, weakTopics.map((w) => w.subject)),
    [user.examDate, weakTopics]
  );

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'courses', label: t(lang, 'navCourses') },
    { id: 'mock_exam', label: t(lang, 'navMockExam') },
    { id: 'ai_tutor', label: user.plan === 'ultra' ? t(lang, 'navMentor') : t(lang, 'navAI') },
    { id: 'library', label: t(lang, 'navLibrary') },
    { id: 'pricing', label: t(lang, 'navPricing') },
  ];

  const isStaff = user.role === 'owner' || user.role === 'admin';
  const isStaffEmail =
    user.email.toLowerCase() === OWNER_EMAIL || user.email.toLowerCase() === ADMIN_EMAIL;

  // Progress bar chart series (clean baseline + actual attempts)
  const chartPoints = attempts.length >= 4
    ? attempts.slice(0, 7).reverse().map((a) => Math.round((a.score / Math.max(1, a.total)) * 100))
    : [55, 62, 60, 74, 70, 81, 86];

  // Ensure lint sees limit import from firebase helper when needed
  void limit;

  return (
    <div className="min-h-screen bg-[#F2F3F5] text-[#16181C] transition-colors dark:bg-[#16181C] dark:text-[#F2F3F5]">
      {showIntro && <IntroSplash language={lang} onComplete={() => setShowIntro(false)} />}

      {/* Optional Owner Announcement Bar */}
      {siteConfig.announcement && (
        <div className="no-print bg-[#16181C] px-4 py-2 text-center text-xs font-medium text-[#F2F3F5] dark:bg-[#B9FF54] dark:text-[#16181C]">
          {siteConfig.announcement}
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 border-b border-black/8 bg-[#F2F3F5]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#16181C]/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-6">
          {/* Zone 1: Single-element brand mark */}
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF54] rounded-lg"
            aria-label="ORBit Home"
          >
            <OrbitLogo className="h-6 w-auto" />
          </button>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#16181C]/70 dark:text-[#F2F3F5]/75">
            {navItems.map((item) => {
              const active = view === item.id || (item.id === 'ai_tutor' && view === 'mentor');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id === 'ai_tutor' && user.plan === 'ultra' ? 'mentor' : item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#16181C] dark:hover:text-[#F2F3F5] ${
                    active ? 'font-bold text-[#16181C] underline decoration-[#B9FF54] decoration-2 underline-offset-8 dark:text-[#F2F3F5]' : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (user.isGuest ? setAuthModalOpen(true) : setView('profile'))}
              className="rounded-xl bg-[#B9FF54] px-4 py-2 text-xs font-bold text-[#16181C] transition-transform hover:brightness-95 active:scale-95 whitespace-nowrap shrink-0"
            >
              {user.isGuest ? t(lang, 'signIn') : user.displayName.split(' ')[0]}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="rounded-lg p-2 md:hidden hover:bg-black/5 dark:hover:bg-white/10"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-black/8 bg-[#F2F3F5] px-5 py-4 md:hidden dark:border-white/10 dark:bg-[#16181C]">
            <div className="flex flex-col gap-2">
              {[
                { id: 'dashboard' as AppView, label: t(lang, 'navDashboard') },
                ...navItems,
                { id: 'community' as AppView, label: t(lang, 'navCommunity') },
                { id: 'telegram' as AppView, label: t(lang, 'navTelegram') },
                { id: 'profile' as AppView, label: t(lang, 'navProfile') },
                ...((isStaff || isStaffEmail) ? [{ id: 'admin' as AppView, label: t(lang, 'navAdmin') }] : []),
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/10"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6 sm:py-10">
        {view === 'dashboard' && (
          <div className="space-y-12 orbit-fade-in">
            {/* Hero Split: Editorial Copy + Generated Study Photograph */}
            <section className="grid items-stretch gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-xs font-semibold text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  ORBit · {SUBJECTS.length} subjects · {questions.length}+ interactive problems
                </p>
                <h1 className="mt-3 max-w-lg text-[clamp(2rem,3.2vw,2.85rem)] font-bold leading-[1.08] tracking-tight">
                  {siteConfig.heroTitle}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#16181C]/70 dark:text-[#F2F3F5]/70">
                  {siteConfig.heroSubtitle}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCoursesInitialSubject('All');
                      setView('courses');
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B9FF54] px-6 py-3 text-sm font-bold text-[#16181C] transition-transform hover:brightness-95 active:scale-[0.98]"
                  >
                    <span>{t(lang, 'startLearning')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('pricing')}
                    className="rounded-xl border border-black/15 px-5 py-3 text-sm font-semibold transition-colors hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    {t(lang, 'navPricing')}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 overflow-hidden rounded-3xl border border-black/8 bg-white dark:border-white/10 dark:bg-[#1F2228]">
                <img
                  src={ASSETS.heroStudy}
                  alt="University exam preparation study desk with geometry notes and laptop"
                  referrerPolicy="no-referrer"
                  className="h-full min-h-[280px] w-full object-cover"
                />
              </div>
            </section>

            {/* Full-width 4-column KPI Strip */}
            <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: t(lang, 'xpPoints'), value: user.xp.toLocaleString('en-US') },
                { label: t(lang, 'streakDays'), value: `${user.streak}d` },
                { label: t(lang, 'accuracy'), value: `${avgAccuracy || 78}%` },
                { label: t(lang, 'questionsSolved'), value: String(attempts.length) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1F2228]">
                  <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{stat.label}</p>
                  <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{stat.value}</p>
                </div>
              ))}
            </section>

            {/* Daily Challenge + Progress Chart */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                    {t(lang, 'dailyChallenge')} · {dailyQuestion.subject} · {dailyQuestion.topic}
                  </p>
                </div>
                <h2 className="mt-2 text-lg font-bold leading-snug">{dailyQuestion.prompt}</h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {dailyQuestion.options.map((opt, idx) => {
                    const isPicked = dailyAnswered === idx;
                    const isCorrect = idx === dailyQuestion.correctIndex;
                    let cls = 'border-black/10 bg-[#F2F3F5] hover:border-black/30 dark:border-white/10 dark:bg-[#16181C]';
                    if (dailyAnswered !== null) {
                      if (isCorrect) cls = 'border-emerald-600 bg-emerald-500/15';
                      else if (isPicked) cls = 'border-red-500 bg-red-500/15';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={dailyAnswered !== null}
                        onClick={() => {
                          setDailyAnswered(idx);
                          handleRecordAnswer(dailyQuestion, idx);
                        }}
                        className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${cls}`}
                      >
                        <span className="mr-2 font-mono text-xs opacity-55">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {dailyAnswered !== null && (
                  <p className="mt-3 text-xs font-medium text-[#16181C]/75 dark:text-[#F2F3F5]/75">
                    {dailyQuestion.explanation}
                  </p>
                )}
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">{t(lang, 'yourProgress')}</h2>
                  <button
                    type="button"
                    onClick={() => setView('mistakes')}
                    className="text-xs font-semibold underline opacity-75 hover:opacity-100"
                  >
                    {t(lang, 'navMistakes')} ({mistakes.length})
                  </button>
                </div>
                <div className="mt-5 flex h-28 items-end gap-2.5">
                  {chartPoints.map((pct, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                      <span className="font-mono text-[10px] opacity-60 tabular-nums">{pct}%</span>
                      <div
                        className="w-full rounded-t-lg bg-[#16181C] dark:bg-[#B9FF54] transition-all"
                        style={{ height: `${Math.max(12, pct)}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Quick Subject Access */}
            <section>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Subjects</h2>
                <button type="button" onClick={() => setView('courses')} className="text-xs font-bold underline">
                  View all 60+ problems
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {SUBJECTS.map((subj) => {
                  const count = questions.filter((q) => q.subject === subj).length;
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        setCoursesInitialSubject(subj);
                        setView('courses');
                      }}
                      className="rounded-2xl border border-black/8 bg-white p-4 text-left transition-colors hover:border-[#16181C] dark:border-white/10 dark:bg-[#1F2228] dark:hover:border-[#B9FF54]"
                    >
                      <p className="text-sm font-bold">{subj}</p>
                      <p className="mt-1 font-mono text-xs opacity-55 tabular-nums">{count} tasks</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Study Plan + Live Online Classes */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
                <h2 className="text-lg font-bold">{t(lang, 'studyPlan')}</h2>
                <p className="mt-1 text-xs opacity-60">Target exam date: {user.examDate}</p>
                <div className="mt-4 divide-y divide-black/8 dark:divide-white/10">
                  {studyPlan.map((step, i) => (
                    <div key={step.phase} className="flex items-start justify-between gap-4 py-3.5">
                      <div>
                        <p className="text-sm font-bold">0{i + 1}. {step.phase}</p>
                        <p className="mt-0.5 text-xs opacity-70">{step.focus}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums opacity-70">
                        {step.weeksLabel} · {step.dailyMinutes}m/day
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
                <h2 className="text-lg font-bold">{t(lang, 'liveClasses')}</h2>
                <div className="mt-4 space-y-3">
                  {LIVE_CLASSES.map((cls) => {
                    const joined = rsvps.includes(cls.id);
                    return (
                      <div key={cls.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F2F3F5] p-4 dark:bg-[#16181C]">
                        <div>
                          <p className="text-xs opacity-55">{cls.subject} · {cls.schedule}</p>
                          <p className="text-sm font-bold">{cls.title}</p>
                          <p className="text-xs opacity-65">{cls.teacher} · {cls.seatsLeft} seats left</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setRsvps((prev) => (prev.includes(cls.id) ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]))
                          }
                          className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                            joined ? 'bg-[#16181C] text-[#F2F3F5] dark:bg-[#F2F3F5] dark:text-[#16181C]' : 'bg-[#B9FF54] text-[#16181C]'
                          }`}
                        >
                          {joined ? 'Reserved' : 'Reserve seat'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {view === 'courses' && (
          <CoursesView
            language={lang}
            plan={user.plan}
            questions={questions}
            videoLessons={videoLessons}
            favorites={favorites}
            onToggleFavorite={(id) =>
              setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
            }
            onSaveNote={handleSaveNote}
            onRecordAnswer={handleRecordAnswer}
            onAskAi={handleAskAi}
            onOpenUpgrade={() => setView('pricing')}
            initialSubject={coursesInitialSubject}
          />
        )}

        {(view === 'mock_exam' || view === 'mistakes') && (
          <MockExamView
            language={lang}
            plan={user.plan}
            questions={questions}
            mistakes={mistakes}
            initialMode={view === 'mistakes' ? 'mistakes' : 'exam'}
            onCompleteExam={({ subject, score, total, durationSec, wrong }) => {
              earnXp(score * 12);
              setAttempts((prev) => [
                { id: `mock-${Date.now()}`, subject, mode: 'mock_exam', score, total, durationSec, createdAt: new Date().toISOString() },
                ...prev.slice(0, 49),
              ]);
              if (wrong.length > 0) {
                setMistakes((prev) => {
                  const ids = new Set(wrong.map((w) => w.questionId));
                  return [...wrong, ...prev.filter((m) => !ids.has(m.questionId))];
                });
              }
            }}
            onClearMistake={(qId) => setMistakes((prev) => prev.filter((m) => m.questionId !== qId))}
            onAskAi={handleAskAi}
            onOpenUpgrade={() => setView('pricing')}
          />
        )}

        {view === 'ai_tutor' && (
          <AiWorkspaceView
            mode="tutor"
            plan={user.plan}
            language={lang}
            prefillPrompt={aiPrefill?.prompt}
            prefillSubject={aiPrefill?.subject}
            onConsumePrefill={() => setAiPrefill(null)}
            onSaveNote={handleSaveNote}
            onOpenUpgrade={() => setView('pricing')}
          />
        )}

        {view === 'mentor' && (
          <AiWorkspaceView
            mode="mentor"
            plan={user.plan}
            language={lang}
            prefillPrompt={aiPrefill?.prompt}
            prefillSubject={aiPrefill?.subject}
            onConsumePrefill={() => setAiPrefill(null)}
            onSaveNote={handleSaveNote}
            onOpenUpgrade={() => setView('pricing')}
          />
        )}

        {view === 'library' && (
          <LibraryView language={lang} onSaveNote={handleSaveNote} />
        )}

        {view === 'community' && (
          <CommunityView
            language={lang}
            userXp={user.xp}
            userStreak={user.streak}
            userName={user.displayName}
            assignments={assignments}
            onSubmitAssignment={(data) => {
              const sub: AssignmentSubmission = {
                id: `hw-${Date.now()}`,
                ownerId: user.uid,
                studentName: user.displayName,
                subject: data.subject,
                promptTitle: data.promptTitle,
                answerText: data.answerText,
                status: 'pending',
                createdAt: new Date().toISOString(),
              };
              setAssignments((prev) => [sub, ...prev]);
              earnXp(25);
            }}
          />
        )}

        {view === 'pricing' && (
          <div className="space-y-8">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight">{t(lang, 'pricingTitle')}</h1>
              <p className="mt-2 text-sm text-[#16181C]/70 dark:text-[#F2F3F5]/70">
                {t(lang, 'pricingSubtitle')}
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs">
                <span className="opacity-65">{t(lang, 'currencySetting')}:</span>
                <select
                  aria-label="Pricing currency"
                  value={user.currency}
                  onChange={(e) => updateUserProfile({ currency: e.target.value })}
                  className="rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-white/15 dark:bg-[#1F2228]"
                >
                  {['UZS', 'RUB', 'USD', 'KZT', 'EUR', 'GBP', 'TRY', 'AED', 'CNY', 'INR'].map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Strictly 3 tiers: Regular, Pro, Ultra (NO Full Exam tier!) */}
            <div className="grid gap-6 md:grid-cols-3 items-stretch">
              {[
                {
                  id: 'regular' as PlanTier,
                  title: t(lang, 'planRegular'),
                  price: 0,
                  desc: 'Core self-paced preparation without AI assistant.',
                  features: [
                    '60+ 3-stage interactive problems',
                    'Video lessons & formula handbook',
                    'Flashcards, literary glossary & audio',
                    'Timed mock exam & mistake log',
                    'Daily challenge, XP & leaderboard',
                  ],
                  highlight: false,
                },
                {
                  id: 'pro' as PlanTier,
                  title: t(lang, 'planPro'),
                  price: siteConfig.proPriceUsd,
                  desc: 'Everything in Regular plus Gemini AI Tutor and live search.',
                  features: [
                    'Everything in Regular',
                    'Gemini AI Tutor step-by-step help',
                    'Google Search live admissions news',
                    'Semantic search on saved notes',
                    'Teacher homework review & reports',
                  ],
                  highlight: true,
                },
                {
                  id: 'ultra' as PlanTier,
                  title: t(lang, 'planUltra'),
                  price: siteConfig.ultraPriceUsd,
                  desc: 'Everything in Pro plus calm 1-on-1 Personal Mentor workspace.',
                  features: [
                    'Everything in Pro',
                    'Dedicated Personal Mentor (Claude-style)',
                    'Deep structured reasoning walkthroughs',
                    'Priority live online classes access',
                    'Voice narration & 24/7 study roadmap',
                  ],
                  highlight: false,
                },
              ].map((tier) => {
                const isCurrent = user.plan === tier.id;
                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col rounded-2xl border p-6 ${
                      tier.highlight
                        ? 'border-[#16181C] bg-[#16181C] text-[#F2F3F5] dark:border-[#B9FF54]'
                        : 'border-black/10 bg-white dark:border-white/10 dark:bg-[#1F2228]'
                    }`}
                  >
                    <h2 className="text-xl font-bold">{tier.title}</h2>
                    <p className={`mt-1.5 text-xs ${tier.highlight ? 'text-[#F2F3F5]/70' : 'opacity-65'}`}>
                      {tier.desc}
                    </p>
                    <p className="mt-5 font-mono text-3xl font-bold tabular-nums">
                      {tier.price === 0 ? t(lang, 'freeLabel') : formatPrice(tier.price, user.currency)}
                      {tier.price > 0 && <span className="ml-1 text-xs font-sans font-normal opacity-70">{t(lang, 'perMonth')}</span>}
                    </p>
                    <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                      {tier.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <Check className={`mt-0.5 h-4 w-4 shrink-0 ${tier.highlight ? 'text-[#B9FF54]' : ''}`} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={isCurrent || tier.id === 'regular'}
                      onClick={() => tier.id !== 'regular' && setCheckoutPlan(tier.id)}
                      className={`mt-7 w-full rounded-xl py-3 text-sm font-bold transition-transform hover:brightness-95 disabled:opacity-50 ${
                        tier.highlight || tier.id === 'ultra'
                          ? 'bg-[#B9FF54] text-[#16181C]'
                          : 'border border-black/15 dark:border-white/15'
                      }`}
                    >
                      {isCurrent ? t(lang, 'currentPlan') : tier.id === 'regular' ? t(lang, 'freeLabel') : t(lang, 'choosePlan')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'profile' && (
          <ProfileView
            user={user}
            darkMode={darkMode}
            onToggleTheme={setDarkMode}
            onUpdateProfile={updateUserProfile}
            notes={notes}
            onAddNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            attempts={attempts}
            mistakes={mistakes}
            onAskAi={handleAskAi}
            onOpenUpgrade={() => setView('pricing')}
            onOpenAdmin={() => setView('admin')}
            onStaffUnlocked={(role, phone, displayName) => {
              updateUserProfile({
                role,
                phone,
                ...(displayName ? { displayName } : {}),
              });
            }}
            onSignOut={handleSignOut}
          />
        )}

        {view === 'admin' && (
          <AdminStudioView
            user={user}
            siteConfig={siteConfig}
            onSaveSiteConfig={(cfg) => {
              setSiteConfig(cfg);
              setDoc(doc(db, 'siteConfig', 'main'), { ...cfg, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => undefined);
            }}
            onAddLesson={(lesson) => {
              const id = `l-${Date.now()}`;
              setVideoLessons((prev) => [{ id, ...lesson }, ...prev]);
              setDoc(doc(db, 'lessons', id), {
                title: lesson.title,
                subject: lesson.subject,
                duration: lesson.duration,
                theorySummary: lesson.theorySummary,
                authorEmail: user.email,
                createdAt: new Date().toISOString(),
              }).catch(() => undefined);
            }}
            onAddQuestion={(q) => {
              const id = `q-${Date.now()}`;
              setQuestions((prev) => [{ id, ...q }, ...prev]);
            }}
            assignments={assignments}
            onReviewAssignment={(id, grade, feedback) =>
              setAssignments((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'reviewed', grade, feedback } : a)))
            }
            questionsCount={questions.length}
            lessonsCount={videoLessons.length}
            onStaffUnlocked={(role, phone, displayName, email) => {
              updateUserProfile({
                role,
                phone,
                ...(displayName ? { displayName } : {}),
                ...(email ? { email, isGuest: false } : {}),
              });
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'telegram' && <TelegramMiniAppView onEarnXp={earnXp} />}

        {view === 'legal' && (
          <article className="mx-auto max-w-3xl rounded-2xl border border-black/8 bg-white p-8 space-y-5 dark:border-white/10 dark:bg-[#1F2228]">
            <h1 className="text-3xl font-bold">{t(lang, 'legalTitle')}</h1>
            <p className="text-sm leading-relaxed opacity-80">
              By using ORBit, students receive digital access to exam preparation courses, interactive 3-stage exercises, audio lessons, and (on Pro/Ultra subscriptions) AI-assisted explanations.
            </p>
            <h2 className="text-lg font-bold">Privacy & Data Protection</h2>
            <p className="text-sm leading-relaxed opacity-80">
              Account records, saved words, and practice results are isolated per authenticated user inside Firestore with role-based access control. We do not sell student emails, phone numbers, or Telegram handles to third parties.
            </p>
            <h2 className="text-lg font-bold">Subscriptions & Refunds</h2>
            <p className="text-sm leading-relaxed opacity-80">
              Plans are billed monthly in your selected currency (UZS, RUB, USD, EUR, KZT, and others). Subscriptions can be updated or canceled before the next billing cycle via your Profile or @ORBituz_agent support.
            </p>
          </article>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="no-print mt-12 border-t border-black/8 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-xs text-[#16181C]/60 sm:px-6 dark:text-[#F2F3F5]/60">
          <div className="flex flex-wrap items-center gap-5">
            <span className="font-bold text-[#16181C] dark:text-[#F2F3F5]">ORBit</span>
            <button type="button" onClick={() => setView('community')} className="hover:underline">{t(lang, 'navCommunity')}</button>
            <button type="button" onClick={() => setView('telegram')} className="hover:underline">{t(lang, 'navTelegram')}</button>
            <button type="button" onClick={() => setShowIntro(true)} className="hover:underline">Intro</button>
            {(isStaff || isStaffEmail) && (
              <button type="button" onClick={() => setView('admin')} className="hover:underline">{t(lang, 'navAdmin')}</button>
            )}
            <button type="button" onClick={() => setView('legal')} className="hover:underline">{t(lang, 'navLegal')}</button>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle color theme"
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-2.5 py-1.5 font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? t(lang, 'lightMode') : t(lang, 'darkMode')}</span>
            </button>
            <a href="https://t.me/ORBituz_agent" target="_blank" rel="noreferrer" className="hover:underline">
              @ORBituz_agent
            </a>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        language={lang}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onVerifiedSession={handleVerifiedSession}
      />

      {checkoutPlan && (
        <CheckoutModal
          open={Boolean(checkoutPlan)}
          plan={checkoutPlan}
          usdPrice={checkoutPlan === 'ultra' ? siteConfig.ultraPriceUsd : siteConfig.proPriceUsd}
          currency={user.currency}
          language={lang}
          onClose={() => setCheckoutPlan(null)}
          onSuccess={(newPlan) => {
            updateUserProfile({ plan: newPlan });
          }}
        />
      )}
    </div>
  );
}
