export function MiniCurve({
  values,
  chosenK,
  width = 260,
  height = 84,
}: {
  values: Array<{ k: number; value: number }>;
  chosenK: number;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const pad = 8;
  const minK = values[0]!.k;
  const maxK = values[values.length - 1]!.k;
  const minV = Math.min(...values.map((point) => point.value));
  const maxV = Math.max(...values.map((point) => point.value));
  const span = maxV - minV || 1;

  const coords = values.map((point) => ({
    k: point.k,
    x: pad + ((point.k - minK) / (maxK - minK)) * (width - pad * 2),
    y: pad + ((maxV - point.value) / span) * (height - pad * 2),
  }));

  const path = coords
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ");
  const chosen = coords.find((point) => point.k === chosenK);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
      {coords.map((point) => (
        <circle
          key={point.k}
          cx={point.x}
          cy={point.y}
          r={point.k === chosenK ? 3.6 : 2}
          fill={point.k === chosenK ? "var(--accent)" : "var(--brand)"}
          stroke={point.k === chosenK ? "var(--surface)" : "none"}
          strokeWidth="1.5"
        />
      ))}
      {chosen ? (
        <line
          x1={chosen.x}
          y1={pad}
          x2={chosen.x}
          y2={height - pad}
          stroke="var(--line)"
          strokeDasharray="3 3"
        />
      ) : null}
    </svg>
  );
}
