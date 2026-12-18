export function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 520 390"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto max-w-lg mx-auto drop-shadow-sm"
      role="img"
      aria-label="Illustration of TravelMate AI connecting a globe, flight route, and travel FAQ cards"
    >
      {/* Soft ambient background card */}
      <rect x="24" y="20" width="472" height="350" rx="28" fill="#EFF6FF" className="dark:fill-[#0F233F]" />
      <circle cx="410" cy="90" r="56" fill="#38BDF8" fillOpacity="0.18" />
      <circle cx="110" cy="300" r="44" fill="#14B8A6" fillOpacity="0.16" />

      {/* Stylized globe */}
      <circle cx="260" cy="185" r="106" fill="#FFFFFF" className="dark:fill-[#132C4E]" stroke="#2563EB" strokeWidth="2.5" />
      <ellipse cx="260" cy="185" rx="52" ry="106" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="5 4" />
      <line x1="154" y1="185" x2="366" y2="185" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="5 4" />
      <path d="M170 135C205 150 315 150 350 135" stroke="#93C5FD" strokeWidth="1.5" />
      <path d="M170 235C205 220 315 220 350 235" stroke="#93C5FD" strokeWidth="1.5" />

      {/* Flight arc */}
      <path
        d="M95 230C155 115 315 70 435 128"
        stroke="#14B8A6"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="6 6"
      />
      {/* Origin pin */}
      <circle cx="95" cy="230" r="8" fill="#0B1F3A" stroke="#FFFFFF" strokeWidth="3" />
      {/* Destination pin */}
      <circle cx="435" cy="128" r="8" fill="#14B8A6" stroke="#FFFFFF" strokeWidth="3" />

      {/* Airplane icon along flight arc */}
      <g transform="translate(292, 86) rotate(12)">
        <path
          d="M2 10L24 4L16 14L20 22L12 15L4 17L7 12L2 10Z"
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating Query Card */}
      <g transform="translate(46, 56)">
        <rect width="196" height="72" rx="14" fill="#0B1F3A" />
        <circle cx="24" cy="26" r="9" fill="#38BDF8" />
        <rect x="42" y="20" width="124" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.9" />
        <rect x="42" y="36" width="88" height="7" rx="3.5" fill="#93C5FD" fillOpacity="0.7" />
        <rect x="18" y="52" width="66" height="10" rx="5" fill="#14B8A6" />
      </g>

      {/* Floating Answer Card */}
      <g transform="translate(256, 250)">
        <rect width="218" height="92" rx="16" fill="#FFFFFF" className="dark:fill-[#0B1F3A]" stroke="#CBD5E1" strokeWidth="1.5" />
        <rect x="16" y="16" width="82" height="18" rx="9" fill="#DCFCE7" />
        <text x="26" y="28" fill="#065F46" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          TF-IDF Match
        </text>
        <rect x="16" y="44" width="176" height="8" rx="4" fill="#334155" fillOpacity="0.85" className="dark:fill-slate-200" />
        <rect x="16" y="58" width="152" height="8" rx="4" fill="#64748B" fillOpacity="0.65" className="dark:fill-slate-400" />
        <rect x="16" y="72" width="110" height="8" rx="4" fill="#94A3B8" fillOpacity="0.5" />
      </g>
    </svg>
  );
}
