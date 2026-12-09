import type { VoiceTake } from "./voiceCapture";

const SAMPLE_RATE = 44_100;
const GAP_SAMPLES = SAMPLE_RATE / 5;
const MAX_REFERENCE_SECONDS = 60;
const SILENCE_RMS = 0.008;

function trimTake({ samples, sampleRate }: VoiceTake): Float32Array {
  if (!samples.length || !Number.isInteger(sampleRate) || sampleRate <= 0) {
    throw new Error("録音データを読み込めませんでした。");
  }
  const frames = Math.max(1, Math.round(sampleRate * 0.02));
  let first = -1;
  let last = 0;
  for (let start = 0; start < samples.length; start += frames) {
    const end = Math.min(start + frames, samples.length);
    let energy = 0;
    for (let index = start; index < end; index++) {
      energy += samples[index] ** 2;
    }
    if (energy / (end - start) >= SILENCE_RMS ** 2) {
      if (first === -1) first = start;
      last = end;
    }
  }
  if (first === -1) throw new Error("読み上げ音声を取得できませんでした。");
  const padding = Math.round(sampleRate * 0.12);
  return samples.subarray(Math.max(0, first - padding), Math.min(samples.length, last + padding));
}

export function buildReferenceWav(takes: readonly VoiceTake[]): Uint8Array<ArrayBuffer> {
  if (takes.length === 0) throw new Error("読み上げ音声がありません。");
  const clips = takes.map((take) => {
    const samples = trimTake(take);
    const length = Math.max(1, Math.round(samples.length * SAMPLE_RATE / take.sampleRate));
    return { samples, length, ratio: take.sampleRate / SAMPLE_RATE };
  });
  const totalSamples = clips.reduce((total, clip) => total + clip.length, 0)
    + GAP_SAMPLES * (clips.length - 1);
  if (totalSamples > MAX_REFERENCE_SECONDS * SAMPLE_RATE) {
    throw new Error("結合した音声が60秒を超えました。録音し直してください。");
  }

  const dataSize = totalSamples * 2;
  const wav = new Uint8Array(44 + dataSize);
  const header = new DataView(wav.buffer);
  const encoder = new TextEncoder();
  wav.set(encoder.encode("RIFF"), 0);
  header.setUint32(4, wav.length - 8, true);
  wav.set(encoder.encode("WAVEfmt "), 8);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, SAMPLE_RATE, true);
  header.setUint32(28, SAMPLE_RATE * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  wav.set(encoder.encode("data"), 36);
  header.setUint32(40, dataSize, true);

  let offset = 44;
  for (const { samples, length, ratio } of clips) {
    for (let i = 0; i < length; i++) {
      const source = Math.min(i * ratio, samples.length - 1);
      const left = Math.floor(source);
      const right = Math.min(left + 1, samples.length - 1);
      const value = samples[left] + (samples[right] - samples[left]) * (source - left);
      const clamped = Math.max(-1, Math.min(1, value));
      header.setInt16(offset + i * 2, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true);
    }
    // The zero-filled buffer already contains the silence between recordings.
    offset += (length + GAP_SAMPLES) * 2;
  }
  return wav;
}
