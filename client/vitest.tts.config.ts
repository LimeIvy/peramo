import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/common/**/*.test.ts", "src/features/tts/*.test.ts", "src/features/translation/*.test.ts", "src/features/study/*.test.ts", "src/features/setup/*.test.ts", "src/features/voice-registration/*.test.ts"],
  },
});
