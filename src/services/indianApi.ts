import type { IpoCategory, IpoItem, IpoStatus, RegistrarId } from '../types/index';

export const DEFAULT_INDIAN_API_BASE_URL = 'https://stock.indianapi.in';

const REGISTRAR_HOSTS: Record<string, RegistrarId> = {
  'mufg.com': 'mufg_intime',
  'linkintime.co.in': 'mufg_intime',
  'kfintech.com': 'kfintech',
  'bigshareonline.com': 'bigshare',
  'skylinerta.com': 'skyline',
  'cameoindia.com': 'cameo',
  'maashitla.com': 'maashitla',
  'purvashare.com': 'purva',
  'integratedregistry.in': 'integrated',
  'masserv.com': 'mas',
  'mudrarta.com': 'mudra',
};

const REGISTRAR_KEYWORDS: [RegExp, RegistrarId][] = [
  [/\b(?:mufg|link\s*intime)\b/i, 'mufg_intime'],
  [/\bkfin(?:tech)?\b/i, 'kfintech'],
  [/\bbigshare\b/i, 'bigshare'],
  [/\bskyline\b/i, 'skyline'],
  [/\bcameo\b/i, 'cameo'],
  [/\bmaashitla\b/i, 'maashitla'],
  [/\bpurva\b/i, 'purva'],
  [/\bintegrated\b/i, 'integrated'],
  [/\bmas\s*services?\b/i, 'mas'],
  [/\bmudra\b/i, 'mudra'],
];

export type IndianApiStage = 'open' | 'closed' | 'upcoming' | 'listed';

export interface IndianApiFeed {
  ipos: IpoItem[];
  fetchedAt: string;
  source: 'indianapi';
}

export class IndianApiError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readString(row: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    }
  }
  return undefined;
}

function readNumber(row: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const cleaned = value.trim().replace(/[₹,\s]/g, '').replace(/x$/i, '');
      if (!cleaned) continue;
      const parsed = Number(cleaned);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return undefined;
}

function readPositiveInt(row: Record<string, unknown>, ...keys: string[]): number | undefined {
  const num = readNumber(row, ...keys);
  if (num !== undefined && Number.isSafeInteger(num) && num > 0) return num;
  return undefined;
}

function safeHttpsUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function normalizeBaseUrl(raw?: string): string {
  const candidate = (raw?.trim() || DEFAULT_INDIAN_API_BASE_URL).replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new IndianApiError('Invalid INDIAN_API_BASE_URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new IndianApiError('INDIAN_API_BASE_URL must use https.');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function resolveRegistrar(link?: string, name?: string): RegistrarId {
  // Only inspect hostnames for identification; never open URLs returned by the feed.
  if (link) {
    try {
      const host = new URL(link).hostname.toLowerCase();
      const match = Object.entries(REGISTRAR_HOSTS).find(
        ([domain]) => host === domain || host.endsWith('.' + domain)
      );
      if (match) return match[1];
    } catch {
      // Ignore malformed registrar URL and fall back to name matching.
    }
  }
  if (name) {
    const match = REGISTRAR_KEYWORDS.find(([pattern]) => pattern.test(name));
    if (match) return match[1];
  }
  return 'bse';
}

function isValidIsoDate(date: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date)
  );
}

function parseDateValue(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    const iso = new Date(ms + 19800000).toISOString().slice(0, 10);
    return isValidIsoDate(iso) ? iso : '';
  }
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || /^(?:tba|tbd|n\/?a|-+)$/i.test(trimmed)) return '';

  const isoPrefix = trimmed.slice(0, 10);
  if (isValidIsoDate(isoPrefix)) return isoPrefix;

  // Handle DD-MM-YYYY or DD/MM/YYYY if returned by IndianAPI.
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return isValidIsoDate(iso) ? iso : '';
  }

  // Handle textual dates like "12 Nov 2026" or "Nov 12, 2026" in UTC without timezone drift.
  if (/[a-zA-Z]{3}/.test(trimmed)) {
    const parsed = Date.parse(/\bUTC\b|Z$|[+-]\d{2}:?\d{2}$/.test(trimmed) ? trimmed : `${trimmed} UTC`);
    if (Number.isFinite(parsed)) {
      const iso = new Date(parsed).toISOString().slice(0, 10);
      return isValidIsoDate(iso) ? iso : '';
    }
  }
  return '';
}

function readDate(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const date = parseDateValue(row[key]);
    if (date) return date;
  }
  return '';
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-ipo$/, '');
}

