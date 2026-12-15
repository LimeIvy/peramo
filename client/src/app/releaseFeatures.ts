export const releaseChannels = ["beta", "preview"] as const;
export type ReleaseChannel = (typeof releaseChannels)[number];

export const releaseChannel: ReleaseChannel = import.meta.env.VITE_RELEASE_CHANNEL === "preview" ? "preview" : "beta";

const featuresByChannel = {
  beta: { cloudSpeech: false },
  preview: { cloudSpeech: true },
} as const;

export function getReleaseFeatures(channel: ReleaseChannel) {
  return featuresByChannel[channel];
}

export const releaseFeatures = getReleaseFeatures(releaseChannel);
