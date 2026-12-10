import type { SpeechAudio } from "@/features/tts/useSpeech";

const audioLifetimeMs = 5 * 60_000;

class StudyAudioCache<Audio> {
  private entries = new Map<string, {
    audio: Audio;
    expiresAt: number;
    timeout: ReturnType<typeof setTimeout>;
  }>();

  private listeners = new Set<() => void>();

  get(key: string): Audio | undefined {
    const entry = this.entries.get(key);
    return entry && Date.now() < entry.expiresAt ? entry.audio : undefined;
  }

  set(key: string, audio: Audio) {
    clearTimeout(this.entries.get(key)?.timeout);
    this.entries.set(key, {
      audio,
      expiresAt: Date.now() + audioLifetimeMs,
      timeout: setTimeout(() => {
        this.entries.delete(key);
        this.notify();
      }, audioLifetimeMs),
    });
    this.notify();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  clear() {
    if (!this.entries.size) return;
    for (const entry of this.entries.values()) clearTimeout(entry.timeout);
    this.entries.clear();
    this.notify();
  }

  private notify() {
    for (const listener of this.listeners) listener();
  }
}

export const studySampleCache = new StudyAudioCache<SpeechAudio>();
export const studyRecordingCache = new StudyAudioCache<Blob>();

export function clearStudyAudioCaches() {
  studySampleCache.clear();
  studyRecordingCache.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", clearStudyAudioCaches);
}
