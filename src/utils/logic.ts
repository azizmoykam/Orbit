import type { CurrencyInfo, MistakeRecord, QuizAttempt, SubjectKey } from '../types';

export const CURRENCIES: Record<string, CurrencyInfo> = {
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', rate: 1 },
  UZS: { code: 'UZS', name: "Uzbek So'm", symbol: "so'm", rate: 12800 },
  RUB: { code: 'RUB', name: 'Russian Ruble', symbol: '₽', rate: 95 },
  KZT: { code: 'KZT', name: 'Kazakh Tenge', symbol: '₸', rate: 495 },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', rate: 0.92 },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', rate: 0.79 },
  TRY: { code: 'TRY', name: 'Turkish Lira', symbol: '₺', rate: 34.5 },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'AED', rate: 3.67 },
  JPY: { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rate: 152 },
  KRW: { code: 'KRW', name: 'Korean Won', symbol: '₩', rate: 1380 },
  CNY: { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', rate: 7.2 },
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', rate: 84 },
  UAH: { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', rate: 41 },
  BRL: { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', rate: 5.7 },
};

export function formatPrice(usdAmount: number, currencyCode: string): string {
  const info = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const converted = Math.round(usdAmount * info.rate);
  if (converted === 0) {
    return info.code === 'USD' ? '$0' : `0 ${info.symbol}`;
  }
  const formatted = new Intl.NumberFormat('en-US').format(converted).replace(/,/g, ' ');
  if (info.code === 'USD' || info.code === 'EUR' || info.code === 'GBP' || info.code === 'JPY' || info.code === 'KRW' || info.code === 'CNY' || info.code === 'INR') {
    return `${info.symbol}${formatted}`;
  }
  return `${formatted} ${info.symbol}`;
}

export function detectCurrencyFromTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Tashkent') || tz.includes('Samarkand')) return 'UZS';
    if (tz.includes('Moscow') || tz.includes('Novosibirsk') || tz.includes('Yekaterinburg') || tz.includes('Vladivostok')) return 'RUB';
    if (tz.includes('Almaty') || tz.includes('Astana') || tz.includes('Aqtau')) return 'KZT';
    if (tz.includes('Istanbul')) return 'TRY';
    if (tz.includes('Dubai')) return 'AED';
    if (tz.includes('London')) return 'GBP';
    if (tz.includes('Tokyo')) return 'JPY';
    if (tz.includes('Seoul')) return 'KRW';
    if (tz.includes('Shanghai') || tz.includes('Beijing')) return 'CNY';
    if (tz.includes('Kolkata')) return 'INR';
    if (tz.includes('Kyiv') || tz.includes('Kiev')) return 'UAH';
    if (tz.includes('Sao_Paulo')) return 'BRL';
    if (tz.startsWith('Europe/')) return 'EUR';
  } catch {
    // Fallback below
  }
  return 'USD';
}

export function calculateDiscountedUsd(baseUsd: number, promoCode: string): { finalUsd: number; applied: boolean } {
  const normalized = promoCode.trim().toUpperCase();
  if (normalized === 'ORBIT10') {
    return { finalUsd: Math.round(baseUsd * 0.9 * 100) / 100, applied: true };
  }
  if (normalized === 'ORBIT20') {
    return { finalUsd: Math.round(baseUsd * 0.8 * 100) / 100, applied: true };
  }
  return { finalUsd: baseUsd, applied: false };
}

export function validateLuhn(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidUzRegionalCard(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  return digits.length === 16 && ['8600', '9860', '5614', '6262'].some((p) => digits.startsWith(p));
}

export function detectCardNetwork(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.startsWith('8600') || digits.startsWith('5614')) return 'Uzcard / Anorbank';
  if (digits.startsWith('9860')) return 'Humo';
  if (digits.startsWith('6262')) return 'Anorbank';
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  return 'Card';
}

