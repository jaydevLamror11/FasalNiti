/** FasalNiti mark: a ripe wheat ear on harvest green. Drawn inline, so it can never fail to load. */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="11" fill="#1f5e3b" />
      <path d="M20 34V12" stroke="#f3d9a4" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 30c3.5-.4 6.2-2.4 7.6-5.6-3.4.2-6 1.9-7.6 4.6" fill="#7fae5a" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse cx="16.7" cy={15.5 + i * 4.8} rx="2.5" ry="4.1" transform={`rotate(-32 16.7 ${15.5 + i * 4.8})`} fill="#d98a1c" />
          <ellipse cx="23.3" cy={15.5 + i * 4.8} rx="2.5" ry="4.1" transform={`rotate(32 23.3 ${15.5 + i * 4.8})`} fill="#eaa94a" />
        </g>
      ))}
      <ellipse cx="20" cy="10.6" rx="2.4" ry="4" fill="#f2bf62" />
    </svg>
  );
}

/** Mark + wordmark. `compact` hides the wordmark on narrow phones (the mark stays). */
export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className={`font-display text-[1.35rem] font-bold leading-none tracking-tight text-ink ${compact ? "hidden sm:inline" : ""}`}>
        Fasal<span className="text-brand">Niti</span>
      </span>
    </span>
  );
}
