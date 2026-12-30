import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistedAppData } from '@/src/types';

export const STORAGE_KEY = '@allotpulse/app_state_v1';

export const DEFAULT_PERSISTED_DATA: PersistedAppData = {
  version: 1,
  profiles: [],
  customIpos: [],
  statusOverrides: {},
  watchedIpoIds: ['sample-bharat-grid', 'sample-kaveri-precision'],
  results: {},
  activeProfileId: null,
  notifications: {
    enabled: false,
    reminderIds: {},
  },
  hideSampleIpos: false,
  displayName: 'Dhruvin',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sanitizePersistedData(raw: unknown): PersistedAppData {
  if (!isRecord(raw)) return DEFAULT_PERSISTED_DATA;
  return {
    version: 1,
    profiles: Array.isArray(raw.profiles) ? raw.profiles : [],
    customIpos: Array.isArray(raw.customIpos) ? raw.customIpos : [],
    statusOverrides: isRecord(raw.statusOverrides)
      ? (raw.statusOverrides as PersistedAppData['statusOverrides'])
      : {},
    watchedIpoIds: Array.isArray(raw.watchedIpoIds)
      ? raw.watchedIpoIds.filter((id): id is string => typeof id === 'string')
      : [],
    results: isRecord(raw.results)
      ? (raw.results as PersistedAppData['results'])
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
    hideSampleIpos: Boolean(raw.hideSampleIpos),
    displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Dhruvin',
  };
}

export async function loadAppData(): Promise<PersistedAppData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_DATA;
    const parsed: unknown = JSON.parse(raw);
    return sanitizePersistedData(parsed);
  } catch (error) {
    console.warn('Failed to load persisted app data:', error);
    return DEFAULT_PERSISTED_DATA;
  }
}

export async function saveAppData(data: PersistedAppData): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to save app data:', error);
  }
}

export async function clearAppData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear app data:', error);
  }
}
