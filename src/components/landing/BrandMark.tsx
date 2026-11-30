/** The open ledger and pencil, drawn as a crisp mark at any size. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`brand-mark ${className}`} aria-hidden="true">
      <rect x="7" y="7" width="53" height="53" rx="9" fill="#1a1714" />
      <rect x="3" y="3" width="53" height="53" rx="9" fill="#ffd23f" stroke="#1a1714" strokeWidth="2.5" />
      <g stroke="#1a1714" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M11 20Q20 15 30 21Q40 15 49 20V44Q40 40 30 46Q20 40 11 44Z" fill="#fff6e5" />
        <path d="M30 21V46M16 26Q21 24 25 27M16 32Q21 30 25 33M16 38Q21 36 25 39" />
        <path d="M35 28Q39 26 44 27M35 34Q39 32 44 33" opacity="0.4" />
        <g transform="rotate(32 44 25)">
          <path d="M40 12Q44 8 48 12V33L44 41L40 33Z" fill="#ff9f1c" />
          <path d="M40 12Q44 8 48 12V17H40Z" fill="#3ddc97" />
          <path d="M40 33L44 41L48 33Z" fill="#fff6e5" />
          <path d="M44 38L44 40M44 21V30" />
        </g>
      </g>
    </svg>
  );
}
