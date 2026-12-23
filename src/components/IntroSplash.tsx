import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '../i18n/translations';

interface IntroSplashProps {
  language: string;
  onComplete: () => void;
}

export function IntroSplash({ language, onComplete }: IntroSplashProps) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setLeaving(true), 3000);
    const t2 = window.setTimeout(() => onComplete(), 3500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setLeaving(true);
    window.setTimeout(onComplete, 200);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#16181C] px-6 text-center text-[#F2F3F5] transition-opacity duration-500 ${
        leaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="dialog"
      aria-label="ORBit Intro"
    >
      <svg
        viewBox="62 80 736 240"
        className="w-[min(560px,88vw)] h-auto overflow-visible"
        role="img"
        aria-label="ORBit"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g className="orbit-intro-o">
          <circle stroke="#F2F3F5" strokeWidth="28" cx="200" cy="200" r="86" />
        </g>
        <g transform="rotate(-24 200 200)">
          <path
            d="M70 200A130 40 0 0 1 330 200"
            stroke="#B9FF54"
            strokeWidth="7"
            opacity="0.3"
            className="orbit-intro-in"
            style={{ '--d': '0.95s' } as CSSProperties}
          />
          <path className="orbit-intro-gap" pathLength="100" d="M70 200A130 40 0 0 0 330 200" />
          <path className="orbit-intro-ring" pathLength="100" d="M70 200A130 40 0 0 0 330 200" />
          <circle className="orbit-intro-pop" style={{ '--d': '1.5s' } as CSSProperties} cx="330" cy="200" r="14" />
        </g>
        <g transform="translate(20 0)">
          <path
            stroke="#F2F3F5"
            strokeWidth="28"
            className="orbit-intro-in"
            style={{ '--d': '0.5s' } as CSSProperties}
            d="M338 114V286M338 114H392A44 44 0 0 1 392 202H338M386 202L440 286"
          />
          <path
            stroke="#F2F3F5"
            strokeWidth="28"
            className="orbit-intro-in"
            style={{ '--d': '0.65s' } as CSSProperties}
            d="M492 114V286M492 114H534A41 41 0 0 1 534 196H492M534 196H540A45 45 0 0 1 540 286H492"
          />
          <path
            stroke="#F2F3F5"
            strokeWidth="28"
            className="orbit-intro-in"
            style={{ '--d': '0.8s' } as CSSProperties}
            d="M638 172V286"
          />
          <path
            stroke="#F2F3F5"
            strokeWidth="28"
            className="orbit-intro-in"
            style={{ '--d': '0.95s' } as CSSProperties}
            d="M704 134V256Q704 286 734 286H746M688 180H744"
          />
          <circle className="orbit-intro-pop" style={{ '--d': '1.4s' } as CSSProperties} cx="638" cy="120" r="18" />
        </g>
      </svg>

      <p className="orbit-intro-sub text-xs sm:text-sm font-semibold tracking-[0.32em] pl-[0.32em] text-[#F2F3F5]/90">
        {t(language, 'tagline')}
      </p>

      <button
        type="button"
        onClick={handleSkip}
        className="mt-6 rounded-xl border border-white/20 px-5 py-2.5 text-xs font-semibold text-[#F2F3F5]/80 transition-colors hover:border-[#B9FF54] hover:text-[#B9FF54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF54]"
      >
        {t(language, 'skipIntro')}
      </button>
    </div>
  );
}
