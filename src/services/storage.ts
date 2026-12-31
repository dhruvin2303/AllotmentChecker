import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistedAppData } from '@/src/types';

export const STORAGE_KEY = '@allotpulse/app_state_v1';

export const DEFAULT_PERSISTED_DATA: PersistedAppData = {
  version: 2,
  profiles: [],
  customIpos: [],
  statusOverrides: {},
  watchedIpoIds: [],
  results: {},
  activeProfileId: null,
  notifications: {
    enabled: false,
    reminderIds: {},
  },
  watchOnly: false,
  displayName: '',
  phoneNumber: '',
  email: '',
  isLoggedIn: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sanitizePersistedData(raw: unknown): PersistedAppData {
  if (!isRecord(raw)) return DEFAULT_PERSISTED_DATA;
  const calendar = raw.calendar;
  return {
    version: 2,
    calendar: isRecord(calendar) && Array.isArray(calendar.ipos) &&
      typeof calendar.fetchedAt === 'string' && Date.parse(calendar.fetchedAt)
      ? { fetchedAt: calendar.fetchedAt, ipos: calendar.ipos.filter(i =>
          i?.id?.startsWith('live-') && typeof i.companyName === 'string' &&
          typeof i.allotmentDate === 'string') }
      : undefined,
    profiles: Array.isArray(raw.profiles) ? raw.profiles : [],
    customIpos: Array.isArray(raw.customIpos) ? raw.customIpos : [],
    statusOverrides: isRecord(raw.statusOverrides)
      ? Object.fromEntries(Object.entries(raw.statusOverrides).filter(([id]) => id.startsWith('ipo_'))) as PersistedAppData['statusOverrides']
      : {},
    watchedIpoIds: Array.isArray(raw.watchedIpoIds)
      ? raw.watchedIpoIds.filter((id): id is string => typeof id === 'string' && !id.startsWith('sample-'))
      : [],
    results: isRecord(raw.results)
      ? Object.fromEntries(Object.entries(raw.results).filter(([key]) => !key.startsWith('sample-'))) as PersistedAppData['results']
      : {},
    activeProfileId:
      typeof raw.activeProfileId === 'string' ? raw.activeProfileId : null,
    notifications: isRecord(raw.notifications)
      ? {
          enabled: Boolean(raw.notifications.enabled),
          reminderIds: isRecord(raw.notifications.reminderIds)
            ? (raw.notifications.reminderIds as Record<string, string>)
            : {},
        }
      : { enabled: false, reminderIds: {} },
    watchOnly: Boolean(raw.watchOnly),
    displayName: typeof raw.displayName === 'string' && !(raw.version === 1 && raw.displayName === 'Dhruvin') ? raw.displayName : '',
    phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    isLoggedIn: Boolean(raw.isLoggedIn),
  };
}

export async function loadAppData(): Promise<PersistedAppData> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) return DEFAULT_PERSISTED_DATA;
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || !Array.isArray(parsed.profiles) ||
      !isRecord(parsed.results) || !Array.isArray(parsed.customIpos)) {
    throw new Error('Invalid saved application data');
  }
  return sanitizePersistedData(parsed);
}

export async function saveAppData(data: PersistedAppData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function clearAppData(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
