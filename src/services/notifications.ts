import { Platform } from 'react-native';
import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import type { IpoItem } from '@/src/types';
import { formatShortDate, isValidIsoDate } from '@/src/utils/validators';

const isWeb = Platform.OS === 'web';

if (!isWeb) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('allotment-alerts', {
      name: 'IPO Allotment Alerts',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4338CA',
    });
  } catch (error) {
    console.warn('Could not configure Android notification channel:', error);
  }
}

export async function getNotificationPermissionStatus(): Promise<
  'granted' | 'denied' | 'undetermined' | 'unsupported'
> {
  if (isWeb) return 'unsupported';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (isWeb) return false;
  try {
    await ensureAndroidChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch (error) {
    console.warn('Notification permission request failed:', error);
    return false;
  }
}

export function reminderTime(ipo: IpoItem) {
  if (ipo.status === 'declared' || !isValidIsoDate(ipo.allotmentDate)) return null;
  const target = new Date(`${ipo.allotmentDate}T09:00:00+05:30`);
  return target.getTime() > Date.now() ? target : null;
}

async function scheduleIpoReminder(ipo: IpoItem): Promise<string | null> {
  const triggerDate = reminderTime(ipo);
  if (!triggerDate) return null;
  try {
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: `Allotment Reminder: ${ipo.companyName}`,
        body: `Expected today (${formatShortDate(ipo.allotmentDate)}). Tap to copy your saved PANs and check status.`,
        data: { ipoId: ipo.id, allotmentDate: ipo.allotmentDate },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        channelId: 'allotment-alerts',
        date: triggerDate,
      },
    });
    return identifier;
  } catch (error) {
    console.warn('Failed to schedule IPO reminder:', error);
    return null;
  }
}

export async function cancelScheduledReminder(identifier?: string): Promise<void> {
  if (isWeb || !identifier) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch (error) {
    console.warn('Failed to cancel notification:', error);
  }
}

export async function sendInstantAllotmentNotification(
  title: string,
  body: string,
  ipoId?: string
): Promise<boolean> {
  if (isWeb) return false;
  const granted = await requestNotificationPermission();
  if (!granted) return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: ipoId ? { ipoId } : {},
        sound: true,
      },
      trigger: null,
    });
    return true;
  } catch (error) {
    console.warn('Failed to send instant notification:', error);
    return false;
  }
}

// Serialize device updates so a quick watch/unwatch cannot leave an orphan.
let queue = Promise.resolve();
export function syncReminders(watched: IpoItem[]) {
  const task = queue.then(async () => {
    const ids: Record<string, string> = {};
    if (isWeb) return ids;
    const desired = new Map(watched.filter(reminderTime).map(i => [i.id, i]));
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of scheduled) {
      const { ipoId, allotmentDate } = request.content.data ?? {};
      if (typeof ipoId !== 'string') continue;
      const item = desired.get(ipoId);
      if (item && item.allotmentDate === allotmentDate) {
        ids[ipoId] = request.identifier;
        desired.delete(ipoId);
      } else {
        await cancelScheduledReminder(request.identifier);
      }
    }
    if (desired.size && await getNotificationPermissionStatus() === 'granted') {
      for (const item of desired.values()) {
        const identifier = await scheduleIpoReminder(item);
        if (identifier) ids[item.id] = identifier;
      }
    }
    return ids;
  });
  queue = task.then(() => {}, () => {});
  return task;
}
