import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { AppState, Platform } from 'react-native';
import { fetchLiveIpos } from '@/src/services/ipoApi';
import { saveUserLogin } from '@/src/services/usersApi';
import {
  clearAppData,
  DEFAULT_PERSISTED_DATA,
  loadAppData,
  saveAppData,
} from '@/src/services/storage';
import {
  syncReminders,
  reminderTime,
  sendInstantAllotmentNotification,
} from '@/src/services/notifications';
import type {
  AllotmentResult,
  AllotmentResultStatus,
  ApplicantProfile,
  IpoItem,
  IpoStatus,
  PersistedAppData,
} from '@/src/types';
import { generateId, makeResultKey, normalizePan } from '@/src/utils/validators';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export interface LiveFeedMeta {
  isLive: boolean;
  loading: boolean;
  updatedDisplay: string | null;
  sourceCount: number;
  count: number;
  source: 'indianapi' | 'groww' | null;
  error: string | null;
}

interface AppContextValue {
  hydrated: boolean;
  storageAvailable: boolean;
  ipos: IpoItem[];
  customIpos: IpoItem[];
  liveFeed: LiveFeedMeta;
  refreshLiveIpos: () => Promise<void>;
  profiles: ApplicantProfile[];
  activeProfile: ApplicantProfile | null;
  watchedIpoIds: string[];
  results: Record<string, AllotmentResult>;
  watchOnly: boolean;
  displayName: string;
  greetingName: string;
  setDisplayName: (name: string) => void;
  phoneNumber: string;
  setPhoneNumber: (phone: string) => void;
  email: string;
  setEmail: (email: string) => void;
  isLoggedIn: boolean;
  loginWithPhone: (phone: string, name?: string) => void;
  logout: () => void;
  notificationsEnabled: boolean;
  reminderIds: Record<string, string>;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  copyToClipboard: (value: string, label: string) => Promise<void>;

  // Profile actions
  addProfile: (
    input: Omit<ApplicantProfile, 'id' | 'createdAt' | 'updatedAt'>
  ) => ApplicantProfile;
  updateProfile: (
    id: string,
    patch: Partial<Omit<ApplicantProfile, 'id' | 'createdAt' | 'updatedAt'>>
  ) => void;
  deleteProfile: (id: string) => void;
  setActiveProfileId: (id: string | null) => void;

  // IPO actions
  getIpoById: (id: string) => IpoItem | undefined;
  addCustomIpo: (input: Omit<IpoItem, 'id' | 'createdAt' | 'isCustom'>) => IpoItem;
  deleteCustomIpo: (id: string) => void;
  setIpoStatus: (ipoId: string, status: IpoStatus) => Promise<void>;
  toggleWatchIpo: (ipoId: string) => Promise<void>;
  setWatchOnly: (hide: boolean) => void;

  // Result tracking
  getResult: (ipoId: string, profileId: string) => AllotmentResult | undefined;
  setResult: (
    ipoId: string,
    profileId: string,
    status: AllotmentResultStatus,
    details?: Partial<Pick<AllotmentResult, 'sharesAllotted' | 'amountBlocked' | 'applicationNumber' | 'note'>>
  ) => void;
  getIpoResultSummary: (ipoId: string) => {
    allotted: number;
    notAllotted: number;
    pending: number;
    checked: number;
  };
  getProfileStats: (profileId: string) => {
    allotted: number;
    notAllotted: number;
    checked: number;
  };

  // Notifications & Backup
  setNotificationsEnabled: (enabled: boolean) => void;
  exportBackupJson: () => string;
  resetAllData: () => Promise<void>;
}

const appContextGlobal = globalThis as typeof globalThis & {
  __ipoBarAppContext?: React.Context<AppContextValue | null>;
};

