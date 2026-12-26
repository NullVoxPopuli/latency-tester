import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";

import {
  beatDuration,
  isSteady,
  latencyOf,
  latencyWithinBeat,
  spreadWithinBeat,
  tempoOf,
} from "./latency.ts";
import { loadSound } from "./sounds.ts";

import type { Sound, SoundId } from "./sounds.ts";

/**
 * - `ready`: a short pause, so that the user can get a finger or a key in place
 * - `counting`: 3, 2, 1
 * - `running`: the beat plays, and taps count
 */
export type Phase = "idle" | "ready" | "counting" | "running";

export const READY_MS = 2000;
export const COUNT_FROM = 3;

/**
 * Timers in the page are late by a few milliseconds, but the audio clock is not.
 * A timer looks ahead and puts each beat on the audio clock before it is due.
 */
const LOOKAHEAD_S = 0.2;
const TICK_MS = 25;

/**
 * How long the "Latency determined" banner shows.
 */
export const BANNER_MS = 3000;

/**
 * After an automatic stop, a new test cannot start for this many beats.
 * Someone still tapping along would start a new test and miss the results.
 */
export const LOCK_BEATS = 3;

/**
 * One test: the tempo and the sound it ran with, and when each beat and each tap happened.
 * Both are in `performance.now()` time, the same clock as `event.timeStamp`.
 */
class Run {
  beats = trackedArray<number>();
  taps = trackedArray<number>();

  bpm: number;
  sound: SoundId;

  constructor(bpm: number, sound: SoundId) {
    this.bpm = bpm;
    this.sound = sound;
  }
}

export class Session {
  @tracked bpm = 120;
  @tracked sound: SoundId = "click";
  @tracked phase: Phase = "idle";
  @tracked count = COUNT_FROM;

  /**
   * Stop on its own once the taps are steady.
   * Someone with no sense of rhythm never gets there, and stops by hand.
   */
  @tracked autoStop = true;
  @tracked isDetermined = false;
  @tracked isLocked = false;

  /**
   * The results show this run. If a test stops before the first tap,
   * the run before it comes back, so that an accidental start
   * does not lose the results.
   */
  @tracked run = new Run(this.bpm, this.sound);
  #previous: Run | undefined;

  #context: AudioContext | undefined;
  #sounds = new Map<SoundId, Promise<Sound>>();
  #output: GainNode | undefined;
  #timers: ReturnType<typeof setTimeout>[] = [];
  #scheduler: ReturnType<typeof setInterval> | undefined;
  #nextBeat = 0;
  #bannerTimer: ReturnType<typeof setTimeout> | undefined;
  #lockTimer: ReturnType<typeof setTimeout> | undefined;

  get beatMs() {
    return beatDuration(this.bpm);
  }

  get beats() {
    return this.run.beats;
  }

  get taps() {
    return this.run.taps;
  }

  get latency() {
    return latencyOf(this.beats, this.taps);
  }

  get latencyWithinBeat() {
    return latencyWithinBeat(this.beats, this.taps, this.run.bpm);
  }

  get spread() {
    return spreadWithinBeat(this.beats, this.taps, this.run.bpm);
  }

  get tempo() {
    return tempoOf(this.taps);
  }

  get isActive() {
    return this.phase !== "idle";
  }

  start = () => {
    if (this.isActive || this.isLocked) return;

    /**
     * Browsers let a page start audio only inside a click or a key press,
     * so the audio starts here, not when the countdown ends.
     */
    void this.#audio().context.resume();

    clearTimeout(this.#bannerTimer);
    this.isDetermined = false;
    this.#previous = this.run;
    this.run = new Run(this.bpm, this.sound);
    this.phase = "ready";
    this.#after(READY_MS, () => this.#countDown(COUNT_FROM));
  };

  tap = (timeStamp: number) => {
    if (this.phase !== "running") return;

    this.taps.push(timeStamp);

    if (this.autoStop && isSteady(this.beats, this.taps, this.run.bpm)) {
      this.stop();
      this.isDetermined = true;
      this.#bannerTimer = setTimeout(() => (this.isDetermined = false), BANNER_MS);
      this.isLocked = true;
      this.#lockTimer = setTimeout(() => (this.isLocked = false), LOCK_BEATS * this.beatMs);
    }
  };

  stop = () => {
    for (const timer of this.#timers) clearTimeout(timer);

    this.#timers = [];
    clearInterval(this.#scheduler);
    this.#scheduler = undefined;

    /**
     * Beats that are on the audio clock but did not play yet go nowhere.
     */
    this.#output?.disconnect();
    this.#output = undefined;
    this.phase = "idle";

    if (this.taps.length === 0 && this.#previous) {
      this.run = this.#previous;
    }
  };

  destroy = () => {
    this.stop();
    clearTimeout(this.#bannerTimer);
    clearTimeout(this.#lockTimer);
    void this.#context?.close();
  };

  #after(ms: number, callback: () => void) {
    this.#timers.push(setTimeout(callback, ms));
  }

  #countDown(count: number) {
    if (count === 0) {
      void this.#begin();

      return;
    }

    this.phase = "counting";
    this.count = count;
    this.#after(1000, () => this.#countDown(count - 1));
  }

  async #begin() {
    const { context, sound } = this.#audio();
    const { buffer, onset } = await sound;

    if (this.phase !== "counting") return;

    const output = context.createGain();

    output.connect(context.destination);
    this.#output = output;
    this.phase = "running";
    this.#nextBeat = context.currentTime + 0.05;

    const schedule = () => {
      const until = context.currentTime + LOOKAHEAD_S;

      while (this.#nextBeat < until) {
        const source = context.createBufferSource();

        source.buffer = buffer;
        source.connect(output);
        source.start(this.#nextBeat, onset);

        this.beats.push(performance.now() + (this.#nextBeat - context.currentTime) * 1000);
        this.#nextBeat += this.beatMs / 1000;
      }
    };

    schedule();
    this.#scheduler = setInterval(schedule, TICK_MS);
  }

  #audio() {
    const context = (this.#context ??= new AudioContext());

    let sound = this.#sounds.get(this.sound);

    if (!sound) {
      sound = loadSound(context, this.sound);
      this.#sounds.set(this.sound, sound);
    }

    return { context, sound };
  }
}
