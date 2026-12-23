export type PlanTier = 'regular' | 'pro' | 'ultra';
export type UserRole = 'student' | 'admin' | 'owner';
export type AppView =
  | 'dashboard'
  | 'courses'
  | 'mock_exam'
  | 'mistakes'
  | 'ai_tutor'
  | 'mentor'
  | 'library'
  | 'community'
  | 'pricing'
  | 'profile'
  | 'admin'
  | 'telegram'
  | 'legal';

export type SubjectKey =
  | 'Mathematics'
  | 'Physics'
  | 'English'
  | 'History'
  | 'Biology'
  | 'Literature';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  telegramUsername: string;
  role: UserRole;
  plan: PlanTier;
  xp: number;
  streak: number;
  lastActiveDate: string;
  language: string;
  currency: string;
  examDate: string;
  isGuest?: boolean;
  authProvider?: 'google' | 'telegram' | 'email' | 'guest';
}

export interface QuestionItem {
  id: string;
  subject: SubjectKey;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  examTag: string;
  stageOneTheory: string;
  formula?: string;
  stageTwoSteps: string[];
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SavedNote {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: 'word' | 'problem' | 'formula' | 'note';
  subject: string;
  explanation?: string;
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  subject: string;
  mode: 'stage_quiz' | 'mock_exam' | 'daily' | 'mistake_review';
  score: number;
  total: number;
  durationSec: number;
  createdAt: string;
}

export interface MistakeRecord {
  questionId: string;
  subject: SubjectKey;
  topic: string;
  prompt: string;
  selectedOption: string;
  correctOption: string;
  explanation: string;
  timestamp: string;
}

export interface AssignmentSubmission {
  id: string;
  ownerId: string;
  studentName: string;
  subject: SubjectKey;
  promptTitle: string;
  answerText: string;
  status: 'pending' | 'reviewed';
  feedback?: string;
  grade?: number;
  createdAt: string;
}

export interface VideoLesson {
  id: string;
  title: string;
  subject: SubjectKey;
  teacher: string;
  duration: string;
  chapters: string[];
  theorySummary: string;
  thumbnail: string;
  videoUrl?: string;
  completed?: boolean;
}

export interface SiteConfig {
  heroTitle: string;
  heroSubtitle: string;
  announcement: string;
  proPriceUsd: number;
  ultraPriceUsd: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: Array<{ url: string; title?: string }>;
}

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  rate: number;
}