function formatPriceBand(row: Record<string, unknown>): string {
  const low = readNumber(row, 'min_price', 'minPrice', 'price_min', 'lower_price');
  const high = readNumber(
    row,
    'max_price',
    'maxPrice',
    'price_max',
    'upper_price',
    'issue_price',
    'issuePrice'
  );
  if (high !== undefined && high > 0) {
    if (low !== undefined && low > 0 && low < high) {
      return `₹${low}–${high}`;
    }
    return `₹${high}`;
  }
  if (low !== undefined && low > 0) {
    return `₹${low}`;
  }
  const band = readString(row, 'price_band', 'priceBand');
  if (!band || /^(?:tba|tbd|n\/?a|-+)$/i.test(band)) return 'TBA';
  return band.includes('₹') ? band : `₹${band}`;
}

function formatIssueSize(row: Record<string, unknown>): string {
  const raw = row.issue_size ?? row.issueSize;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const cr = raw >= 1e5 ? raw / 1e7 : raw;
    const rounded = cr >= 100 && Math.abs(cr - Math.round(cr)) < 0.01
      ? Math.round(cr)
      : Number(cr.toFixed(2));
    return `₹${rounded} Cr`;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || /^(?:tba|tbd|n\/?a|-+)$/i.test(trimmed)) return 'TBA';
    return trimmed;
  }
  return 'TBA';
}

function formatSubscription(row: Record<string, unknown>): string | undefined {
  const raw =
    row.overall_subscription ??
    row.overallSubscription ??
    row.total_subscription ??
    row.subscription;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return `${Number(raw.toFixed(2))}x`;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/[,\s]/g, '').replace(/x$/i, '');
    const parsed = Number(cleaned);
    if (cleaned && Number.isFinite(parsed) && parsed >= 0) {
      return `${Number(parsed.toFixed(2))}x`;
    }
  }
  return undefined;
}

function inferStage(row: Record<string, unknown>, groupStage?: IndianApiStage): IndianApiStage {
  if (groupStage) return groupStage;
  const rawStatus = readString(row, 'ipo_status', 'status', 'stage')?.toLowerCase() ?? '';
  if (row.is_listed === true || (/\blisted\b/.test(rawStatus) && !/\bunlisted\b/.test(rawStatus))) {
    return 'listed';
  }
  if (/\b(?:closed|allotted|allotment)\b/.test(rawStatus)) return 'closed';
  if (/\b(?:upcoming|announced|expected|filed)\b/.test(rawStatus)) return 'upcoming';
  return 'open';
}

function inferCategory(row: Record<string, unknown>): IpoCategory {
  if (row.is_sme === true || row.isSme === true) return 'SME';
  const hint = [
    readString(row, 'category', 'ipo_type', 'issue_type', 'issueType', 'board', 'exchange'),
    readString(row, 'name', 'company_name', 'companyName'),
  ]
    .filter(Boolean)
    .join(' ');
  return /\bsme\b/i.test(hint) ? 'SME' : 'Mainboard';
}