export function formatCardNumber(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export function getDailyQuestionIndex(totalQuestions: number, dateStr?: string): number {
  if (totalQuestions <= 0) return 0;
  const iso = dateStr || new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < iso.length; i++) {
    hash = (hash * 31 + iso.charCodeAt(i)) >>> 0;
  }
  return hash % totalQuestions;
}

export function computeWeakTopics(
  mistakes: MistakeRecord[]
): Array<{ subject: SubjectKey; topic: string; count: number }> {
  const map = new Map<string, { subject: SubjectKey; topic: string; count: number }>();
  for (const m of mistakes) {
    const key = `${m.subject}::${m.topic}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { subject: m.subject, topic: m.topic, count: 1 });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function computeAverageAccuracy(attempts: QuizAttempt[]): number {
  if (attempts.length === 0) return 0;
  let totalCorrect = 0;
  let totalQuestions = 0;
  for (const a of attempts) {
    totalCorrect += a.score;
    totalQuestions += a.total;
  }
  if (totalQuestions === 0) return 0;
  return Math.round((totalCorrect / totalQuestions) * 100);
}

export interface StudyMilestone {
  phase: string;
  weeksLabel: string;
  focus: string;
  dailyMinutes: number;
}

export function buildStudyPlan(examDateStr: string, weakSubjects: string[], todayStr?: string): StudyMilestone[] {
  const now = todayStr ? new Date(todayStr) : new Date();
  const target = new Date(examDateStr);
  const diffDays = Math.max(7, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const totalWeeks = Math.max(1, Math.round(diffDays / 7));
  const priority = weakSubjects[0] || 'Mathematics';
  const secondary = weakSubjects[1] || 'English';

  const w1 = Math.max(1, Math.round(totalWeeks * 0.4));
  const w2 = Math.max(1, Math.round(totalWeeks * 0.35));
  const w3 = Math.max(1, totalWeeks - w1 - w2);

  return [
    {
      phase: 'Foundation & Theory',
      weeksLabel: `${w1} wk`,
      focus: `3-stage theory mastery in ${priority} and formula review`,
      dailyMinutes: diffDays < 30 ? 90 : 45,
    },
    {
      phase: 'Guided Practice & Error Review',
      weeksLabel: `${w2} wk`,
      focus: `Solve Together sets + targeted drill on ${secondary} mistakes`,
      dailyMinutes: diffDays < 30 ? 110 : 60,
    },
    {
      phase: 'Timed Mock Simulations',
      weeksLabel: `${w3} wk`,
      focus: 'Timed exam pacing, past papers, and final weak-topic sweeps',
      dailyMinutes: diffDays < 30 ? 120 : 75,
    },
  ];
}

export function computeBadges(params: { xp: number; streak: number; attemptsCount: number; savedNotesCount: number }): Array<{ id: string; title: string; earned: boolean; requirement: string }> {
  return [
    { id: 'first_step', title: 'First Launch', earned: params.attemptsCount >= 1 || params.xp >= 20, requirement: 'Complete 1 quiz' },
    { id: 'streak_3', title: '3-Day Orbit', earned: params.streak >= 3, requirement: '3 days streak' },
    { id: 'streak_7', title: '7-Day Focus', earned: params.streak >= 7, requirement: '7 days streak' },
    { id: 'xp_250', title: 'Scholar 250', earned: params.xp >= 250, requirement: 'Reach 250 XP' },
    { id: 'xp_1000', title: 'Top 5% Candidate', earned: params.xp >= 1000, requirement: 'Reach 1,000 XP' },
    { id: 'curator', title: 'Note Curator', earned: params.savedNotesCount >= 3, requirement: 'Save 3 words/notes' },
  ];
}

export function generateCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

export function calculateStreakUpdate(lastActiveDate: string, currentStreak: number, todayIso: string): number {
  if (lastActiveDate === todayIso) return currentStreak || 1;
  const last = new Date(lastActiveDate);
  const today = new Date(todayIso);
  const diffDays = Math.round((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return currentStreak + 1;
  return 1;
}
