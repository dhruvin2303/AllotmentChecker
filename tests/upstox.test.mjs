import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchUpstoxOrders, parseUpstoxOrders } from '../src/services/upstox.ts';

const order = { order_id: 'TEST001', symbol: 'EXAMPLE', units_allotted: 0 };
const result = (fields) => parseUpstoxOrders({ status: 'success', data: [{ ...order, ...fields }] }, 1).orders[0];

test('final outcomes use broker status and retain only confirmed share counts', () => {
  const yes = result({ status: 'ipo_allotted', order_status: 'allotted', units_allotted: 73 });
  assert.equal(yes.outcome, 'allotted');
  assert.equal(yes.shares, 73);
  assert.equal(result({ order_status: 'not_allotted' }).outcome, 'not_allotted');
  assert.equal(result({ status: 'ipo_not_allotted' }).outcome, 'not_allotted');
  assert.equal(result({ status: 'application_deleted' }).outcome, 'cancelled');
  assert.equal(result({ rejection_date: '2026-11-30' }).outcome, 'rejected');
});

test('accepted mandates, zero quantity and inconsistent status are never interpreted as final results', () => {
  assert.equal(result({ order_status: 'success', payment_status: 'mandate_accepted' }).outcome, 'pending');
  assert.equal(result({ status: 'awaiting_mandate' }).outcome, 'pending');
  for (const fields of [{}, { status: 'new_status' }, { status: 'ipo_allotted' },
    { order_status: 'not_allotted', units_allotted: 30 },
    { status: 'ipo_not_allotted', order_status: 'allotted' }]) {
    assert.equal(result(fields).outcome, 'unconfirmed');
  }
});

test('fetches the documented page directly and discards private broker fields', async t => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://api.upstox.com/v2/ipos/orders?page_number=2&records=30');
    assert.equal(init.method, 'GET');
    assert.equal(init.headers.Authorization, 'Bearer test-only');
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    return Response.json({ status: 'success', data: [{ ...order, upi: 'private', bids: [] }],
      meta_data: { page: { page_number: 2, total_pages: 3 } } });
  });
  const page = await fetchUpstoxOrders('Bearer test-only', 2, new AbortController().signal);
  assert.equal(page.more, true);
  assert.equal('upi' in page.orders[0], false);
  assert.equal('bids' in page.orders[0], false);
});

test('invalid responses, empty lists and provider failures stay distinct', async t => {
  assert.throws(() => parseUpstoxOrders({ status: 'error' }, 1));
  assert.deepEqual(parseUpstoxOrders({ status: 'success', data: [] }, 1).orders, []);
  assert.equal(parseUpstoxOrders({ status: 'partial_success', data: [null] }, 1).partial, true);
  t.mock.method(globalThis, 'fetch', async () => new Response('private', { status: 401 }));
  await assert.rejects(fetchUpstoxOrders('test-only', 1, new AbortController().signal), /denied access/);
});
