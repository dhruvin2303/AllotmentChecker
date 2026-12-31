import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchCompanyFinancials,
  parseAlphaVantageQuote,
  parseMarketSummary,
  parseStatementRows,
} from '../src/services/financials.ts';

test('parses market summary and statement rows cleanly', () => {
  const market = parseMarketSummary({
    companyName: 'Example Corp',
    industry: 'Steel',
    currentPrice: { NSE: '156.80', BSE: '156.60' },
    yearHigh: '224.40',
    yearLow: '152.25',
    stockDetailsReusableData: {
      marketCap: '195652.02',
      pPerEBasicExcludingExtraordinaryItemsTTM: '19.81',
      currentDividendYieldCommonStockPrimaryIssueLTM: '2.58',
      totalDebtPerTotalEquityMostRecentQuarter: '0.99',
      NetIncome: '10793.87',
      FiscalYear: '2026',
      averageRating: 'Buy',
    },
  });

  assert.equal(market?.currentPriceNse, '₹156.8');
  assert.equal(market?.marketCapCr, '₹1,95,652 Cr');
  assert.equal(market?.peRatio, '19.81');
  assert.equal(market?.averageRating, 'Buy');

  const income = parseStatementRows(
    { sales: '232,140', operating_profit: '34,352', opm: '15%', eps: '8.65' },
    'yoy_results'
  );
  assert.deepEqual(income, [
    { label: 'Sales / Revenue', value: '₹2,32,140 Cr' },
    { label: 'Operating Profit', value: '₹34,352 Cr' },
    { label: 'Operating Margin (OPM)', value: '15%' },
    { label: 'EPS', value: '₹8.65' },
  ]);

  const cf = parseStatementRows(
    { 'Cash from operating activity': '20,301' },
    'cashflow'
  );
  assert.deepEqual(cf, [{ label: 'Operating Activity', value: '₹20,301 Cr' }]);

  assert.equal(parseMarketSummary({ error: 'Stock not found' }), null);
  assert.deepEqual(parseStatementRows({}, 'balancesheet'), []);
});

test('falls back from company name to symbol and returns hasData=false when unlisted', async t => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    seen.push(url);
    if (url.includes('name=Acme%20IPO')) {
      return Response.json({ error: 'Stock not found' });
    }
    if (url.includes('name=ACME') && url.includes('/stock?')) {
      return Response.json({
        companyName: 'Acme Corp',
        currentPrice: { BSE: '120.00' },
      });
    }
    if (url.includes('yoy_results') && url.includes('ACME')) {
      return Response.json({ sales: '500', net_profit: '42' });
    }
    return Response.json({});
  });

  const found = await fetchCompanyFinancials({
    name: 'Acme IPO',
    symbol: 'ACME',
    apiKey: 'test-key',
  });
  assert.equal(found.hasData, true);
  assert.equal(found.matchedQuery, 'ACME');
  assert.equal(found.market?.currentPriceBse, '₹120');
  assert.equal(found.incomeStatement.length, 2);
  assert.ok(seen.some((u) => u.includes('name=Acme%20IPO')));
  assert.ok(seen.some((u) => u.includes('name=ACME')));
});

test('parses Alpha Vantage GLOBAL_QUOTE and falls back when IndianAPI lacks price', async t => {
  const parsed = parseAlphaVantageQuote({
    'Global Quote': {
      '01. symbol': 'TATASTEEL.BSE',
      '02. open': '158.3500',
      '03. high': '160.0000',
      '04. low': '152.2500',
      '05. price': '155.0000',
      '06. volume': '1185600',
      '07. latest trading day': '2026-12-30',
      '08. previous close': '157.9000',
      '09. change': '-2.9000',
      '10. change percent': '-1.8366%',
    },
  });
  assert.equal(parsed?.currentPriceBse, '₹155');
  assert.equal(parsed?.volume, '11,85,600');
  assert.equal(parsed?.quoteSource, 'alphavantage');

  assert.equal(parseAlphaVantageQuote({ Information: 'rate limit' }), null);

  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('alphavantage.co')) {
      return Response.json({
        'Global Quote': {
          '02. open': '100.00',
          '05. price': '105.00',
          '08. previous close': '99.00',
          '10. change percent': '6.06%',
        },
      });
    }
    return Response.json({ error: 'Stock not found' });
  });

  const combined = await fetchCompanyFinancials({
    name: 'Demo Corp',
    symbol: 'DEMO',
    alphaVantageKey: 'test-av-key',
  });
  assert.equal(combined.hasData, true);
  assert.equal(combined.source, 'alphavantage');
  assert.equal(combined.market?.currentPriceBse, '₹105');
});
