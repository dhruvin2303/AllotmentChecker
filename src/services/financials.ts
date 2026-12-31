export const DEFAULT_INDIAN_API_BASE_URL = 'https://stock.indianapi.in';

export interface FinancialMetricRow {
  label: string;
  value: string;
}

export interface MarketFinancialSummary {
  companyName?: string;
  industry?: string;
  currentPriceNse?: string;
  currentPriceBse?: string;
  dayOpen?: string;
  dayHigh?: string;
  dayLow?: string;
  previousClose?: string;
  change?: string;
  percentChange?: string;
  volume?: string;
  latestTradingDay?: string;
  marketCapCr?: string;
  yearHigh?: string;
  yearLow?: string;
  peRatio?: string;
  sectorPeRatio?: string;
  dividendYield?: string;
  debtToEquity?: string;
  netIncomeCr?: string;
  fiscalYear?: string;
  averageRating?: string;
  quoteSource?: 'indianapi' | 'alphavantage';
}

export interface CompanyFinancials {
  hasData: boolean;
  source: 'indianapi' | 'alphavantage' | 'combined';
  matchedQuery?: string;
  market: MarketFinancialSummary | null;
  incomeStatement: FinancialMetricRow[];
  balanceSheet: FinancialMetricRow[];
  cashFlow: FinancialMetricRow[];
  fetchedAt: string;
}

export class FinancialsError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readCleanString(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || /^(?:null|undefined|n\/?a|na|-+|—)$/i.test(trimmed)) return undefined;
    return trimmed;
  }
  return undefined;
}

function formatInrString(value: unknown, suffix = ''): string | undefined {
  const raw = readCleanString(value);
  if (!raw) return undefined;
  const numeric = Number(raw.replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(numeric)) return raw;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: Math.abs(numeric) >= 1000 ? 0 : 2,
  }).format(numeric);
  return `₹${formatted}${suffix}`;
}

function formatPlainValue(value: unknown, suffix = ''): string | undefined {
  const raw = readCleanString(value);
  if (!raw) return undefined;
  if (suffix && raw.endsWith(suffix)) return raw;
  return `${raw}${suffix}`;
}

