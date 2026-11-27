export function ScoreRing({
  score,
  size = 72,
  label = "Match score",
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const stroke = size >= 64 ? 5 : 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, score));
  const dash = progress * circumference;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${score.toFixed(2)} out of 1`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-display leading-none font-semibold"
          style={{ fontSize: size * 0.28 }}
        >
          {score.toFixed(2)}
        </span>
        <span
          className="mt-0.5 font-bold tracking-wide text-muted uppercase"
          style={{ fontSize: Math.max(7, size * 0.095) }}
        >
          match
        </span>
      </span>
    </div>
  );
}
