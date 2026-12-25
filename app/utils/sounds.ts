import kickUrl from "../assets/kick.mp3";

export const SOUNDS = [
  { id: "kick", name: "Kick drum" },
  { id: "tap", name: "Tap (short)" },
  { id: "click", name: "Click (shortest)" },
] as const;

export type SoundId = (typeof SOUNDS)[number]["id"];

/**
 * `onset` is where the hit starts in the buffer, in seconds.
 * Play from there, so that every sound hits exactly on the beat.
 */
export interface Sound {
  buffer: AudioBuffer;
  onset: number;
}

export function isSoundId(value: string): value is SoundId {
  return SOUNDS.some((sound) => sound.id === value);
}

export function soundName(id: SoundId): string {
  return SOUNDS.find((sound) => sound.id === id)?.name ?? id;
}

export async function loadSound(context: BaseAudioContext, id: SoundId): Promise<Sound> {
  const buffer = await bufferFor(context, id);

  return { buffer, onset: onsetOf(buffer) };
}

function bufferFor(context: BaseAudioContext, id: SoundId): AudioBuffer | Promise<AudioBuffer> {
  switch (id) {
    case "kick":
      return fetch(kickUrl)
        .then((response) => response.arrayBuffer())
        .then((data) => context.decodeAudioData(data));
    case "tap":
      return blip(context, { frequency: 1800, decayMs: 8, durationMs: 50 });
    case "click":
      return blip(context, { frequency: 3500, decayMs: 2, durationMs: 15 });
  }
}

/**
 * A tone at full volume from the first wave, that fades out right away.
 */
function blip(
  context: BaseAudioContext,
  options: { frequency: number; decayMs: number; durationMs: number },
): AudioBuffer {
  const { sampleRate } = context;
  const length = Math.ceil((options.durationMs / 1000) * sampleRate);
  const buffer = context.createBuffer(1, length, sampleRate);
  const samples = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const seconds = i / sampleRate;

    samples[i] =
      Math.sin(2 * Math.PI * options.frequency * seconds) *
      Math.exp((-seconds * 1000) / options.decayMs);
  }

  return buffer;
}

/**
 * Audio files can start with silence (12.5 ms in the kick drum),
 * and that would count as latency. The hit starts at the first sample
 * that reaches 1% of the loudest one.
 */
export function onsetOf(buffer: AudioBuffer): number {
  const channels: Float32Array[] = [];

  for (let i = 0; i < buffer.numberOfChannels; i++) channels.push(buffer.getChannelData(i));

  let peak = 0;

  for (const samples of channels) {
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  }

  if (peak === 0) return 0;

  for (let i = 0; i < buffer.length; i++) {
    if (channels.some((samples) => Math.abs(samples[i] ?? 0) >= peak * 0.01)) {
      return i / buffer.sampleRate;
    }
  }

  return 0;
}
