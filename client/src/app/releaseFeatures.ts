const releaseChannel = import.meta.env.VITE_RELEASE_CHANNEL === "preview" ? "preview" : "beta";

const featuresByChannel = {
  beta: { cloudSpeech: false },
  preview: { cloudSpeech: true },
} as const;

export const releaseFeatures = featuresByChannel[releaseChannel];
