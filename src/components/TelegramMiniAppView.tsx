import { useState } from 'react';
import { Check, ExternalLink, Lock, Unlock } from 'lucide-react';
import { VoicePlayer } from './VoicePlayer';
import { OrbitLogo } from './OrbitLogo';

interface TelegramMiniAppViewProps {
  onEarnXp: (amount: number) => void;
}

export function TelegramMiniAppView({ onEarnXp }: TelegramMiniAppViewProps) {
  const [subscribed, setSubscribed] = useState(false);
  const [verified, setVerified] = useState(false);
  const [bonusClaimed, setBonusClaimed] = useState(false);

  const handleVerify = () => {
    if (!subscribed) return;
    setVerified(true);
    if (!bonusClaimed) {
      setBonusClaimed(true);
      onEarnXp(50);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="overflow-hidden rounded-[2rem] border border-white/15 bg-[#16181C] p-6 text-[#F2F3F5]">
        {/* Mini App Header */}
        <div className="flex items-center justify-between pb-5">
          <div className="flex items-center gap-2.5">
            <OrbitLogo variant="icon" className="h-9 w-9" />
            <div>
              <p className="text-sm font-bold leading-none">ORBit</p>
              <p className="mt-1 text-xs text-[#F2F3F5]/55">@ORBituz_agent</p>
            </div>
          </div>
          <a
            href="https://t.me/ORBituz_agent"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold hover:border-[#B9FF54] hover:text-[#B9FF54]"
          >
            <span>Open bot</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {/* Voice Message Guide (inspired by user's attached Bilim VA Pul mini-app layout) */}
        <VoicePlayer
          title="Ovozli xabar · Voice Guide"
          text="Welcome to ORBit Telegram Mini App. Subscribe to our official channel ORBituz agent, tap verify, and claim your daily 50 XP exam bonus!"
          darkSurface
        />

        {/* Center Lock / Unlock Hero */}
        <div className="my-7 flex flex-col items-center text-center">
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-3xl border transition-colors ${
              verified
                ? 'border-[#B9FF54] bg-[#B9FF54]/15 text-[#B9FF54]'
                : 'border-[#B9FF54]/30 bg-white/5 text-[#B9FF54]'
            }`}
          >
            {verified ? <Unlock className="h-9 w-9" /> : <Lock className="h-9 w-9" />}
          </div>
          <h2 className="mt-5 text-2xl font-bold">
            {verified ? 'Xush kelibsiz! Unlocked' : 'Xush kelibsiz!'}
          </h2>
          <p className="mt-2 text-sm text-[#F2F3F5]/65 max-w-[260px]">
            {verified
              ? 'Bonus +50 XP added to your account. Use @ORBituz_agent anytime for login codes and daily drills.'
              : 'Subscribe to our Telegram channel to unlock your daily exam bonus and instant OTP login.'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-[#F2F3F5]/70">
            <span>{verified ? 'Completed' : 'Channel step'}</span>
            <span>{subscribed ? '1 / 1' : '0 / 1'}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#B9FF54] transition-all duration-300"
              style={{ width: subscribed ? '100%' : '12%' }}
            />
          </div>
        </div>

        {/* Channel Row */}
        <div className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/5 p-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#B9FF54] font-bold text-[#16181C] text-sm">
              {subscribed ? <Check className="h-4 w-4 stroke-[3]" /> : '1'}
            </span>
            <div>
              <p className="text-sm font-bold">ORBituz_agent</p>
              <p className="text-xs text-[#F2F3F5]/55">Official Telegram Channel</p>
            </div>
          </div>
          <a
            href="https://t.me/ORBituz_agent"
            target="_blank"
            rel="noreferrer"
            onClick={() => setSubscribed(true)}
            className="rounded-xl bg-white/12 px-3.5 py-2 text-xs font-bold hover:bg-white/20 transition-colors"
          >
            {subscribed ? 'Joined' : "Obuna bo'lish"}
          </a>
        </div>

        <button
          type="button"
          onClick={handleVerify}
          disabled={!subscribed || verified}
          className={`mt-4 w-full rounded-xl py-3.5 text-sm font-bold transition-all ${
            !subscribed && !verified
              ? 'bg-white/10 text-[#F2F3F5]/50 cursor-not-allowed'
              : verified
                ? 'bg-[#B9FF54]/20 text-[#B9FF54] cursor-default'
                : 'bg-[#B9FF54] text-[#16181C] hover:brightness-95 active:scale-[0.99]'
          }`}
        >
          {verified ? 'Verified · +50 XP Claimed' : 'Tekshirish (Verify)'}
        </button>

        <p className="mt-4 text-center font-mono text-xs text-[#F2F3F5]/45">@ORBituz_agent</p>
      </div>
    </div>
  );
}
