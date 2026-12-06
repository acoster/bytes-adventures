import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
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

// Writes the offline service worker next to the built page, stamped with a hash of the
// build so each deploy installs a new worker and replaces the cached copy (src/pwa/sw.js).
function serviceWorkerPlugin(outDir = 'docs') {
  let isBuild = false;
  return {
    name: 'offline-service-worker',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    closeBundle() {
      if (!isBuild) return;
      const hash = createHash('sha256');
      hash.update(readFileSync(resolve(outDir, 'index.html')));
      hash.update(readFileSync(resolve('public/manifest.webmanifest')));
      for (const f of readdirSync(resolve('public/icons')).sort()) {
        hash.update(f);
        hash.update(readFileSync(resolve('public/icons', f)));
      }
      const buildId = hash.digest('hex').slice(0, 12);
      const sw = readFileSync(resolve('src/pwa/sw.js'), 'utf8')
        .replace("const BUILD_ID = '__BUILD_ID__';", `const BUILD_ID = '${buildId}';`);
      writeFileSync(resolve(outDir, 'sw.js'), sw);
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
  plugins: [
    jsonMapEditorPlugin(),
    viteSingleFile(),
    githubPagesNoJekyll('docs'),
    serviceWorkerPlugin('docs'),
  ],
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
