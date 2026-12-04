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
 * The time from the most recent beat to each tap, as if each tap belongs
 * to the beat just before it. Sound cannot arrive before it plays, so this
 * is never negative: a tap 30 ms early is the previous beat, heard one beat
 * minus 30 ms late. A missed or an extra tap does not change it.
 *
 * A plain average fails for taps on both sides of a beat: 5 ms and
 * one beat minus 5 ms average to half a beat. So each delay is an angle
 * on a circle one beat around, and the average is the circular mean.
 */
export function latencyWithinBeat(
  beats: readonly number[],
  taps: readonly number[],
  bpm: number,
  window = WINDOW,
): number | undefined {
  const beatMs = beatDuration(bpm);
  const count = Math.min(beats.length, taps.length);

  if (count === 0) return undefined;

  let x = 0;
  let y = 0;

  for (let i = Math.max(0, count - window); i < count; i++) {
    const angle = (((taps[i] ?? 0) - (beats[i] ?? 0)) / beatMs) * 2 * Math.PI;

    x += Math.cos(angle);
    y += Math.sin(angle);
  }

  const turn = Math.atan2(y, x) / (2 * Math.PI);

  return (turn < 0 ? turn + 1 : turn) * beatMs;
}
