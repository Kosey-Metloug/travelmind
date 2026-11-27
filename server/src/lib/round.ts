/**
 * Round like numpy/pandas `.round(digits)` (half to even), not like Math.round.
 * The notebook rounds the final score with `(score / total_weight).round(2)`;
 * matching that exactly is required for golden parity.
 */
export function pyRound(value: number, digits: number): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const sign = Math.sign(scaled);
  const absolute = Math.abs(scaled);
  const floor = Math.floor(absolute);
  const fraction = absolute - floor;

  let rounded: number;
  if (Math.abs(fraction - 0.5) < 1e-9) {
    rounded = floor % 2 === 0 ? floor : floor + 1;
  } else {
    rounded = Math.round(absolute);
  }

  return (sign * rounded) / factor;
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
