import type { IncomingMessage, ServerResponse } from 'http';
import { gatherLiveFeeds } from '../lib/ingest.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const host = req.headers.host ?? 'localhost';
    const parsedUrl = new URL(req.url ?? '/api/live-feeds', `https://${host}`);
    const force = parsedUrl.searchParams.get('refresh') === '1';
    const { payload } = await gatherLiveFeeds(force);

    res.statusCode = 200;
    const cacheHeader = force
      ? 'no-store'
      : 'public, max-age=0, s-maxage=60, stale-while-revalidate=180';
    res.setHeader('Cache-Control', cacheHeader);
    if (!force) {
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=60, stale-while-revalidate=180');
    }

    if (method === 'HEAD') {
      res.end();
      return;
    }

    res.end(JSON.stringify(payload));
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Failed to fetch upstream agency feeds',
      })
    );
  }
}
