import { Link } from "react-router-dom";

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="20" cy="20" r="18.5" stroke="var(--brand)" strokeWidth="1.6" />
      <path
        d="M20 7.5 23.1 16.9 32.5 20 23.1 23.1 20 32.5 16.9 23.1 7.5 20 16.9 16.9Z"
        fill="var(--brand)"
      />
      <circle cx="20" cy="20" r="3.2" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className="group inline-flex items-center gap-2.5 rounded-lg"
      aria-label="TravelMind — home"
    >
      <span className="transition-transform duration-300 group-hover:rotate-12">
        <LogoMark />
      </span>
      {!compact ? (
        <span className="font-display text-[1.35rem] leading-none font-semibold tracking-tight">
          Travel<span className="text-brand">Mind</span>
        </span>
      ) : null}
    </Link>
  );
}
