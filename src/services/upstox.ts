// https://upstox.com/developer/api-documentation/get-ipo-orders/
export type OrderOutcome = 'allotted' | 'not_allotted' | 'pending' | 'cancelled' | 'rejected' | 'unconfirmed';

export interface IpoOrder {
  id: string;
  symbol: string;
  issue: string;
  submitted: string;
  outcome: OrderOutcome;
  shares?: number;
}

interface OrderPage {
  orders: IpoOrder[];
  page: number;
  more: boolean;
  partial: boolean;
}

export class OrderError extends Error {}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readOrder(raw: unknown): IpoOrder | null {
  if (!object(raw) || typeof raw.order_id !== 'string' || !raw.order_id.trim() ||
      typeof raw.symbol !== 'string' || !raw.symbol.trim()) return null;
  const { status, order_status: order, units_allotted: units } = raw;
  const yes = status === 'ipo_allotted' || order === 'allotted';
  const no = status === 'ipo_not_allotted' || order === 'not_allotted';
  const cancelled = status === 'application_deleted' || !!raw.cancel_accepted_date;
  const rejected = !!raw.rejection_date;
  const quantity = typeof units === 'number' && Number.isSafeInteger(units) && units >= 0
    ? units : undefined;

  // A zero is also sent while waiting for allotment. Only a terminal broker
  // status establishes the outcome. Fail closed on contradictory fields.
  let outcome: OrderOutcome = 'unconfirmed';
  const conflicts = [yes, no, cancelled, rejected].filter(Boolean).length > 1;
  if (!conflicts && (units == null || quantity !== undefined)) {
    if (yes && quantity !== 0) outcome = 'allotted';
    else if (!quantity) {
      if (no) outcome = 'not_allotted';
      else if (cancelled) outcome = 'cancelled';
      else if (rejected) outcome = 'rejected';
      else if (order === 'scheduled' || order === 'success' || status === 'awaiting_mandate') {
        outcome = 'pending';
      }
    }
  }
  return {
    id: raw.order_id,
    symbol: raw.symbol.trim(),
    issue: typeof raw.id === 'string' ? raw.id.replace(/-ipo$/i, '').replace(/-/g, ' ') : '',
    submitted: typeof raw.created_at === 'string' ? raw.created_at.slice(0, 10) : '',
    outcome,
    shares: outcome === 'allotted' ? quantity : undefined,
  };
}

export function parseUpstoxOrders(payload: unknown, page: number): OrderPage {
  if (!object(payload) || !['success', 'partial_success'].includes(String(payload.status)) ||
      !Array.isArray(payload.data)) {
    throw new OrderError('Upstox returned an unexpected response. Try again later.');
  }
  const orders = payload.data.map(readOrder).filter((o): o is IpoOrder => !!o);
  const meta = object(payload.meta_data) ? payload.meta_data.page : null;
  const pages = object(meta) && meta.page_number === page && typeof meta.total_pages === 'number'
    ? meta.total_pages : undefined;
  return {
    orders, page,
    more: pages !== undefined ? page < pages : payload.data.length === 30,
    partial: payload.status === 'partial_success' || orders.length !== payload.data.length,
  };
}

export async function fetchUpstoxOrders(token: string, page: number, signal: AbortSignal): Promise<OrderPage> {
  const bearer = token.trim().replace(/^Bearer\s+/i, '');
  if (!bearer || /\s/.test(bearer) || !Number.isSafeInteger(page) || page < 1) {
    throw new OrderError('Enter a valid Upstox access token.');
  }
  const response = await fetch('https://api.upstox.com/v2/ipos/orders?page_number=' + page + '&records=30', {
    method: 'GET',
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + bearer },
    credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
  });
  if (response.status === 401 || response.status === 403) {
    throw new OrderError('Upstox denied access. Check your token or generate a new one.');
  }
  if (response.status === 429) throw new OrderError('Upstox request limit reached. Wait a minute and retry.');
  if (!response.ok) throw new OrderError('Upstox could not return your orders. Try again later.');
  return parseUpstoxOrders(await response.json(), page);
}
