import { invoke } from "@tauri-apps/api/core";

export type VoiceProfile = {
  id: string;
  name: string;
  createdAt: number;
};

export type VoiceProfileLibrary = {
  profiles: VoiceProfile[];
  selectedId: string | null;
};

type SavedVoiceProfile = {
  profile: VoiceProfile;
  embeddingNpy: number[];
};

export function saveVoiceProfile(name: string, embedding: number[]) {
  return invoke<VoiceProfile>("save_voice_profile", {
    id: crypto.randomUUID(),
    name,
    embedding,
  });
}

export function loadSelectedVoiceProfile() {
  return invoke<SavedVoiceProfile | null>("load_selected_voice_profile");
}

export function loadVoiceProfile(id: string) {
  return invoke<SavedVoiceProfile>("load_voice_profile", { id });
}

export function listVoiceProfiles() {
  return invoke<VoiceProfileLibrary>("list_voice_profiles");
}

export function selectVoiceProfile(id: string) {
  return invoke<VoiceProfileLibrary>("select_voice_profile", { id });
}

export function deleteVoiceProfile(id: string) {
  return invoke<VoiceProfileLibrary>("delete_voice_profile", { id });
}
