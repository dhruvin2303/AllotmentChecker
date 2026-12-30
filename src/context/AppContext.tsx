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
import { Platform } from 'react-native';
import { SAMPLE_IPOS } from '@/src/data/ipos';
import { fetchLiveIpos } from '@/src/services/ipoApi';
import {
  clearAppData,
  DEFAULT_PERSISTED_DATA,
  loadAppData,
  saveAppData,
} from '@/src/services/storage';
import {
  cancelScheduledReminder,
  scheduleIpoReminder,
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
  error: string | null;
}

interface AppContextValue {
  hydrated: boolean;
  ipos: IpoItem[];
  customIpos: IpoItem[];
  liveFeed: LiveFeedMeta;
  refreshLiveIpos: () => Promise<void>;
  profiles: ApplicantProfile[];
  activeProfile: ApplicantProfile | null;
  watchedIpoIds: string[];
  results: Record<string, AllotmentResult>;
  hideSampleIpos: boolean;
  displayName: string;
  setDisplayName: (name: string) => void;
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
  addCustomIpo: (input: Omit<IpoItem, 'id' | 'createdAt' | 'isCustom' | 'isSample'>) => IpoItem;
  deleteCustomIpo: (id: string) => void;
  setIpoStatus: (ipoId: string, status: IpoStatus) => Promise<void>;
  toggleWatchIpo: (ipoId: string) => Promise<void>;
  setHideSampleIpos: (hide: boolean) => void;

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

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PersistedAppData>(DEFAULT_PERSISTED_DATA);
  const [hydrated, setHydrated] = useState(false);
  const [liveIpos, setLiveIpos] = useState<IpoItem[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveFeedMeta>({
    isLive: false,
    loading: false,
    updatedDisplay: null,
    sourceCount: 0,
    count: 0,
    error: null,
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistSkipRef = useRef(true);

  useEffect(() => {
    let active = true;
    const fallback = setTimeout(() => {
      if (!active) return;
      setHydrated(true);
      persistSkipRef.current = false;
    }, 1000);

    loadAppData()
      .then((loaded) => {
        if (!active) return;
        clearTimeout(fallback);
        setData(loaded);
        setHydrated(true);
        persistSkipRef.current = false;
      })
      .catch(() => {
        if (!active) return;
        clearTimeout(fallback);
        setHydrated(true);
        persistSkipRef.current = false;
      });
    return () => {
      active = false;
      clearTimeout(fallback);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || persistSkipRef.current) return;
    saveAppData(data);
  }, [data, hydrated]);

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

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const copyToClipboard = useCallback(
    async (value: string, label: string) => {
      try {
        await Clipboard.setStringAsync(value);
        triggerHaptic();
        showToast(`${label} copied`, 'success');
      } catch {
        showToast(`Could not copy ${label}`, 'danger');
      }
    },
    [showToast, triggerHaptic]
  );

  const refreshLiveIpos = useCallback(async () => {
    setLiveFeed((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const result = await fetchLiveIpos();
      if (result.ipos.length > 0) {
        setLiveIpos(result.ipos);
        setLiveFeed({
          isLive: true,
          loading: false,
          updatedDisplay: result.updatedDisplay,
          sourceCount: result.sourceCount,
          count: result.ipos.length,
          error: null,
        });
      } else {
        setLiveFeed((prev) => ({
          ...prev,
          loading: false,
          error: 'API returned no IPO entries',
        }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setLiveFeed((prev) => ({
        ...prev,
        loading: false,
        error: msg,
      }));
    }
  }, []);

  useEffect(() => {
    refreshLiveIpos();
  }, [refreshLiveIpos]);

  const ipos = useMemo<IpoItem[]>(() => {
    const base =
      liveIpos.length > 0
        ? liveIpos
        : data.hideSampleIpos
        ? []
        : SAMPLE_IPOS;
    const merged = [...data.customIpos, ...base].map((item) => {
      const override = data.statusOverrides[item.id];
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
  }, [data.customIpos, data.hideSampleIpos, data.statusOverrides, liveIpos]);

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
                  patch.fullName !== undefined ? patch.fullName.trim() || undefined : p.fullName,
                dpClientId:
                  patch.dpClientId !== undefined
                    ? patch.dpClientId.trim() || undefined
                    : p.dpClientId,
                applicationNumber:
                  patch.applicationNumber !== undefined
                    ? patch.applicationNumber.trim() || undefined
                    : p.applicationNumber,
                brokerNote:
                  patch.brokerNote !== undefined
                    ? patch.brokerNote.trim() || undefined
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
    (input: Omit<IpoItem, 'id' | 'createdAt' | 'isCustom' | 'isSample'>): IpoItem => {
      const item: IpoItem = {
        ...input,
        id: generateId('ipo'),
        companyName: input.companyName.trim(),
        symbol: input.symbol?.trim().toUpperCase() || undefined,
        priceBand: input.priceBand.trim() || 'TBA',
        issueSize: input.issueSize.trim() || 'TBA',
        isCustom: true,
        isSample: false,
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
        const reminderId = prev.notifications.reminderIds[id];
        if (reminderId) cancelScheduledReminder(reminderId);
        const nextReminders = { ...prev.notifications.reminderIds };
        delete nextReminders[id];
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
          notifications: { ...prev.notifications, reminderIds: nextReminders },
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
        if (data.watchedIpoIds.includes(ipoId)) {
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
    [data.watchedIpoIds, ipos, showToast]
  );

  const toggleWatchIpo = useCallback(
    async (ipoId: string) => {
      const target = ipos.find((i) => i.id === ipoId);
      const isCurrentlyWatched = data.watchedIpoIds.includes(ipoId);

      if (isCurrentlyWatched) {
        const existingReminderId = data.notifications.reminderIds[ipoId];
        if (existingReminderId) {
          await cancelScheduledReminder(existingReminderId);
        }
        setData((prev) => {
          const nextReminders = { ...prev.notifications.reminderIds };
          delete nextReminders[ipoId];
          return {
            ...prev,
            watchedIpoIds: prev.watchedIpoIds.filter((id) => id !== ipoId),
            notifications: { ...prev.notifications, reminderIds: nextReminders },
          };
        });
        showToast('Removed from watchlist', 'info');
        return;
      }

      let reminderId: string | null = null;
      if (target && target.status !== 'declared') {
        reminderId = await scheduleIpoReminder(target);
      }

      setData((prev) => ({
        ...prev,
        watchedIpoIds: [...prev.watchedIpoIds, ipoId],
        notifications: {
          ...prev.notifications,
          enabled: reminderId ? true : prev.notifications.enabled,
          reminderIds: reminderId
            ? { ...prev.notifications.reminderIds, [ipoId]: reminderId }
            : prev.notifications.reminderIds,
        },
      }));
      triggerHaptic();
      showToast(
        reminderId
          ? 'Watching IPO • Reminder scheduled'
          : 'Added to watchlist',
        'success'
      );
    },
    [data.notifications.reminderIds, data.watchedIpoIds, ipos, showToast, triggerHaptic]
  );

  const setHideSampleIpos = useCallback((hide: boolean) => {
    setData((prev) => ({ ...prev, hideSampleIpos: hide }));
  }, []);

  const setDisplayName = useCallback((name: string) => {
    setData((prev) => ({ ...prev, displayName: name.trim() }));
  }, []);

  const displayName = useMemo(() => {
    const custom = data.displayName?.trim();
    if (custom) return custom;
    const fromActive = (activeProfile?.fullName || activeProfile?.label || '')
      .trim()
      .split(/\s+/)[0];
    return fromActive || 'Dhruvin';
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
        else pending += 1;
      });
      return { allotted, notAllotted, pending, checked: allotted + notAllotted };
    },
    [data.profiles, data.results]
  );

  const getProfileStats = useCallback(
    (profileId: string) => {
      let allotted = 0;
      let notAllotted = 0;
      Object.values(data.results).forEach((res) => {
        if (res.profileId !== profileId) return;
        if (res.status === 'allotted') allotted += 1;
        else if (res.status === 'not_allotted') notAllotted += 1;
      });
      return { allotted, notAllotted, checked: allotted + notAllotted };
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
        profiles: data.profiles,
        customIpos: data.customIpos,
        watchedIpoIds: data.watchedIpoIds,
        results: data.results,
      },
      null,
      2
    );
  }, [data.customIpos, data.profiles, data.results, data.watchedIpoIds]);

  const resetAllData = useCallback(async () => {
    await clearAppData();
    setData(DEFAULT_PERSISTED_DATA);
    showToast('All local data cleared', 'info');
  }, [showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      ipos,
      customIpos: data.customIpos,
      liveFeed,
      refreshLiveIpos,
      profiles: data.profiles,
      activeProfile,
      watchedIpoIds: data.watchedIpoIds,
      results: data.results,
      hideSampleIpos: data.hideSampleIpos,
      displayName,
      setDisplayName,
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
      setHideSampleIpos,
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
      ipos,
      data.customIpos,
      liveFeed,
      refreshLiveIpos,
      data.profiles,
      activeProfile,
      data.watchedIpoIds,
      data.results,
      data.hideSampleIpos,
      displayName,
      setDisplayName,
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
      setHideSampleIpos,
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
