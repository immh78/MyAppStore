import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://immh78.github.io',
  base: '/MyAppStore',
  trailingSlash: 'always',
  integrations: [react()],
  devToolbar: { enabled: false },
});
