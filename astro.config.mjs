import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  output: 'static',
  site: 'https://fuzuki.cn',
  integrations: [react()],
  devToolbar: { enabled: false },
  build: { format: 'file' }
});
