import { useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { t } from '../i18n/translations';
import { calculateDiscountedUsd, formatPrice } from '../utils/logic';
import type { PlanTier } from '../types';

interface CheckoutModalProps {
  open: boolean;
  plan: Exclude<PlanTier, 'regular'>;
  usdPrice: number;
  currency: string;
  language: string;
  onClose: () => void;
  onSuccess: (plan: Exclude<PlanTier, 'regular'>, receipt: { receiptId: string; provider: string; amount: number; currency: string; mode: string }) => void;
}

const PROVIDERS = [
  { id: 'uzcard', label: 'Uzcard', hint: 'UZ national card' },
  { id: 'humo', label: 'Humo', hint: 'UZ contactless card' },
  { id: 'anorbank', label: 'Anorbank', hint: 'Digital bank card' },
  { id: 'visa', label: 'Visa', hint: 'International card' },
  { id: 'mastercard', label: 'Mastercard', hint: 'International card' },
  { id: 'click', label: 'Click', hint: 'Mobile wallet' },
  { id: 'payme', label: 'Payme', hint: 'Mobile wallet' },
] as const;

export function CheckoutModal({ open, plan, usdPrice, currency, language, onClose, onSuccess }: CheckoutModalProps) {
  const [provider, setProvider] = useState<string>('uzcard');
  const [promoCode, setPromoCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<{ receiptId: string; amount: number; symbol: string; mode: string } | null>(null);

  if (!open) return null;

  const selectedMeta = PROVIDERS.find((p) => p.id === provider) || PROVIDERS[0];
  const { finalUsd, applied } = calculateDiscountedUsd(usdPrice, promoCode);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, currency, provider, promoCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Plan activation failed.');
        return;
      }
      setReceipt({
        receiptId: data.receiptId,
        amount: data.amount,
        symbol: data.symbol,
        mode: data.mode,
      });
      onSuccess(plan, {
        receiptId: data.receiptId,
        provider,
        amount: data.amount,
        currency: data.currency,
        mode: data.mode,
      });
    } catch {
      setError('Network error activating plan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t(language, 'checkoutTitle')}>
      <div className="orbit-fade-in relative w-full max-w-lg rounded-2xl border border-black/10 bg-[#F2F3F5] p-6 text-[#16181C] dark:border-white/10 dark:bg-[#1F2228] dark:text-[#F2F3F5]">
        <button
          type="button"
          onClick={() => {
            setReceipt(null);
            onClose();
          }}
          aria-label={t(language, 'close')}
          className="absolute right-4 top-4 rounded-lg p-2 text-[#16181C]/60 hover:bg-black/5 dark:text-[#F2F3F5]/60 dark:hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>

        {receipt ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#B9FF54] text-[#16181C]">
              <Check className="h-7 w-7 stroke-[2.5]" />
            </div>
            <h2 className="mt-4 text-2xl font-bold">{t(language, 'paymentSuccess')}</h2>
            <p className="mt-2 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
              {plan === 'ultra' ? 'ORBit Ultra' : 'ORBit Pro'}
            </p>
            <div className="mt-5 rounded-xl border border-black/10 bg-white p-4 text-left font-mono text-xs space-y-1.5 dark:border-white/10 dark:bg-[#16181C]">
              <div className="flex justify-between"><span>Receipt</span><span>{receipt.receiptId}</span></div>
              <div className="flex justify-between"><span>Card / Method</span><span className="uppercase">{selectedMeta.label}</span></div>
              <div className="flex justify-between">
                <span>{language === 'ru' ? 'Оплата' : language === 'uz' ? "To'lov" : 'Charge'}</span>
                <span>{language === 'ru' ? 'Не требуется' : language === 'uz' ? 'Talab etilmaydi' : 'Not required'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                onClose();
              }}
              className="mt-6 w-full rounded-xl bg-[#B9FF54] py-3 text-sm font-bold text-[#16181C]"
            >
              {t(language, 'startLearning')}
            </button>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold">{t(language, 'checkoutTitle')}</h2>
            <p className="mt-1 text-sm text-[#16181C]/65 dark:text-[#F2F3F5]/65">
              {plan === 'ultra' ? 'ORBit Ultra (Pro + Personal Mentor)' : 'ORBit Pro (AI Tutor + Full Practice)'} · <span className="line-through opacity-60 tabular-nums">{formatPrice(finalUsd, currency)}</span>{' '}
              <strong className="text-[#16181C] dark:text-[#F2F3F5]">
                {language === 'ru' ? 'Бесплатно' : language === 'uz' ? 'Bepul' : 'Free'}
              </strong>
              {applied && <span className="ml-2 font-semibold text-emerald-700 dark:text-[#B9FF54]">-10%</span>}
            </p>

            {/* Supported card & payment types (for selection/display, no payment required) */}
            <div className="mt-5 flex flex-wrap gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setProvider(p.id);
                    setError('');
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    provider === p.id
                      ? 'border-[#16181C] bg-[#16181C] text-[#F2F3F5] dark:border-[#B9FF54] dark:bg-[#B9FF54] dark:text-[#16181C]'
                      : 'border-black/10 bg-white text-[#16181C]/75 hover:border-black/30 dark:border-white/10 dark:bg-[#16181C] dark:text-[#F2F3F5]/75'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {error && (
              <p className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300" role="alert">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div className="rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#16181C]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{selectedMeta.label}</span>
                  <span className="text-xs text-[#16181C]/55 dark:text-[#F2F3F5]/55">{selectedMeta.hint}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#16181C]/70 dark:text-[#F2F3F5]/70">
                  {language === 'ru'
                    ? 'Оплата не нужна — данные карты вводить не требуется. Выберите вид карты и сразу активируйте тариф.'
                    : language === 'uz'
                      ? "To'lov shart emas — karta raqamini kiritish talab qilinmaydi. Karta turini tanlab, tarifni darhol faollashtiring."
                      : 'No payment required — no card details or billing needed. Pick any supported card type and activate your plan right away.'}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" htmlFor="pay-promo">{t(language, 'promoCode')}</label>
                <input
                  id="pay-promo"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="ORBIT10"
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#16181C] dark:border-white/15 dark:bg-[#16181C]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-2 w-full rounded-xl bg-[#B9FF54] px-4 py-3 text-sm font-bold text-[#16181C] transition-transform hover:brightness-95 active:scale-[0.99] disabled:opacity-60"
              >
                {busy ? '...' : t(language, 'payNow')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
