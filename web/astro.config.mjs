import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

// Read web/.env (CENTER, WP_URL). Values already set in the shell win.
Object.assign(process.env, { ...loadEnv('', process.cwd(), ''), ...process.env });

// One codebase builds one center at a time: CENTER=greenhaven npm run build
const center = process.env.CENTER ?? 'greenhaven';
const { default: site } = await import(`./sites/${center}/site.config.mjs`);

const wpHost = process.env.WP_URL ? new URL(process.env.WP_URL).hostname : undefined;

export default defineConfig({
  site: site.url,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  image: { domains: wpHost ? [wpHost] : [] },
  integrations: [sitemap({ filter: (page) => !page.endsWith('/404/') })],
  vite: {
    define: { 'import.meta.env.CENTER': JSON.stringify(center) },
  },
});
