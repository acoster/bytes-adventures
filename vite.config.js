import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

function githubPagesNoJekyll(outDir = 'docs') {
  return {
    name: 'github-pages-nojekyll',
    closeBundle() {
      mkdirSync(resolve(outDir), { recursive: true });
      writeFileSync(resolve(outDir, '.nojekyll'), '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), githubPagesNoJekyll('docs')],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    target: 'esnext',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
  },
});
