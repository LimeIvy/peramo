import { voiceText } from "./voiceLabels";
import type { VoiceTake } from "./voiceCapture";

const SAMPLE_RATE = 44_100;
const SILENCE_RMS = 0.008;

function trimTake({ samples, sampleRate }: VoiceTake): Float32Array {
  if (!samples.length || !Number.isInteger(sampleRate) || sampleRate <= 0) {
    throw new Error(voiceText().invalidRecording);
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
  if (first === -1) throw new Error(voiceText().noVoice);
  const padding = Math.round(sampleRate * 0.12);
  return samples.subarray(Math.max(0, first - padding), Math.min(samples.length, last + padding));
}

export function buildReferenceWav(take: VoiceTake): Uint8Array<ArrayBuffer> {
  const samples = trimTake(take);
  const ratio = take.sampleRate / SAMPLE_RATE;
  const totalSamples = Math.max(1, Math.round(samples.length / ratio));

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

  for (let i = 0; i < totalSamples; i++) {
    const source = Math.min(i * ratio, samples.length - 1);
    const left = Math.floor(source);
    const right = Math.min(left + 1, samples.length - 1);
    const value = samples[left] + (samples[right] - samples[left]) * (source - left);
    const clamped = Math.max(-1, Math.min(1, value));
    header.setInt16(44 + i * 2, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true);
  }
  return wav;
}
