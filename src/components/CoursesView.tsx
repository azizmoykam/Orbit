import { useState } from 'react';
import { Bookmark, CheckCircle2, ChevronRight, Play, Search, Sparkles, XCircle } from 'lucide-react';
import { t } from '../i18n/translations';
import { SUBJECTS } from '../data/questions';
import { VoicePlayer } from './VoicePlayer';
import type { PlanTier, QuestionItem, SubjectKey, VideoLesson } from '../types';

interface CoursesViewProps {
  language: string;
  plan: PlanTier;
  questions: QuestionItem[];
  videoLessons: VideoLesson[];
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSaveNote: (item: { title: string; content: string; category: 'word' | 'problem' | 'formula' | 'note'; subject: string; explanation?: string }) => void;
  onRecordAnswer: (question: QuestionItem, selectedIndex: number) => void;
  onAskAi: (questionText: string, subject: string) => void;
  onOpenUpgrade: () => void;
  initialSubject?: SubjectKey | 'All';
}

export function CoursesView({
  language,
  plan,
  questions,
  videoLessons,
  favorites,
  onToggleFavorite,
  onSaveNote,
  onRecordAnswer,
  onAskAi,
  onOpenUpgrade,
  initialSubject = 'All',
}: CoursesViewProps) {
  const [subTab, setSubTab] = useState<'stages' | 'videos' | 'archive'>('stages');
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey | 'All'>(initialSubject);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [revealedSteps, setRevealedSteps] = useState(1);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoLesson | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const filtered = questions.filter((q) => {
    const matchSubj = selectedSubject === 'All' || q.subject === selectedSubject;
    const matchSearch =
      !searchQuery.trim() ||
      q.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.examTag.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSubj && matchSearch;
  });

  const currentQuestion = filtered[activeIndex % Math.max(1, filtered.length)];

  const resetQuestionState = (nextIdx: number) => {
    setActiveIndex(nextIdx);
    setStage(1);
    setRevealedSteps(1);
    setSelectedOption(null);
    setSavedNotice('');
  };

  const handleSaveProblem = (q: QuestionItem) => {
    onSaveNote({
      title: `${q.subject}: ${q.topic}`,
      content: q.prompt,
      category: 'problem',
      subject: q.subject,
      explanation: `${q.stageOneTheory} ${q.explanation}`,
    });
    setSavedNotice(t(language, 'savedToNotes'));
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(idx);
    onRecordAnswer(currentQuestion, idx);
  };

  return (
    <div className="space-y-8">
      {/* Header & View Switcher */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t(language, 'navCourses')}</h1>
          <p className="mt-1 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
            {questions.length} interactive problems · 3-stage mastery method · {videoLessons.length} video lessons
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-black/5 p-1 dark:bg-white/5" role="tablist">
          {[
            { id: 'stages', label: '3-Stage Practice' },
            { id: 'videos', label: t(language, 'videoLessons') },
            { id: 'archive', label: t(language, 'pastExams') },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={subTab === item.id}
              onClick={() => setSubTab(item.id as 'stages' | 'videos' | 'archive')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === item.id
                  ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]'
                  : 'text-[#16181C]/65 hover:text-[#16181C] dark:text-[#F2F3F5]/65 dark:hover:text-[#F2F3F5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...SUBJECTS] as const).map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => {
                setSelectedSubject(subj);
                resetQuestionState(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedSubject === subj
                  ? 'bg-[#16181C] text-[#F2F3F5] dark:bg-[#B9FF54] dark:text-[#16181C]'
                  : 'bg-black/5 text-[#16181C]/70 hover:bg-black/10 dark:bg-white/5 dark:text-[#F2F3F5]/70 dark:hover:bg-white/10'
              }`}
            >
              {subj === 'All' ? t(language, 'allSubjects') : subj}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 opacity-45" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              resetQuestionState(0);
            }}
            placeholder={`${t(language, 'search')} topic or exam...`}
            className="w-full rounded-xl border border-black/10 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-[#16181C] dark:border-white/10 dark:bg-[#1F2228]"
          />
        </div>
      </div>

      {subTab === 'stages' && currentQuestion && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Question Queue Sidebar */}
          <aside className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filtered.map((q, idx) => {
              const isSelected = q.id === currentQuestion.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => resetQuestionState(idx)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#16181C] bg-white dark:border-[#B9FF54] dark:bg-[#1F2228]'
                      : 'border-black/8 bg-white/60 hover:bg-white dark:border-white/10 dark:bg-[#1F2228]/50 dark:hover:bg-[#1F2228]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                      {String(idx + 1).padStart(2, '0')} · {q.subject} · {q.difficulty}
                    </span>
                    {favorites.includes(q.id) && <Bookmark className="h-3.5 w-3.5 fill-current text-[#16181C] dark:text-[#B9FF54]" />}
                  </div>
                  <p className="mt-1 text-sm font-semibold line-clamp-1">{q.topic}</p>
                </button>
              );
            })}
          </aside>

          {/* Main 3-Stage Interactive Deck */}
          <section className="lg:col-span-8 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/10 dark:bg-[#1F2228]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4 dark:border-white/10">
              <div>
                <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  {activeIndex + 1} / {filtered.length} · {currentQuestion.subject} · {currentQuestion.examTag} · {currentQuestion.difficulty}
                </p>
                <h2 className="mt-0.5 text-xl font-bold">{currentQuestion.topic}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(currentQuestion.id)}
                  aria-label={t(language, 'bookmark')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    favorites.includes(currentQuestion.id)
                      ? 'border-[#16181C] bg-[#16181C] text-[#F2F3F5] dark:border-[#B9FF54] dark:bg-[#B9FF54] dark:text-[#16181C]'
                      : 'border-black/10 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5'
                  }`}
                >
                  {favorites.includes(currentQuestion.id) ? 'Saved' : t(language, 'bookmark')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveProblem(currentQuestion)}
                  className="rounded-lg border border-black/10 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
                >
                  {t(language, 'saveNote')}
                </button>
              </div>
            </div>

            {savedNotice && (
              <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-[#B9FF54]">{savedNotice}</p>
            )}

            {/* 3-Stage Stepper */}
            <div className="mt-5 grid grid-cols-3 gap-2" role="tablist">
              {[
                { n: 1 as const, label: t(language, 'stage1') },
                { n: 2 as const, label: t(language, 'stage2') },
                { n: 3 as const, label: t(language, 'stage3') },
              ].map((st) => (
                <button
                  key={st.n}
                  type="button"
                  role="tab"
                  aria-selected={stage === st.n}
                  onClick={() => setStage(st.n)}
                  className={`rounded-xl px-3 py-2.5 text-xs font-bold transition-colors text-left ${
                    stage === st.n
                      ? 'bg-[#B9FF54] text-[#16181C]'
                      : 'bg-black/5 text-[#16181C]/70 hover:bg-black/10 dark:bg-white/5 dark:text-[#F2F3F5]/70'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Stage Content */}
            <div className="mt-6 min-h-[240px]">
              {stage === 1 && (
                <div className="orbit-fade-in space-y-5">
                  <p className="text-base leading-relaxed text-[#16181C]/85 dark:text-[#F2F3F5]/85">
                    {currentQuestion.stageOneTheory}
                  </p>
                  {currentQuestion.formula && (
                    <div className="rounded-xl bg-[#F2F3F5] p-5 font-mono text-base font-medium text-[#16181C] dark:bg-[#16181C] dark:text-[#B9FF54]">
                      {currentQuestion.formula}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <VoicePlayer
                      title={t(language, 'listen')}
                      text={`${currentQuestion.topic}. ${currentQuestion.stageOneTheory}`}
                      lang={language}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => setStage(2)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#16181C] px-5 py-2.5 text-xs font-bold text-[#F2F3F5] dark:bg-[#F2F3F5] dark:text-[#16181C]"
                    >
                      <span>{t(language, 'stage2')}</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {stage === 2 && (
                <div className="orbit-fade-in space-y-4">
                  <p className="text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
                    Walk through the reasoning one line at a time before taking the quiz.
                  </p>
                  <ol className="space-y-3">
                    {currentQuestion.stageTwoSteps.slice(0, revealedSteps).map((step, i) => (
                      <li
                        key={i}
                        className="orbit-fade-in flex items-start gap-3 rounded-xl bg-[#F2F3F5] p-4 text-sm dark:bg-[#16181C]"
                      >
                        <span className="font-mono text-xs font-bold text-[#16181C]/50 dark:text-[#B9FF54]">
                          0{i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="flex flex-wrap gap-3 pt-2">
                    {revealedSteps < currentQuestion.stageTwoSteps.length ? (
                      <button
                        type="button"
                        onClick={() => setRevealedSteps((s) => s + 1)}
                        className="rounded-xl bg-[#B9FF54] px-5 py-2.5 text-xs font-bold text-[#16181C]"
                      >
                        {t(language, 'revealStep')} ({revealedSteps}/{currentQuestion.stageTwoSteps.length})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStage(3)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#B9FF54] px-5 py-2.5 text-xs font-bold text-[#16181C]"
                      >
                        <span>{t(language, 'stage3')}</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {stage === 3 && (
                <div className="orbit-fade-in space-y-5">
                  <h3 className="text-lg font-semibold leading-snug">{currentQuestion.prompt}</h3>
                  <div className="grid gap-2.5">
                    {currentQuestion.options.map((opt, idx) => {
                      const answered = selectedOption !== null;
                      const isCorrect = idx === currentQuestion.correctIndex;
                      const isChosen = idx === selectedOption;
                      let style = 'border-black/10 bg-[#F2F3F5] hover:border-black/30 dark:border-white/10 dark:bg-[#16181C]';
                      if (answered) {
                        if (isCorrect) style = 'border-emerald-600 bg-emerald-500/12 text-[#16181C] dark:text-[#F2F3F5]';
                        else if (isChosen) style = 'border-red-500 bg-red-500/12 text-[#16181C] dark:text-[#F2F3F5]';
                        else style = 'border-black/5 opacity-55 dark:border-white/5';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleSelectOption(idx)}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${style}`}
                        >
                          <span>
                            <span className="mr-2 font-mono text-xs opacity-60">{String.fromCharCode(65 + idx)}.</span>
                            {opt}
                          </span>
                          {answered && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-[#B9FF54]" />}
                          {answered && isChosen && !isCorrect && <XCircle className="h-4 w-4 shrink-0 text-red-500" />}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption !== null && (
                    <div className="orbit-fade-in space-y-3 rounded-xl bg-[#F2F3F5] p-4 dark:bg-[#16181C]">
                      <p className="text-xs font-bold">
                        {selectedOption === currentQuestion.correctIndex ? t(language, 'correctAnswer') : t(language, 'incorrectAnswer')}
                      </p>
                      <p className="text-sm text-[#16181C]/80 dark:text-[#F2F3F5]/80">{currentQuestion.explanation}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (plan === 'regular') onOpenUpgrade();
                            else onAskAi(`Explain this problem step by step: ${currentQuestion.prompt}. Official answer: ${currentQuestion.options[currentQuestion.correctIndex]}`, currentQuestion.subject);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{plan === 'regular' ? 'Explain with AI (Pro)' : t(language, 'explainWithAI')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetQuestionState((activeIndex + 1) % filtered.length)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#B9FF54] px-4 py-1.5 text-xs font-bold text-[#16181C]"
                        >
                          <span>{t(language, 'next')}</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {subTab === 'videos' && (
        <div className="space-y-6">
          {activeVideo && (
            <div className="rounded-2xl border border-black/10 bg-[#16181C] p-6 text-[#F2F3F5]">
              <div className="grid gap-6 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 overflow-hidden rounded-xl bg-black aspect-video relative">
                  <img
                    src={activeVideo.thumbnail}
                    alt={activeVideo.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-75"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-5">
                    <p className="text-xs text-[#B9FF54]">{activeVideo.subject} · {activeVideo.duration}</p>
                    <h3 className="mt-1 text-xl font-bold">{activeVideo.title}</h3>
                    <div className="mt-3">
                      <VoicePlayer
                        title={`Play Lecture Summary · ${activeVideo.teacher}`}
                        text={`${activeVideo.title}. ${activeVideo.theorySummary}`}
                        darkSurface
                        lang={language}
                      />
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-5 space-y-4">
                  <p className="text-sm text-[#F2F3F5]/80">{activeVideo.theorySummary}</p>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#F2F3F5]/55">Lesson chapters</p>
                    {activeVideo.chapters.map((ch, idx) => (
                      <div key={idx} className="rounded-lg bg-white/5 px-3 py-2 text-xs font-mono">{ch}</div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(null)}
                    className="rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold hover:bg-white/10"
                  >
                    {t(language, 'close')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {videoLessons
              .filter((v) => selectedSubject === 'All' || v.subject === selectedSubject)
              .map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveVideo(v)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-black/8 bg-white text-left transition-transform hover:-translate-y-0.5 dark:border-white/10 dark:bg-[#1F2228]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/10">
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#B9FF54] text-[#16181C]">
                        <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                      </span>
                    </div>
                  </div>
                  <div className="p-4 flex-1">
                    <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                      {v.subject} · {v.duration}
                    </p>
                    <h3 className="mt-1 text-sm font-bold leading-snug">{v.title}</h3>
                    <p className="mt-1 text-xs text-[#16181C]/60 dark:text-[#F2F3F5]/60">{v.teacher}</p>
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}

      {subTab === 'archive' && (
        <div className="divide-y divide-black/8 rounded-2xl border border-black/8 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#1F2228]">
          {filtered.map((q, idx) => (
            <div key={q.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">
                  {q.examTag} · {q.subject} · {q.topic} · {q.difficulty}
                </p>
                <p className="mt-1 text-sm font-semibold">{q.prompt}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubTab('stages');
                  resetQuestionState(idx);
                }}
                className="shrink-0 rounded-xl bg-black/5 px-4 py-2 text-xs font-bold hover:bg-[#B9FF54] hover:text-[#16181C] dark:bg-white/10 transition-colors"
              >
                Open 3 stages
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
