import { fetchCalendar } from '@/src/services/calendar';
import { fetchIndianApiCalendar } from '@/src/services/indianApi';
import type { IpoItem } from '@/src/types';

export interface CalendarResponse {
  ipos: IpoItem[];
  fetchedAt: string;
  source: 'indianapi' | 'groww';
}

let pending: Promise<CalendarResponse> | undefined;
let expires = 0;

async function loadCalendar(): Promise<CalendarResponse> {
  const apiKey = process.env.INDIAN_API_KEY?.trim();
  const baseUrl = process.env.INDIAN_API_BASE_URL?.trim();

  if (apiKey) {
    try {
      return await fetchIndianApiCalendar({ apiKey, baseUrl });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      console.warn(`[ipos] IndianAPI unavailable (${reason}); falling back to Groww.`);
    }
  }

  const groww = await fetchCalendar();
  return { ...groww, source: 'groww' };
}

export async function GET() {
  if (!pending || Date.now() >= expires) {
    expires = Date.now() + 300000;
    pending = loadCalendar();
  }
  try {
    return Response.json(await pending, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch {
    pending = undefined;
    return Response.json({ error: 'Calendar unavailable' }, { status: 502 });
  }
}
