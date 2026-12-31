import { Platform } from 'react-native';
import type { CompanyFinancials } from './financials';

function getFinancialsEndpoint(name: string, symbol?: string): string | null {
  const params = new URLSearchParams({ name });
  if (symbol) params.set('symbol', symbol);
  const query = `?${params.toString()}`;

  if (Platform.OS === 'web') return `/financials${query}`;
  const rawBase = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!rawBase) return null;
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:' && !(__DEV__ && parsed.protocol === 'http:')) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}/financials${query}`;
  } catch {
    return null;
  }
}

export async function fetchIpoFinancials(
  name: string,
  symbol?: string,
  signal?: AbortSignal
): Promise<CompanyFinancials | null> {
  const url = getFinancialsEndpoint(name, symbol);
  if (!url) return null;

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    signal,
  });
  if (!response.ok) {
    throw new Error(`Financials HTTP ${response.status}`);
  }
  return (await response.json()) as CompanyFinancials;
}
