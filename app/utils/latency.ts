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
  return aroundBeat(beats, taps, bpm, window)?.latency;
}

/**
 * How far the taps scatter around their average, in ms:
 * the circular standard deviation. Like `latencyWithinBeat`,
 * a missed or an extra tap does not change it.
 */
export function spreadWithinBeat(
  beats: readonly number[],
  taps: readonly number[],
  bpm: number,
  window = WINDOW,
): number | undefined {
  return aroundBeat(beats, taps, bpm, window)?.spread;
}

/**
 * Below this spread, a person taps steadily enough to trust the latency.
 * Most people who keep a beat scatter 20 to 40 ms.
 */
export const STEADY_MS = 25;

/**
 * How far one tap can be from the average.
 * The spread alone can hide a tap that is way off among 9 good ones,
 * and that tap still moves the latency.
 */
export const OUTLIER_MS = 1.5 * STEADY_MS;

/**
 * The latency is settled when a full window of taps is steady:
 * a small spread, and no tap far from the average.
 * A slow start, or a tap that is way off, falls out of the window over time.
 */
export function isSteady(
  beats: readonly number[],
  taps: readonly number[],
  bpm: number,
  window = WINDOW,
): boolean {
  if (Math.min(beats.length, taps.length) < window) return false;

  const around = aroundBeat(beats, taps, bpm, window);

  return around !== undefined && around.spread <= STEADY_MS && around.furthest <= OUTLIER_MS;
}

function aroundBeat(
  beats: readonly number[],
  taps: readonly number[],
  bpm: number,
  window: number,
): { latency: number; spread: number; furthest: number } | undefined {
  const beatMs = beatDuration(bpm);
  const count = Math.min(beats.length, taps.length);
  const first = Math.max(0, count - window);

  if (count === 0) return undefined;

  const angles: number[] = [];
  let x = 0;
  let y = 0;

  for (let i = first; i < count; i++) {
    const angle = (((taps[i] ?? 0) - (beats[i] ?? 0)) / beatMs) * 2 * Math.PI;

    angles.push(angle);
    x += Math.cos(angle);
    y += Math.sin(angle);
  }

  const mean = Math.atan2(y, x);
  const turn = mean / (2 * Math.PI);
  /**
   * The length of the mean vector: 1 when every tap is at the same point
   * of the beat, near 0 when the taps are all over the beat.
   */
  const length = Math.min(1, Math.hypot(x, y) / (count - first));

  /**
   * The short way around the circle from the average to the furthest tap.
   */
  let furthest = 0;

  for (const angle of angles) {
    furthest = Math.max(furthest, Math.acos(Math.cos(angle - mean)));
  }

  return {
    latency: (turn < 0 ? turn + 1 : turn) * beatMs,
    spread: (Math.sqrt(-2 * Math.log(length)) / (2 * Math.PI)) * beatMs,
    furthest: (furthest / (2 * Math.PI)) * beatMs,
  };
}
