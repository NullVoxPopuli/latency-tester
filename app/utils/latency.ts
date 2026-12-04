export const MS_PER_MINUTE = 60_000;

/**
 * The results use only the most recent taps,
 * so that a slow start does not skew them.
 */
export const WINDOW = 10;

export function beatDuration(bpm: number): number {
  return MS_PER_MINUTE / bpm;
}

export function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;

  let sum = 0;

  for (const value of values) sum += value;

  return sum / values.length;
}

/**
 * Tap N belongs to beat N, even when the delay is longer than a beat.
 * Bluetooth headphones can take a whole second.
 */
export function latencyOf(
  beats: readonly number[],
  taps: readonly number[],
  window = WINDOW,
): number | undefined {
  const count = Math.min(beats.length, taps.length);
  const delays: number[] = [];

  for (let i = Math.max(0, count - window); i < count; i++) {
    delays.push((taps[i] ?? 0) - (beats[i] ?? 0));
  }

  return average(delays);
}

export function tempoOf(taps: readonly number[], window = WINDOW): number | undefined {
  const recent = taps.slice(-window);
  const intervals: number[] = [];

  for (let i = 1; i < recent.length; i++) {
    intervals.push((recent[i] ?? 0) - (recent[i - 1] ?? 0));
  }

  const interval = average(intervals);

  return interval ? MS_PER_MINUTE / interval : undefined;
}

/**
 * If the first beat was missed, every tap belongs to the next beat,
 * and the latency is one beat too long. What is left after whole beats
 * is the latency in that case.
 */
export function withinBeat(latency: number, bpm: number): number {
  return latency % beatDuration(bpm);
}
