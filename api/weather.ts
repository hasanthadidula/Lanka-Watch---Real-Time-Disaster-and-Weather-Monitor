import type { IncomingMessage, ServerResponse } from 'http';
import { fetchSriLankaWeather } from '../lib/weather.js';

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
    const parsedUrl = new URL(req.url ?? '/api/weather', `https://${host}`);
    const city = (parsedUrl.searchParams.get('city') ?? 'Colombo').slice(0, 64);
    const data = await fetchSriLankaWeather(city);

    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=180, stale-while-revalidate=300');
    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=180, stale-while-revalidate=300');

    if (method === 'HEAD') {
      res.end();
      return;
    }

    res.end(JSON.stringify(data));
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Failed to fetch weather forecast',
      })
    );
  }
}
