import type { IpoCategory, IpoItem, IpoStatus, RegistrarId } from '@/src/types';

export const IPO_API_URL =
  'https://raw.githubusercontent.com/Spectrumz00/india-ipo-gmp-data/main/data/gmp-latest.json';

interface RawApiIpo {
  slug?: string;
  key?: string;
  name?: string;
  type?: string | null;
  status?: string | null;
  price_min?: number | null;
  price_band?: number | null;
  lot_size?: number | null;
  issue_size?: string | null;
  open_iso?: string | null;
  close_iso?: string | null;
  boa_date?: string | null;
  listing_date?: string | null;
  subscription?: number | null;
  registrar_official?: string | null;
  median_gmp?: number | null;
  est_listing_pct?: number | null;
  n_sources?: number | null;
  sub_source?: string | null;
}

interface RawApiPayload {
  generated_at?: string;
  generated_display?: string;
  sources?: Record<string, unknown>;
  ipos?: RawApiIpo[];
}

export interface LiveFeedResult {
  ipos: IpoItem[];
  updatedDisplay: string;
  sourceCount: number;
  fetchedAt: string;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

function mapRegistrarId(raw: string | null | undefined): RegistrarId {
  const s = (raw ?? '').toLowerCase();
  if (s.includes('mufg') || s.includes('link intime') || s.includes('intime')) {
    return 'mufg_intime';
  }
  if (s.includes('kfin')) return 'kfintech';
  if (s.includes('bigshare')) return 'bigshare';
  if (s.includes('skyline')) return 'skyline';
  if (s.includes('cameo')) return 'cameo';
  if (s.includes('maashitla')) return 'maashitla';
  if (s.includes('purva')) return 'purva';
  return 'mufg_intime';
}

function mapStatus(raw: string | null | undefined): IpoStatus {
  const s = (raw ?? '').toLowerCase();
  if (s.includes('closed') || s.includes('allot') || s.includes('listed')) {
    return 'declared';
  }
  if (s.includes('open')) return 'awaiting';
  return 'upcoming';
}

function parseShortDayMonth(raw: string | null | undefined, year: number): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const isoMatch = /^\d{4}-\d{2}-\d{2}$/.exec(trimmed);
  if (isoMatch) return trimmed;

  const dm = /^(\d{1,2})\s+([A-Za-z]{3})/.exec(trimmed);
  if (dm) {
    const day = dm[1]!.padStart(2, '0');
    const mon = MONTH_MAP[dm[2]!.toLowerCase()];
    if (mon) return `${year}-${mon}-${day}`;
  }

  const md = /^([A-Za-z]{3})\s+(\d{1,2})/.exec(trimmed);
  if (md) {
    const mon = MONTH_MAP[md[1]!.toLowerCase()];
    const day = md[2]!.padStart(2, '0');
    if (mon) return `${year}-${mon}-${day}`;
  }
  return null;
}

function formatPriceBand(min: number | null | undefined, max: number | null | undefined): string {
  const fmt = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(0));
  if (min && max && min > 0 && max > 0 && min !== max) {
    return `₹${fmt(min)}–${fmt(max)}`;
  }
  if (max && max > 0) return `₹${fmt(max)}`;
  if (min && min > 0) return `₹${fmt(min)}`;
  return 'TBA';
}

function formatSubscription(sub: number | null | undefined): string | undefined {
  if (typeof sub !== 'number' || !Number.isFinite(sub) || sub <= 0) return undefined;
  return sub >= 10 ? `${sub.toFixed(1)}x` : `${sub.toFixed(2)}x`;
}

export async function fetchLiveIpos(): Promise<LiveFeedResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(IPO_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as RawApiPayload;
    const rawList = Array.isArray(payload.ipos) ? payload.ipos : [];
    const baseYear = payload.generated_at
      ? Number.parseInt(payload.generated_at.slice(0, 4), 10) || new Date().getFullYear()
      : new Date().getFullYear();
    const fallbackIso = payload.generated_at?.slice(0, 10) || '2026-08-27';

    const ipos: IpoItem[] = rawList
      .filter((item): item is RawApiIpo & { name: string } => Boolean(item.name?.trim()))
      .map((item, idx) => {
        const category: IpoCategory =
          (item.type ?? '').toLowerCase() === 'sme' ? 'SME' : 'Mainboard';
        const openDate =
          (item.open_iso && /^\d{4}-\d{2}-\d{2}$/.test(item.open_iso)
            ? item.open_iso
            : null) ?? fallbackIso;
        const closeDate =
          (item.close_iso && /^\d{4}-\d{2}-\d{2}$/.test(item.close_iso)
            ? item.close_iso
            : null) ?? openDate;
        const allotmentDate =
          parseShortDayMonth(item.boa_date, baseYear) ?? closeDate;
        const listingDate =
          parseShortDayMonth(item.listing_date, baseYear) ?? allotmentDate;

        const gmpParts: string[] = [];
        if (typeof item.median_gmp === 'number') {
          gmpParts.push(`GMP ₹${item.median_gmp.toFixed(item.median_gmp % 1 === 0 ? 0 : 1)}`);
        }
        if (typeof item.est_listing_pct === 'number') {
          const sign = item.est_listing_pct >= 0 ? '+' : '';
          gmpParts.push(`${sign}${item.est_listing_pct.toFixed(1)}% est.`);
        }
        if (typeof item.n_sources === 'number' && item.n_sources > 0) {
          gmpParts.push(`${item.n_sources} trackers`);
        }
        if (item.sub_source) {
          gmpParts.push(`Sub: ${item.sub_source}`);
        }

        const slug = (item.slug || item.key || item.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');

        return {
          id: `live-${slug || idx}`,
          companyName: item.name.trim(),
          category,
          registrarId: mapRegistrarId(item.registrar_official),
          status: mapStatus(item.status),
          priceBand: formatPriceBand(item.price_min, item.price_band),
          lotSize:
            typeof item.lot_size === 'number' && item.lot_size > 0
              ? Math.round(item.lot_size)
              : 1,
          issueSize: item.issue_size?.trim() || 'TBA',
          openDate,
          closeDate,
          allotmentDate,
          listingDate,
          subscriptionTotal: formatSubscription(item.subscription),
          notes:
            gmpParts.length > 0
              ? `${gmpParts.join(' • ')}${item.registrar_official ? `\nRegistrar: ${item.registrar_official}` : ''}`
              : item.registrar_official
              ? `Registrar: ${item.registrar_official}`
              : undefined,
          isCustom: false,
          isSample: false,
          createdAt: payload.generated_at ?? new Date().toISOString(),
        };
      });

    return {
      ipos,
      updatedDisplay: payload.generated_display || fallbackIso,
      sourceCount: payload.sources ? Object.keys(payload.sources).length : 0,
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
