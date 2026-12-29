import { defineConfig } from 'astro/config';
// The Pages workflow passes the real address, so none is written into the pages by hand.
export default defineConfig({
  site: (process.env.SITE_ORIGIN || 'https://sahiljangra12.github.io').replace(/^http:/, 'https:'),
  base: process.env.BASE_PATH || '/tensor-ignition',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 }, worker: { format: 'es' } },
  devToolbar: { enabled: false },
});
