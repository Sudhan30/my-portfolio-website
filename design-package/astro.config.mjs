import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://sudharsana.dev',
  outDir: process.env.SITE_OUTPUT_DIR ?? './dist',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
  // Safari 15.4 is the oldest to be served; the default target is newer.
  vite: { build: { assetsInlineLimit: 0, target: ['chrome111', 'edge111', 'firefox114', 'safari15.4'] } },
});
