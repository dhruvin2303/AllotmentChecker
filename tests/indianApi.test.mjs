import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_INDIAN_API_BASE_URL,
  fetchIndianApiCalendar,
  parseIndianApiIpos,
} from '../src/services/indianApi.ts';

test('parses grouped IndianAPI payloads into normalized IPO items', () => {
  const feed = parseIndianApiIpos(
    {
      active: [
        {
          symbol: 'ACME',
          name: 'Acme Tech IPO',
          is_sme: false,
          min_price: 95,
          max_price: 100,
          lot_size: 150,
          min_bid_quantity: 150,
          bidding_start_date: '2026-11-10',
          bidding_end_date: '2026-11-12',
          allotment_date: '2026-11-13',
          listing_date: '2026-11-16',
          overall_subscription: 4.567,
          issue_size: '₹500 Cr',
          registrar: 'KFin Technologies Limited',
          logo_url: 'https://example.com/acme.png',
        },
      ],
      closed: [
        {
          symbol: 'CLOSEDCO',
          name: 'Closed Co Limited',
          is_sme: true,
          bidding_end_date: '2026-02-30',
          rta_link: 'https://fakekfintech.com/',
        },
      ],
      upcoming: [
        {
          company_name: 'Future Ltd',
          price_band: '120–125',
          lot_size: 120,
          bidding_start_date: '15 Dec 2026',
          logo_url: 'http://insecure.example.com/logo.png',
        },
      ],
      listed: [
        {
          symbol: 'LISTED',
          name: 'Listed Corp',
          listing_price: 210,
          listing_gains: '+12%',
        },
      ],
    },
    '2026-11-10T05:00:00.000Z'
  );

  assert.equal(feed.source, 'indianapi');
  assert.equal(feed.ipos.length, 4);

  const [active, closed, upcoming, listed] = feed.ipos;
  assert.equal(active.id, 'live-acme');
  assert.equal(active.category, 'Mainboard');
  assert.equal(active.status, 'awaiting');
  assert.equal(active.priceBand, '₹95–100');
  assert.equal(active.lotSize, 150);
  assert.equal(active.subscriptionTotal, '4.57x');
  assert.equal(active.registrarId, 'kfintech');
  assert.equal(active.logoUrl, 'https://example.com/acme.png');

  assert.equal(closed.category, 'SME');
  assert.equal(closed.closed, true);
  assert.equal(closed.status, 'awaiting');
  assert.equal(closed.closeDate, '');
  assert.equal(closed.registrarId, 'bse');

  assert.equal(upcoming.status, 'upcoming');
  assert.equal(upcoming.priceBand, '₹120–125');
  assert.equal(upcoming.openDate, '2026-12-15');
  assert.equal(upcoming.logoUrl, undefined);

  assert.equal(listed.listed, true);
  assert.equal(listed.status, 'declared');
  assert.match(listed.notes ?? '', /Listing price ₹210/);
  assert.match(listed.notes ?? '', /Listing gain \+12%/);
});

test('parses flat array responses wrapped in data and rejects empty payloads', () => {
  const feed = parseIndianApiIpos({
    data: [{ name: 'Flat Array IPO', status: 'Upcoming', is_sme: true }],
  });
  assert.equal(feed.ipos.length, 1);
  assert.equal(feed.ipos[0].id, 'live-flat-array');
  assert.equal(feed.ipos[0].status, 'upcoming');
  assert.equal(feed.ipos[0].category, 'SME');

  const preApply = parseIndianApiIpos({
    pre_apply: [{ symbol: 'PREAPP', name: 'Pre Apply Ltd', is_sme: false }],
    listed: [{ symbol: 'GAINCO', name: 'Gain Co', listing_price: 115, listing_gains: 15 }],
  });
  assert.equal(preApply.ipos.length, 2);
  assert.equal(preApply.ipos[0].status, 'upcoming');
  assert.match(preApply.ipos[1].notes ?? '', /Listing price ₹115/);
  assert.match(preApply.ipos[1].notes ?? '', /Listing gain \+15%/);

  assert.throws(() => parseIndianApiIpos({ upcoming: [], active: [], closed: [] }), /no IPO records/);
  assert.throws(() => parseIndianApiIpos('bad payload'), /unexpected response/);
});

test('sends x-api-key to /ipo', async t => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, `${DEFAULT_INDIAN_API_BASE_URL}/ipo`);
    assert.equal(init.method, 'GET');
    assert.equal(init.headers['x-api-key'], 'test-key');
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    return Response.json({
      upcoming: [{ name: 'Smoke Test IPO', symbol: 'SMOKE' }],
    });
  });

  const feed = await fetchIndianApiCalendar({ apiKey: 'test-key' });
  assert.equal(feed.source, 'indianapi');
  assert.equal(feed.ipos[0].symbol, 'SMOKE');
});

test('surfaces auth and configuration errors cleanly', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('denied', { status: 401 }));
  await assert.rejects(fetchIndianApiCalendar({ apiKey: 'bad-key' }), /denied access/);

  await assert.rejects(fetchIndianApiCalendar({ apiKey: '   ' }), /missing or invalid/);
  await assert.rejects(
    fetchIndianApiCalendar({ apiKey: 'test-key', baseUrl: 'http://insecure.example.com' }),
    /must use https/
  );
});
