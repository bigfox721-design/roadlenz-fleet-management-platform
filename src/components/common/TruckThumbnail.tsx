/** Flat side-view commercial truck used as the vehicle thumbnail. */
export function TruckThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 110" className={className} role="img" aria-label="Commercial truck thumbnail" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="200" height="110" fill="#f5f7fa" />
      {/* road */}
      <rect x="0" y="94" width="200" height="16" fill="#e1e6ee" />
      <line x1="10" y1="102" x2="36" y2="102" stroke="#fff" strokeWidth="2" />
      <line x1="60" y1="102" x2="86" y2="102" stroke="#fff" strokeWidth="2" />
      <line x1="110" y1="102" x2="136" y2="102" stroke="#fff" strokeWidth="2" />
      <line x1="160" y1="102" x2="186" y2="102" stroke="#fff" strokeWidth="2" />
      {/* container body */}
      <rect x="10" y="22" width="120" height="60" rx="2" fill="#ffffff" stroke="#0b1f3a" strokeWidth="2" />
      <rect x="10" y="22" width="120" height="9" fill="#1f6feb" />
      <rect x="22" y="40" width="96" height="2" fill="#dbe1ea" />
      <rect x="22" y="50" width="96" height="2" fill="#dbe1ea" />
      <rect x="22" y="60" width="96" height="2" fill="#dbe1ea" />
      <text x="70" y="72" textAnchor="middle" fontFamily="Inter Variable, Inter, ui-sans-serif, system-ui, sans-serif" fontSize="12" fontWeight="700" fill="#0b1f3a" letterSpacing="1">
        ROADLENZ
      </text>
      {/* cab */}
      <path d="M134 40 H160 L184 66 V82 H134 Z" fill="#0b1f3a" />
      <path d="M142 46 H158 L174 64 H142 Z" fill="#c9daf8" />
      <rect x="182" y="72" width="8" height="6" fill="#fde68a" />
      <rect x="134" y="82" width="50" height="4" fill="#1f6feb" />
      {/* chassis */}
      <rect x="10" y="82" width="174" height="4" fill="#2f3f5a" />
      {/* wheels */}
      {[34, 60, 150, 172].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="88" r="9" fill="#1b2430" />
          <circle cx={cx} cy="88" r="4" fill="#8594aa" />
        </g>
      ))}
    </svg>
  );
}
