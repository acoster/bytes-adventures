import { writeFileSync, mkdirSync, readdirSync } from 'node:fs';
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

function jsonMapEditorPlugin() {
  const mapsDir = resolve('src/levels/maps');
  return {
    name: 'json-map-editor-dev-api',
    configureServer(server) {
      server.middlewares.use('/__editor/health', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, devSave: true }));
      });

      server.middlewares.use('/__editor/list-maps', (_req, res) => {
        mkdirSync(mapsDir, { recursive: true });
        const files = readdirSync(mapsDir).filter((f) => f.endsWith('.json'));
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, files }));
      });

      server.middlewares.use('/__editor/save-map', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 5_000_000) {
            res.statusCode = 413;
            res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
          }
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const rawId = String(parsed?.id || parsed?.map?.id || '').trim().toLowerCase();
            if (!/^[a-z0-9_-]{1,48}$/.test(rawId)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: `Invalid map id "${rawId}"` }));
              return;
            }
            const mapObj = parsed.map || parsed;
            mkdirSync(mapsDir, { recursive: true });
            const outPath = resolve(mapsDir, `${rawId}.json`);
            writeFileSync(outPath, JSON.stringify(mapObj, null, 2) + '\n', 'utf8');
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                id: rawId,
                path: `src/levels/maps/${rawId}.json`,
              })
            );
          } catch (err) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [jsonMapEditorPlugin(), viteSingleFile(), githubPagesNoJekyll('docs')],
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
