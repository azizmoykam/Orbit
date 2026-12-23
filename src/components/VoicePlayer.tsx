import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface VoicePlayerProps {
  title: string;
  text: string;
  lang?: string;
  compact?: boolean;
  darkSurface?: boolean;
}

const BAR_HEIGHTS = [35, 65, 90, 50, 80, 40, 95, 60, 45, 85, 70, 55, 92, 48, 72, 38];

export function VoicePlayer({ title, text, lang = 'en-US', compact = false, darkSurface = false }: VoicePlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
    setLoading(false);
  };

  const fallbackSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setPlaying(false);
      setLoading(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
    utter.lang = lang === 'ru' ? 'ru-RU' : lang === 'uz' ? 'uz-UZ' : 'en-US';
    utter.rate = 0.96;
    utter.onend = () => {
      setPlaying(false);
      setLoading(false);
    };
    utter.onerror = () => {
      setPlaying(false);
      setLoading(false);
    };
    setLoading(false);
    setPlaying(true);
    window.speechSynthesis.speak(utter);
  };

  const togglePlay = async () => {
    if (playing || loading) {
      stopPlayback();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 600), voice: 'Aoede' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { fallback?: boolean; audioBase64?: string; mimeType?: string };
        if (!data.fallback && data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => setPlaying(false);
          audio.onerror = () => fallbackSpeech();
          setLoading(false);
          setPlaying(true);
          await audio.play();
          return;
        }
      }
    } catch {
      // Graceful speech synthesis fallback
    }
    fallbackSpeech();
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? `Stop audio: ${title}` : `Listen to: ${title}`}
        className="inline-flex items-center gap-2 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-semibold text-[#16181C] transition-colors hover:bg-black/5 dark:border-white/15 dark:text-[#F2F3F5] dark:hover:bg-white/10 whitespace-nowrap shrink-0"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        <span>{loading ? '...' : playing ? 'Stop' : title}</span>
      </button>
    );
  }

  return (
    <div
      className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors ${
        darkSurface
          ? 'border-[#B9FF54]/30 bg-[#1F2228] text-[#F2F3F5]'
          : 'border-black/8 bg-white text-[#16181C] dark:border-white/10 dark:bg-[#1F2228] dark:text-[#F2F3F5]'
      }`}
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? `Pause ${title}` : `Play ${title}`}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#B9FF54] text-[#16181C] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF54]"
      >
        {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 translate-x-0.5 fill-current" />}
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{title}</p>
        <div className="mt-2 flex h-7 items-center gap-1" aria-hidden="true">
          {BAR_HEIGHTS.map((h, idx) => (
            <span
              key={idx}
              className={`w-1 rounded-full transition-colors ${
                playing ? 'wave-bar bg-[#B9FF54]' : darkSurface ? 'bg-[#B9FF54]/45' : 'bg-[#16181C]/20 dark:bg-[#F2F3F5]/25'
              }`}
              style={{
                height: `${Math.max(24, h)}%`,
                animationDelay: playing ? `${(idx % 6) * 0.12}s` : '0s',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
