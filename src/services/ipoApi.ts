import { Platform } from 'react-native';
import type { IpoItem } from '../types/index';
import { fetchCalendar } from './calendar';

export interface CalendarFeed {
  ipos: IpoItem[];
  fetchedAt: string;
  source?: 'indianapi' | 'groww';
}

function getServerCalendarUrl(): string | null {
  if (Platform.OS === 'web') return '/ipos';
  const rawBase = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!rawBase) return null;
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:' && !(__DEV__ && parsed.protocol === 'http:')) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}/ipos`;
  } catch {
    return null;
  }
}

async function fetchServerCalendar(url: string): Promise<CalendarFeed> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  const response = await fetch(url, {
    signal: controller.signal,
    headers: { Accept: 'application/json' },
  }).finally(() => clearTimeout(timer));
  if (!response.ok) throw new Error('Calendar unavailable');
  const feed = (await response.json()) as CalendarFeed;
  if (!Array.isArray(feed.ipos) || !feed.ipos.length || !Date.parse(feed.fetchedAt)) {
    throw new Error('Invalid calendar');
  }
  return feed;
}

export async function fetchLiveIpos(): Promise<CalendarFeed> {
  const url = getServerCalendarUrl();
  if (url) {
    if (Platform.OS === 'web') {
      return fetchServerCalendar(url);
    }
    try {
      return await fetchServerCalendar(url);
    } catch {
      // Fall back to direct Groww scraping on native if the configured server is unreachable.
    }
  }
  const feed = await fetchCalendar();
  return { ...feed, source: 'groww' };
}
