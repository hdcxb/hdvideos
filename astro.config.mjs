import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

const base = process.env.SITE_BASE || '/';
const site = process.env.SITE_URL || 'https://hdcxb.github.io';

function flattenVideoRoutes() {
  return {
    name: 'flatten-video-routes',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const outDir = fileURLToPath(dir);
        const vDir = path.join(outDir, 'v');
        if (!fs.existsSync(vDir)) return;
        for (const entry of fs.readdirSync(vDir, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const subDir = path.join(vDir, entry.name);
          const indexHtml = path.join(subDir, 'index.html');
          if (!fs.existsSync(indexHtml)) continue;
          const targetHtml = path.join(vDir, `${entry.name}.html`);
          fs.renameSync(indexHtml, targetHtml);
          fs.rmSync(subDir, { recursive: true, force: true });
        }
      },
    },
  };
}

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  integrations: [flattenVideoRoutes()],
  vite: {
    plugins: [tailwindcss()],
  },
});
