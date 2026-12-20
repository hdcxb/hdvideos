import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://video.hdcxb.net',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
});
