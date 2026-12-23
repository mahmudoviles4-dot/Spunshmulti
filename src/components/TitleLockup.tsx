export function TitleLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'select-none' : 'animate-float-slow select-none'}>
      <svg
        viewBox="0 0 640 164"
        className={compact ? 'w-[240px] h-auto' : 'w-[clamp(290px,42vw,540px)] h-auto drop-shadow-[0_10px_0_rgba(12,16,36,0.55)]'}
        aria-label="IDIOT SQUAD: FRIENDS MAYHEM"
      >
        <defs>
          <linearGradient id="squadGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF7B2" />
            <stop offset="52%" stopColor="#FFD13B" />
            <stop offset="100%" stopColor="#FF7A00" />
          </linearGradient>
          <linearGradient id="mayhemGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FF4D6D" />
            <stop offset="100%" stopColor="#FF8FA3" />
          </linearGradient>
        </defs>

        {/* Playful slanted backing ribbon */}
        <rect
          x="118"
          y="108"
          width="404"
          height="42"
          rx="14"
          transform="rotate(-1.8 320 129)"
          fill="#111827"
          stroke="#FFFFFF"
          strokeWidth="4"
        />

        {/* Crown icon above I/D */}
        <path
          d="M54 36 L68 12 L84 30 L100 10 L114 36 Z"
          fill="#FFD13B"
          stroke="#111827"
          strokeWidth="6"
          strokeLinejoin="round"
          transform="rotate(-10 84 24)"
        />

        {/* Main wordmark: IDIOT SQUAD */}
        <text
          x="320"
          y="96"
          textAnchor="middle"
          fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
          fontWeight="700"
          fontSize="82"
          letterSpacing="2"
          fill="url(#squadGrad)"
          stroke="#111827"
          strokeWidth="15"
          paintOrder="stroke fill"
        >
          IDIOT SQUAD
        </text>

        {/* Subtitle ribbon text */}
        <text
          x="320"
          y="137"
          textAnchor="middle"
          transform="rotate(-1.8 320 129)"
          fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
          fontWeight="700"
          fontSize="24"
          letterSpacing="4.5"
          fill="url(#mayhemGrad)"
        >
          FRIENDS MAYHEM
        </text>
      </svg>
    </div>
  );
}