function normalizeBaseUrl(raw?: string): string {
  const candidate = (raw?.trim() || DEFAULT_INDIAN_API_BASE_URL).replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new FinancialsError('Invalid INDIAN_API_BASE_URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new FinancialsError('INDIAN_API_BASE_URL must use https.');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

export function parseMarketSummary(payload: unknown): MarketFinancialSummary | null {
  if (!isRecord(payload) || payload.error) return null;
  const priceObj = isRecord(payload.currentPrice) ? payload.currentPrice : null;
  const reusable = isRecord(payload.stockDetailsReusableData)
    ? payload.stockDetailsReusableData
    : null;

  const summary: MarketFinancialSummary = {
    companyName: readCleanString(payload.companyName),
    industry: readCleanString(payload.industry),
    currentPriceNse: formatInrString(priceObj?.NSE),
    currentPriceBse: formatInrString(priceObj?.BSE),
    percentChange: formatPlainValue(payload.percentChange ?? reusable?.percentChange, '%'),
    marketCapCr: formatInrString(reusable?.marketCap, ' Cr'),
    yearHigh: formatInrString(payload.yearHigh ?? reusable?.yhigh),
    yearLow: formatInrString(payload.yearLow ?? reusable?.ylow),
    peRatio: formatPlainValue(reusable?.pPerEBasicExcludingExtraordinaryItemsTTM),
    sectorPeRatio: formatPlainValue(reusable?.sectorPriceToEarningsValueRatio),
    dividendYield: formatPlainValue(
      reusable?.currentDividendYieldCommonStockPrimaryIssueLTM,
      '%'
    ),
    debtToEquity: formatPlainValue(reusable?.totalDebtPerTotalEquityMostRecentQuarter),
    netIncomeCr: formatInrString(reusable?.NetIncome, ' Cr'),
    fiscalYear: readCleanString(reusable?.FiscalYear),
    averageRating: readCleanString(reusable?.averageRating),
  };

  const hasUsefulField = Boolean(
    summary.currentPriceNse ||
      summary.currentPriceBse ||
      summary.marketCapCr ||
      summary.yearHigh ||
      summary.yearLow ||
      summary.peRatio ||
      summary.dividendYield ||
      summary.debtToEquity ||
      summary.netIncomeCr
  );
  return hasUsefulField ? summary : null;
}

const INCOME_FIELDS: [string, string, 'inr' | 'plain'][] = [
  ['sales', 'Sales / Revenue', 'inr'],
  ['expenses', 'Expenses', 'inr'],
  ['operating_profit', 'Operating Profit', 'inr'],
  ['opm', 'Operating Margin (OPM)', 'plain'],
  ['other_income', 'Other Income', 'inr'],
  ['interest', 'Interest', 'inr'],
  ['depreciation', 'Depreciation', 'inr'],
  ['profit_before_tax', 'Profit Before Tax', 'inr'],
  ['tax_percentage', 'Tax Rate', 'plain'],
  ['net_profit', 'Net Profit', 'inr'],
  ['eps', 'EPS', 'inr'],
];

const BALANCE_SHEET_FIELDS: [string, string, 'inr' | 'plain'][] = [
  ['share_capital', 'Share Capital', 'inr'],
  ['reserves', 'Reserves', 'inr'],
  ['borrowings', 'Borrowings', 'inr'],
  ['other_liabilities', 'Other Liabilities', 'inr'],
  ['total_liabilities', 'Total Liabilities', 'inr'],
  ['fixed_assets', 'Fixed Assets', 'inr'],
  ['CWIP', 'Capital WIP', 'inr'],
  ['investments', 'Investments', 'inr'],
  ['other_assets', 'Other Assets', 'inr'],
  ['total_assets', 'Total Assets', 'inr'],
];

const CASH_FLOW_FIELDS: [string, string, 'inr' | 'plain'][] = [
  ['Cash from operating activity', 'Operating Activity', 'inr'],
  ['Cash from investing activity', 'Investing Activity', 'inr'],
  ['Cash from finance activity', 'Financing Activity', 'inr'],
];

export function parseStatementRows(
  payload: unknown,
  kind: 'yoy_results' | 'balancesheet' | 'cashflow'
): FinancialMetricRow[] {
  if (!isRecord(payload) || payload.error) return [];
  const fields =
    kind === 'yoy_results'
      ? INCOME_FIELDS
      : kind === 'balancesheet'
        ? BALANCE_SHEET_FIELDS
        : CASH_FLOW_FIELDS;

  const rows: FinancialMetricRow[] = [];
  for (const [key, label, fmt] of fields) {
    const raw = payload[key];
    const value =
      fmt === 'inr'
        ? formatInrString(raw, key === 'eps' ? '' : ' Cr')
        : formatPlainValue(raw);
    if (value) rows.push({ label, value });
  }
  return rows;
}

async function fetchJson(
  url: string,
  apiKey: string,
  timeoutMs: number
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-api-key': apiKey,
      },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) {
      throw new FinancialsError('IndianAPI denied access. Verify INDIAN_API_KEY.');
    }
    if (response.status === 429) {
      throw new FinancialsError('IndianAPI rate limit reached.');
    }
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function formatVolume(value: unknown): string | undefined {
  const raw = readCleanString(value);
  if (!raw) return undefined;
  const numeric = Number(raw.replace(/[,\s]/g, ''));
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(numeric);
}

export function parseAlphaVantageQuote(payload: unknown): MarketFinancialSummary | null {
  if (!isRecord(payload) || payload.Information || payload.Note || payload['Error Message']) {
    return null;
  }
  const quote = isRecord(payload['Global Quote']) ? payload['Global Quote'] : null;
  if (!quote) return null;

  const price = formatInrString(quote['05. price']);
  const open = formatInrString(quote['02. open']);
  const high = formatInrString(quote['03. high']);
  const low = formatInrString(quote['04. low']);
  const prevClose = formatInrString(quote['08. previous close']);
  const change = formatInrString(quote['09. change']);
  const changePct = formatPlainValue(quote['10. change percent'], '%');
  const volume = formatVolume(quote['06. volume']);
  const latestTradingDay = readCleanString(quote['07. latest trading day']);

  if (!price && !open && !prevClose) return null;

  return {
    currentPriceBse: price,
    dayOpen: open,
    dayHigh: high,
    dayLow: low,
    previousClose: prevClose,
    change,
    percentChange: changePct,
    volume,
    latestTradingDay,
    quoteSource: 'alphavantage',
  };
}

async function fetchAlphaVantageQuote(
  symbol: string,
  apiKey: string,
  timeoutMs: number
): Promise<MarketFinancialSummary | null> {
  const normalized = symbol.trim().toUpperCase().replace(/\.(BSE|NSE|BO|NS)$/i, '');
  if (!/^[A-Z0-9&-]{1,20}$/.test(normalized)) return null;

  const url =
    'https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=' +
    encodeURIComponent(`${normalized}.BSE`) +
    '&apikey=' +
    encodeURIComponent(apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    return parseAlphaVantageQuote(payload);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCompanyFinancials(options: {
  name: string;
  symbol?: string;
  apiKey?: string;
  alphaVantageKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
}): Promise<CompanyFinancials> {
  const indianApiKey = options.apiKey?.trim();
  const alphaVantageKey = options.alphaVantageKey?.trim();

  if (!indianApiKey && !alphaVantageKey) {
    throw new FinancialsError('No financial data API key is configured.');
  }
  if (indianApiKey && /\s/.test(indianApiKey)) {
    throw new FinancialsError('INDIAN_API_KEY is invalid.');
  }
  if (alphaVantageKey && /\s/.test(alphaVantageKey)) {
    throw new FinancialsError('ALPHA_VANTAGE_API_KEY is invalid.');
  }

  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? 10000;
  const fetchedAt = new Date().toISOString();

  const queries = [options.name.trim(), options.symbol?.trim()]
    .filter((q): q is string => Boolean(q))
    .filter((q, idx, arr) => arr.findIndex((x) => x.toLowerCase() === q.toLowerCase()) === idx);

  if (!queries.length) {
    throw new FinancialsError('Company name is required.');
  }

  let matchedQuery: string | undefined;
  let market: MarketFinancialSummary | null = null;
  let incomeStatement: FinancialMetricRow[] = [];
  let balanceSheet: FinancialMetricRow[] = [];
  let cashFlow: FinancialMetricRow[] = [];
  let usedIndianApi = false;

  if (indianApiKey) {
    for (const query of queries) {
      const encoded = encodeURIComponent(query);
      const [stockRaw, yoyRaw, bsRaw, cfRaw] = await Promise.all([
        fetchJson(`${baseUrl}/stock?name=${encoded}`, indianApiKey, timeoutMs),
        fetchJson(`${baseUrl}/statement?stock_name=${encoded}&stats=yoy_results`, indianApiKey, timeoutMs).catch(
          () => null
        ),
        fetchJson(`${baseUrl}/statement?stock_name=${encoded}&stats=balancesheet`, indianApiKey, timeoutMs).catch(
          () => null
        ),
        fetchJson(`${baseUrl}/statement?stock_name=${encoded}&stats=cashflow`, indianApiKey, timeoutMs).catch(
          () => null
        ),
      ]);

      const nextMarket = parseMarketSummary(stockRaw);
      const nextIncome = parseStatementRows(yoyRaw, 'yoy_results');
      const nextBs = parseStatementRows(bsRaw, 'balancesheet');
      const nextCf = parseStatementRows(cfRaw, 'cashflow');

      if (nextMarket || nextIncome.length || nextBs.length || nextCf.length) {
        matchedQuery = query;
        market = nextMarket ? { ...nextMarket, quoteSource: 'indianapi' } : null;
        incomeStatement = nextIncome;
        balanceSheet = nextBs;
        cashFlow = nextCf;
        usedIndianApi = true;
        break;
      }
    }
  }

  let usedAlphaVantage = false;
  const needsQuote = !market?.currentPriceBse && !market?.currentPriceNse;
  if (alphaVantageKey && options.symbol && needsQuote) {
    const avQuote = await fetchAlphaVantageQuote(options.symbol, alphaVantageKey, timeoutMs);
    if (avQuote) {
      market = market ? { ...avQuote, ...market, currentPriceBse: market.currentPriceBse ?? avQuote.currentPriceBse } : avQuote;
      matchedQuery = matchedQuery ?? options.symbol.trim();
      usedAlphaVantage = true;
    }
  }

  const hasData = Boolean(
    market || incomeStatement.length || balanceSheet.length || cashFlow.length
  );
  const source: CompanyFinancials['source'] =
    usedIndianApi && usedAlphaVantage
      ? 'combined'
      : usedAlphaVantage
        ? 'alphavantage'
        : 'indianapi';

  return {
    hasData,
    source,
    matchedQuery,
    market,
    incomeStatement,
    balanceSheet,
    cashFlow,
    fetchedAt,
  };
}
