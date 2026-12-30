import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchCalendar, marketDate, pageData } from '../src/services/calendar.ts';
import { formatShortDate, isValidIsoDate } from '../src/utils/validators.ts';

function page(pageProps) {
  return new Response(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script>`);
}

test('calendar dates are in IST and missing dates are never invented', () => {
  assert.equal(marketDate(Date.parse('2026-12-31T19:00Z')), '2027-01-01');
  assert.equal(marketDate('2026-02-30'), '');
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(formatShortDate(''), 'TBA');
});

test('calendar rejects unexpected HTML and empty responses', async t => {
  assert.throws(() => pageData('unavailable'));
  t.mock.method(globalThis, 'fetch', async () => page({
    openDataList: [], closedDataList: [], upcomingDataList: [],
  }));
  await assert.rejects(fetchCalendar(), /Empty calendar/);
});

test('closed is distinct from declared, minimum quantity differs from lot, unknown links use BSE', async t => {
  const offer = { searchId: 'example-ipo', companyName: 'Example', isSme: true, symbol: 'EX' };
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/ipo')) return page({
      openDataList: [{ ...offer, categories: [{ category: 'IND_SME', lotSize: 500,
        minBidQuantity: 1000, minPrice: 95, maxPrice: 100 }] }],
      closedDataList: [{ ...offer, searchId: 'closed-ipo', symbol: 'C' },
        { ...offer, searchId: 'listed-ipo', isListed: true }],
      upcomingDataList: [{ ...offer, searchId: 'future-ipo' }],
    });
    if (url.endsWith('closed-ipo')) throw new Error('detail offline');
    return page({ ipoData: { symbol: 'EX', allotmentDate: '2027-01-02T00:00:00',
      rtaLink: 'https://fakekfintech.com/' } });
  });
  const { ipos: [open, closed, listed, future] } = await fetchCalendar();
  assert.equal(open.lotSize, 500);
  assert.equal(open.minimumQuantity, 1000);
  assert.equal(open.registrarId, 'bse');
  assert.equal(open.allotmentDate, '2027-01-02');
  assert.equal(closed.closed, true);
  assert.equal(closed.status, 'awaiting');
  assert.equal(listed.status, 'declared');
  assert.equal(future.status, 'upcoming');
  assert.equal(future.lotSize, null);
  assert.equal(future.allotmentDate, '');
});
