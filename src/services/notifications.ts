import { Platform } from 'react-native';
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
      importance: Notifications.AndroidImportance.HIGH,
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

export async function scheduleIpoReminder(ipo: IpoItem): Promise<string | null> {
  if (isWeb) return null;
  const granted = await requestNotificationPermission();
  if (!granted) return null;

  try {
    const now = new Date();
    let triggerDate = new Date(now.getTime() + 60 * 1000); // fallback 1 min if date invalid

    if (isValidIsoDate(ipo.allotmentDate)) {
      const target = new Date(`${ipo.allotmentDate}T09:00:00`);
      if (target.getTime() > now.getTime() + 30 * 1000) {
        triggerDate = target;
      } else {
        // Already allotment date or past: don't schedule a stale reminder
        return null;
      }
    }

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: `Allotment Reminder: ${ipo.companyName}`,
        body: `Expected today (${formatShortDate(ipo.allotmentDate)}). Tap to copy your saved PANs and check status.`,
        data: { ipoId: ipo.id },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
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
