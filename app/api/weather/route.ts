import { fetchSriLankaWeather } from '@/lib/weather';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const city = searchParams.get('city') ?? 'Colombo';

  try {
    const data = await fetchSriLankaWeather(city);
    return Response.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : 'Unable to load Sri Lanka weather data',
      },
      { status: 502 }
    );
  }
}
