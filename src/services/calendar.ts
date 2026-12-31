import type { IpoItem, RegistrarId } from '../types/index';

const calendar = 'https://groww.in/ipo';
const portals: Record<string, RegistrarId> = {
  'mufg.com': 'mufg_intime', 'linkintime.co.in': 'mufg_intime',
  'kfintech.com': 'kfintech', 'bigshareonline.com': 'bigshare',
  'skylinerta.com': 'skyline', 'cameoindia.com': 'cameo',
  'maashitla.com': 'maashitla', 'purvashare.com': 'purva',
  'integratedregistry.in': 'integrated', 'masserv.com': 'mas', 'mudrarta.com': 'mudra',
};

// Only use the host for identification. Never open a URL supplied by the feed.
function registrar(link?: string): RegistrarId {
  try {
    const host = new URL(link || '').hostname.toLowerCase();
    return Object.entries(portals).find(([domain]) =>
      host === domain || host.endsWith('.' + domain))?.[1] ?? 'bse';
  } catch {
    return 'bse';
  }
}

interface Offer {
  searchId: string;
  companyName: string;
  symbol?: string;
  logoUrl?: string;
  isSme: boolean;
  bidStartTimestamp?: number;
  bidEndTimestamp?: number;
  openingDate?: string;
  closingDate?: string;
  allotmentDate?: string;
  listingDate?: string;
  listingTimestamp?: number;
  isListed?: boolean;
  isAllotmentAnnounced?: boolean;
  issuePrice?: number;
  listingPrice?: number;
  issueSize?: number;
  overallSubscription?: number;
  rtaLink?: string;
  registrar?: string;
  categories?: {
    category: string;
    minPrice: number;
    maxPrice: number;
    lotSize: number;
    minBidQuantity: number;
  }[];
}

export function marketDate(value?: string | number) {
  if (!value) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value + 19800000).toISOString().slice(0, 10);
  }
  if (typeof value !== 'string') return '';
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date) ? date : '';
}

export function pageData(html: string) {
  const json = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!json) throw new Error('Calendar unavailable');
  return JSON.parse(json).props.pageProps as {
    openDataList: Offer[];
    closedDataList: Offer[];
    upcomingDataList: Offer[];
    ipoData?: Offer;
  };
}

async function readPage(url: string, timeout: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('Calendar HTTP ' + response.status);
    return pageData(await response.text());
  } finally {
    clearTimeout(timer);
  }
}

function safeLogoUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function fetchCalendar() {
  const { openDataList, closedDataList, upcomingDataList } = await readPage(calendar, 12000);
  const fetchedAt = new Date().toISOString();
  const offers = new Map<string, IpoItem>();
  for (const [rows, stage] of [
    [openDataList, 'open'], [closedDataList, 'closed'], [upcomingDataList, 'upcoming'],
  ] as const) {
    if (!Array.isArray(rows)) throw new Error('Invalid calendar');
    for (const row of rows) {
      if (!row?.companyName?.trim() || !/^[a-z0-9-]+$/.test(row.searchId || '') ||
          typeof row.isSme !== 'boolean' || offers.has(row.searchId)) continue;
      const retail = row.categories?.find(c => ['IND', 'IND_SME'].includes(c.category));
      const low = retail?.minPrice;
      const high = retail?.maxPrice || row.issuePrice;
      const sub = row.overallSubscription;
      offers.set(row.searchId, {
        id: 'live-' + row.searchId.replace(/-ipo$/, ''),
        companyName: row.companyName.trim(),
        symbol: row.symbol?.startsWith('TEMP') ? undefined : row.symbol,
        logoUrl: safeLogoUrl(row.logoUrl),
        registrarId: registrar(row.rtaLink),
        category: row.isSme ? 'SME' : 'Mainboard',
        status: row.isListed || row.isAllotmentAnnounced ? 'declared'
          : stage === 'upcoming' ? 'upcoming' : 'awaiting',
        closed: stage === 'closed',
        listed: !!row.isListed,
        bidEnd: row.bidEndTimestamp,
        priceBand: high && high > 0 ? low && low < high ? '₹' + low + '–' + high : '₹' + high : 'TBA',
        lotSize: retail?.lotSize || null,
        minimumQuantity: retail?.minBidQuantity,
        issueSize: 'TBA',
        openDate: marketDate(row.openingDate || row.bidStartTimestamp),
        closeDate: marketDate(row.closingDate || row.bidEndTimestamp),
        allotmentDate: marketDate(row.allotmentDate),
        listingDate: marketDate(row.listingDate || row.listingTimestamp),
        subscriptionTotal: typeof sub === 'number' && sub >= 0 ? Number(sub.toFixed(2)) + 'x' : undefined,
        notes: row.listingPrice ? 'Listing price ₹' + row.listingPrice : undefined,
        createdAt: fetchedAt,
      });
    }
  }
  if (!offers.size) throw new Error('Empty calendar');
  // Limit detail requests to active issues and recent closures not yet listed.
  const active = [...offers]
    .filter(([, ipo]) => ipo.status === 'awaiting' || (ipo.closed && !ipo.listed))
    .slice(0, 12);
  await Promise.all(active.map(async ([slug, ipo]) => {
    const detail = await readPage(calendar + '/' + slug, 6000).catch(() => null);
    const d = detail?.ipoData;
    if (!d || !ipo.symbol || d.symbol !== ipo.symbol) return;
    ipo.allotmentDate = marketDate(d.allotmentDate) || ipo.allotmentDate;
    ipo.listingDate = marketDate(d.listingDate) || ipo.listingDate;
    const retailDetail = d.categories?.find(c => ['IND', 'IND_SME'].includes(c.category));
    if (retailDetail) {
      const low = retailDetail.minPrice;
      const high = retailDetail.maxPrice || d.issuePrice;
      if (high && high > 0) {
        ipo.priceBand = low && low < high ? '₹' + low + '–' + high : '₹' + high;
      }
      if (retailDetail.lotSize && !ipo.lotSize) ipo.lotSize = retailDetail.lotSize;
      if (retailDetail.minBidQuantity && !ipo.minimumQuantity) {
        ipo.minimumQuantity = retailDetail.minBidQuantity;
      }
    }
    if (d.rtaLink) ipo.registrarId = registrar(d.rtaLink);
    if (d.isAllotmentAnnounced) ipo.status = 'declared';
    if (d.issueSize && d.issueSize > 0) {
      const cr = d.issueSize / 1e7;
      ipo.issueSize = '₹' + (cr >= 100 && Math.abs(cr - Math.round(cr)) < 0.01 ? Math.round(cr) : cr.toFixed(2)) + ' Cr';
    }
    if (d.registrar && ipo.registrarId === 'bse') ipo.notes = 'Registrar: ' + d.registrar;
  }));
  return { ipos: [...offers.values()], fetchedAt };
}