function normalizeRow(
  raw: unknown,
  groupStage: IndianApiStage | undefined,
  fetchedAt: string
): IpoItem | null {
  if (!isRecord(raw)) return null;
  const companyName = readString(raw, 'name', 'company_name', 'companyName', 'issue_name');
  if (!companyName) return null;

  const rawSymbol = readString(raw, 'symbol', 'ticker', 'nse_symbol', 'bse_symbol');
  const symbol = rawSymbol && !rawSymbol.toUpperCase().startsWith('TEMP') ? rawSymbol : undefined;

  const slugSource =
    readString(raw, 'search_id', 'searchId', 'slug', 'id', 'ipo_id') ||
    symbol ||
    companyName;
  const slug = slugify(slugSource);
  if (!slug) return null;

  const stage = inferStage(raw, groupStage);
  const listingPrice = readNumber(raw, 'listing_price', 'listingPrice');
  const listed =
    stage === 'listed' ||
    raw.is_listed === true ||
    raw.isListed === true ||
    (listingPrice !== undefined && listingPrice > 0);
  const closed = stage === 'closed' || listed;

  const statusText = readString(raw, 'ipo_status', 'status', 'allotment_status')?.toLowerCase() ?? '';
  const announced =
    listed ||
    raw.is_allotment_announced === true ||
    raw.isAllotmentAnnounced === true ||
    (/\b(?:declared|allotted)\b/.test(statusText) &&
      !/\b(?:not allotted|awaiting|pending)\b/.test(statusText));

  const status: IpoStatus = announced
    ? 'declared'
    : stage === 'upcoming'
      ? 'upcoming'
      : 'awaiting';

  const registrarLink = readString(raw, 'rta_link', 'rtaLink', 'registrar_url', 'registrar_link');
  const registrarName = readString(raw, 'registrar', 'registrar_name', 'registrarName');
  const registrarId = resolveRegistrar(registrarLink, registrarName);

  const noteParts: string[] = [];
  const extra = readString(raw, 'additional_text', 'additionalText', 'notes');
  const extraLower = extra?.toLowerCase() ?? '';
  if (listingPrice !== undefined && listingPrice > 0 && !extraLower.includes('listed at')) {
    noteParts.push(`Listing price ₹${listingPrice}`);
  }
  const listingGainStr = readString(raw, 'listing_gains', 'listing_gain', 'listingGain');
  const listingGainNum = !listingGainStr
    ? readNumber(raw, 'listing_gains', 'listing_gain', 'listingGain')
    : undefined;
  if (!extraLower.includes('gain')) {
    if (listingGainStr) {
      noteParts.push(`Listing gain ${listingGainStr}`);
    } else if (listingGainNum !== undefined) {
      const sign = listingGainNum > 0 ? '+' : '';
      noteParts.push(`Listing gain ${sign}${Number(listingGainNum.toFixed(2))}%`);
    }
  }
  if (extra) noteParts.push(extra.length > 160 ? `${extra.slice(0, 157)}...` : extra);
  if (registrarName && registrarId === 'bse') {
    noteParts.push(`Registrar: ${registrarName}`);
  }

  return {
    id: `live-${slug}`,
    companyName,
    symbol,
    logoUrl: safeHttpsUrl(readString(raw, 'logo_url', 'logoUrl', 'logo')),
    category: inferCategory(raw),
    registrarId,
    status,
    closed,
    listed,
    priceBand: formatPriceBand(raw),
    lotSize: readPositiveInt(raw, 'lot_size', 'lotSize', 'min_lot', 'shares_per_lot') ?? null,
    minimumQuantity: readPositiveInt(raw, 'min_bid_quantity', 'minBidQuantity', 'minimum_quantity'),
    issueSize: formatIssueSize(raw),
    openDate: readDate(raw, 'bidding_start_date', 'open_date', 'opening_date', 'openDate', 'start_date'),
    closeDate: readDate(raw, 'bidding_end_date', 'close_date', 'closing_date', 'closeDate', 'end_date'),
    allotmentDate: readDate(raw, 'allotment_date', 'allotmentDate', 'basis_of_allotment_date'),
    listingDate: readDate(raw, 'listing_date', 'listingDate'),
    subscriptionTotal: formatSubscription(raw),
    documentUrl: safeHttpsUrl(readString(raw, 'document_url', 'documentUrl')),
    notes: noteParts.length ? noteParts.join(' • ') : undefined,
    createdAt: fetchedAt,
  };
}

export function parseIndianApiIpos(
  payload: unknown,
  fetchedAt = new Date().toISOString()
): IndianApiFeed {
  const root = isRecord(payload) && isRecord(payload.data)
    ? payload.data
    : isRecord(payload) && Array.isArray(payload.data)
      ? payload.data
      : payload;

  const entries: [unknown, IndianApiStage | undefined][] = [];

  if (Array.isArray(root)) {
    for (const item of root) entries.push([item, undefined]);
  } else if (isRecord(root)) {
    const groups: [string[], IndianApiStage][] = [
      [['active', 'open', 'ongoing', 'current'], 'open'],
      [['closed'], 'closed'],
      [['upcoming', 'pre_apply', 'preApply'], 'upcoming'],
      [['listed', 'recently_listed', 'recentlyListed'], 'listed'],
    ];
    for (const [keys, stage] of groups) {
      for (const key of keys) {
        const list = root[key];
        if (Array.isArray(list)) {
          for (const item of list) entries.push([item, stage]);
        }
      }
    }
  } else {
    throw new IndianApiError('IndianAPI returned an unexpected response.');
  }

  const offers = new Map<string, IpoItem>();
  for (const [row, stage] of entries) {
    const ipo = normalizeRow(row, stage, fetchedAt);
    if (!ipo || offers.has(ipo.id)) continue;
    offers.set(ipo.id, ipo);
  }

  if (!offers.size) {
    throw new IndianApiError('IndianAPI returned no IPO records.');
  }

  return {
    ipos: [...offers.values()],
    fetchedAt,
    source: 'indianapi',
  };
}

export interface FetchIndianApiOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export async function fetchIndianApiCalendar(
  options: FetchIndianApiOptions
): Promise<IndianApiFeed> {
  const apiKey = options.apiKey?.trim();
  if (!apiKey || /\s/.test(apiKey)) {
    throw new IndianApiError('INDIAN_API_KEY is missing or invalid.');
  }
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? 12000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}/ipo`, {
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
      throw new IndianApiError('IndianAPI denied access. Verify INDIAN_API_KEY.');
    }
    if (response.status === 429) {
      throw new IndianApiError('IndianAPI rate limit reached.');
    }
    if (!response.ok) {
      throw new IndianApiError(`IndianAPI HTTP ${response.status}.`);
    }
    const payload: unknown = await response.json();
    return parseIndianApiIpos(payload, new Date().toISOString());
  } finally {
    clearTimeout(timer);
  }
}
