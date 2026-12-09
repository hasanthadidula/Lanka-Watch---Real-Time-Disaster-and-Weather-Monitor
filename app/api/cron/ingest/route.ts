import { runCronIngest, verifyCronAuthorization } from '@/lib/ingest';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function handleCronIngest(request: Request): Promise<Response> {
  const authHeader = request.headers.get('authorization');
  if (!verifyCronAuthorization(authHeader)) {
    return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runCronIngest(true);
    return Response.json(result, {
      status: result.ok ? 200 : 207,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Cron ingestion failed',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleCronIngest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleCronIngest(request);
}