const AppContext =
  appContextGlobal.__ipoBarAppContext ??
  (appContextGlobal.__ipoBarAppContext = createContext<AppContextValue | null>(null));

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PersistedAppData>(DEFAULT_PERSISTED_DATA);
  const [hydrated, setHydrated] = useState(false);
  const refreshing = useRef(false);
  const [liveFeed, setLiveFeed] = useState<LiveFeedMeta>({
    isLive: false,
    loading: false,
    updatedDisplay: null,
    sourceCount: 0,
    count: 0,
    source: null,
    error: null,
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef(data);
  const [storageAvailable, setStorageAvailable] = useState(true);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 2400);
    },
    []
  );

  useEffect(() => {
    let active = true;
    loadAppData().then(loaded => {
      if (!active) return;
      lastSaved.current = loaded;
      setData(loaded);
      setHydrated(true);
    }).catch(() => {
      if (!active) return;
      setStorageAvailable(false);
      setHydrated(true);
      showToast('Could not read saved data. Changes are temporary.', 'warning');
    });
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [showToast]);

  useEffect(() => {
    if (!hydrated || data === lastSaved.current || !storageAvailable) return;
    lastSaved.current = data;
    saveAppData(data).catch(() => {
      showToast('Could not save changes to this device', 'danger');
    });
  }, [data, hydrated, storageAvailable, showToast]);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const copyToClipboard = useCallback(
    async (value: string, label: string) => {
      try {
        if (!(await Clipboard.setStringAsync(value))) throw new Error('Clipboard unavailable');
        triggerHaptic();
        showToast(`${label} copied`, 'success');
      } catch {
        showToast(`Could not copy ${label}`, 'danger');
      }
    },
    [showToast, triggerHaptic]
  );

  const refreshLiveIpos = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    setLiveFeed(prev => ({ ...prev, loading: true }));
    try {
      const result = await fetchLiveIpos();
      setData(prev => {
        const ids = new Set(result.ipos.map(i => i.id));
        const tracked = new Set([...prev.watchedIpoIds, ...Object.values(prev.results).map(r => r.ipoId)]);
        const history = prev.calendar?.ipos.filter(i => tracked.has(i.id) && !ids.has(i.id))
          .map(i => ({ ...i, archived: true })) ?? [];
        return {
          ...prev,
          calendar: { ipos: [...result.ipos, ...history], fetchedAt: result.fetchedAt },
        };
      });
      setLiveFeed({
        isLive: true,
        loading: false,
        updatedDisplay: result.fetchedAt,
        count: result.ipos.length,
        sourceCount: 1,
        source: result.source ?? null,
        error: null,
      });
    } catch {
      setLiveFeed(prev => ({ ...prev, isLive: false, loading: false, error: 'Refresh failed' }));
    } finally {
      refreshing.current = false;
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const initial = setTimeout(refreshLiveIpos, 0);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refreshLiveIpos();
    }, 15 * 60 * 1000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refreshLiveIpos();
    });
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      listener.remove();
    };
  }, [hydrated, refreshLiveIpos]);

  const ipos = useMemo<IpoItem[]>(() => {
    const merged = [...data.customIpos, ...(data.calendar?.ipos ?? [])].map(item => {
      const override = item.isCustom && data.statusOverrides[item.id];
      return override ? { ...item, status: override } : item;
    });
    const order: Record<IpoStatus, number> = {
      declared: 0,
      awaiting: 1,
      upcoming: 2,
    };
    return merged.sort((a, b) => {
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return b.allotmentDate.localeCompare(a.allotmentDate);
    });
  }, [data.customIpos, data.calendar, data.statusOverrides]);

  const activeProfile = useMemo<ApplicantProfile | null>(() => {
    if (data.profiles.length === 0) return null;
    if (data.activeProfileId) {
      const found = data.profiles.find((p) => p.id === data.activeProfileId);
      if (found) return found;
    }
    return data.profiles[0] ?? null;
  }, [data.profiles, data.activeProfileId]);

  const addProfile = useCallback(
    (input: Omit<ApplicantProfile, 'id' | 'createdAt' | 'updatedAt'>): ApplicantProfile => {
      const now = new Date().toISOString();
      const newProfile: ApplicantProfile = {
        ...input,
        id: generateId('prof'),
        label: input.label.trim(),
        pan: normalizePan(input.pan),
        fullName: input.fullName?.trim() || undefined,
        dpClientId: input.dpClientId?.trim() || undefined,
        applicationNumber: input.applicationNumber?.trim() || undefined,
        brokerNote: input.brokerNote?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        profiles: [newProfile, ...prev.profiles],
        activeProfileId: prev.activeProfileId ?? newProfile.id,
      }));
      showToast(`Saved profile "${newProfile.label}"`, 'success');
      return newProfile;
    },
    [showToast]
  );

  const updateProfile = useCallback(
    (
      id: string,
      patch: Partial<Omit<ApplicantProfile, 'id' | 'createdAt' | 'updatedAt'>>
    ) => {
      setData((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === id
            ? {
                ...p,
                ...patch,
                label: patch.label !== undefined ? patch.label.trim() : p.label,
                pan: patch.pan !== undefined ? normalizePan(patch.pan) : p.pan,
                fullName:
                  'fullName' in patch ? patch.fullName?.trim() || undefined : p.fullName,
                dpClientId:
                  'dpClientId' in patch
                    ? patch.dpClientId?.trim() || undefined
                    : p.dpClientId,
                applicationNumber:
                  'applicationNumber' in patch
                    ? patch.applicationNumber?.trim() || undefined
                    : p.applicationNumber,
                brokerNote:
                  'brokerNote' in patch
                    ? patch.brokerNote?.trim() || undefined
                    : p.brokerNote,
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
      showToast('Profile updated', 'success');
    },
    [showToast]
  );

  const deleteProfile = useCallback(
    (id: string) => {
      setData((prev) => {
        const nextProfiles = prev.profiles.filter((p) => p.id !== id);
        const nextResults: Record<string, AllotmentResult> = {};
        Object.entries(prev.results).forEach(([key, value]) => {
          if (value.profileId !== id) nextResults[key] = value;
        });
        return {
          ...prev,
          profiles: nextProfiles,
          results: nextResults,
          activeProfileId:
            prev.activeProfileId === id ? nextProfiles[0]?.id ?? null : prev.activeProfileId,
        };
      });
      showToast('Profile removed', 'info');
    },
    [showToast]
  );

  const setActiveProfileId = useCallback((id: string | null) => {
    setData((prev) => ({ ...prev, activeProfileId: id }));
  }, []);

  const getIpoById = useCallback(
    (id: string) => ipos.find((i) => i.id === id),
    [ipos]
  );

  const addCustomIpo = useCallback(
    (input: Omit<IpoItem, 'id' | 'createdAt' | 'isCustom'>): IpoItem => {
      const item: IpoItem = {
        ...input,
        id: generateId('ipo'),
        companyName: input.companyName.trim(),
        symbol: input.symbol?.trim().toUpperCase() || undefined,
        priceBand: input.priceBand.trim() || 'TBA',
        issueSize: input.issueSize.trim() || 'TBA',
        isCustom: true,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        customIpos: [item, ...prev.customIpos],
        watchedIpoIds: prev.watchedIpoIds.includes(item.id)
          ? prev.watchedIpoIds
          : [item.id, ...prev.watchedIpoIds],
      }));
      showToast(`Added "${item.companyName}"`, 'success');
      return item;
    },
    [showToast]
  );

  const deleteCustomIpo = useCallback(
    (id: string) => {
      setData((prev) => {
        const nextOverrides = { ...prev.statusOverrides };
        delete nextOverrides[id];
        const nextResults: Record<string, AllotmentResult> = {};
        Object.entries(prev.results).forEach(([k, v]) => {
          if (v.ipoId !== id) nextResults[k] = v;
        });
        return {
          ...prev,
          customIpos: prev.customIpos.filter((i) => i.id !== id),
          watchedIpoIds: prev.watchedIpoIds.filter((wid) => wid !== id),
          statusOverrides: nextOverrides,
          results: nextResults,
        };
      });
      showToast('IPO removed from tracker', 'info');
    },
    [showToast]
  );

  const setIpoStatus = useCallback(
    async (ipoId: string, status: IpoStatus) => {
      const target = ipos.find((i) => i.id === ipoId);
      const wasDeclared = target?.status === 'declared';

      setData((prev) => ({
        ...prev,
        statusOverrides: { ...prev.statusOverrides, [ipoId]: status },
      }));

      if (status === 'declared' && !wasDeclared && target) {
        if (data.notifications.enabled && data.watchedIpoIds.includes(ipoId)) {
          await sendInstantAllotmentNotification(
            `Allotment Declared: ${target.companyName}`,
            'Tap to copy your saved PANs and check allotment status right away.',
            ipoId
          );
        }
        showToast(`${target.companyName} marked Allotment Out`, 'success');
      } else {
        showToast('IPO status updated', 'info');
      }
    },
    [data.notifications.enabled, data.watchedIpoIds, ipos, showToast]
  );

  useEffect(() => {
    if (!hydrated || !storageAvailable) return;
    let active = true;
    const watched = data.notifications.enabled
      ? ipos.filter(i => data.watchedIpoIds.includes(i.id)) : [];
    syncReminders(watched).then(ids => {
      if (!active) return;
      if (watched.some(i => reminderTime(i) && !ids[i.id])) {
        showToast('Some reminders could not be scheduled. Check permissions.', 'warning');
      }
      setData(prev => JSON.stringify(ids) === JSON.stringify(prev.notifications.reminderIds)
        ? prev : { ...prev, notifications: { ...prev.notifications, reminderIds: ids } });
    }).catch(() => {
      if (active) showToast('Could not update reminders', 'warning');
    });
    return () => { active = false; };
  }, [hydrated, storageAvailable, data.notifications.enabled, data.watchedIpoIds, ipos, showToast]);

  const toggleWatchIpo = useCallback(
    async (ipoId: string) => {
      const removing = data.watchedIpoIds.includes(ipoId);
      setData(prev => ({
        ...prev,
        watchedIpoIds: prev.watchedIpoIds.includes(ipoId)
          ? prev.watchedIpoIds.filter(id => id !== ipoId)
          : [...prev.watchedIpoIds, ipoId],
      }));
      triggerHaptic();
      showToast(removing ? 'Removed from watchlist' : 'Added to watchlist', 'info');
    },
    [data.watchedIpoIds, showToast, triggerHaptic]
  );

  const setWatchOnly = useCallback((hide: boolean) => {
    setData((prev) => ({ ...prev, watchOnly: hide }));
  }, []);

  const setDisplayName = useCallback((name: string) => {
    setData((prev) => ({ ...prev, displayName: name }));
  }, []);

  const setPhoneNumber = useCallback((phone: string) => {
    setData((prev) => ({ ...prev, phoneNumber: phone }));
  }, []);

  const setEmail = useCallback((email: string) => {
    setData((prev) => ({ ...prev, email }));
  }, []);

  const loginWithPhone = useCallback(
    (phone: string, name?: string) => {
      const cleanPhone = phone.trim();
      const cleanName = name?.trim();
      setData((prev) => ({
        ...prev,
        isLoggedIn: true,
        phoneNumber: cleanPhone,
        ...(cleanName ? { displayName: cleanName } : {}),
      }));
      showToast('Logged in successfully', 'success');

      if (cleanName) {
        saveUserLogin({ name: cleanName, phone: cleanPhone }).catch(() => {
          showToast('Saved locally; could not sync login to server.', 'warning');
        });
      }
    },
    [showToast]
  );

  const logout = useCallback(() => {
    setData((prev) => ({
      ...prev,
      isLoggedIn: false,
    }));
    showToast('Logged out', 'info');
  }, [showToast]);

  const displayName = useMemo(() => {
    const custom = data.displayName?.trim();
    if (custom) return custom;
    const fromActive = (activeProfile?.fullName || activeProfile?.label || '')
      .trim()
      .split(/\s+/)[0];
    return fromActive || '';
  }, [activeProfile?.fullName, activeProfile?.label, data.displayName]);

  const getResult = useCallback(
    (ipoId: string, profileId: string) => data.results[makeResultKey(ipoId, profileId)],
    [data.results]
  );

  const setResult = useCallback(
    (
      ipoId: string,
      profileId: string,
      status: AllotmentResultStatus,
      details?: Partial<
        Pick<
          AllotmentResult,
          'sharesAllotted' | 'amountBlocked' | 'applicationNumber' | 'note'
        >
      >
    ) => {
      const key = makeResultKey(ipoId, profileId);
      setData((prev) => ({
        ...prev,
        results: {
          ...prev.results,
          [key]: {
            ipoId,
            profileId,
            status,
            sharesAllotted: details?.sharesAllotted,
            amountBlocked: details?.amountBlocked,
            applicationNumber: details?.applicationNumber,
            note: details?.note,
            checkedAt: new Date().toISOString(),
          },
        },
      }));
      triggerHaptic();
      if (status === 'allotted') {
        showToast('Marked as Allotted!', 'success');
      } else if (status === 'not_allotted') {
        showToast('Marked as Not Allotted', 'info');
      } else if (status === 'not_applied') {
        showToast('Marked as Not Applied', 'info');
      } else if (status === 'rejected') {
        showToast('Marked as Rejected Application', 'warning');
      } else {
        showToast('Reset to Pending', 'info');
      }
    },
    [showToast, triggerHaptic]
  );

  const getIpoResultSummary = useCallback(
    (ipoId: string) => {
      let allotted = 0;
      let notAllotted = 0;
      let pending = 0;
      data.profiles.forEach((p) => {
        const res = data.results[makeResultKey(ipoId, p.id)];
        if (res?.status === 'allotted') allotted += 1;
        else if (res?.status === 'not_allotted') notAllotted += 1;
        else if (!res || res.status === 'pending') pending += 1;
      });
      return { allotted, notAllotted, pending, checked: data.profiles.length - pending };
    },
    [data.profiles, data.results]
  );

  const getProfileStats = useCallback(
    (profileId: string) => {
      let allotted = 0;
      let notAllotted = 0;
      let checked = 0;
      Object.values(data.results).forEach((res) => {
        if (res.profileId !== profileId) return;
        if (res.status !== 'pending') checked++;
        if (res.status === 'allotted') allotted += 1;
        else if (res.status === 'not_allotted') notAllotted += 1;
      });
      return { allotted, notAllotted, checked };
    },
    [data.results]
  );

  const setNotificationsEnabled = useCallback((enabled: boolean) => {
    setData((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, enabled },
    }));
  }, []);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        ...data,
      },
      null,
      2
    );
  }, [data]);

  const resetAllData = useCallback(async () => {
    try {
      await clearAppData();
    } catch {
      showToast('Unable to clear device storage', 'danger');
      return;
    }
    setStorageAvailable(true);
    setLiveFeed(prev => ({ ...prev, isLive: false, updatedDisplay: null }));
    setData(DEFAULT_PERSISTED_DATA);
    showToast('All local data cleared', 'info');
    refreshLiveIpos();
  }, [showToast, refreshLiveIpos]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      storageAvailable,
      ipos,
      customIpos: data.customIpos,
      liveFeed: { ...liveFeed, updatedDisplay: data.calendar?.fetchedAt
        ? new Date(data.calendar.fetchedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
        : null },
      refreshLiveIpos,
      profiles: data.profiles,
      activeProfile,
      watchedIpoIds: data.watchedIpoIds,
      results: data.results,
      watchOnly: data.watchOnly,
      displayName,
      greetingName: data.displayName ?? '',
      setDisplayName,
      phoneNumber: data.phoneNumber ?? '',
      setPhoneNumber,
      email: data.email ?? '',
      setEmail,
      isLoggedIn: Boolean(data.isLoggedIn),
      loginWithPhone,
      logout,
      notificationsEnabled: data.notifications.enabled,
      reminderIds: data.notifications.reminderIds,
      toast,
      showToast,
      copyToClipboard,
      addProfile,
      updateProfile,
      deleteProfile,
      setActiveProfileId,
      getIpoById,
      addCustomIpo,
      deleteCustomIpo,
      setIpoStatus,
      toggleWatchIpo,
      setWatchOnly,
      getResult,
      setResult,
      getIpoResultSummary,
      getProfileStats,
      setNotificationsEnabled,
      exportBackupJson,
      resetAllData,
    }),
    [
      hydrated,
      storageAvailable,
      ipos,
      data.customIpos,
      data.calendar,
      liveFeed,
      refreshLiveIpos,
      data.profiles,
      activeProfile,
      data.watchedIpoIds,
      data.results,
      data.watchOnly,
      displayName,
      data.displayName,
      setDisplayName,
      data.phoneNumber,
      setPhoneNumber,
      data.email,
      setEmail,
      data.isLoggedIn,
      loginWithPhone,
      logout,
      data.notifications.enabled,
      data.notifications.reminderIds,
      toast,
      showToast,
      copyToClipboard,
      addProfile,
      updateProfile,
      deleteProfile,
      setActiveProfileId,
      getIpoById,
      addCustomIpo,
      deleteCustomIpo,
      setIpoStatus,
      toggleWatchIpo,
      setWatchOnly,
      getResult,
      setResult,
      getIpoResultSummary,
      getProfileStats,
      setNotificationsEnabled,
      exportBackupJson,
      resetAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
