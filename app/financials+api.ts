import {
  fetchCompanyFinancials,
  FinancialsError,
  type CompanyFinancials,
} from '@/src/services/financials';

const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000;
const ALPHA_VANTAGE_CACHE_TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { data: Promise<CompanyFinancials>; expires: number }>();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const name = url.searchParams.get('name')?.trim() ?? '';
  const symbol = url.searchParams.get('symbol')?.trim() || undefined;

  if (!name || name.length > 120) {
    return Response.json(
      { error: 'Query parameter "name" is required.' },
      { status: 400 }
    );
  }

  const apiKey = process.env.INDIAN_API_KEY?.trim();
  const alphaVantageKey = process.env.ALPHA_VANTAGE_API_KEY?.trim();
  const baseUrl = process.env.INDIAN_API_BASE_URL?.trim();
  if (!apiKey && !alphaVantageKey) {
    return Response.json(
      {
        hasData: false,
        source: 'indianapi',
        market: null,
        incomeStatement: [],
        balanceSheet: [],
        cashFlow: [],
        fetchedAt: new Date().toISOString(),
        error: 'No financial data API key is configured.',
      } satisfies CompanyFinancials & { error: string },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const cacheKey = `${name.toLowerCase()}::${symbol?.toLowerCase() ?? ''}`;
  const entry = cache.get(cacheKey);
  if (entry && Date.now() < entry.expires) {
    try {
      return Response.json(await entry.data, {
        headers: { 'Cache-Control': 'public, max-age=300' },
      });
    } catch {
      cache.delete(cacheKey);
    }
  }

  const pending = fetchCompanyFinancials({
    name,
    symbol,
    apiKey,
    alphaVantageKey,
    baseUrl,
  });
  cache.set(cacheKey, { data: pending, expires: Date.now() + DEFAULT_CACHE_TTL_MS });

  try {
    const data = await pending;
    if (data.source === 'alphavantage' || data.source === 'combined') {
      cache.set(cacheKey, {
        data: pending,
        expires: Date.now() + ALPHA_VANTAGE_CACHE_TTL_MS,
      });
    }
    return Response.json(data, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch (err) {
    cache.delete(cacheKey);
    const status = err instanceof FinancialsError ? 502 : 500;
    return Response.json(
      { error: err instanceof FinancialsError ? err.message : 'Financial data unavailable.' },
      { status }
    );
  }
}
