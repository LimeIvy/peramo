export type SpeechAudio = Blob | Float32Array<ArrayBuffer>[];

const CACHE_BYTES = 16 * 1024 * 1024;
const CACHE_ENTRIES = 64;

export class SpeechAudioCache {
  private entries = new Map<string, { audio: SpeechAudio; bytes: number }>();
  private bytes = 0;
  private readonly byteLimit: number;
  private readonly entryLimit: number;

  constructor(byteLimit = CACHE_BYTES, entryLimit = CACHE_ENTRIES) {
    this.byteLimit = byteLimit;
    this.entryLimit = entryLimit;
  }

  get(key: string): SpeechAudio | undefined {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.audio;
  }

  set(key: string, audio: SpeechAudio) {
    this.remove(key);
    const bytes = audio instanceof Blob
      ? audio.size
      : audio.reduce((size, chunk) => size + chunk.byteLength, 0);
    if (bytes > this.byteLimit || this.entryLimit === 0) return;

    this.entries.set(key, { audio, bytes });
    this.bytes += bytes;
    for (const oldest of this.entries.keys()) {
      if (this.bytes <= this.byteLimit && this.entries.size <= this.entryLimit) break;
      this.remove(oldest);
    }
  }

  private remove(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.bytes -= entry.bytes;
    this.entries.delete(key);
  }
}
