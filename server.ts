import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  gatherLiveFeeds,
  runCronIngest,
  verifyCronAuthorization,
} from './lib/ingest.js';
import { fetchSriLankaWeather } from './lib/weather.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, runtime: 'node-local', timestamp: new Date().toISOString() });
  });

  app.get('/api/live-feeds', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const { payload } = await gatherLiveFeeds(force);
      res.setHeader(
        'Cache-Control',
        force ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=180'
      );
      res.json(payload);
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to fetch upstream agency feeds',
      });
    }
  });

  app.get('/api/weather', async (req, res) => {
    try {
      const city = typeof req.query.city === 'string' ? req.query.city : 'Colombo';
      const data = await fetchSriLankaWeather(city);
      res.setHeader(
        'Cache-Control',
        'public, max-age=0, s-maxage=180, stale-while-revalidate=300'
      );
      res.json(data);
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to fetch weather forecast',
      });
    }
  });

  app.all('/api/cron/ingest', async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!verifyCronAuthorization(authHeader)) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    try {
      const result = await runCronIngest(true);
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.ok ? 200 : 207).json(result);
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Cron ingestion failed',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`LankaWatch server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
