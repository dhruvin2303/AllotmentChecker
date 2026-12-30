import type { AllotmentResultStatus, IpoStatus } from '@/src/types';

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizePan(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase().slice(0, 10);
}

export function isValidPan(pan: string): boolean {
  return PAN_REGEX.test(normalizePan(pan));
}

export function maskPan(pan: string): string {
  const clean = normalizePan(pan);
  if (clean.length < 10) return clean;
  return `${clean.slice(0, 2)}•••${clean.slice(5, 9)}•`;
}

export function isValidIsoDate(value: string): boolean {
  if (!DATE_REGEX.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${MONTHS[m - 1] ?? ''}`;
}

export function formatFullDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${MONTHS[m - 1] ?? ''} ${y}`;
}

export function getIpoStatusMeta(status: IpoStatus): {
  label: string;
  shortLabel: string;
  tone: 'success' | 'warning' | 'info';
} {
  switch (status) {
    case 'declared':
      return { label: 'Allotment Out', shortLabel: 'Out', tone: 'success' };
    case 'awaiting':
      return { label: 'Awaiting Declaration', shortLabel: 'Awaiting', tone: 'warning' };
    case 'upcoming':
      return { label: 'Upcoming', shortLabel: 'Upcoming', tone: 'info' };
  }
}

export function getResultStatusMeta(status: AllotmentResultStatus): {
  label: string;
  tone: 'success' | 'danger' | 'warning' | 'neutral';
} {
  switch (status) {
    case 'allotted':
      return { label: 'Allotted', tone: 'success' };
    case 'not_allotted':
      return { label: 'Not Allotted', tone: 'danger' };
    case 'not_applied':
      return { label: 'Not Applied', tone: 'neutral' };
    case 'rejected':
      return { label: 'Rejected Application', tone: 'warning' };
    case 'pending':
      return { label: 'Pending', tone: 'neutral' };
  }
}

export function formatInr(amount: number): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount)}`;
  }
}

export function makeResultKey(ipoId: string, profileId: string): string {
  return `${ipoId}::${profileId}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function parseSafeHttpUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function daysUntil(isoDate: string): number | null {
  if (!isValidIsoDate(isoDate)) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Returns true strictly after the IPO's listing day has passed.
 * While diff >= 0 (before or on listing day), a declared/closed IPO stays in "Closed".
 * Once diff < 0 (after listing day), it moves automatically into "Allotted/Listed".
 */
export function isListingCompleted(listingDate: string): boolean {
  const diff = daysUntil(listingDate);
  return diff !== null && diff < 0;
}

export function formatRelativeAllotment(isoDate: string, status: IpoStatus): string {
  if (status === 'declared') return `Declared (${formatShortDate(isoDate)})`;
  const diff = daysUntil(isoDate);
  if (diff === null) return formatShortDate(isoDate);
  if (diff === 0) return 'Expected today';
  if (diff === 1) return 'Expected tomorrow';
  if (diff > 1) return `In ${diff} days (${formatShortDate(isoDate)})`;
  return `Date passed (${formatShortDate(isoDate)})`;
}
