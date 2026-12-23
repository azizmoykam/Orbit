import { useEffect, useState, type FormEvent } from 'react';
import { X, ExternalLink, Send, CheckCircle2, RefreshCw } from 'lucide-react';
import { t } from '../i18n/translations';
import type { UserRole } from '../types';

interface AuthModalProps {
  open: boolean;
  language: string;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onVerifiedSession: (info: { displayName: string; email: string; phone: string; telegramUsername: string; role: UserRole; authProvider: 'telegram' | 'email' }) => void;
}

const DEFAULT_BOT_LINK = 'https://t.me/ORBituz_agent';

export function AuthModal({ open, language, onClose, onGoogleLogin, onVerifiedSession }: AuthModalProps) {
  const [tab, setTab] = useState<'telegram' | 'email'>('telegram');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Telegram OTP state
  const [tgPhone, setTgPhone] = useState('');
  const [tgUsername, setTgUsername] = useState('');
  const [otpKey, setOtpKey] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [deepLink, setDeepLink] = useState(DEFAULT_BOT_LINK);
  const [tgMode, setTgMode] = useState<'idle' | 'preview' | 'awaiting_bot_start' | 'telegram'>('idle');
  const [tgDelivered, setTgDelivered] = useState(false);
  const [codeSent, setCodeSent] = useState(false);

  // Email sign-in state (also unlocks Admin/Owner panel when email + matching phone match)
  const [emailName, setEmailName] = useState('');
  const [emailAddr, setEmailAddr] = useState('');
  const [emailPhone, setEmailPhone] = useState('');

  useEffect(() => {
    if (!open || tab !== 'telegram' || !codeSent || !otpKey || tgMode !== 'awaiting_bot_start' || tgDelivered) {
      return;
    }
    let cancelled = false;
    const intervalId = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/auth/telegram/status?key=${encodeURIComponent(otpKey)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.expired) {
          setTgMode('idle');
          setCodeSent(false);
          setError('Code expired. Please request a new code.');
          return;
        }
        if (data.deepLink) setDeepLink(data.deepLink);
        if (data.botError === 'invalid_token') {
          setInfo('');
          setError(
            language === 'ru'
              ? 'Telegram отклонил токен бота. Обновите TELEGRAM_BOT_TOKEN из @BotFather в Settings > Secrets.'
              : language === 'uz'
                ? 'Telegram bot tokenini rad etdi. Settings > Secrets bo‘limida TELEGRAM_BOT_TOKEN ni yangilang.'
                : 'Telegram rejected the bot token. Update TELEGRAM_BOT_TOKEN from @BotFather in Settings > Secrets.'
          );
          setTgMode('idle');
          return;
        }
        if (data.delivered) {
          setTgDelivered(true);
          setTgMode('telegram');
          setPreviewCode('');
          setInfo(
            language === 'ru'
              ? 'Код отправлен в @ORBituz_agent. Введите 6 цифр из Telegram.'
              : language === 'uz'
                ? 'Kod @ORBituz_agent botiga yuborildi. Telegramdagi 6 xonali kodni kiriting.'
                : 'Code delivered to @ORBituz_agent. Enter the 6-digit code from Telegram.'
          );
        }
      } catch {
        // Ignore transient network poll error
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [open, tab, codeSent, otpKey, tgMode, tgDelivered, language]);

  if (!open) return null;

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await onGoogleLogin();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const requestTelegramCode = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/telegram/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: tgPhone, telegramUsername: tgUsername }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not request code.');
        return;
      }
      setOtpKey(data.key);
      setDeepLink(data.deepLink || DEFAULT_BOT_LINK);
      setTgMode(data.mode || 'awaiting_bot_start');
      setTgDelivered(Boolean(data.delivered));
      setCodeSent(true);
      setPreviewCode(data.previewCode || '');
      if (data.botError === 'invalid_token') {
        setError(
          language === 'ru'
            ? 'Telegram отклонил токен бота. Обновите TELEGRAM_BOT_TOKEN из @BotFather в Settings > Secrets.'
            : language === 'uz'
              ? 'Telegram bot tokenini rad etdi. Settings > Secrets bo‘limida TELEGRAM_BOT_TOKEN ni yangilang.'
              : 'Telegram rejected the bot token. Update TELEGRAM_BOT_TOKEN from @BotFather in Settings > Secrets.'
        );
        setTgMode('idle');
      } else if (data.delivered) {
        setInfo(
          language === 'ru'
            ? 'Код отправлен в @ORBituz_agent. Введите 6 цифр из Telegram.'
            : language === 'uz'
              ? 'Kod @ORBituz_agent botiga yuborildi. Telegramdagi 6 xonali kodni kiriting.'
              : 'Verification code sent to @ORBituz_agent in Telegram.'
        );
      } else if (data.mode === 'awaiting_bot_start') {
        setInfo(
          language === 'ru'
            ? 'Нажмите «Открыть @ORBituz_agent» и запустите бота — код сразу придёт в Telegram.'
            : language === 'uz'
              ? '«@ORBituz_agent ni ochish» tugmasini bosing va Start ni bosing — kod darhol Telegramga keladi.'
              : 'Tap Open @ORBituz_agent and press Start in Telegram — your code will arrive immediately.'
        );
      } else {
        setInfo(data.message || 'Verification code ready.');
      }
    } catch {
      setError('Network error requesting Telegram code.');
    } finally {
      setBusy(false);
    }
  };

  const verifyTelegramCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/telegram/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: otpKey, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid code.');
        return;
      }
      onVerifiedSession({
        displayName: data.user.telegramUsername ? `@${data.user.telegramUsername}` : data.user.phone || 'Telegram Student',
        email: '',
        phone: data.user.phone || '',
        telegramUsername: data.user.telegramUsername || '',
        role: data.user.role,
        authProvider: 'telegram',
      });
      onClose();
    } catch {
      setError('Failed to verify Telegram code.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const normEmail = emailAddr.trim().toLowerCase();
    if (!normEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    const cleanPhone = emailPhone.trim();
    if (cleanPhone) {
      setBusy(true);
      try {
        const res = await fetch('/api/auth/verify-staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normEmail, phone: cleanPhone }),
        });
        if (res.ok) {
          const data = await res.json();
          onVerifiedSession({
            displayName: data.displayName || emailName.trim() || normEmail.split('@')[0],
            email: normEmail,
            phone: cleanPhone,
            telegramUsername: '',
            role: data.role,
            authProvider: 'email',
          });
          onClose();
          return;
        }
      } catch {
        // Fall through to normal student sign-in on network error
      } finally {
        setBusy(false);
      }
    }

    onVerifiedSession({
      displayName: emailName.trim() || normEmail.split('@')[0],
      email: normEmail,
      phone: cleanPhone,
      telegramUsername: '',
      role: 'student',
      authProvider: 'email',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t(language, 'authTitle')}>
      <div className="orbit-fade-in relative w-full max-w-md rounded-2xl border border-black/10 bg-[#F2F3F5] p-6 text-[#16181C] dark:border-white/10 dark:bg-[#1F2228] dark:text-[#F2F3F5]">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(language, 'close')}
          className="absolute right-4 top-4 rounded-lg p-2 text-[#16181C]/60 transition-colors hover:bg-black/5 dark:text-[#F2F3F5]/60 dark:hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="pr-8 text-2xl font-bold tracking-tight">{t(language, 'authTitle')}</h2>
        <p className="mt-1.5 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">{t(language, 'authSubtitle')}</p>

        {/* Primary Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#B9FF54] px-4 py-3 text-sm font-bold text-[#16181C] transition-transform hover:brightness-95 active:scale-[0.99] disabled:opacity-60"
        >
          <span>{t(language, 'continueGoogle')}</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#16181C]/45 dark:text-[#F2F3F5]/45">
          <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
          <span>or</span>
          <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
        </div>

        {/* Auth mode tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/5 p-1 dark:bg-white/5" role="tablist">
          {(['telegram', 'email'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={tab === mode}
              onClick={() => {
                setTab(mode);
                setError('');
                setInfo('');
              }}
              className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === mode
                  ? 'bg-white text-[#16181C] dark:bg-[#16181C] dark:text-[#F2F3F5]'
                  : 'text-[#16181C]/60 hover:text-[#16181C] dark:text-[#F2F3F5]/60 dark:hover:text-[#F2F3F5]'
              }`}
            >
              {mode === 'telegram' ? t(language, 'tabTelegram') : t(language, 'tabEmail')}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-[#B9FF54]/20 px-3 py-2 text-xs font-medium text-[#16181C] dark:text-[#F2F3F5]">
            {tgDelivered && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-[#B9FF54]" />}
            <span>{info}</span>
          </p>
        )}

        {tab === 'telegram' && (
          <div className="mt-4 space-y-3">
            <a
              href={deepLink}
              target="_blank"
              rel="noreferrer"
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                codeSent && tgMode === 'awaiting_bot_start'
                  ? 'bg-[#229ED9] text-white hover:brightness-95'
                  : 'border border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t(language, 'openBotBtn')}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>

            {!codeSent ? (
              <form onSubmit={requestTelegramCode} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor="tg-phone">
                    {language === 'ru' ? 'Номер телефона' : language === 'uz' ? 'Telefon raqami' : 'Phone number'}
                  </label>
                  <input
                    id="tg-phone"
                    type="tel"
                    value={tgPhone}
                    onChange={(e) => setTgPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor="tg-user">
                    {language === 'ru' ? 'Telegram username (необязательно)' : language === 'uz' ? 'Telegram username (ixtiyoriy)' : 'Telegram username (optional)'}
                  </label>
                  <input
                    id="tg-user"
                    type="text"
                    value={tgUsername}
                    onChange={(e) => setTgUsername(e.target.value)}
                    placeholder="@username"
                    className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#16181C] px-4 py-2.5 text-sm font-semibold text-[#F2F3F5] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F2F3F5] dark:text-[#16181C]"
                >
                  {busy ? '...' : t(language, 'sendCodeBtn')}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyTelegramCode} className="space-y-3">
                {tgMode === 'awaiting_bot_start' && !tgDelivered && (
                  <p className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-[#16181C]/75 dark:border-white/10 dark:bg-[#16181C] dark:text-[#F2F3F5]/75">
                    {language === 'ru'
                      ? 'Ожидаем запуск @ORBituz_agent… Код придёт автоматически сразу после нажатия Start.'
                      : language === 'uz'
                        ? '@ORBituz_agent ishga tushishi kutilmoqda… Start tugmasini bosishingiz bilan kod keladi.'
                        : 'Waiting for you to tap Start in @ORBituz_agent… Your code will arrive automatically.'}
                  </p>
                )}
                {previewCode && tgMode === 'preview' && (
                  <p className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs font-mono dark:border-white/10 dark:bg-[#16181C]">
                    Preview code: <strong>{previewCode}</strong>
                  </p>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor="tg-code">
                    {language === 'ru' ? 'Код подтверждения' : language === 'uz' ? 'Tasdiqlash kodi' : 'Verification code'}
                  </label>
                  <input
                    id="tg-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={t(language, 'enterCodePlaceholder')}
                    className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.25em] outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCodeSent(false);
                      setOtpCode('');
                      setTgMode('idle');
                      setTgDelivered(false);
                      setPreviewCode('');
                      setDeepLink(DEFAULT_BOT_LINK);
                    }}
                    className="rounded-xl border border-black/15 px-3 py-2.5 text-xs font-semibold dark:border-white/15"
                  >
                    {t(language, 'previous')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void requestTelegramCode()}
                    aria-label="Resend code"
                    className="flex items-center justify-center rounded-xl border border-black/15 px-3 py-2.5 text-xs font-semibold dark:border-white/15"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="submit"
                    disabled={busy || otpCode.length < 6}
                    className="flex-1 rounded-xl bg-[#16181C] px-4 py-2.5 text-sm font-semibold text-[#F2F3F5] disabled:opacity-50 dark:bg-[#F2F3F5] dark:text-[#16181C]"
                  >
                    {busy ? '...' : t(language, 'verifyCodeBtn')}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {tab === 'email' && (
          <form onSubmit={handleEmailSignIn} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="email-name">
                {language === 'ru' ? 'Имя' : language === 'uz' ? 'Ism' : 'Full name'}
              </label>
              <input
                id="email-name"
                type="text"
                value={emailName}
                onChange={(e) => setEmailName(e.target.value)}
                placeholder={language === 'ru' ? 'Ваше имя' : language === 'uz' ? 'Ismingiz' : 'Your name'}
                className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="email-addr">Email</label>
              <input
                id="email-addr"
                type="email"
                required
                value={emailAddr}
                onChange={(e) => setEmailAddr(e.target.value)}
                placeholder="student@example.com"
                className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="email-phone">
                {language === 'ru' ? 'Номер телефона (необязательно)' : language === 'uz' ? 'Telefon raqami (ixtiyoriy)' : 'Phone number (optional)'}
              </label>
              <input
                id="email-phone"
                type="tel"
                value={emailPhone}
                onChange={(e) => setEmailPhone(e.target.value)}
                placeholder="+998 33 ..."
                className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#16181C] px-4 py-2.5 text-sm font-semibold text-[#F2F3F5] disabled:opacity-50 dark:bg-[#F2F3F5] dark:text-[#16181C]"
            >
              {busy ? '...' : t(language, 'signIn')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
