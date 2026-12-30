import { fetchCalendar } from '@/src/services/calendar';

let pending: ReturnType<typeof fetchCalendar> | undefined;
let expires = 0;

export async function GET() {
  if (!pending || Date.now() >= expires) {
    expires = Date.now() + 300000;
    pending = fetchCalendar();
  }
  try {
    return Response.json(await pending, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch {
    pending = undefined;
    return Response.json({ error: 'Calendar unavailable' }, { status: 502 });
  }
}
