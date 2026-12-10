import { fetchLiveVietnamNews } from '../src/services/rssFetcher';

export async function GET(): Promise<Response> {
  const items = await fetchLiveVietnamNews(15);

  return new Response(
    JSON.stringify({
      items,
      fetchedAt: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 's-maxage=900, stale-while-revalidate=300',
      },
    },
  );
}
