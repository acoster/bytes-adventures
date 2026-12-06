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

const MAX_MAP_BYTES = 5_000_000;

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
        const reply = (status, payload) => {
          if (res.headersSent || res.writableEnded) return;
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(payload));
        };

        if (req.method !== 'POST') {
          reply(405, { ok: false, error: 'Method not allowed' });
          return;
        }

        // Only accept saves from the editor page served by this dev server. Requiring a JSON
        // content type forces a CORS preflight for cross-origin pages, and the Origin check
        // rejects any browser request that does reach us from another site.
        const contentType = String(req.headers['content-type'] || '');
        if (!contentType.toLowerCase().startsWith('application/json')) {
          reply(415, { ok: false, error: 'Content-Type must be application/json' });
          return;
        }
        const origin = req.headers.origin;
        const host = req.headers.host;
        if (origin && host && origin !== `http://${host}` && origin !== `https://${host}`) {
          reply(403, { ok: false, error: 'Cross-origin save rejected' });
          return;
        }

        let body = '';
        let aborted = false;
        req.on('data', (chunk) => {
          if (aborted) return;
          body += chunk;
          if (body.length > MAX_MAP_BYTES) {
            aborted = true;
            body = '';
            reply(413, { ok: false, error: 'Payload too large' });
            req.destroy();
          }
        });
        req.on('end', () => {
          if (aborted) return;
          try {
            const parsed = JSON.parse(body);
            const rawId = String(parsed?.id || parsed?.map?.id || '').trim().toLowerCase();
            if (!/^[a-z0-9_-]{1,48}$/.test(rawId)) {
              reply(400, { ok: false, error: `Invalid map id "${rawId}"` });
              return;
            }
            const mapObj = parsed.map || parsed;
            mkdirSync(mapsDir, { recursive: true });
            const outPath = resolve(mapsDir, `${rawId}.json`);
            writeFileSync(outPath, JSON.stringify(mapObj, null, 2) + '\n', 'utf8');
            reply(200, { ok: true, id: rawId, path: `src/levels/maps/${rawId}.json` });
          } catch (err) {
            reply(400, { ok: false, error: err.message });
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
