import type { IncomingMessage, ServerResponse } from 'http';
import { runCronIngest, verifyCronAuthorization } from '../../lib/ingest.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (!verifyCronAuthorization(authHeader)) {
    res.statusCode = 401;
    res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
    return;
  }

  try {
    const result = await runCronIngest(true);
    res.statusCode = result.ok ? 200 : 207;
    res.end(JSON.stringify(result));
  } catch (error) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : 'Cron ingestion failed',
      })
    );
  }
}
