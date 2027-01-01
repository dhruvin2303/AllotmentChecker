import type { AllotmentResultStatus } from '@/src/types';

export interface MockAllotmentMatch {
  company: string;
  status: AllotmentResultStatus;
  appliedShares: number;
  allottedShares: number;
}

const MOCK_API_BASE = 'http://127.0.0.1:8000';
// Restrict local mock lookups to the synthetic test PAN only.
const ALLOWED_TEST_PANS = new Set(['ABCDE1234F']);

function mapMockStatus(raw: unknown): AllotmentResultStatus {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (value === 'allotted') return 'allotted';
  if (value === 'not allotted' || value === 'not_allotted') return 'not_allotted';
  if (value === 'application rejected' || value === 'rejected') return 'rejected';
  if (value === 'not applied' || value === 'not_applied') return 'not_applied';
  return 'pending';
}

export function isMockTestPan(pan: string): boolean {
  return __DEV__ && ALLOWED_TEST_PANS.has(pan.trim().toUpperCase());
}

export async function fetchMockPanAllotment(
  pan: string,
  company: string,
  signal?: AbortSignal
): Promise<MockAllotmentMatch | null> {
  if (!isMockTestPan(pan) || !company.trim()) return null;

  const url =
    `${MOCK_API_BASE}/allotment/pan/${encodeURIComponent(pan.trim().toUpperCase())}` +
    `?company=${encodeURIComponent(company.trim())}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    cache: 'no-store',
    signal,
  });
  if (!response.ok) return null;

  const payload = (await response.json()) as {
    found?: boolean;
    match?: {
      company?: string;
      status?: string;
      applied_shares?: number;
      allotted_shares?: number;
    } | null;
  };

  if (!payload.found || !payload.match) return null;
  return {
    company: payload.match.company ?? company,
    status: mapMockStatus(payload.match.status),
    appliedShares: Number(payload.match.applied_shares ?? 0),
    allottedShares: Number(payload.match.allotted_shares ?? 0),
  };
}
