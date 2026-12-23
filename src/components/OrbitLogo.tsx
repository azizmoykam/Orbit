interface OrbitLogoProps {
  variant?: 'wordmark' | 'icon';
  className?: string;
}

export function OrbitLogo({ variant = 'wordmark', className = 'h-7 w-auto' }: OrbitLogoProps) {
  if (variant === 'icon') {
    return (
      <svg
        viewBox="0 0 120 120"
        className={className}
        role="img"
        aria-label="ORBit"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="120" height="120" rx="28" fill="#16181C" />
        <circle cx="60" cy="60" r="28" stroke="#F2F3F5" strokeWidth="10" />
        <g transform="rotate(-24 60 60)">
          <path d="M18 60A42 13 0 0 1 102 60" stroke="#B9FF54" strokeWidth="3.5" opacity="0.35" />
          <path d="M18 60A42 13 0 0 0 102 60" stroke="#16181C" strokeWidth="8" strokeLinecap="butt" />
          <path d="M18 60A42 13 0 0 0 102 60" stroke="#B9FF54" strokeWidth="3.5" />
          <circle cx="102" cy="60" r="5.5" fill="#B9FF54" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="62 80 736 240"
      className={className}
      role="img"
      aria-label="ORBit"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle className="stroke-[#16181C] dark:stroke-[#F2F3F5]" cx="200" cy="200" r="86" strokeWidth="28" />
      <g transform="rotate(-24 200 200)">
        <path d="M70 200A130 40 0 0 1 330 200" stroke="#B9FF54" strokeWidth="7" opacity="0.35" />
        <path className="stroke-[#F2F3F5] dark:stroke-[#16181C]" d="M70 200A130 40 0 0 0 330 200" strokeWidth="19" strokeLinecap="butt" />
        <path d="M70 200A130 40 0 0 0 330 200" stroke="#B9FF54" strokeWidth="7" />
        <circle cx="330" cy="200" r="14" fill="#B9FF54" />
      </g>
      <g transform="translate(20 0)">
        <path className="stroke-[#16181C] dark:stroke-[#F2F3F5]" strokeWidth="28" d="M338 114V286M338 114H392A44 44 0 0 1 392 202H338M386 202L440 286" />
        <path className="stroke-[#16181C] dark:stroke-[#F2F3F5]" strokeWidth="28" d="M492 114V286M492 114H534A41 41 0 0 1 534 196H492M534 196H540A45 45 0 0 1 540 286H492" />
        <path className="stroke-[#16181C] dark:stroke-[#F2F3F5]" strokeWidth="28" d="M638 172V286" />
        <path className="stroke-[#16181C] dark:stroke-[#F2F3F5]" strokeWidth="28" d="M704 134V256Q704 286 734 286H746M688 180H744" />
        <circle cx="638" cy="120" r="18" fill="#B9FF54" />
      </g>
    </svg>
  );
}
