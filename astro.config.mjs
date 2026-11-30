// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/site.config.mjs';

export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  integrations: [sitemap()],
});
