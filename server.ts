import 'dotenv/config';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequestHandler } from '@react-router/express';
import express from 'express';
import { RouterContextProvider } from 'react-router';
import type { ServerBuild } from 'react-router';
import { evaluateAdminHostRequest } from './src/lib/keamanan/admin-host.ts';

const app = express();
const isProd =
  process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost =
    typeof forwardedHost === 'string' && forwardedHost.trim()
      ? (forwardedHost.split(',')[0]?.trim() ?? '')
      : req.headers.host ?? '';
  const queryIdx = req.url.indexOf('?');
  const search = queryIdx >= 0 ? req.url.slice(queryIdx) : '';

  const hostEval = evaluateAdminHostRequest({
    hostname: rawHost,
    pathname: req.path,
    search,
  });

  if (hostEval.blockReasonStatus === 404) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store, private');
    res.status(404).type('text/plain').send('Halaman tidak ditemukan.');
    return;
  }

  if (hostEval.rewrittenUrl) {
    req.url = hostEval.rewrittenUrl;
    req.originalUrl = hostEval.rewrittenUrl;
  }

  next();
});

let viteDevServer: {
  middlewares: express.RequestHandler;
  ssrLoadModule: (id: string) => Promise<unknown>;
} | null = null;

if (!isProd) {
  const { createServer } = await import('vite');
  const devServer = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });
  viteDevServer = devServer;
  app.use(devServer.middlewares);
} else {
  const clientAssetsDir = path.resolve(process.cwd(), 'build/client/assets');
  const clientRootDir = path.resolve(process.cwd(), 'build/client');
  app.use(
    '/assets',
    express.static(clientAssetsDir, {
      immutable: true,
      maxAge: '1y',
    }),
  );
  app.use(
    express.static(clientRootDir, {
      maxAge: '1h',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader(
            'Cache-Control',
            'no-store, no-cache, must-revalidate, max-age=0',
          );
        }
      },
    }),
  );
}

app.use((req, res, next) => {
  const isDocLikeRequest =
    req.method === 'GET' &&
    !req.path.startsWith('/assets/') &&
    !req.path.startsWith('/api/') &&
    !req.path.startsWith('/@') &&
    !req.path.startsWith('/node_modules/') &&
    ((req.headers.accept || '').includes('text/html') || !/\.[a-z0-9]{2,6}$/i.test(req.path));
  if (isDocLikeRequest) {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, max-age=0',
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

app.all(
  '*',
  createRequestHandler({
    mode: isProd ? 'production' : 'development',
    build: async () => {
      if (!isProd && viteDevServer) {
        return (await viteDevServer.ssrLoadModule(
          'virtual:react-router/server-build',
        )) as ServerBuild;
      }
      const prodServerEntry = pathToFileURL(
        path.resolve(process.cwd(), 'build/server/index.js'),
      ).href;
      return (await import(/* @vite-ignore */ prodServerEntry)) as ServerBuild;
    },
    getLoadContext() {
      return new RouterContextProvider();
    },
  }),
);

if (!process.env.VERCEL) {
  const server = app.listen(port, host, () => {
    console.log(`GMG server running on http://${host}:${port}`);
  });

  // Pastikan keepAliveTimeout lebih panjang dari timeout keepalive reverse proxy (nginx 60s)
  // agar Node tidak memutus koneksi TCP saat proxy mengirim request navigasi (.data).
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}

export default app;
