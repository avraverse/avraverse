// Trim leading and trailing silence so karaoke highlights line up with
// the moment a child actually hears the clip.

export const SILENCE_THRESHOLD = 0.015;

export interface AudibleRange {
  startSec: number;
  endSec: number;
  durationSec: number;
}

export function audibleRange(
  samples: ArrayLike<number>,
  sampleRate: number,
  threshold = SILENCE_THRESHOLD,
): AudibleRange {
  const rate = sampleRate > 0 ? sampleRate : 1;
  let first = 0;
  while (first < samples.length && Math.abs(samples[first] ?? 0) < threshold) first++;
  let last = samples.length - 1;
  while (last > first && Math.abs(samples[last] ?? 0) < threshold) last--;
  if (first >= samples.length) {
    return { startSec: 0, endSec: samples.length / rate, durationSec: samples.length / rate };
  }
  const startSec = first / rate;
  const endSec = (last + 1) / rate;
  return { startSec, endSec, durationSec: Math.max(0, endSec - startSec) };
}

export function bufferAudibleRange(buffer: AudioBuffer, threshold = SILENCE_THRESHOLD): AudibleRange {
  return audibleRange(buffer.getChannelData(0), buffer.sampleRate, threshold);
}
