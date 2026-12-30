import { Platform } from 'react-native';
import { fetchCalendar } from './calendar';

export type CalendarFeed = Awaited<ReturnType<typeof fetchCalendar>>;

export async function fetchLiveIpos(): Promise<CalendarFeed> {
  if (Platform.OS !== 'web') return fetchCalendar();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  const response = await fetch('/ipos', { signal: controller.signal, headers: { Accept: 'application/json' } })
    .finally(() => clearTimeout(timer));
  if (!response.ok) throw new Error('Calendar unavailable');
  const feed = await response.json() as CalendarFeed;
  if (!Array.isArray(feed.ipos) || !feed.ipos.length || !Date.parse(feed.fetchedAt)) {
    throw new Error('Invalid calendar');
  }
  return feed;
}
