import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  "stories": [
    "../src/stories/**/*.mdx",
    "../src/stories/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    "@chromatic-com/storybook",
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-mcp"
  ],
  "framework": "@storybook/react-vite",
  viteFinal(config) {
    config.server ??= {};
    if (config.server.watch !== null) {
      config.server.watch ??= {};
      const ignored = config.server.watch.ignored;
      config.server.watch.ignored = [
        ...(Array.isArray(ignored) ? ignored : ignored ? [ignored] : []),
        /(?:^|[\\/])src-tauri(?:[\\/]|$)/,
      ];
    }
    return config;
  },
};
export default config;
