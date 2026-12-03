import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defaultLegalHtml, englishGuideRedirects, guideBase, legacyGuideBase, localizeGuideHtml, localizeLegalHtml } from './scripts/public-routes.mjs';

export default defineConfig({
  plugins: [react(), {
    name: 'public-static-pages',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const path = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
        const redirectedGuide = englishGuideRedirects.get(path);
        if (redirectedGuide) {
          res.writeHead(301, { Location: redirectedGuide + url.search });
          return res.end();
        }
        const guide = /^\/(?:ro\/ghiduri|ghiduri|en\/guides)\/(?:[a-z0-9-]+\/)?$/.test(path);
        const isLocalizedGuide = path.startsWith(guideBase);
        const legal = path.match(/^\/(?:(ro|en)\/)?(privacy|terms)\/$/);
        if (!guide && !legal) return next();
        const source = legal ? `/${legal[2]}/` : isLocalizedGuide ? legacyGuideBase + path.slice(guideBase.length) : path;
        try {
          const html = await readFile(resolve('public', source.slice(1), 'index.html'), 'utf8');
          if (!isLocalizedGuide && source.startsWith(legacyGuideBase)) {
            res.writeHead(301, { Location: guideBase + source.slice(legacyGuideBase.length) + url.search });
            return res.end();
          }
          const localized = legal ? legal[1] ? localizeLegalHtml(html, legal[1] === 'ro' ? 'ro' : 'en', source) : defaultLegalHtml(html, source)
            : isLocalizedGuide ? localizeGuideHtml(html) : html;
          const transformed = await server.transformIndexHtml(path, localized);
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(transformed);
        } catch (error) {
          if (guide && (error as NodeJS.ErrnoException).code === 'ENOENT') {
            return next();
          }
          next(error);
        }
      });
    },
  }],
  build: {
    manifest: true,
    rollupOptions: {
      input: { app: resolve('index.html'), publicHeader: resolve('src/public-header.tsx') },
    },
  },
  server: { host: '127.0.0.1' },
});
